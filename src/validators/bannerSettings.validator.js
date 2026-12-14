const { body } = require('express-validator');
const {
  NOTICE_TYPES,
  POSITIONS_BY_TYPE,
  PREFERENCE_CENTER_TYPES,
  HEX_COLOR,
} = require('../models/bannerSettings.model');
const { LIGHT, THEMES } = require('../data/colorThemes');
const {
  CONTENT_FIELDS,
  CONSENT_TEMPLATES,
  GEO_TARGETS,
  MIN_EXPIRY_DAYS,
  MAX_EXPIRY_DAYS,
} = require('../data/bannerContent');
const { COUNTRY_CODES } = require('../data/countryTimeZones');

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
];

module.exports = {
  updateLayoutValidator,
  updateColorsValidator,
  updateContentValidator,
  updateGeneralValidator,
};
