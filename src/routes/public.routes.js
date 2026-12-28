const express = require('express');
const rateLimit = require('express-rate-limit');

const { getPublicCategories } = require('../controllers/category.controller');
const { recordConsent } = require('../controllers/consentLog.controller');
const { getPublicCookiePolicy } = require('../controllers/cookiePolicy.controller');
const validate = require('../middlewares/validate.middleware');
const { recordConsentValidator } = require('../validators/consent.validator');

const router = express.Router();

// Two limits on recording consent. Per visitor (IP + consent id): a real
// visitor clicks a few times a minute at most, so a script replaying one
// visitor is stopped early. Per IP: a much higher cap, because an office,
// school or mobile carrier can put hundreds of real visitors behind one IP.
// Both count after the body is parsed, so the consent id is known.
// (Behind a proxy, Express's 'trust proxy' makes req.ip the visitor.)
const TOO_MANY = { success: false, message: 'Too many consent requests, please try again later' };
const perVisitorLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.ip}|${String((req.body && req.body.consentId) || '').slice(0, 64)}`,
  message: TOO_MANY,
});
const perIpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY,
});

// No requireAuth here on purpose — these are called by the banner script from
// arbitrary third-party origins that have no login of their own.
router.get('/categories/:publicId', getPublicCategories);

// The data for a cookie policy page on the owner's website (same rules as above).
router.get('/cookie-policy/:publicId', getPublicCookiePolicy);

// app.js parses JSON only for the dashboard API (mounted after this router),
// so this route parses its own small body. banner.js sends it as text/plain
// (a "simple" request, so the browser skips the CORS preflight); it's JSON
// either way.
router.post(
  '/consent/:publicId',
  express.json({ limit: '10kb', type: ['application/json', 'text/plain'] }),
  perIpLimiter,
  perVisitorLimiter,
  recordConsentValidator,
  validate,
  recordConsent
);

module.exports = router;
