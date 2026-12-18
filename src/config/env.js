require('dotenv').config();

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

// "15m", "7d", "12h", "3600" (seconds) → milliseconds, the same formats
// jsonwebtoken accepts for expiresIn. Used so the refresh cookie lives exactly
// as long as the refresh token inside it.
function durationMs(value, name) {
  const match = /^(\d+)\s*(s|m|h|d)?$/.exec(String(value).trim());
  if (!match) throw new Error(`${name} must look like 30m, 12h or 7d (got "${value}")`);
  const unit = { s: 1e3, m: 60e3, h: 3600e3, d: 86400e3 }[match[2] || 's'];
  return Number(match[1]) * unit;
}

const refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

module.exports = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  // The dashboard (Vite dev server by default) — used for CORS and reset links.
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  // How many proxies sit in front of the app (Render's load balancer = 1).
  // Express then takes the visitor's IP from X-Forwarded-For. 0 = no proxy.
  trustProxy: Number(process.env.TRUST_PROXY || 1),

  mongoUri: required('MONGO_URI'),

  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET'),
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshSecret: required('JWT_REFRESH_SECRET'),
    refreshExpiresIn,
    refreshExpiresMs: durationMs(refreshExpiresIn, 'JWT_REFRESH_EXPIRES_IN'),
  },

  resetTokenExpiresMin: Number(process.env.RESET_TOKEN_EXPIRES_MIN) || 15,

  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || 'CookieYes <no-reply@cookieyes.com>',
  },
};
