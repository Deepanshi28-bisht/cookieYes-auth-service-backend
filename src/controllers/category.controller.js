const Category = require('../models/category.model');
const Cookie = require('../models/cookie.model');
const User = require('../models/user.model');
const { getSettingsForUser } = require('../models/bannerSettings.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const defaultCategories = require('../data/defaultCategories');
const { timeZonesForCountries } = require('../data/countryTimeZones');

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

// GET /api/public/categories/:publicId — no auth. Called by the banner
// script embedded on a third-party site, so it only ever returns the
// non-sensitive copy a visitor is allowed to see (each category with its
// cookies, for the preference centre's cookie list), plus the published
// layout, colours, content (banner text) and general settings.
const getPublicCategories = asyncHandler(async (req, res) => {
  const { publicId } = req.params;

  const user = await User.findOne({ publicId }).select('_id');
  if (!user) {
    throw new ApiError(404, 'Unknown site id');
  }

  let categories = await Category.find({ user: user._id }).sort('order').select('key label description order').lean();

  if (categories.length === 0) {
    const seeded = defaultCategories.map((category) => ({ ...category, user: user._id }));
    categories = (await Category.insertMany(seeded)).map((category) => category.toObject());
  }

  const cookies = await Cookie.find({ user: user._id })
    .sort('createdAt')
    .select('category cookieId duration description -_id')
    .lean();

  // Only the visitor-facing fields leave the server — no ids, domains or script patterns.
  const publicCategories = categories.map(({ _id, key, label, description, order }) => ({
    key,
    label,
    description,
    order,
    cookies: cookies
      .filter((cookie) => String(cookie.category) === String(_id))
      .map(({ cookieId, duration, description: cookieDescription }) => ({
        cookieId,
        duration,
        description: cookieDescription,
      })),
  }));

  const { layout, colors, content, general } = await getSettingsForUser(user._id);
  // The banner matches the visitor's time zone against this list, so it
  // doesn't need to ship the whole country table itself.
  const publicGeneral = {
    ...general,
    geoTimeZones: general.geoTarget === 'countries' ? timeZonesForCountries(general.geoCountries) : [],
  };

  res.status(200).json({
    success: true,
    data: { categories: publicCategories, layout, colors, content, general: publicGeneral },
  });
});

module.exports = { getCategories, updateCategory, getPublicCategories };
