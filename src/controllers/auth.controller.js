const User = require('../models/user.model');
const Session = require('../models/session.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  generateResetToken,
  hashToken,
} = require('../utils/token');
const { sendPasswordResetEmail } = require('../utils/email');
const formatUser = require('../utils/formatUser');
const { findUserByEmail } = require('../utils/userEmail');

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'lax',
  maxAge: env.jwt.refreshExpiresMs, // same lifetime as the refresh token inside it (JWT_REFRESH_EXPIRES_IN)
};

// Signs a fresh access + refresh token pair for a session, sets the refresh
// cookie, and pushes the session's expiry forward to match the cookie.
async function issueTokens(res, userId, session) {
  session.expiresAt = new Date(Date.now() + REFRESH_COOKIE_OPTIONS.maxAge);
  await session.save();

  const accessToken = signAccessToken(userId, session._id);
  const refreshToken = signRefreshToken(userId, session._id);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, REFRESH_COOKIE_OPTIONS);
  return accessToken;
}

// A new login (register or log in) = a new session row.
function startSession(res, userId) {
  return issueTokens(res, userId, new Session({ user: userId }));
}

// The session id inside a refresh token, or null if the token is missing,
// forged or expired. Used by logout, which must work even with a bad cookie.
function sessionIdFromRefreshCookie(req) {
  try {
    return verifyRefreshToken(req.cookies[REFRESH_COOKIE_NAME]).sid || null;
  } catch {
    return null;
  }
}

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const DUPLICATE = 'An account with this email already exists';
  if (await findUserByEmail(email)) {
    throw new ApiError(409, DUPLICATE);
  }

  // Two sign-ups with the same email at the same moment both pass the check
  // above; the unique index stops the second one. Give it the same 409.
  const user = await User.create({ name, email, password }).catch((err) => {
    if (err.code === 11000) throw new ApiError(409, DUPLICATE);
    throw err;
  });
  const accessToken = await startSession(res, user._id);

  res.status(201).json({
    success: true,
    message: 'Account created successfully',
    data: {
      user: formatUser(user),
      accessToken,
    },
  });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await findUserByEmail(email, '+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const accessToken = await startSession(res, user._id);

  res.status(200).json({
    success: true,
    message: 'Logged in successfully',
    data: {
      user: formatUser(user),
      accessToken,
    },
  });
});

// POST /api/auth/refresh-token
const refreshToken = asyncHandler(async (req, res) => {
  const token = req.cookies[REFRESH_COOKIE_NAME];
  if (!token) {
    throw new ApiError(401, 'Refresh token missing');
  }

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  // The session must still exist: logout and password reset delete it, and
  // tokens from before sessions existed have no sid at all.
  const session = payload.sid && (await Session.findOne({ _id: payload.sid, user: payload.sub }));
  if (!session) {
    throw new ApiError(401, 'Session has ended, please log in again');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new ApiError(401, 'User no longer exists');
  }

  // Same session, new tokens: other tabs of this browser keep working.
  const accessToken = await issueTokens(res, user._id, session);

  res.status(200).json({ success: true, data: { accessToken } });
});

// POST /api/auth/logout — ends this browser's session on the server too, so
// a copied refresh cookie stops working. Other devices stay logged in.
const logout = asyncHandler(async (req, res) => {
  const sessionId = sessionIdFromRefreshCookie(req);
  if (sessionId) {
    await Session.deleteOne({ _id: sessionId });
  }
  res.clearCookie(REFRESH_COOKIE_NAME, REFRESH_COOKIE_OPTIONS);
  res.status(200).json({ success: true, message: 'Logged out successfully' });
});

// GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: formatUser(req.user),
    },
  });
});

// POST /api/auth/forgot-password
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await findUserByEmail(email);

  // Always respond the same way whether or not the user exists,
  // so attackers can't use this endpoint to discover registered emails.
  const genericResponse = {
    success: true,
    message: 'If an account with that email exists, a reset link has been sent',
  };

  if (!user) {
    return res.status(200).json(genericResponse);
  }

  const { rawToken, hashedToken } = generateResetToken();
  user.passwordResetToken = hashedToken;
  user.passwordResetExpires = Date.now() + env.resetTokenExpiresMin * 60 * 1000;
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
  // A mail server problem must not turn into a 500 (and a different answer
  // would also reveal that this email has an account). Log it and move on.
  try {
    await sendPasswordResetEmail(user.email, resetUrl);
  } catch (err) {
    console.error(`Password reset email to ${user.email} failed:`, err.message);
  }

  res.status(200).json(genericResponse);
});

// POST /api/auth/reset-password/:token
const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  const hashedToken = hashToken(token);
  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    throw new ApiError(400, 'Reset link is invalid or has expired');
  }

  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  // A new password logs the account out everywhere: whoever had the old one
  // (or a copied cookie) loses access now, not in 7 days.
  await Session.deleteMany({ user: user._id });

  res.status(200).json({ success: true, message: 'Password reset successfully' });
});

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
};
