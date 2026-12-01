const Cookie = require('../models/cookie.model');
const Category = require('../models/category.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/cookies
const getCookies = asyncHandler(async (req, res) => {
  const cookies = await Cookie.find({ user: req.user._id }).sort('-createdAt');
  res.status(200).json({ success: true, data: { cookies } });
});

// POST /api/cookies
const createCookie = asyncHandler(async (req, res) => {
  const { category, cookieId, domain, duration, scriptUrlPattern, description } = req.body;

  // Make sure the category this cookie is being added to actually belongs to this user.
  const categoryExists = await Category.exists({ _id: category, user: req.user._id });
  if (!categoryExists) {
    throw new ApiError(404, 'Category not found');
  }

  const cookie = await Cookie.create({
    user: req.user._id,
    category,
    cookieId,
    domain,
    duration,
    scriptUrlPattern,
    description,
  });

  res.status(201).json({ success: true, data: { cookie } });
});

module.exports = { getCookies, createCookie };
