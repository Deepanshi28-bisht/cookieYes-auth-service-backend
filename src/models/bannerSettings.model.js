const mongoose = require('mongoose');
const { LIGHT, THEMES } = require('../data/colorThemes');
const {
  CONTENT_FIELDS,
  TRANSLATABLE_FIELDS,
  DEFAULT_CONTENT,
  CONSENT_TEMPLATES,
  GEO_TARGETS,
  DEFAULT_GENERAL,
  MIN_EXPIRY_DAYS,
  MAX_EXPIRY_DAYS,
} = require('../data/bannerContent');
const { COUNTRY_CODES } = require('../data/countryTimeZones');
const { LANGUAGE_CODES, DEFAULT_LANGUAGES } = require('../data/languages');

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

// One language's copy of the banner text: only the translatable (text)
// fields, all optional. An empty or missing field falls back to the default
// language's text in `content`, so a half-finished translation never shows a
// blank button. No defaults here, so nothing is stored until it's written.
const translationSections = Object.fromEntries(
  Object.entries(TRANSLATABLE_FIELDS).map(([section, fields]) => [
    section,
    Object.fromEntries(
      Object.entries(fields).map(([key, field]) => [key, { type: String, trim: true, maxlength: field.max }])
    ),
  ])
);

// translations.fr, translations.de, … — one fixed path per known language,
// so an unknown code can never be stored.
const translationsSchema = Object.fromEntries(LANGUAGE_CODES.map((code) => [code, translationSections]));

// One document per site: how that site's consent banner is laid out on the page.
const bannerSettingsSchema = new mongoose.Schema(
  {
    site: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Site',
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
    // `content` is the banner text in the DEFAULT language (languages.default).
    // Sites from before languages existed keep working unchanged: their
    // content is English and English is their only language.
    content: contentSections,
    languages: {
      default: { type: String, enum: LANGUAGE_CODES },
      enabled: { type: [{ type: String, enum: LANGUAGE_CODES }], default: undefined },
    },
    // The other languages' text, keyed by language code.
    translations: translationsSchema,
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
      googleConsentMode: { type: Boolean, default: DEFAULT_GENERAL.googleConsentMode },
      respectGpc: { type: Boolean, default: DEFAULT_GENERAL.respectGpc },
    },
  },
  { timestamps: true }
);

const BannerSettings = mongoose.model('BannerSettings', bannerSettingsSchema);

// { default, enabled } with unknown codes dropped and the default always
// enabled, listed first. No saved value (every site from before languages
// existed) means English only.
function normaliseLanguages(saved) {
  const defaultCode = LANGUAGE_CODES.includes(saved && saved.default) ? saved.default : DEFAULT_LANGUAGES.default;
  const enabled = ((saved && saved.enabled) || []).filter((code) => LANGUAGE_CODES.includes(code));
  return {
    default: defaultCode,
    enabled: [defaultCode, ...LANGUAGE_CODES.filter((code) => code !== defaultCode && enabled.includes(code))],
  };
}

// A translation with every text field present ('' when not written yet).
function emptyTranslation(saved = {}) {
  return Object.fromEntries(
    Object.entries(TRANSLATABLE_FIELDS).map(([section, fields]) => [
      section,
      Object.fromEntries(Object.keys(fields).map((key) => [key, (saved[section] && saved[section][key]) || ''])),
    ])
  );
}

// Returns the site's layout, colours, content and general settings as plain objects, falling back to
// the defaults for anything never published (no document is
// created just for reading).
async function getSettingsForSite(siteId) {
  const settings = (await BannerSettings.findOne({ site: siteId }).lean()) || {};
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

  const languages = normaliseLanguages(settings.languages);

  // Every language except the default gets a full set of text fields, ''
  // where nothing has been written, so the dashboard always gets the same shape.
  // Includes disabled languages, so re-adding one brings its text back.
  const savedTranslations = settings.translations || {};
  const translations = {};
  LANGUAGE_CODES.filter((code) => code !== languages.default).forEach((code) => {
    translations[code] = emptyTranslation(savedTranslations[code]);
  });

  return {
    layout: { ...DEFAULT_LAYOUT, ...settings.layout },
    colors,
    content,
    languages,
    translations,
    general: {
      ...DEFAULT_GENERAL,
      ...settings.general,
      geoCountries: (settings.general && settings.general.geoCountries) || [],
    },
  };
}

module.exports = BannerSettings;
module.exports.getSettingsForSite = getSettingsForSite;
module.exports.normaliseLanguages = normaliseLanguages;
module.exports.emptyTranslation = emptyTranslation;
module.exports.HEX_COLOR = HEX_COLOR;
module.exports.DEFAULT_COLORS = DEFAULT_COLORS;
module.exports.NOTICE_TYPES = NOTICE_TYPES;
module.exports.POSITIONS_BY_TYPE = POSITIONS_BY_TYPE;
module.exports.PREFERENCE_CENTER_TYPES = PREFERENCE_CENTER_TYPES;
module.exports.DEFAULT_LAYOUT = DEFAULT_LAYOUT;
