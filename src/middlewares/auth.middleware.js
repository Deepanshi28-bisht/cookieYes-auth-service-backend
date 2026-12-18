const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/token');
const User = require('../models/user.model');
const Session = require('../models/session.model');

/**
 * Protects a route: requires a valid access token in the
 * Authorization header as "Bearer <token>".
 * On success, attaches the authenticated user to req.user.
 */
const requireAuth = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Not authenticated');
  }

  const token = authHeader.split(' ')[1];

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired token');
  }

  // The login this token belongs to must still be open — logout and password
  // reset delete it, so the token stops working at once instead of in 15 min.
  // A 401 here makes the dashboard try a refresh, which fails the same way.
  const [user, sessionOpen] = await Promise.all([
    User.findById(payload.sub),
    payload.sid ? Session.exists({ _id: payload.sid, user: payload.sub }) : null,
  ]);
  if (!sessionOpen) {
    throw new ApiError(401, 'Session has ended, please log in again');
  }
  if (!user) {
    throw new ApiError(401, 'User no longer exists');
  }

  req.user = user;
  next();
});

module.exports = requireAuth;
