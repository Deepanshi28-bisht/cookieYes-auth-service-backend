const { body } = require('express-validator');

// Emails are only trimmed and lowercased — not normalizeEmail(), which
// rewrote Gmail addresses (dots and +tags removed). See utils/userEmail.js.
const registerValidator = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }).withMessage('Name must be at most 80 characters'),
  body('email').trim().isEmail().withMessage('A valid email is required').toLowerCase(),
  body('password')
    .isString()
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be 8 to 128 characters long'),
];

const loginValidator = [
  body('email').trim().isEmail().withMessage('A valid email is required').toLowerCase(),
  body('password').isString().notEmpty().withMessage('Password is required'),
];

const forgotPasswordValidator = [
  body('email').trim().isEmail().withMessage('A valid email is required').toLowerCase(),
];

const resetPasswordValidator = [
  body('password')
    .isString()
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be 8 to 128 characters long'),
];

module.exports = {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
};
