const { body } = require('express-validator');
const { COOKIE_POLICY_LIMITS } = require('../data/fieldLimits');

// PUT /api/sites/:siteId/cookie-policy
const updateCookiePolicyValidator = [
  body('companyName')
    .isString().withMessage('Company name must be text').bail()
    .trim().notEmpty().withMessage('Company name is required')
    .isLength({ max: COOKIE_POLICY_LIMITS.companyName })
    .withMessage(`Company name must be at most ${COOKIE_POLICY_LIMITS.companyName} characters`),
  body('contactEmail')
    .isString().withMessage('Contact email must be text').bail()
    .trim().notEmpty().withMessage('Contact email is required').bail()
    .isLength({ max: COOKIE_POLICY_LIMITS.contactEmail })
    .withMessage(`Contact email must be at most ${COOKIE_POLICY_LIMITS.contactEmail} characters`).bail()
    .isEmail().withMessage('Enter a valid contact email'),
  // A real calendar date (rejects 2026-02-30), as the date input sends it.
  body('effectiveDate')
    .isString().withMessage('Effective date is required').bail()
    .matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Effective date must look like 2026-12-24').bail()
    .isISO8601({ strict: true }).withMessage('Effective date must be a real date'),
];

module.exports = { updateCookiePolicyValidator };
