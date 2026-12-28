const express = require('express');

const { getCookiePolicy, updateCookiePolicy } = require('../controllers/cookiePolicy.controller');
const validate = require('../middlewares/validate.middleware');
const { updateCookiePolicyValidator } = require('../validators/cookiePolicy.validator');

const router = express.Router();

// Mounted by site.routes.js under /api/sites/:siteId/cookie-policy, after
// requireAuth and loadSite — so req.site is always this user's site.
router.get('/', getCookiePolicy);
router.put('/', updateCookiePolicyValidator, validate, updateCookiePolicy);

module.exports = router;
