const express = require('express');

const {
  getSettings,
  getLayout,
  updateLayout,
  updateColors,
  updateContent,
  updateGeneral,
} = require('../controllers/bannerSettings.controller');
const requireAuth = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  updateLayoutValidator,
  updateColorsValidator,
  updateContentValidator,
  updateGeneralValidator,
} = require('../validators/bannerSettings.validator');

const router = express.Router();

router.use(requireAuth); // every route below needs a logged-in user

router.get('/', getSettings);
router.get('/layout', getLayout);
router.put('/layout', updateLayoutValidator, validate, updateLayout);
router.put('/colors', updateColorsValidator, validate, updateColors);
router.put('/content', updateContentValidator, validate, updateContent);
router.put('/general', updateGeneralValidator, validate, updateGeneral);

module.exports = router;
