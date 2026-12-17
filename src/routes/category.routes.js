const express = require("express");

const {
  getCategories,
  updateCategory,
} = require("../controllers/category.controller");
const validate = require("../middlewares/validate.middleware");
const { updateCategoryValidator } = require("../validators/category.validator");

const router = express.Router();

// Mounted by site.routes.js under /api/sites/:siteId, after requireAuth and
// loadSite — so req.user and req.site are always set here.

router.get("/", getCategories);
router.post("/:id", updateCategoryValidator, validate, updateCategory);

module.exports = router;
