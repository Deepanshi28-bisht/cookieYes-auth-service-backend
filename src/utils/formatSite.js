// Shape a Site document into what the dashboard gets back. Same idea as
// formatUser: one place decides which fields leave the server.
function formatSite(site) {
  return {
    id: site._id,
    name: site.name,
    url: site.url || '',
    domain: site.domain || '',
    publicId: site.publicId,
    status: site.status,
    createdAt: site.createdAt,
    updatedAt: site.updatedAt,
  };
}

module.exports = formatSite;
