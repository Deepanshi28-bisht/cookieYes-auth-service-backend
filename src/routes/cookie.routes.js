const express = require('express');

const { getCookies, createCookie, updateCookie, deleteCookie } = require('../controllers/cookie.controller');
const validate = require('../middlewares/validate.middleware');
const { createCookieValidator, updateCookieValidator, cookieIdValidator } = require('../validators/cookie.validator');

const router = express.Router();

// Mounted by site.routes.js under /api/sites/:siteId, after requireAuth and
// loadSite — so req.user and req.site are always set here.

router.get('/', getCookies);
router.post('/', createCookieValidator, validate, createCookie);
router.patch('/:id', updateCookieValidator, validate, updateCookie);
router.delete('/:id', cookieIdValidator, validate, deleteCookie);

module.exports = router;
