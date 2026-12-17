const express = require('express');

const { getCookies, createCookie } = require('../controllers/cookie.controller');
const validate = require('../middlewares/validate.middleware');
const { createCookieValidator } = require('../validators/cookie.validator');

const router = express.Router();

// Mounted by site.routes.js under /api/sites/:siteId, after requireAuth and
// loadSite — so req.user and req.site are always set here.

router.get('/', getCookies);
router.post('/', createCookieValidator, validate, createCookie);

module.exports = router;
