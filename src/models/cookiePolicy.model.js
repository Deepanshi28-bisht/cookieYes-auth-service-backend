const mongoose = require('mongoose');
const { COOKIE_POLICY_LIMITS } = require('../data/fieldLimits');

// The details a site owner fills in on the Cookie Policy tab. The policy
// itself is generated in the dashboard from these plus the site's Cookie
// List, so only what the owner typed is stored: one document per site.
const cookiePolicySchema = new mongoose.Schema(
  {
    site: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Site',
      required: true,
      unique: true,
    },
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [COOKIE_POLICY_LIMITS.companyName, `Company name must be at most ${COOKIE_POLICY_LIMITS.companyName} characters`],
    },
    contactEmail: {
      type: String,
      required: [true, 'Contact email is required'],
      trim: true,
      maxlength: [COOKIE_POLICY_LIMITS.contactEmail, `Contact email must be at most ${COOKIE_POLICY_LIMITS.contactEmail} characters`],
    },
    // 'YYYY-MM-DD', kept as text so the date can't shift between time zones.
    effectiveDate: {
      type: String,
      required: [true, 'Effective date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Effective date must look like 2026-12-24'],
    },
  },
  { timestamps: true }
);

const CookiePolicy = mongoose.model('CookiePolicy', cookiePolicySchema);

// The fields the owner typed, no database ids; '' until they save. Used by
// the dashboard's cookie-policy route and the banner's public endpoint.
const formatPolicy = (policy) => ({
  companyName: (policy && policy.companyName) || '',
  contactEmail: (policy && policy.contactEmail) || '',
  effectiveDate: (policy && policy.effectiveDate) || '',
});

module.exports = CookiePolicy;
module.exports.formatPolicy = formatPolicy;
