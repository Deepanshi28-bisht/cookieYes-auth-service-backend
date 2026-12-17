const ConsentLog = require('../models/consentLog.model');
const Category = require('../models/category.model');
const asyncHandler = require('../utils/asyncHandler');
const findPublicSite = require('../utils/findPublicSite');
const { anonymiseIp, consentStatus } = require('../utils/consent');

// Keeps only scheme, host and path: query strings and #fragments often carry
// emails, order numbers or login tokens, which have no place in a consent log.
function cleanPageUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return `${url.origin}${url.pathname}`.slice(0, 2000);
  } catch {
    return '';
  }
}

// POST /api/public/consent/:publicId — no auth. banner.js calls this every
// time a visitor makes or changes their choice.
const recordConsent = asyncHandler(async (req, res) => {
  const site = await findPublicSite(req);

  // The site's real categories decide what gets stored: unknown keys in the
  // request are ignored, missing ones count as "not granted", and
  // "necessary" is always granted.
  const categories = await Category.find({ site: site._id }).sort('order').select('key label').lean();
  const submitted = req.body.choices;
  const choices = categories.map(({ key, label }) => ({
    key,
    label,
    granted: key === 'necessary' || submitted[key] === true,
  }));

  const log = await ConsentLog.create({
    site: site._id,
    consentId: req.body.consentId,
    status: consentStatus(choices),
    action: req.body.action,
    mode: req.body.mode || 'gdpr',
    choices,
    ipAddress: anonymiseIp(req.ip),
    pageUrl: cleanPageUrl(req.body.pageUrl),
    userAgent: String(req.get('user-agent') || '').slice(0, 500),
  });

  res.status(201).json({ success: true, data: { consentId: log.consentId, status: log.status } });
});

// --- Dashboard side ---------------------------------------------------------

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The Mongo filter for the dashboard's filters. `withStatus: false` gives the
// same filter without the status, for the Accepted/Rejected/Partial totals.
function buildFilter(siteId, { status, from, to, search }, { withStatus = true } = {}) {
  const filter = { site: siteId };
  if (withStatus && status) filter.status = status;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }
  // Prefix match, so pasting the first few characters of a Consent ID works
  // (and an anchored regex can still use the { site, consentId } index).
  if (search) filter.consentId = { $regex: `^${escapeRegex(search)}` };
  return filter;
}

function formatLog(log) {
  return {
    id: log._id,
    consentId: log.consentId,
    status: log.status,
    action: log.action,
    mode: log.mode,
    choices: log.choices,
    ipAddress: log.ipAddress,
    pageUrl: log.pageUrl,
    userAgent: log.userAgent,
    createdAt: log.createdAt,
  };
}

// GET /api/sites/:siteId/consent-logs?page&limit&status&from&to&search
const listConsentLogs = asyncHandler(async (req, res) => {
  const page = req.query.page || 1;
  const limit = req.query.limit || 20;
  const filter = buildFilter(req.site._id, req.query);

  const [logs, total, counts] = await Promise.all([
    ConsentLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ConsentLog.countDocuments(filter),
    ConsentLog.aggregate([
      { $match: buildFilter(req.site._id, req.query, { withStatus: false }) },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const summary = { total: 0, accepted: 0, rejected: 0, partial: 0 };
  counts.forEach(({ _id, count }) => {
    summary[_id] = count;
    summary.total += count;
  });

  res.status(200).json({
    success: true,
    data: {
      logs: logs.map(formatLog),
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
      summary,
    },
  });
});

// Spreadsheet apps run cells starting with = + - @ as formulas, and page
// URLs / user agents come from visitors — so those cells get a leading '.
function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const STATUS_LABELS = { accepted: 'Accepted', rejected: 'Rejected', partial: 'Partially accepted' };
const EXPORT_LIMIT = 50000;

// GET /api/sites/:siteId/consent-logs/export — same filters, as a CSV file.
const exportConsentLogs = asyncHandler(async (req, res) => {
  const filter = buildFilter(req.site._id, req.query);
  const day = new Date().toISOString().slice(0, 10);
  const name = (req.site.domain || req.site.name || 'site').replace(/[^a-z0-9.-]+/gi, '-');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="consent-log-${name}-${day}.csv"`);

  const header = ['Date (UTC)', 'Consent ID', 'Status', 'Action', 'Banner', 'Accepted', 'Rejected', 'IP address', 'Page URL', 'Browser'];
  // ﻿ lets Excel open the file as UTF-8 (accented labels stay readable).
  res.write(`﻿${header.join(',')}\n`);

  // Streamed row by row, so a big export never sits in memory all at once.
  const cursor = ConsentLog.find(filter).sort({ createdAt: -1 }).limit(EXPORT_LIMIT).lean().cursor();
  try {
    for await (const log of cursor) {
      const granted = log.choices.filter((c) => c.granted).map((c) => c.label || c.key);
      const refused = log.choices.filter((c) => !c.granted).map((c) => c.label || c.key);
      const row = [
        log.createdAt.toISOString(),
        log.consentId,
        STATUS_LABELS[log.status] || log.status,
        log.action,
        log.mode === 'us' ? 'US (opt-out)' : 'GDPR (opt-in)',
        granted.join('; '),
        refused.join('; '),
        log.ipAddress,
        log.pageUrl,
        log.userAgent,
      ];
      res.write(`${row.map(csvCell).join(',')}\n`);
    }
    res.end();
  } catch (err) {
    // The headers are already sent, so the error middleware can't answer with
    // JSON any more: cut the download so it fails instead of looking complete.
    console.error('Consent log export failed:', err);
    res.destroy(err);
  }
});

module.exports = { recordConsent, listConsentLogs, exportConsentLogs };
