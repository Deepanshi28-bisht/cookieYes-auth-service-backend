const { body, param } = require('express-validator');
const {
  NOTICE_TYPES,
  POSITIONS_BY_TYPE,
  PREFERENCE_CENTER_TYPES,
  HEX_COLOR,
} = require('../models/bannerSettings.model');
const { LIGHT, THEMES } = require('../data/colorThemes');
const {
  CONTENT_FIELDS,
  TRANSLATABLE_FIELDS,
  CONSENT_TEMPLATES,
  GEO_TARGETS,
  MIN_EXPIRY_DAYS,
  MAX_EXPIRY_DAYS,
} = require('../data/bannerContent');
const { COUNTRY_CODES } = require('../data/countryTimeZones');
const { LANGUAGE_CODES } = require('../data/languages');

const UNKNOWN_LANGUAGE = `Unknown language code. Use one of: ${LANGUAGE_CODES.join(', ')}`;

// Absolute http(s) URLs only — the banner puts this in an href, so
// javascript: and friends must never get through.
const HTTP_URL = /^https?:\/\/[^\s<>"']+$/i;

const updateLayoutValidator = [
  body('noticeType')
    .isIn(NOTICE_TYPES)
    .withMessage(`Notice type must be one of: ${NOTICE_TYPES.join(', ')}`),
  body('position').custom((position, { req }) => {
    const allowed = POSITIONS_BY_TYPE[req.body.noticeType] || [];
    if (!allowed.includes(position)) {
      throw new Error(`Position for a ${req.body.noticeType} must be one of: ${allowed.join(', ')}`);
    }
    return true;
  }),
  body('preferenceCenter')
    .isIn(PREFERENCE_CENTER_TYPES)
    .withMessage(`Preference centre must be one of: ${PREFERENCE_CENTER_TYPES.join(', ')}`),
  body('categoriesOnFirstLayer')
    .isBoolean({ strict: true })
    .withMessage('categoriesOnFirstLayer must be true or false'),
];

// Every section and key of the LIGHT theme must be present as #rrggbb.
const updateColorsValidator = [
  body('theme').isIn(THEMES).withMessage(`Theme must be one of: ${THEMES.join(', ')}`),
  ...Object.entries(LIGHT).flatMap(([section, colors]) =>
    Object.keys(colors).map((key) =>
      body(`${section}.${key}`)
        .matches(HEX_COLOR)
        .withMessage(`${section}.${key} must be a colour like #1863dc`)
    )
  ),
];

function contentRule(path, field) {
  const rule = body(path);
  switch (field.kind) {
    case 'bool':
      return rule.isBoolean({ strict: true }).withMessage(`${field.label} must be on or off`);
    case 'enum':
      return rule.isIn(field.values).withMessage(`${field.label} must be one of: ${field.values.join(', ')}`);
    case 'url':
      return rule
        .isString()
        .withMessage(`${field.label} must be text`)
        .bail()
        .trim()
        .custom((value) => value === '' || (value.length <= 2000 && HTTP_URL.test(value)))
        .withMessage(`${field.label} must be a full link starting with http:// or https://`);
    default:
      return rule
        .isString()
        .withMessage(`${field.label} must be text`)
        .bail()
        .trim()
        .notEmpty()
        .withMessage(`${field.label} can't be empty`)
        .bail()
        .isLength({ max: field.max })
        .withMessage(`${field.label} must be at most ${field.max} characters`);
  }
}

// Every section and field of CONTENT_FIELDS must be present.
const updateContentValidator = [
  ...Object.entries(CONTENT_FIELDS).flatMap(([section, fields]) =>
    Object.entries(fields).map(([key, field]) => contentRule(`${section}.${key}`, field))
  ),
  // A GDPR notice with no buttons and no close [X] could never be dismissed.
  body('notice').custom((notice) => {
    if (!notice.acceptEnabled && !notice.rejectEnabled && !notice.customiseEnabled && !notice.closeButton) {
      throw new Error('Keep at least one cookie notice button (or the close [X] button) enabled');
    }
    return true;
  }),
];

const updateGeneralValidator = [
  body('consentTemplate')
    .isIn(CONSENT_TEMPLATES)
    .withMessage(`Consent template must be one of: ${CONSENT_TEMPLATES.join(', ')}`),
  body('geoTarget')
    .isIn(GEO_TARGETS)
    .withMessage(`Geo-target must be one of: ${GEO_TARGETS.join(', ')}`),
  body('geoCountries')
    .isArray({ max: COUNTRY_CODES.length })
    .withMessage('geoCountries must be a list of country codes')
    .bail()
    .custom((codes, { req }) => {
      if (req.body.geoTarget === 'countries' && codes.length === 0) {
        throw new Error('Select at least one country for the geo-targeted banner');
      }
      return true;
    }),
  body('geoCountries.*').isIn(COUNTRY_CODES).withMessage('Unknown country code'),
  body('showBanner').isBoolean({ strict: true }).withMessage('showBanner must be true or false'),
  body('consentExpiryDays')
    .isInt({ min: MIN_EXPIRY_DAYS, max: MAX_EXPIRY_DAYS })
    .withMessage(`Consent expiry must be a whole number of days between ${MIN_EXPIRY_DAYS} and ${MAX_EXPIRY_DAYS}`)
    .toInt(),
  body('reloadOnConsent').isBoolean({ strict: true }).withMessage('reloadOnConsent must be true or false'),
  // Optional so a dashboard that doesn't send it yet (an older open tab) can
  // still save the General tab. When it is sent, it must be a real boolean.
  body('googleConsentMode')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('googleConsentMode must be true or false'),
  // Optional for the same reason, until every open dashboard sends it.
  body('respectGpc')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('respectGpc must be true or false'),
];

// PUT /languages — { default: 'en', enabled: ['en', 'fr'] }
const updateLanguagesValidator = [
  body('default').isIn(LANGUAGE_CODES).withMessage(UNKNOWN_LANGUAGE),
  body('enabled')
    .isArray({ min: 1, max: LANGUAGE_CODES.length })
    .withMessage('enabled must be a list of language codes')
    .bail()
    .custom((codes, { req }) => {
      const unknown = codes.find((code) => !LANGUAGE_CODES.includes(code));
      if (unknown !== undefined) throw new Error(`Unknown language code "${unknown}". Use one of: ${LANGUAGE_CODES.join(', ')}`);
      if (new Set(codes).size !== codes.length) throw new Error('Each language can only be added once');
      if (!codes.includes(req.body.default)) throw new Error('The default language must be one of the enabled languages');
      return true;
    }),
];

// PUT /content/:lang — one language's text. Every field is optional and may
// be empty: an empty field shows the default language's text on the banner.
// Only text fields are read; switches, the revisit position and the policy
// URL are shared and can only be changed through PUT /content.
const updateTranslationValidator = [
  param('lang').isIn(LANGUAGE_CODES).withMessage(UNKNOWN_LANGUAGE),
  ...Object.keys(TRANSLATABLE_FIELDS).map((section) =>
    body(section).optional().isObject().withMessage(`${section} must be an object`)
  ),
  ...Object.entries(TRANSLATABLE_FIELDS).flatMap(([section, fields]) =>
    Object.entries(fields).map(([key, field]) =>
      body(`${section}.${key}`)
        .optional({ values: 'null' })
        .isString()
        .withMessage(`${field.label} must be text`)
        .bail()
        .trim()
        .isLength({ max: field.max })
        .withMessage(`${field.label} must be at most ${field.max} characters`)
    )
  ),
];

module.exports = {
  updateLanguagesValidator,
  updateTranslationValidator,
  updateLayoutValidator,
  updateColorsValidator,
  updateContentValidator,
  updateGeneralValidator,
};
