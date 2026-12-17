const mongoose = require('mongoose');
const crypto = require('crypto');

const SITE_STATUSES = ['active', 'paused'];

// One website a user manages. Everything the banner shows (categories,
// cookies, banner settings) hangs off a site, not off the user, so one
// account can run a different banner on each of its websites.
const siteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      trim: true,
      maxlength: [80, 'Name must be at most 80 characters'],
    },
    // Normalised origin, e.g. https://shop.example.com (no path, no trailing slash).
    url: {
      type: String,
      trim: true,
    },
    // Bare host without "www.", e.g. shop.example.com. Used to spot
    // duplicates and to check the Origin of public banner requests.
    // Empty only on sites created by the migration from single-site accounts.
    domain: {
      type: String,
      trim: true,
      lowercase: true,
    },
    // Non-secret id embedded in the banner script tag (data-site-id) so the
    // public endpoint can find this site without a login.
    publicId: {
      type: String,
      unique: true,
    },
    // A paused site's banner endpoint answers 404, so banner.js stays quiet.
    status: {
      type: String,
      enum: SITE_STATUSES,
      default: 'active',
    },
  },
  { timestamps: true }
);

// A user can't add the same domain twice. Partial so that migrated sites
// with no domain yet don't collide with each other.
siteSchema.index(
  { user: 1, domain: 1 },
  { unique: true, partialFilterExpression: { domain: { $type: 'string' } } }
);

// Every site gets a random, non-secret public id — generated once, kept
// forever, retried on the rare collision. (Moved here from the User model.)
siteSchema.pre('save', async function generatePublicId(next) {
  if (this.publicId) return next();

  let candidate;
  do {
    candidate = crypto.randomBytes(9).toString('base64url');
  } while (await this.constructor.exists({ publicId: candidate }));

  this.publicId = candidate;
  next();
});

module.exports = mongoose.model('Site', siteSchema);
module.exports.SITE_STATUSES = SITE_STATUSES;
