const BannerSettings = require('../models/bannerSettings.model');
const asyncHandler = require('../utils/asyncHandler');
const { LIGHT } = require('../data/colorThemes');
const { CONTENT_FIELDS } = require('../data/bannerContent');

const { getSettingsForSite } = BannerSettings;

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

  await BannerSettings.findOneAndUpdate(
    { site: req.site._id },
    { general: { consentTemplate, geoTarget, geoCountries, showBanner, consentExpiryDays, reloadOnConsent } },
    UPSERT
  );

  const saved = await getSettingsForSite(req.site._id);
  res.status(200).json({ success: true, data: { general: saved.general } });
});

module.exports = { getSettings, getLayout, updateLayout, updateColors, updateContent, updateGeneral };
