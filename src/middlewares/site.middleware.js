const mongoose = require('mongoose');
const Site = require('../models/site.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * For routes under /api/sites/:siteId. Runs after requireAuth.
 * Loads the site only if it belongs to the logged-in user and attaches it
 * to req.site, so every controller below can scope its queries by
 * req.site._id without repeating the ownership check.
 *
 * Someone else's site and a site that doesn't exist both answer 404, so
 * the API never confirms that a given site id exists.
 */
const loadSite = asyncHandler(async (req, res, next) => {
  const { siteId } = req.params;

  // A malformed id would make Mongoose throw a CastError (a 500); it's just "not found".
  if (!mongoose.isValidObjectId(siteId)) {
    throw new ApiError(404, 'Site not found');
  }

  const site = await Site.findOne({ _id: siteId, user: req.user._id });
  if (!site) {
    throw new ApiError(404, 'Site not found');
  }

  req.site = site;
  next();
});

module.exports = loadSite;
