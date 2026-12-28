const express = require('express');

const { listSites, createSite, getSite, updateSite, deleteSite } = require('../controllers/site.controller');
const requireAuth = require('../middlewares/auth.middleware');
const loadSite = require('../middlewares/site.middleware');
const validate = require('../middlewares/validate.middleware');
const { createSiteValidator, updateSiteValidator } = require('../validators/site.validator');

const categoryRoutes = require('./category.routes');
const cookieRoutes = require('./cookie.routes');
const bannerSettingsRoutes = require('./bannerSettings.routes');
const consentLogRoutes = require('./consentLog.routes');
const cookiePolicyRoutes = require('./cookiePolicy.routes');

const router = express.Router();

router.use(requireAuth); // every route below needs a logged-in user

// The sites themselves.
router.get('/', listSites);
router.post('/', createSiteValidator, validate, createSite);
router.get('/:siteId', loadSite, getSite);
router.patch('/:siteId', loadSite, updateSiteValidator, validate, updateSite);
router.delete('/:siteId', loadSite, deleteSite);

// Everything that belongs to one site. loadSite checks ownership and sets
// req.site here, in the parent, so the child routers just read req.site
// (and don't need mergeParams to see :siteId).
router.use('/:siteId/categories', loadSite, categoryRoutes);
router.use('/:siteId/cookies', loadSite, cookieRoutes);
router.use('/:siteId/banner-settings', loadSite, bannerSettingsRoutes);
router.use('/:siteId/consent-logs', loadSite, consentLogRoutes);
router.use('/:siteId/cookie-policy', loadSite, cookiePolicyRoutes);

module.exports = router;
