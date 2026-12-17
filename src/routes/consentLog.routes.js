const express = require('express');

const { listConsentLogs, exportConsentLogs } = require('../controllers/consentLog.controller');
const validate = require('../middlewares/validate.middleware');
const { listConsentLogsValidator } = require('../validators/consent.validator');

const router = express.Router();

// Mounted by site.routes.js under /api/sites/:siteId, after requireAuth and
// loadSite — so req.user and req.site are always set here.

router.get('/', listConsentLogsValidator, validate, listConsentLogs);
router.get('/export', listConsentLogsValidator, validate, exportConsentLogs);

module.exports = router;
