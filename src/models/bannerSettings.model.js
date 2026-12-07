const mongoose = require('mongoose');
const { LIGHT, THEMES } = require('../data/colorThemes');

// Allowed values, shared with the validator so the two can't drift apart.
const NOTICE_TYPES = ['box', 'banner', 'popup'];
// Which positions make sense for each notice type. The first one is the default.
const POSITIONS_BY_TYPE = {
  box: ['bottom-left', 'bottom-right'],
  banner: ['bottom', 'top'],
  popup: ['center'],
};
const PREFERENCE_CENTER_TYPES = ['center', 'sidebar', 'pushdown'];

const DEFAULT_LAYOUT = {
  noticeType: 'banner',
  position: 'bottom',
  preferenceCenter: 'center',
  categoriesOnFirstLayer: false,
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

// Builds { notice: { background: { type, match, default }, ... }, ... }
// from the LIGHT theme, so adding a colour there adds it here too.
const colorSections = Object.fromEntries(
  Object.entries(LIGHT).map(([section, colors]) => [
    section,
    Object.fromEntries(
      Object.entries(colors).map(([key, value]) => [
        key,
        { type: String, match: [HEX_COLOR, `${section}.${key} must be a #rrggbb colour`], default: value },
      ])
    ),
  ])
);

const DEFAULT_COLORS = { theme: 'light', ...LIGHT };

// One document per user: how their consent banner is laid out on the page.
const bannerSettingsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    layout: {
      noticeType: { type: String, enum: NOTICE_TYPES, default: DEFAULT_LAYOUT.noticeType },
      position: {
        type: String,
        enum: Object.values(POSITIONS_BY_TYPE).flat(),
        default: DEFAULT_LAYOUT.position,
      },
      preferenceCenter: {
        type: String,
        enum: PREFERENCE_CENTER_TYPES,
        default: DEFAULT_LAYOUT.preferenceCenter,
      },
      categoriesOnFirstLayer: { type: Boolean, default: DEFAULT_LAYOUT.categoriesOnFirstLayer },
    },
    colors: {
      theme: { type: String, enum: THEMES, default: DEFAULT_COLORS.theme },
      ...colorSections,
    },
  },
  { timestamps: true }
);

const BannerSettings = mongoose.model('BannerSettings', bannerSettingsSchema);

// Returns the user's layout and colours as plain objects, falling back to
// the defaults for anything they've never published (no document is
// created just for reading).
async function getSettingsForUser(userId) {
  const settings = (await BannerSettings.findOne({ user: userId }).lean()) || {};
  const savedColors = settings.colors || {};

  const colors = { theme: savedColors.theme || DEFAULT_COLORS.theme };
  Object.keys(LIGHT).forEach((section) => {
    colors[section] = { ...LIGHT[section], ...savedColors[section] };
  });

  return { layout: { ...DEFAULT_LAYOUT, ...settings.layout }, colors };
}

module.exports = BannerSettings;
module.exports.getSettingsForUser = getSettingsForUser;
module.exports.HEX_COLOR = HEX_COLOR;
module.exports.DEFAULT_COLORS = DEFAULT_COLORS;
module.exports.NOTICE_TYPES = NOTICE_TYPES;
module.exports.POSITIONS_BY_TYPE = POSITIONS_BY_TYPE;
module.exports.PREFERENCE_CENTER_TYPES = PREFERENCE_CENTER_TYPES;
module.exports.DEFAULT_LAYOUT = DEFAULT_LAYOUT;
