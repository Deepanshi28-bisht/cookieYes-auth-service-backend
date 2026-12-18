const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');

// Both tokens carry `sid`, the id of the Session row for this login, so the
// server can refuse them once that session is deleted (logout, password reset).
function signAccessToken(userId, sessionId) {
  return jwt.sign({ sub: String(userId), sid: String(sessionId) }, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpiresIn,
  });
}

function signRefreshToken(userId, sessionId) {
  return jwt.sign({ sub: String(userId), sid: String(sessionId) }, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshExpiresIn,
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.jwt.accessSecret);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, env.jwt.refreshSecret);
}

/**
 * Generates a random token for password resets, plus its SHA-256 hash.
 * The raw token goes in the emailed link, only the hash is stored in the DB
 * (mirrors how we store passwords — never keep a usable secret in plaintext).
 */
function generateResetToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  return { rawToken, hashedToken };
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  generateResetToken,
  hashToken,
};
