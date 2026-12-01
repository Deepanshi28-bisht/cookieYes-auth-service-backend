const { body } = require('express-validator');

const createCookieValidator = [
  body('category').notEmpty().withMessage('Category is required'),
  body('cookieId').trim().notEmpty().withMessage('Cookie ID is required'),
  body('domain').trim().notEmpty().withMessage('Domain is required'),
  body('duration').trim().notEmpty().withMessage('Duration is required'),
  body('scriptUrlPattern').optional({ checkFalsy: true }).trim(),
  body('description').trim().notEmpty().withMessage('Description is required'),
];

module.exports = { createCookieValidator };
