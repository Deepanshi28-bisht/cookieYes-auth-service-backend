const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const authRoutes = require('./routes/auth.routes');
const categoryRoutes = require('./routes/category.routes');
const cookieRoutes = require('./routes/cookie.routes');
const bannerSettingsRoutes = require('./routes/bannerSettings.routes');
const publicRoutes = require('./routes/public.routes');
const { notFound, errorHandler } = require('./middlewares/error.middleware');

const app = express();

// This is a JSON API, not static content — a client replaying a stale
// If-None-Match header (e.g. a request copied from the browser into
// Postman) should still get the full response, not an empty 304.
app.set('etag', false);

app.use(helmet());
app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));

// Serves banner.js — plain <script src> loads aren't subject to CORS, so
// this needs no special origin handling.
app.use(express.static(path.join(__dirname, '..', 'public')));

// Read by the embedded banner script from any third-party origin, with no
// session of its own — kept off the credentialed CORS below on purpose.
app.use('/api/public', cors({ origin: '*' }), publicRoutes);

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/cookies', cookieRoutes);
app.use('/api/banner-settings', bannerSettingsRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
