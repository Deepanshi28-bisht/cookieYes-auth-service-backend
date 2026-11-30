/**
 * Standard error shape used across the app so the error middleware
 * knows what HTTP status + message to send back.
 */
class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // expected error (bad input, auth failure, etc.), not a bug
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
