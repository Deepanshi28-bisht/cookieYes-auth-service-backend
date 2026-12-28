const CookiePolicy = require('../models/cookiePolicy.model');
const { formatPolicy } = require('../models/cookiePolicy.model');
const Cookie = require('../models/cookie.model');
const { getSettingsForSite } = require('../models/bannerSettings.model');
const asyncHandler = require('../utils/asyncHandler');
const findPublicSite = require('../utils/findPublicSite');
const { findOrSeedCategories } = require('./category.controller');

// GET /api/sites/:siteId/cookie-policy — empty fields until the owner saves
// (no document is created just for reading).
const getCookiePolicy = asyncHandler(async (req, res) => {
  const policy = await CookiePolicy.findOne({ site: req.site._id }).lean();
  res.status(200).json({ success: true, data: { policy: formatPolicy(policy) } });
});

// PUT /api/sites/:siteId/cookie-policy — "Save" on the Cookie Policy tab.
const updateCookiePolicy = asyncHandler(async (req, res) => {
  const { companyName, contactEmail, effectiveDate } = req.body;
  const policy = await CookiePolicy.findOneAndUpdate(
    { site: req.site._id },
    { companyName, contactEmail, effectiveDate },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.status(200).json({ success: true, data: { policy: formatPolicy(policy) } });
});

// GET /api/public/cookie-policy/:publicId?lang=fr — no login. Everything a
// cookie policy page on the owner's website needs: the details saved on the
// Cookie Policy tab, and each category with its cookies. Same site rules as
// the banner's endpoints (404 unknown/paused, 403 wrong website in production).
// ?lang= picks category names in one of the site's enabled languages; any
// other value, or none, gives the default language.
const getPublicCookiePolicy = asyncHandler(async (req, res) => {
  const site = await findPublicSite(req, '_id domain name');

  const [policy, categories, cookies, { languages }] = await Promise.all([
    CookiePolicy.findOne({ site: site._id }).lean(),
    findOrSeedCategories(site._id, { lean: true }),
    Cookie.find({ site: site._id }).sort('createdAt').select('category cookieId domain duration description').lean(),
    getSettingsForSite(site._id),
  ]);

  const requested = String(req.query.lang || '').toLowerCase();
  const language = languages.enabled.includes(requested) ? requested : languages.default;

  // No database ids and no script patterns: only what the page prints.
  const publicCategories = categories.map(({ _id, key, label, description, translations, order }) => {
    const translation = (language !== languages.default && translations && translations[language]) || {};
    return {
      key,
      label: translation.label || label,
      description: translation.description || description,
      order,
      cookies: cookies
        .filter((cookie) => String(cookie.category) === String(_id))
        .map(({ cookieId, domain, duration, description: cookieDescription }) => ({
          cookieId,
          domain,
          duration,
          description: cookieDescription,
        })),
    };
  });

  res.status(200).json({
    success: true,
    data: {
      siteName: site.name,
      policy: formatPolicy(policy),
      language,
      categories: publicCategories,
    },
  });
});

module.exports = { getCookiePolicy, updateCookiePolicy, getPublicCookiePolicy };
