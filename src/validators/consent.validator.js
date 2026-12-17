const { body, query } = require('express-validator');
const { CONSENT_ACTIONS, CONSENT_MODES, CONSENT_STATUSES } = require('../models/consentLog.model');

// POST /api/public/consent/:publicId — sent by banner.js, so anyone on the
// internet can call it. Reject anything that isn't the shape banner.js sends.
const recordConsentValidator = [
  body('consentId')
    .isString()
    .matches(/^[A-Za-z0-9-]{8,64}$/)
    .withMessage('consentId must be 8–64 letters, digits or dashes'),
  body('action').isIn(CONSENT_ACTIONS).withMessage(`action must be one of: ${CONSENT_ACTIONS.join(', ')}`),
  body('mode').optional().isIn(CONSENT_MODES).withMessage(`mode must be one of: ${CONSENT_MODES.join(', ')}`),
  body('choices')
    .custom((value) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
      const entries = Object.entries(value);
      return entries.length > 0 && entries.length <= 50 && entries.every(([, granted]) => typeof granted === 'boolean');
    })
    .withMessage('choices must be an object of category key → true/false'),
  body('pageUrl').optional().isString().isLength({ max: 2000 }).withMessage('pageUrl is too long'),
];

// GET /api/sites/:siteId/consent-logs (and /export) — dashboard filters.
const listConsentLogsValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive number').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100').toInt(),
  query('status').optional({ checkFalsy: true }).isIn(CONSENT_STATUSES).withMessage(`status must be one of: ${CONSENT_STATUSES.join(', ')}`),
  query('from').optional({ checkFalsy: true }).isISO8601().withMessage('from must be a date'),
  query('to').optional({ checkFalsy: true }).isISO8601().withMessage('to must be a date'),
  query('search').optional({ checkFalsy: true }).isString().trim().isLength({ max: 64 }).withMessage('search is too long'),
];

module.exports = { recordConsentValidator, listConsentLogsValidator };
