const express = require('express');
const rateLimit = require('express-rate-limit');

const {
  register,
  login,
  refreshToken,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
} = require('../controllers/auth.controller');
const requireAuth = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} = require('../validators/auth.validator');

const router = express.Router();

// Each limiter counts per IP, separately, so a busy login form can't use up
// someone's password-reset attempts and so on.
const limiter = (max, windowMinutes, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });

const TOO_MANY = 'Too many attempts, please try again later';
// Brute-force guessing of passwords and reset tokens.
const loginLimiter = limiter(10, 15, TOO_MANY);
const forgotLimiter = limiter(10, 15, TOO_MANY);
const resetLimiter = limiter(10, 15, TOO_MANY);
// Mass account creation by a script.
const registerLimiter = limiter(10, 60, 'Too many sign-ups from this network, please try again later');
// The dashboard refreshes every 15 minutes per tab; this only stops a flood.
const refreshLimiter = limiter(100, 15, TOO_MANY);

router.post('/register', registerLimiter, registerValidator, validate, register);
router.post('/login', loginLimiter, loginValidator, validate, login);
router.post('/refresh-token', refreshLimiter, refreshToken);
router.post('/logout', logout);
router.get('/me', requireAuth, getMe);

router.post('/forgot-password', forgotLimiter, forgotPasswordValidator, validate, forgotPassword);
router.post('/reset-password/:token', resetLimiter, resetPasswordValidator, validate, resetPassword);

module.exports = router;
