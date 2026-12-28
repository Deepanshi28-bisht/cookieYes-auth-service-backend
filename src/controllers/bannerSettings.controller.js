const BannerSettings = require('../models/bannerSettings.model');
const Category = require('../models/category.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { LIGHT } = require('../data/colorThemes');
const { CONTENT_FIELDS, TRANSLATABLE_FIELDS, DEFAULT_CONTENT } = require('../data/bannerContent');
const { LANGUAGE_NAMES, STARTER_CONTENT, STARTER_CATEGORIES } = require('../data/languages');
const defaultCategories = require('../data/defaultCategories');

const { getSettingsForSite, normaliseLanguages } = BannerSettings;

const UPSERT = { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true };

// GET /api/sites/:siteId/banner-settings — layout, colours, content and general together, for the dashboard.
const getSettings = asyncHandler(async (req, res) => {
  const settings = await getSettingsForSite(req.site._id);
  res.status(200).json({ success: true, data: settings });
});

// GET /api/sites/:siteId/banner-settings/layout
const getLayout = asyncHandler(async (req, res) => {
  const { layout } = await getSettingsForSite(req.site._id);
  res.status(200).json({ success: true, data: { layout } });
});

// PUT /api/sites/:siteId/banner-settings/layout — "Publish changes" in the Layout tab.
const updateLayout = asyncHandler(async (req, res) => {
  const { noticeType, position, preferenceCenter, categoriesOnFirstLayer } = req.body;

  const settings = await BannerSettings.findOneAndUpdate(
    { site: req.site._id },
    { layout: { noticeType, position, preferenceCenter, categoriesOnFirstLayer } },
    UPSERT
  );

  res.status(200).json({ success: true, data: { layout: settings.layout } });
});

// PUT /api/sites/:siteId/banner-settings/colors — "Publish changes" in the Colours tab.
const updateColors = asyncHandler(async (req, res) => {
  // Copy only the known keys, so stray fields in the body are never stored.
  const colors = { theme: req.body.theme };
  Object.entries(LIGHT).forEach(([section, keys]) => {
    colors[section] = {};
    Object.keys(keys).forEach((key) => {
      colors[section][key] = req.body[section][key].toLowerCase();
    });
  });

  await BannerSettings.findOneAndUpdate({ site: req.site._id }, { colors }, UPSERT);

  const saved = await getSettingsForSite(req.site._id);
  res.status(200).json({ success: true, data: { colors: saved.colors } });
});

// PUT /api/sites/:siteId/banner-settings/content — "Publish changes" in the Content tab.
const updateContent = asyncHandler(async (req, res) => {
  // Copy only the known fields (already trimmed by the validator).
  const content = {};
  Object.entries(CONTENT_FIELDS).forEach(([section, fields]) => {
    content[section] = {};
    Object.keys(fields).forEach((key) => {
      content[section][key] = req.body[section][key];
    });
  });

  await BannerSettings.findOneAndUpdate({ site: req.site._id }, { content }, UPSERT);

  const saved = await getSettingsForSite(req.site._id);
  res.status(200).json({ success: true, data: { content: saved.content } });
});

// PUT /api/sites/:siteId/banner-settings/general — "Publish changes" in the General tab.
const updateGeneral = asyncHandler(async (req, res) => {
  const { consentTemplate, geoTarget, showBanner, consentExpiryDays, reloadOnConsent } = req.body;
  // Kept even when geoTarget isn't 'countries', so switching back restores the list.
  const geoCountries = [...new Set(req.body.geoCountries)];

  const general = { consentTemplate, geoTarget, geoCountries, showBanner, consentExpiryDays, reloadOnConsent };

  // The validator lets these switches be left out (a dashboard tab opened
  // before they existed). This update replaces the whole `general` object,
  // so keep the saved value then instead of quietly resetting it.
  const OPTIONAL_SWITCHES = ['googleConsentMode', 'respectGpc'];
  const missing = OPTIONAL_SWITCHES.filter((key) => typeof req.body[key] !== 'boolean');
  const current = missing.length ? await getSettingsForSite(req.site._id) : null;
  OPTIONAL_SWITCHES.forEach((key) => {
    general[key] = typeof req.body[key] === 'boolean' ? req.body[key] : current.general[key];
  });

  await BannerSettings.findOneAndUpdate({ site: req.site._id }, { general }, UPSERT);

  const saved = await getSettingsForSite(req.site._id);
  res.status(200).json({ success: true, data: { general: saved.general } });
});

// True when no text field of a translation has been written yet.
function isBlankTranslation(translation) {
  return Object.values(translation).every((section) => Object.values(section).every((value) => !value));
}

// Starter text for a newly added language: our translation of each field
// whose default-language text is still our original English default. A field
// the owner has rewritten stays empty (so the banner shows their own text)
// rather than getting a translation of words they no longer use.
function starterTranslation(lang, content) {
  const starter = STARTER_CONTENT[lang];
  if (!starter) return null;
  const translation = {};
  Object.entries(TRANSLATABLE_FIELDS).forEach(([section, fields]) => {
    translation[section] = {};
    Object.keys(fields).forEach((key) => {
      const untouched = content[section][key] === DEFAULT_CONTENT[section][key];
      translation[section][key] = untouched ? (starter[section] && starter[section][key]) || '' : '';
    });
  });
  return translation;
}

// Same for the site's categories: a starter name / description for each
// default category the owner hasn't renamed or reworded, and hasn't
// translated into this language already.
async function seedCategoryTranslations(siteId, lang) {
  const starter = STARTER_CATEGORIES[lang];
  if (!starter) return;
  const categories = await Category.find({ site: siteId }).select('key label description translations').lean();
  const updates = [];
  categories.forEach((category) => {
    const original = defaultCategories.find((c) => c.key === category.key);
    const text = starter[category.key];
    const existing = (category.translations && category.translations[lang]) || {};
    if (!original || !text || existing.label || existing.description) return;
    const set = {};
    if (category.label === original.label) set[`translations.${lang}.label`] = text.label;
    if (category.description === original.description) set[`translations.${lang}.description`] = text.description;
    if (Object.keys(set).length) updates.push({ updateOne: { filter: { _id: category._id }, update: { $set: set } } });
  });
  if (updates.length) await Category.bulkWrite(updates);
}

// PUT /api/sites/:siteId/banner-settings/languages — the Content tab's
// "Languages" card: { default: 'en', enabled: ['en', 'fr'] }.
// Saved straight away (not part of the Content tab's draft). A removed
// language disappears from the live banner, but its text is kept, so adding
// it back later brings the translation back with it.
const updateLanguages = asyncHandler(async (req, res) => {
  const languages = normaliseLanguages({ default: req.body.default, enabled: req.body.enabled });
  const current = await getSettingsForSite(req.site._id);

  const update = { languages };
  const added = languages.enabled.filter((code) => !current.languages.enabled.includes(code));
  for (const lang of added) {
    if (lang === languages.default) continue; // its text is `content`
    // Only a language that has never had any text gets starter text; one
    // that was removed and is now back keeps what the owner wrote.
    if (current.translations[lang] && isBlankTranslation(current.translations[lang])) {
      const starter = starterTranslation(lang, current.content);
      if (starter) update[`translations.${lang}`] = starter;
    }
    await seedCategoryTranslations(req.site._id, lang);
  }

  await BannerSettings.findOneAndUpdate({ site: req.site._id }, update, UPSERT);

  const saved = await getSettingsForSite(req.site._id);
  res.status(200).json({ success: true, data: { languages: saved.languages, translations: saved.translations } });
});

// PUT /api/sites/:siteId/banner-settings/content/:lang — "Publish changes" in
// the Content tab while a language other than the default is selected.
const updateTranslation = asyncHandler(async (req, res) => {
  const { lang } = req.params;
  const { languages } = await getSettingsForSite(req.site._id);

  if (lang === languages.default) {
    throw new ApiError(400, `${LANGUAGE_NAMES[lang]} is the default language: publish its text with PUT /content`);
  }
  if (!languages.enabled.includes(lang)) {
    throw new ApiError(400, `Add ${LANGUAGE_NAMES[lang]} to the banner's languages before translating it`);
  }

  // Copy only the text fields (already trimmed by the validator); anything
  // left out is stored as '' and falls back to the default language.
  const translation = {};
  Object.entries(TRANSLATABLE_FIELDS).forEach(([section, fields]) => {
    translation[section] = {};
    Object.keys(fields).forEach((key) => {
      const value = req.body[section] && req.body[section][key];
      translation[section][key] = typeof value === 'string' ? value : '';
    });
  });

  await BannerSettings.findOneAndUpdate({ site: req.site._id }, { [`translations.${lang}`]: translation }, UPSERT);

  const saved = await getSettingsForSite(req.site._id);
  res.status(200).json({ success: true, data: { lang, translation: saved.translations[lang] } });
});

module.exports = {
  getSettings,
  getLayout,
  updateLayout,
  updateColors,
  updateContent,
  updateLanguages,
  updateTranslation,
  updateGeneral,
};
