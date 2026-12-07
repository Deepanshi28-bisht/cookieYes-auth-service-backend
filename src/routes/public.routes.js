const express = require('express');

const { getPublicCategories } = require('../controllers/category.controller');

const router = express.Router();

// No requireAuth here on purpose — this is read by the banner script from
// arbitrary third-party origins that have no login of their own.
router.get('/categories/:publicId', getPublicCategories);

module.exports = router;
