// Shape a Mongoose user document into the object we're safe to send to the
// client. Keeps password/reset-token fields out even if a caller forgot to
// rely on the schema's `select: false`.
function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    publicId: user.publicId,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

module.exports = formatUser;
``