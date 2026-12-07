const { body } = require('express-validator');
const {
  NOTICE_TYPES,
  POSITIONS_BY_TYPE,
  PREFERENCE_CENTER_TYPES,
  HEX_COLOR,
} = require('../models/bannerSettings.model');
const { LIGHT, THEMES } = require('../data/colorThemes');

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

module.exports = { updateLayoutValidator, updateColorsValidator };
