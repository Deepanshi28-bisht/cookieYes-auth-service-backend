const { body } = require('express-validator');
const normaliseSiteUrl = require('../utils/normaliseSiteUrl');
const { SITE_STATUSES } = require('../models/site.model');

// Fails with normaliseSiteUrl's own message ("Enter a full domain…"),
// which the validate middleware sends back as the 400 message.
const isUsableUrl = (value) => {
  normaliseSiteUrl(value);
  return true;
};

const createSiteValidator = [
  body('url').custom(isUsableUrl),
  body('name')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 80 })
    .withMessage('Name must be at most 80 characters'),
];

// Everything optional: send only what changes.
const updateSiteValidator = [
  body('url').optional().custom(isUsableUrl),
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Name cannot be empty')
    .isLength({ max: 80 })
    .withMessage('Name must be at most 80 characters'),
  body('status')
    .optional()
    .isIn(SITE_STATUSES)
    .withMessage(`Status must be one of: ${SITE_STATUSES.join(', ')}`),
];

module.exports = { createSiteValidator, updateSiteValidator };
