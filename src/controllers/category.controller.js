const Category = require('../models/category.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const defaultCategories = require('../data/defaultCategories');

// GET /api/categories
const getCategories = asyncHandler(async (req, res) => {
  let categories = await Category.find({ user: req.user._id }).sort('order');

  // First time this user asks for their categories — give them the defaults.
  if (categories.length === 0) {
    const seeded = defaultCategories.map((category) => ({ ...category, user: req.user._id }));
    categories = await Category.insertMany(seeded);
  }

  res.status(200).json({ success: true, data: { categories } });
});

// POST /api/categories/:id
const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name : label, description } = req.body;

  const category = await Category.findOneAndUpdate(
    { _id: id, user: req.user._id }, // ownership check baked into the query
    { label, description },
    { new: true, runValidators: true }
  );

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  res.status(200).json({ success: true, data: { category } });
});

module.exports = { getCategories, updateCategory };
