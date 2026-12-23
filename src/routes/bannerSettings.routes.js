const express = require('express');

const {
  getSettings,
  getLayout,
  updateLayout,
  updateColors,
  updateContent,
  updateLanguages,
  updateTranslation,
  updateGeneral,
} = require('../controllers/bannerSettings.controller');
const validate = require('../middlewares/validate.middleware');
const {
  updateLayoutValidator,
  updateColorsValidator,
  updateContentValidator,
  updateLanguagesValidator,
  updateTranslationValidator,
  updateGeneralValidator,
} = require('../validators/bannerSettings.validator');

const router = express.Router();

// Mounted by site.routes.js under /api/sites/:siteId, after requireAuth and
// loadSite — so req.user and req.site are always set here.

router.get('/', getSettings);
router.get('/layout', getLayout);
router.put('/layout', updateLayoutValidator, validate, updateLayout);
router.put('/colors', updateColorsValidator, validate, updateColors);
router.put('/content', updateContentValidator, validate, updateContent); // default language
router.put('/content/:lang', updateTranslationValidator, validate, updateTranslation); // any other language
router.put('/languages', updateLanguagesValidator, validate, updateLanguages);
router.put('/general', updateGeneralValidator, validate, updateGeneral);

module.exports = router;
