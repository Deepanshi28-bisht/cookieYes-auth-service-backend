const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Runs after an array of express-validator rules. If any rule failed,
 * short-circuits with a 400 and the first validation message.
 */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  const firstError = errors.array()[0].msg;
  next(new ApiError(400, firstError));
}

module.exports = validate;
