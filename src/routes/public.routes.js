const express = require('express');
const rateLimit = require('express-rate-limit');

const { getPublicCategories } = require('../controllers/category.controller');
const { recordConsent } = require('../controllers/consentLog.controller');
const validate = require('../middlewares/validate.middleware');
const { recordConsentValidator } = require('../validators/consent.validator');

const router = express.Router();

// A real visitor sends one consent per click; this only stops a script from
// flooding a site's log. Per IP — behind a proxy, set Express's 'trust proxy'
// so req.ip is the visitor and not the proxy.
const consentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many consent requests, please try again later' },
});

// No requireAuth here on purpose — these are called by the banner script from
// arbitrary third-party origins that have no login of their own.
router.get('/categories/:publicId', getPublicCategories);

// app.js parses JSON only for the dashboard API (mounted after this router),
// so this route parses its own small body. banner.js sends it as text/plain
// (a "simple" request, so the browser skips the CORS preflight); it's JSON
// either way.
router.post(
  '/consent/:publicId',
  consentLimiter,
  express.json({ limit: '10kb', type: ['application/json', 'text/plain'] }),
  recordConsentValidator,
  validate,
  recordConsent
);

module.exports = router;
