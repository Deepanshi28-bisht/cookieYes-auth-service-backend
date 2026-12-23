const { body, param } = require('express-validator');
const { CATEGORY_LIMITS } = require('../data/fieldLimits');
const { LANGUAGE_CODES } = require('../data/languages');

const updateCategoryValidator = [
  param('id').isMongoId().withMessage('Category not found'),
  body('name')
    .isString().withMessage('Name must be text').bail()
    .trim().notEmpty().withMessage('Name is required')
    .isLength({ max: CATEGORY_LIMITS.label }).withMessage(`Name must be at most ${CATEGORY_LIMITS.label} characters`),
  body('description')
    .isString().withMessage('Description must be text').bail()
    .trim().notEmpty().withMessage('Description is required')
    .isLength({ max: CATEGORY_LIMITS.description })
    .withMessage(`Description must be at most ${CATEGORY_LIMITS.description} characters`),
  // Optional: { fr: { label, description }, de: { … } }. Empty strings are
  // allowed — the banner then shows the default language's name/description.
  body('translations')
    .optional()
    .isObject()
    .withMessage('translations must be an object keyed by language code')
    .bail()
    .custom((translations) => {
      Object.entries(translations).forEach(([code, value]) => {
        if (!LANGUAGE_CODES.includes(code)) {
          throw new Error(`Unknown language code "${code}". Use one of: ${LANGUAGE_CODES.join(', ')}`);
        }
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          throw new Error(`The ${code} translation must be an object with label and description`);
        }
      });
      return true;
    }),
  body('translations.*.label')
    .optional({ values: 'null' })
    .isString().withMessage('Translated name must be text').bail()
    .trim()
    .isLength({ max: CATEGORY_LIMITS.label })
    .withMessage(`Translated name must be at most ${CATEGORY_LIMITS.label} characters`),
  body('translations.*.description')
    .optional({ values: 'null' })
    .isString().withMessage('Translated description must be text').bail()
    .trim()
    .isLength({ max: CATEGORY_LIMITS.description })
    .withMessage(`Translated description must be at most ${CATEGORY_LIMITS.description} characters`),
];

module.exports = { updateCategoryValidator };
