const BannerSettings = require('../models/bannerSettings.model');
const asyncHandler = require('../utils/asyncHandler');
const { LIGHT } = require('../data/colorThemes');

const { getSettingsForUser } = BannerSettings;

const UPSERT = { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true };

// GET /api/banner-settings — layout and colours together, for the dashboard.
const getSettings = asyncHandler(async (req, res) => {
  const settings = await getSettingsForUser(req.user._id);
  res.status(200).json({ success: true, data: settings });
});

// GET /api/banner-settings/layout
const getLayout = asyncHandler(async (req, res) => {
  const { layout } = await getSettingsForUser(req.user._id);
  res.status(200).json({ success: true, data: { layout } });
});

// PUT /api/banner-settings/layout — "Publish changes" in the Layout tab.
const updateLayout = asyncHandler(async (req, res) => {
  const { noticeType, position, preferenceCenter, categoriesOnFirstLayer } = req.body;

  const settings = await BannerSettings.findOneAndUpdate(
    { user: req.user._id },
    { layout: { noticeType, position, preferenceCenter, categoriesOnFirstLayer } },
    UPSERT
  );

  res.status(200).json({ success: true, data: { layout: settings.layout } });
});

// PUT /api/banner-settings/colors — "Publish changes" in the Colours tab.
const updateColors = asyncHandler(async (req, res) => {
  // Copy only the known keys, so stray fields in the body are never stored.
  const colors = { theme: req.body.theme };
  Object.entries(LIGHT).forEach(([section, keys]) => {
    colors[section] = {};
    Object.keys(keys).forEach((key) => {
      colors[section][key] = req.body[section][key].toLowerCase();
    });
  });

  await BannerSettings.findOneAndUpdate({ user: req.user._id }, { colors }, UPSERT);

  const saved = await getSettingsForUser(req.user._id);
  res.status(200).json({ success: true, data: { colors: saved.colors } });
});

module.exports = { getSettings, getLayout, updateLayout, updateColors };
