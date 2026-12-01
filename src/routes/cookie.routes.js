const express = require('express');

const { getCookies, createCookie } = require('../controllers/cookie.controller');
const requireAuth = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { createCookieValidator } = require('../validators/cookie.validator');

const router = express.Router();

router.use(requireAuth);

router.get('/', getCookies);
router.post('/', createCookieValidator, validate, createCookie);

module.exports = router;
