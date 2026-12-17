const express = require('express');

const {
  getSettings,
  getLayout,
  updateLayout,
  updateColors,
  updateContent,
  updateGeneral,
} = require('../controllers/bannerSettings.controller');
const validate = require('../middlewares/validate.middleware');
const {
  updateLayoutValidator,
  updateColorsValidator,
  updateContentValidator,
  updateGeneralValidator,
} = require('../validators/bannerSettings.validator');

const router = express.Router();

// Mounted by site.routes.js under /api/sites/:siteId, after requireAuth and
// loadSite — so req.user and req.site are always set here.

router.get('/', getSettings);
router.get('/layout', getLayout);
router.put('/layout', updateLayoutValidator, validate, updateLayout);
router.put('/colors', updateColorsValidator, validate, updateColors);
router.put('/content', updateContentValidator, validate, updateContent);
router.put('/general', updateGeneralValidator, validate, updateGeneral);

module.exports = router;
