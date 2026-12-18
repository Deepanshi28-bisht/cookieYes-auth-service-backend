const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const authRoutes = require('./routes/auth.routes');
const siteRoutes = require('./routes/site.routes');
const publicRoutes = require('./routes/public.routes');
const { notFound, errorHandler } = require('./middlewares/error.middleware');

const app = express();

// This is a JSON API, not static content — a client replaying a stale
// If-None-Match header (e.g. a request copied from the browser into
// Postman) should still get the full response, not an empty 304.
app.set('etag', false);

// Behind Render's load balancer the socket address is the proxy's, so
// req.ip (consent log IP, rate limiting) would be the same for everyone.
// Trusting the proxy makes req.ip the visitor's address from X-Forwarded-For.
app.set('trust proxy', env.trustProxy);

app.use(helmet());
app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));

// helmet sets Cross-Origin-Resource-Policy: same-origin on everything, which
// makes browsers refuse banner.js on any other website — even localhost:5173,
// since another port is another origin. The two things meant to be embedded
// on customer sites opt out; the dashboard API keeps the stricter default.
const allowCrossOrigin = (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
const allowEmbedding = (req, res, next) => {
  allowCrossOrigin(res);
  next();
};

// Serves banner.js. A <script src> load isn't subject to CORS, only to the
// header above — set in setHeaders so it lands only on files actually served
// from public/, not on every request that passes through here.
app.use(express.static(path.join(__dirname, '..', 'public'), { setHeaders: allowCrossOrigin }));

// Read by the embedded banner script from any third-party origin, with no
// session of its own — kept off the credentialed CORS below on purpose.
app.use('/api/public', allowEmbedding, cors({ origin: '*' }), publicRoutes);

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
// Categories, cookies and banner settings are mounted inside, per site:
// /api/sites/:siteId/categories, /cookies, /banner-settings.
app.use('/api/sites', siteRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
