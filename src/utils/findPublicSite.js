const Site = require('../models/site.model');
const ApiError = require('./ApiError');
const env = require('../config/env');
const { siteDomain } = require('./normaliseSiteUrl');

// True when the request's Origin is the site's own domain or a subdomain of
// it (www.shop.com and blog.shop.com both match shop.com). Origin can be
// forged outside a browser, so this only stops a snippet being reused on
// someone else's website — it isn't access control.
function originMatchesSite(origin, domain) {
  let host;
  try {
    // Same rule the site's own domain was saved with: localhost keeps its port.
    host = siteDomain(new URL(origin));
  } catch {
    return false;
  }
  return host === domain || host.endsWith(`.${domain}`);
}

// Shared by every endpoint banner.js calls (no login): finds the active site
// for req.params.publicId, or throws 404 (unknown or paused) / 403 (wrong
// website, production only). `fields` is what to select from the Site.
async function findPublicSite(req, fields = '_id domain') {
  const site = await Site.findOne({ publicId: req.params.publicId, status: 'active' }).select(fields);
  if (!site) {
    throw new ApiError(404, 'Unknown site id');
  }

  // Only in production, so the banner can still be tried from localhost or
  // a test page during development. Sites without a domain yet (migrated
  // from single-site accounts) are let through until their owner sets one.
  const origin = req.get('origin');
  if (env.nodeEnv === 'production' && site.domain && origin && !originMatchesSite(origin, site.domain)) {
    throw new ApiError(403, 'This site id is not registered for this website');
  }

  return site;
}

module.exports = findPublicSite;
