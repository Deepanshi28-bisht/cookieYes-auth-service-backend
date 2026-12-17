// Turns whatever a user types into the site form — "shop.com",
// "https://www.Shop.com/about?x=1", "http://localhost:3000" — into:
//   url:    the origin to show and link to  (https://www.shop.com)
//   domain: the bare host used for matching (shop.com)
// Throws an Error with a user-facing message when it isn't a usable address.
function normaliseSiteUrl(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Website URL is required');

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;

  let parsed;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Enter a valid website URL, e.g. shop.example.com');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Website URL must start with http:// or https://');
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'localhost' && !host.includes('.')) {
    throw new Error('Enter a full domain, e.g. shop.example.com');
  }

  return {
    // .origin keeps a non-default port (http://localhost:3000) and drops path/query.
    url: parsed.origin,
    domain: siteDomain(parsed),
  };
}

// On your own machine every project is "localhost", told apart only by its
// port, so a local site's domain keeps the port: localhost:5173 and
// localhost:3000 are two sites. Real domains drop it (and "www.").
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

function siteDomain(parsedUrl) {
  const hostname = parsedUrl.hostname.toLowerCase();
  if (LOCAL_HOSTS.includes(hostname)) {
    return parsedUrl.port ? `${hostname}:${parsedUrl.port}` : hostname;
  }
  return hostname.replace(/^www\./, '');
}

module.exports = normaliseSiteUrl;
module.exports.siteDomain = siteDomain;
