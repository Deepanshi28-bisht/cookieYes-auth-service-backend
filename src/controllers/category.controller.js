const Category = require('../models/category.model');
const Cookie = require('../models/cookie.model');
const CookiePolicy = require('../models/cookiePolicy.model');
const { formatPolicy } = require('../models/cookiePolicy.model');
const { getSettingsForSite } = require('../models/bannerSettings.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const findPublicSite = require('../utils/findPublicSite');
const defaultCategories = require('../data/defaultCategories');
const { timeZonesForCountries } = require('../data/countryTimeZones');
const { LANGUAGE_NAMES } = require('../data/languages');

// A site's categories, seeding the defaults the first time anyone asks
// (the dashboard or the banner, whichever comes first).
async function findOrSeedCategories(siteId, { lean = false } = {}) {
  const query = Category.find({ site: siteId }).sort('order');
  let categories = lean ? await query.select('key label description translations order').lean() : await query;

  if (categories.length === 0) {
    const seeded = defaultCategories.map((category) => ({ ...category, site: siteId }));
    try {
      categories = await Category.insertMany(seeded);
    } catch (err) {
      // The dashboard and the banner can both seed at the same moment; the
      // { site, key } unique index lets only one win. Read what it wrote.
      if (err.code !== 11000) throw err;
      categories = await Category.find({ site: siteId }).sort('order');
      // Nothing there either: the duplicate wasn't another request seeding this
      // site but a stale index (e.g. an old user_1_key_1). Fail loudly instead of
      // returning an empty list.
      if (categories.length === 0) throw err;
    }
    if (lean) categories = categories.map((category) => category.toObject());
  }

  return categories;
}

// GET /api/sites/:siteId/categories
const getCategories = asyncHandler(async (req, res) => {
  const categories = await findOrSeedCategories(req.site._id);
  res.status(200).json({ success: true, data: { categories } });
});

// POST /api/sites/:siteId/categories/:id
// Body: { name, description, translations?: { fr: { label, description } } }.
// name/description are the default language; translations are optional and
// only the languages sent are changed.
const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name: label, description, translations = {} } = req.body;

  const update = { label, description };
  const codes = Object.keys(translations);
  if (codes.length) {
    const { languages } = await getSettingsForSite(req.site._id);
    codes.forEach((code) => {
      if (code === languages.default) {
        throw new ApiError(400, `${LANGUAGE_NAMES[code]} is the default language: use name and description`);
      }
      if (!languages.enabled.includes(code)) {
        throw new ApiError(400, `Add ${LANGUAGE_NAMES[code]} to the banner's languages before translating it`);
      }
      // Dotted paths, so the other languages' translations are left alone.
      update[`translations.${code}.label`] = translations[code].label || '';
      update[`translations.${code}.description`] = translations[code].description || '';
    });
  }

  const category = await Category.findOneAndUpdate(
    { _id: id, site: req.site._id }, // ownership check baked into the query
    update,
    { new: true, runValidators: true }
  );

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  res.status(200).json({ success: true, data: { category } });
});

// A copy of `value` without blank text: '' strings, and objects left empty
// once those are gone, are dropped (undefined when nothing is left). The
// banner lays a translation over the default language's text, so a field
// that isn't sent simply shows the default — never a blank button.
function withoutBlanks(value) {
  if (typeof value === 'string') return value.trim() ? value : undefined;
  if (!value || typeof value !== 'object') return undefined;
  const kept = {};
  Object.entries(value).forEach(([key, inner]) => {
    const cleaned = withoutBlanks(inner);
    if (cleaned !== undefined) kept[key] = cleaned;
  });
  return Object.keys(kept).length ? kept : undefined;
}

// { fr: {...}, de: {...} } for the languages the banner may show, other than
// the default (whose text is the main fields). Disabled languages, and
// languages with nothing written, are left out.
function publicTranslations(saved, codes) {
  const result = {};
  codes.forEach((code) => {
    const cleaned = withoutBlanks(saved && saved[code]);
    if (cleaned) result[code] = cleaned;
  });
  return result;
}

// GET /api/public/categories/:publicId — no auth. Called by the banner
// script embedded on a third-party site, so it only ever returns the
// non-sensitive copy a visitor is allowed to see (each category with its
// cookies, for the preference centre's cookie list), plus the published
// layout, colours, content (banner text) and general settings.
const getPublicCategories = asyncHandler(async (req, res) => {
  const site = await findPublicSite(req);

  const categories = await findOrSeedCategories(site._id, { lean: true });
  const { layout, colors, content, languages, translations, general } = await getSettingsForSite(site._id);
  // Only enabled languages reach the live banner, so removing one in the
  // dashboard takes it off the banner (its text stays saved for re-adding).
  const otherLanguages = languages.enabled.filter((code) => code !== languages.default);

  const cookies = await Cookie.find({ site: site._id })
    .sort('createdAt')
    .select('category cookieId domain duration scriptUrlPattern description -_id')
    .lean();

  // The details the owner saved on the Cookie Policy tab ('' until saved).
  // All of it is printed on the published policy page, so none is private.
  const cookiePolicy = await CookiePolicy.findOne({ site: site._id }).lean();

  // Only what the banner needs leaves the server — no database ids. The
  // cookie's domain and script URL pattern are there so banner.js can block
  // matching scripts until consent and delete the cookies on reject.
  const publicCategories = categories.map(({ _id, key, label, description, translations: categoryTranslations, order }) => ({
    key,
    label,
    description,
    translations: publicTranslations(categoryTranslations, otherLanguages),
    order,
    cookies: cookies
      .filter((cookie) => String(cookie.category) === String(_id))
      .map(({ cookieId, domain, duration, scriptUrlPattern, description: cookieDescription }) => ({
        cookieId,
        domain,
        duration,
        scriptUrlPattern: scriptUrlPattern || '',
        description: cookieDescription,
      })),
  }));

  // The banner matches the visitor's time zone against this list, so it
  // doesn't need to ship the whole country table itself.
  const publicGeneral = {
    ...general,
    geoTimeZones: general.geoTarget === 'countries' ? timeZonesForCountries(general.geoCountries) : [],
  };

  res.status(200).json({
    success: true,
    data: {
      categories: publicCategories,
      layout,
      colors,
      content,
      // `content` is in languages.default; `translations` holds the other
      // enabled languages, with only the fields that have been written.
      languages,
      translations: publicTranslations(translations, otherLanguages),
      general: publicGeneral,
      cookiePolicy: formatPolicy(cookiePolicy),
    },
  });
});

module.exports = { getCategories, updateCategory, getPublicCategories, findOrSeedCategories };
