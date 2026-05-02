const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('express-async-handler');

// Controllers
const authController = require('../controllers/auth.controller');
const registerController = require('../controllers/register.controller');
const passwordController = require('../controllers/password.controller');
const emailController = require('../controllers/email.controller');
const twoFactorController = require('../controllers/twoFactor.controller');
const googleController = require('../controllers/google.controller');
const sessionController = require('../controllers/session.controller');

// ── Shared middleware ──

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: errors.array()[0].msg,
        details: errors.array()
      }
    });
  }
  next();
};

// ── Validation schemas ──

const validateEmail = body('email').trim().isEmail().withMessage('Please provide a valid email').normalizeEmail();
const validatePassword = body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters');
const validateSignup = [validateEmail, validatePassword];

const validateLogin = [
  body('usernameOrEmail').trim().notEmpty().withMessage('Username or email is required'),
  body('password').notEmpty().withMessage('Password is required')
];

const validateForgotPassword = [
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('contact').trim().notEmpty().withMessage('Email or phone number is required'),
  body('contactType').isIn(['email', 'phone']).withMessage('Contact type must be email or phone')
];

const validateVerifyOTP = [
  body('email').trim().isEmail().withMessage('Please provide a valid email'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits')
];

const validateOTP = body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('OTP must be a 6-digit number');

// ── Routes: Registration ──

router.post('/check-username', [
  body('username').trim().isLength({ min: 3, max: 20 }).withMessage('Username must be between 3 and 20 characters')
], handleValidationErrors, registerController.checkUsername);

router.get('/check-username/:username', registerController.checkUsernameGet);

router.post('/check-username-exists', [
  body('username').trim().notEmpty().withMessage('Username is required')
], handleValidationErrors, registerController.checkUsernameExists);

router.post('/signup', validateSignup, handleValidationErrors, registerController.signup);
router.post('/register', validateSignup, handleValidationErrors, registerController.signup);

// ── Routes: Auth ──

router.post('/login', validateLogin, handleValidationErrors, authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.getMe);

// ── Routes: Google OAuth ──

router.post('/google', asyncHandler(googleController.googleAuth));

// ── Routes: Password ──

router.post('/forgot-password', validateForgotPassword, handleValidationErrors, passwordController.forgotPassword);
router.post('/verify-otp', validateVerifyOTP, handleValidationErrors, passwordController.verifyOTP);

router.post('/change-password', authenticate, [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
], handleValidationErrors, passwordController.changePassword);

router.post('/reset-password', [
  body('username').notEmpty().withMessage('Username is required'),
  body('contact').notEmpty().withMessage('Contact is required'),
  body('contactType').isIn(['email', 'phone']).withMessage('Contact type must be email or phone'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits'),
  body('newPassword').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
], handleValidationErrors, passwordController.resetPassword);

// ── Routes: Email & Phone Verification ──

router.post('/send-email-verification', authenticate, emailController.sendEmailVerification);
router.post('/verify-email', authenticate, [validateOTP], handleValidationErrors, emailController.verifyEmail);
router.post('/send-phone-verification', authenticate, emailController.sendPhoneVerification);
router.post('/verify-phone', authenticate, [validateOTP], handleValidationErrors, emailController.verifyPhone);

router.post('/request-email-change', authenticate, [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newEmail').trim().isEmail().withMessage('Please provide a valid email address').normalizeEmail()
], handleValidationErrors, emailController.requestEmailChange);

router.post('/confirm-email-change', authenticate, [validateOTP], handleValidationErrors, emailController.confirmEmailChange);

router.post('/request-phone-change', authenticate, [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPhone').trim().notEmpty().withMessage('New phone number is required')
], handleValidationErrors, emailController.requestPhoneChange);

router.post('/confirm-phone-change', authenticate, [validateOTP], handleValidationErrors, emailController.confirmPhoneChange);

// ── Routes: Account Deletion ──

router.delete('/account', authenticate, asyncHandler(sessionController.deleteAccount));

// ── Routes: 2FA ──

router.post('/2fa/enable/request', authenticate, asyncHandler(twoFactorController.enableRequest));
router.post('/2fa/enable/verify', authenticate, asyncHandler(twoFactorController.enableVerify));
router.post('/2fa/disable', authenticate, asyncHandler(twoFactorController.disable));
router.post('/2fa/login/verify', asyncHandler(twoFactorController.loginVerify));
router.post('/2fa/login/request', asyncHandler(twoFactorController.loginRequest));

// ── Routes: Login Sessions ──

// Non-parameterised first
router.get('/sessions', authenticate, asyncHandler(sessionController.getSessions));
router.delete('/sessions/others', authenticate, asyncHandler(sessionController.deleteOtherSessions));

// Parameterised
router.delete('/sessions/:id', authenticate, asyncHandler(sessionController.deleteSession));
router.patch('/sessions/:id/trust', authenticate, asyncHandler(sessionController.toggleTrust));

module.exports = router;
