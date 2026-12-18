const { body, param } = require('express-validator');
const { COOKIE_LIMITS } = require('../data/fieldLimits');

const LABELS = {
  cookieId: 'Cookie ID',
  domain: 'Domain',
  duration: 'Duration',
  scriptUrlPattern: 'Script URL pattern',
  description: 'Description',
};

// A required text field: must be a string, not blank, and not too long.
const requiredText = (field) =>
  body(field)
    .isString().withMessage(`${LABELS[field]} must be text`).bail()
    .trim().notEmpty().withMessage(`${LABELS[field]} is required`)
    .isLength({ max: COOKIE_LIMITS[field] })
    .withMessage(`${LABELS[field]} must be at most ${COOKIE_LIMITS[field]} characters`);

const cookieFields = [
  body('category').isMongoId().withMessage('Choose a valid category'),
  requiredText('cookieId'),
  requiredText('domain'),
  requiredText('duration'),
  body('scriptUrlPattern')
    .optional({ values: 'null' })
    .isString().withMessage('Script URL pattern must be text').bail()
    .trim()
    .isLength({ max: COOKIE_LIMITS.scriptUrlPattern })
    .withMessage(`Script URL pattern must be at most ${COOKIE_LIMITS.scriptUrlPattern} characters`),
  requiredText('description'),
];

const createCookieValidator = cookieFields;
// Editing sends the whole cookie again (the form always has every field).
const updateCookieValidator = [param('id').isMongoId().withMessage('Cookie not found'), ...cookieFields];
const cookieIdValidator = [param('id').isMongoId().withMessage('Cookie not found')];

module.exports = { createCookieValidator, updateCookieValidator, cookieIdValidator };
