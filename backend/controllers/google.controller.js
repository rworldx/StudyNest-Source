/**
 * Google OAuth Controller
 *
 * Handles Google sign-in for existing users and new user registration flow.
 * Extracted from routes/auth.js.
 */

const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');
const { generateAccessToken, generateRefreshToken, generateOnboardingToken } = require('../services/tokenService');
const loginActivityService = require('../services/loginActivityService');
const { notifyNewDeviceLogin } = require('../services/notificationService');

/**
 * POST /api/auth/google
 */
async function googleAuth(req, res) {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_TOKEN', message: 'Google ID Token is required' }
      });
    }

    const { OAuth2Client } = require('google-auth-library');
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken: token,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
    } catch (verifyError) {
      console.error('Google ID Token verification failed:', verifyError.message);
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Invalid Google ID Token' }
      });
    }

    const payload = ticket.getPayload();
    const { email, name, picture, sub: googleId, email_verified } = payload;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_DATA', message: 'Email not found in Google token' }
      });
    }

    let user = await User.findOne({ email: email.toLowerCase(), isDeleted: { $ne: true } });

    if (user) {
      if (!user.googleId || !user.authProvider) {
        user.googleId = googleId;
        user.authProvider = 'google';
        user.isEmailVerified = true;
        await user.save();
      }

      if (!user.isOnboarded) {
        let pending = await PendingRegistration.findOne({ email: email.toLowerCase() });
        if (!pending) {
          pending = await PendingRegistration.create({
            email: email.toLowerCase(),
            provider: 'google',
            googleSub: googleId,
            googleProfile: { name, picture },
            emailVerified: email_verified === true,
          });
        }
        const onboardingToken = generateOnboardingToken(pending._id);
        return res.json({
          success: true,
          data: {
            onboardingToken,
            pendingId: pending._id,
            needsOnboarding: true,
            completedSteps: pending.completedSteps,
            googleProfile: pending.googleProfile,
          }
        });
      }

      user.lastLogin = new Date();
      await user.save({ validateBeforeSave: false });

      const ip = loginActivityService.getClientIP(req);
      const userAgent = req.headers['user-agent'];
      const deviceId = req.body.deviceId || req.headers['x-device-id'];
      const io = req.app.get('io');
      const { session, isNewDevice } = await loginActivityService.recordSession(user._id, ip, userAgent, deviceId, io);

      const jwtToken = generateAccessToken(user._id, session ? session._id : null);
      const refreshToken = generateRefreshToken(user._id, session ? session._id : null);

      res.json({
        success: true,
        message: 'Google sign-in successful',
        data: {
          token: jwtToken,
          refreshToken,
          user: {
            id: user._id,
            username: user.username,
            email: user.email,
            nickname: user.nickname,
            profileImage: user.profileImage,
            isEmailVerified: user.isEmailVerified,
            isOnboarded: user.isOnboarded,
          }
        }
      });

      if (isNewDevice && session) {
        notifyNewDeviceLogin(io, user._id, session).catch(() => { });
      }
      return;
    }

    // New user — create PendingRegistration (no User yet)
    let pending = await PendingRegistration.findOne({ email: email.toLowerCase() });
    if (pending) {
      pending.provider = 'google';
      pending.googleSub = googleId;
      pending.googleProfile = { name, picture };
      pending.emailVerified = email_verified === true;
      pending.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await pending.save();
    } else {
      pending = await PendingRegistration.create({
        email: email.toLowerCase(),
        provider: 'google',
        googleSub: googleId,
        googleProfile: { name, picture },
        emailVerified: email_verified === true,
      });
    }

    const onboardingToken = generateOnboardingToken(pending._id);

    res.status(201).json({
      success: true,
      message: 'Google registration initiated — complete onboarding.',
      data: {
        onboardingToken,
        pendingId: pending._id,
        needsOnboarding: true,
        completedSteps: pending.completedSteps,
        googleProfile: { name, picture },
      }
    });
  } catch (error) {
    console.error('Google auth error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'GOOGLE_AUTH_ERROR', message: 'Failed to authenticate with Google' }
    });
  }
}

module.exports = { googleAuth };
