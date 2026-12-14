const mongoose = require('mongoose');
const { LIGHT, THEMES } = require('../data/colorThemes');
const {
  CONTENT_FIELDS,
  DEFAULT_CONTENT,
  CONSENT_TEMPLATES,
  GEO_TARGETS,
  DEFAULT_GENERAL,
  MIN_EXPIRY_DAYS,
  MAX_EXPIRY_DAYS,
} = require('../data/bannerContent');
const { COUNTRY_CODES } = require('../data/countryTimeZones');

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

// Same idea for the Content tab: one schema path per field in CONTENT_FIELDS.
function contentPath(field) {
  switch (field.kind) {
    case 'bool':
      return { type: Boolean, default: field.default };
    case 'enum':
      return { type: String, enum: field.values, default: field.default };
    case 'url':
      return { type: String, trim: true, maxlength: 2000, default: field.default };
    default:
      return { type: String, trim: true, maxlength: field.max, default: field.default };
  }
}

const contentSections = Object.fromEntries(
  Object.entries(CONTENT_FIELDS).map(([section, fields]) => [
    section,
    Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, contentPath(field)])),
  ])
);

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
    content: contentSections,
    general: {
      consentTemplate: { type: String, enum: CONSENT_TEMPLATES, default: DEFAULT_GENERAL.consentTemplate },
      geoTarget: { type: String, enum: GEO_TARGETS, default: DEFAULT_GENERAL.geoTarget },
      geoCountries: { type: [{ type: String, enum: COUNTRY_CODES }], default: undefined },
      showBanner: { type: Boolean, default: DEFAULT_GENERAL.showBanner },
      consentExpiryDays: {
        type: Number,
        min: MIN_EXPIRY_DAYS,
        max: MAX_EXPIRY_DAYS,
        default: DEFAULT_GENERAL.consentExpiryDays,
      },
      reloadOnConsent: { type: Boolean, default: DEFAULT_GENERAL.reloadOnConsent },
    },
  },
  { timestamps: true }
);

const BannerSettings = mongoose.model('BannerSettings', bannerSettingsSchema);

// Returns the user's layout, colours, content and general settings as plain objects, falling back to
// the defaults for anything they've never published (no document is
// created just for reading).
async function getSettingsForUser(userId) {
  const settings = (await BannerSettings.findOne({ user: userId }).lean()) || {};
  const savedColors = settings.colors || {};

  const colors = { theme: savedColors.theme || DEFAULT_COLORS.theme };
  Object.keys(LIGHT).forEach((section) => {
    colors[section] = { ...LIGHT[section], ...savedColors[section] };
  });

  const savedContent = settings.content || {};
  const content = {};
  Object.keys(DEFAULT_CONTENT).forEach((section) => {
    content[section] = { ...DEFAULT_CONTENT[section], ...savedContent[section] };
  });

  return {
    layout: { ...DEFAULT_LAYOUT, ...settings.layout },
    colors,
    content,
    general: {
      ...DEFAULT_GENERAL,
      ...settings.general,
      geoCountries: (settings.general && settings.general.geoCountries) || [],
    },
  };
}

module.exports = BannerSettings;
module.exports.getSettingsForUser = getSettingsForUser;
module.exports.HEX_COLOR = HEX_COLOR;
module.exports.DEFAULT_COLORS = DEFAULT_COLORS;
module.exports.NOTICE_TYPES = NOTICE_TYPES;
module.exports.POSITIONS_BY_TYPE = POSITIONS_BY_TYPE;
module.exports.PREFERENCE_CENTER_TYPES = PREFERENCE_CENTER_TYPES;
module.exports.DEFAULT_LAYOUT = DEFAULT_LAYOUT;
