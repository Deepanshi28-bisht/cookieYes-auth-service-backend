const env = require('../config/env');

function notFound(req, res, next) {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
// body-parser's errors for a bad request body: the client's mistake, not a bug.
const BODY_ERRORS = {
  'entity.parse.failed': 'Request body is not valid JSON',
  'entity.too.large': 'Request body is too large',
};

function errorHandler(err, req, res, next) {
  if (BODY_ERRORS[err.type]) {
    return res.status(err.statusCode || 400).json({ success: false, message: BODY_ERRORS[err.type] });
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
