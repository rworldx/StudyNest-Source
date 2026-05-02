/**
 * Register Controller — username checks, signup/register
 *
 * Extracted from routes/auth.js. Route definitions stay in auth.js;
 * this file owns the handler logic only.
 */

const mongoose = require('mongoose');
const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');
const { generateOnboardingToken } = require('../services/tokenService');

// ── Helpers ──

const isDbReady = () => mongoose.connection.readyState === 1;

// ── Handlers ──

/**
 * POST /api/auth/check-username
 */
async function checkUsername(req, res) {
  try {
    const { username } = req.body;
    const existingUser = await User.findOne({
      username: username.toLowerCase(),
      isDeleted: { $ne: true }
    });

    res.json({
      success: true,
      available: !existingUser,
      message: existingUser ? 'Username is already taken' : 'Username is available'
    });
  } catch (error) {
    console.error('Check username error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to check username availability'
      }
    });
  }
}

/**
 * GET /api/auth/check-username/:username
 */
async function checkUsernameGet(req, res) {
  try {
    const { username } = req.params;

    if (!username || username.length < 3 || username.length > 20) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_USERNAME',
          message: 'Username must be between 3 and 20 characters'
        }
      });
    }

    const existingUser = await User.findOne({
      username: username.toLowerCase(),
      isDeleted: { $ne: true }
    });

    res.json({
      success: true,
      available: !existingUser,
      message: existingUser ? 'Username is already taken' : 'Username is available'
    });
  } catch (error) {
    console.error('Check username error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to check username availability'
      }
    });
  }
}

/**
 * POST /api/auth/check-username-exists
 */
async function checkUsernameExists(req, res) {
  try {
    const { username } = req.body;
    const existingUser = await User.findOne({
      username: username.toLowerCase(),
      isDeleted: { $ne: true }
    });

    if (!existingUser) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'Username not found'
        }
      });
    }

    // Generate hints for contact information
    const hasEmail = !!existingUser.email;
    const hasPhone = !!existingUser.phoneNumber;

    let emailHint = '';
    let phoneHint = '';

    if (hasEmail && existingUser.email) {
      const email = existingUser.email;
      const [localPart, domain] = email.split('@');
      emailHint = `${localPart.substring(0, 3)}***@${domain}`;
    }

    if (hasPhone && existingUser.phoneNumber) {
      phoneHint = `***${existingUser.phoneNumber.slice(-4)}`;
    }

    res.json({
      success: true,
      exists: true,
      message: 'Username found',
      data: {
        hasEmail,
        hasPhone,
        emailHint,
        phoneHint
      }
    });
  } catch (error) {
    console.error('Check username exists error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to check username'
      }
    });
  }
}

/**
 * POST /api/auth/signup  (aliased as /register)
 */
async function signup(req, res) {
  if (!isDbReady()) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_WARMING_UP',
        message: 'Server is warming up. Please try again in a moment.'
      }
    });
  }

  try {
    let { email, password } = req.body;

    email = email ? email.trim().toLowerCase() : '';

    const existingUser = await User.findOne({ email, isDeleted: { $ne: true } }).select('_id').lean();
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: { code: 'USER_EXISTS', message: 'Email already registered' }
      });
    }

    let pending = await PendingRegistration.findOne({ email });
    if (pending) {
      pending.passwordHash = password;
      pending.provider = 'password';
      pending.emailVerified = false;
      pending.completedSteps = [];
      pending.draft = {};
      pending.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await pending.save();
    } else {
      pending = await PendingRegistration.create({
        email,
        provider: 'password',
        passwordHash: password,
        emailVerified: false,
      });
    }

    const onboardingToken = generateOnboardingToken(pending._id);

    res.status(201).json({
      success: true,
      message: 'Registration initiated — complete onboarding to create your account.',
      data: {
        onboardingToken,
        pendingId: pending._id,
        needsOnboarding: true,
      }
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SIGNUP_ERROR',
        message: 'Failed to create account',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      }
    });
  }
}

module.exports = { checkUsername, checkUsernameGet, checkUsernameExists, signup };
