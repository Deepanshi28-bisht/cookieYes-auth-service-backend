const env = require('../config/env');

function notFound(req, res, next) {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
}

// body-parser's errors for a bad request body: the client's mistake, not a bug.
const BODY_ERRORS = {
  'entity.parse.failed': 'Request body is not valid JSON',
  'entity.too.large': 'Request body is too large',
};

// Mongoose/MongoDB errors that mean "bad input", not "server bug". Validators
// catch most of these first; this is the safety net so they never become a 500.
function clientError(err) {
  if (err.name === 'CastError') return [400, `Invalid ${err.path === '_id' ? 'id' : err.path}`];
  if (err.name === 'ValidationError') {
    const first = Object.values(err.errors || {})[0];
    return [400, (first && first.message) || 'Invalid data'];
  }
  if (err.code === 11000) return [409, 'This already exists'];
  return null;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (BODY_ERRORS[err.type]) {
    return res.status(err.statusCode || 400).json({ success: false, message: BODY_ERRORS[err.type] });
  }

  const known = clientError(err);
  if (known) {
    return res.status(known[0]).json({ success: false, message: known[1] });
  }

  const statusCode = err.statusCode || 500;
  const message = err.isOperational ? err.message : 'Something went wrong';

  if (!err.isOperational) {
    console.error(err); // unexpected/programmer errors should still be logged in full
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(env.nodeEnv === 'development' && !err.isOperational ? { stack: err.stack } : {}),
  });
}

module.exports = { notFound, errorHandler };
