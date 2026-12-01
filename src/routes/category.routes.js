const express = require("express");

const {
  getCategories,
  updateCategory,
} = require("../controllers/category.controller");
const requireAuth = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validate.middleware");
const { updateCategoryValidator } = require("../validators/category.validator");

const router = express.Router();

router.use(requireAuth); // every route below needs a logged-in user

router.get("/", getCategories);
router.post("/:id", updateCategoryValidator, validate, updateCategory);

module.exports = router;
