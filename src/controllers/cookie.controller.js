const Cookie = require('../models/cookie.model');
const Category = require('../models/category.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The fields a site owner can set, taken from the (validated, trimmed) body.
function cookieFields(body) {
  const { category, cookieId, domain, duration, scriptUrlPattern = '', description } = body;
  return { category, cookieId, domain, duration, scriptUrlPattern: scriptUrlPattern || '', description };
}

// The category must belong to this site, and the same cookie (same ID on the
// same domain, ignoring case) can only be listed once per site. `exceptId`
// skips the cookie being edited.
async function checkCookie(site, fields, exceptId) {
  if (!(await Category.exists({ _id: fields.category, site: site._id }))) {
    throw new ApiError(404, 'Category not found');
  }

  const duplicate = await Cookie.exists({
    site: site._id,
    cookieId: { $regex: `^${escapeRegex(fields.cookieId)}$`, $options: 'i' },
    domain: { $regex: `^${escapeRegex(fields.domain)}$`, $options: 'i' },
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
  });
  if (duplicate) {
    throw new ApiError(409, `The cookie "${fields.cookieId}" on ${fields.domain} is already in your list`);
  }
}

// GET /api/sites/:siteId/cookies
const getCookies = asyncHandler(async (req, res) => {
  const cookies = await Cookie.find({ site: req.site._id }).sort('-createdAt');
  res.status(200).json({ success: true, data: { cookies } });
});

// POST /api/sites/:siteId/cookies
const createCookie = asyncHandler(async (req, res) => {
  const fields = cookieFields(req.body);
  await checkCookie(req.site, fields);

  const cookie = await Cookie.create({ site: req.site._id, ...fields });
  res.status(201).json({ success: true, data: { cookie } });
});

// PATCH /api/sites/:siteId/cookies/:id — the whole cookie, edited. Can also
// move it to another category of the same site.
const updateCookie = asyncHandler(async (req, res) => {
  const fields = cookieFields(req.body);
  await checkCookie(req.site, fields, req.params.id);

  const cookie = await Cookie.findOneAndUpdate(
    { _id: req.params.id, site: req.site._id }, // ownership check baked into the query
    fields,
    { new: true, runValidators: true }
  );
  if (!cookie) {
    throw new ApiError(404, 'Cookie not found');
  }

  res.status(200).json({ success: true, data: { cookie } });
});

// DELETE /api/sites/:siteId/cookies/:id
const deleteCookie = asyncHandler(async (req, res) => {
  const result = await Cookie.deleteOne({ _id: req.params.id, site: req.site._id });
  if (result.deletedCount === 0) {
    throw new ApiError(404, 'Cookie not found');
  }
  res.status(200).json({ success: true, message: 'Cookie deleted' });
});

module.exports = { getCookies, createCookie, updateCookie, deleteCookie };
