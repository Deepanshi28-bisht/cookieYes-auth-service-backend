const Site = require('../models/site.model');
const Category = require('../models/category.model');
const Cookie = require('../models/cookie.model');
const BannerSettings = require('../models/bannerSettings.model');
const ConsentLog = require('../models/consentLog.model');
const CookiePolicy = require('../models/cookiePolicy.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const formatSite = require('../utils/formatSite');
const normaliseSiteUrl = require('../utils/normaliseSiteUrl');

const DUPLICATE_MESSAGE = 'You have already added this website';

// The { user, domain } unique index catches two requests that race past the
// exists() check below; turn its error into the same friendly 409.
function rethrowDuplicate(err) {
  if (err && err.code === 11000) throw new ApiError(409, DUPLICATE_MESSAGE);
  throw err;
}

// GET /api/sites — the logged-in user's sites, oldest first.
const listSites = asyncHandler(async (req, res) => {
  const sites = await Site.find({ user: req.user._id }).sort('createdAt');
  res.status(200).json({ success: true, data: { sites: sites.map(formatSite) } });
});

// POST /api/sites — { url, name? }
// Only the Site is created here. Its categories and banner settings are
// filled with defaults the first time they're read, as before.
const createSite = asyncHandler(async (req, res) => {
  const { url, domain } = normaliseSiteUrl(req.body.url);

  if (await Site.exists({ user: req.user._id, domain })) {
    throw new ApiError(409, DUPLICATE_MESSAGE);
  }

  const site = await Site.create({
    user: req.user._id,
    url,
    domain,
    name: req.body.name || domain,
  }).catch(rethrowDuplicate);

  res.status(201).json({ success: true, data: { site: formatSite(site) } });
});

// GET /api/sites/:siteId — req.site is set (and ownership checked) by loadSite.
const getSite = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, data: { site: formatSite(req.site) } });
});

// PATCH /api/sites/:siteId — any of { name, url, status }.
const updateSite = asyncHandler(async (req, res) => {
  const { site } = req;
  const { name, url, status } = req.body;

  if (url !== undefined) {
    const normalised = normaliseSiteUrl(url);
    if (normalised.domain !== site.domain) {
      const taken = await Site.exists({ user: req.user._id, domain: normalised.domain, _id: { $ne: site._id } });
      if (taken) throw new ApiError(409, DUPLICATE_MESSAGE);
    }
    site.url = normalised.url;
    site.domain = normalised.domain;
  }
  if (name !== undefined) site.name = name;
  if (status !== undefined) site.status = status;

  await site.save().catch(rethrowDuplicate);

  res.status(200).json({ success: true, data: { site: formatSite(site) } });
});

// DELETE /api/sites/:siteId — the site and everything that belongs to it.
// Its snippet stops working: the public endpoint answers 404 for its id.
const deleteSite = asyncHandler(async (req, res) => {
  const siteId = req.site._id;

  await Promise.all([
    Cookie.deleteMany({ site: siteId }),
    Category.deleteMany({ site: siteId }),
    BannerSettings.deleteOne({ site: siteId }),
    ConsentLog.deleteMany({ site: siteId }),
    CookiePolicy.deleteOne({ site: siteId }),
  ]);
  await req.site.deleteOne();

  res.status(200).json({ success: true, message: 'Site deleted' });
});

module.exports = { listSites, createSite, getSite, updateSite, deleteSite };
