const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { onboardingAuth } = require('../middleware/auth');
const mongoose = require('mongoose');
const ctrl = require('../controllers/onboarding.controller');

// ── Shared middleware ──

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: errors.array().map(e => e.msg).join(', '),
        fields: errors.array()
      }
    });
  }
  next();
};

const dbReadyMiddleware = (_req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      error: { code: 'SERVICE_WARMING_UP', message: 'Server is warming up. Please try again in a moment.' }
    });
  }
  next();
};

// ── Routes ──

router.post('/initiate', dbReadyMiddleware, [
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
], handleValidationErrors, ctrl.initiate);

router.post('/google/initiate', dbReadyMiddleware, ctrl.googleInitiate);

router.patch('/step/:n', dbReadyMiddleware, onboardingAuth, ctrl.step);

router.post('/complete', dbReadyMiddleware, onboardingAuth, ctrl.complete);

router.get('/status', dbReadyMiddleware, onboardingAuth, ctrl.status);

router.post('/check-username', dbReadyMiddleware, onboardingAuth, [
  body('username').trim().isLength({ min: 3, max: 20 }).withMessage('Username must be 3-20 characters'),
], handleValidationErrors, ctrl.checkUsername);

module.exports = router;
