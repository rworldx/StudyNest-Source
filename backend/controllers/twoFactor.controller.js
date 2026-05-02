/**
 * Two-Factor Authentication Controller
 *
 * Handles 2FA enable/disable, login verification, and OTP resend.
 * Extracted from routes/auth.js.
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const VerificationToken = require('../models/VerificationToken');
const emailService = require('../services/emailService');
const loginActivityService = require('../services/loginActivityService');
const { generateAccessToken, generateRefreshToken, JWT_SECRET } = require('../services/tokenService');
const { generateOTP } = require('../services/otpService');

const generateBackupCodes = () => {
  const codes = [];
  for (let i = 0; i < 8; i++) {
    codes.push(crypto.randomBytes(4).toString('hex'));
  }
  return codes;
};

// ── Handlers ──

/**
 * POST /api/auth/2fa/enable/request
 */
async function enableRequest(req, res) {
  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ success: false, error: { code: 'REQ_PASSWORD', message: 'Password is required' } });
  }

  const user = await User.findById(req.user._id).select('+password +email');
  if (!user) return res.status(404).json({ success: false });

  if (user.twoFactorEnabled) {
    return res.status(400).json({ success: false, error: { code: '2FA_ALREADY_ENABLED', message: '2FA is already enabled' } });
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return res.status(401).json({ success: false, error: { code: 'INVALID_PASSWORD', message: 'Incorrect password' } });
  }

  // Rate Limiting Check (Max 3 active tokens within 1 hour)
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const attemptCount = await VerificationToken.countDocuments({
    user: user._id,
    type: '2fa',
    createdAt: { $gt: oneHourAgo }
  });

  if (attemptCount >= 3) {
    return res.status(429).json({ success: false, error: { code: 'RATE_LIMIT', message: 'Too many requests. Please try again later.' } });
  }

  const otp = generateOTP();

  await VerificationToken.create({
    user: user._id,
    token: otp,
    type: '2fa',
    contact: user.email,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000)
  });

  try {
    const sent = await emailService.sendOTP(user.email, otp, 'Two-Factor Authentication Setup');
    if (!sent) {
      return res.status(500).json({
        success: false,
        error: { code: 'SEND_VERIFICATION_ERROR', message: 'Failed to send verification code. Please check your email configuration.' }
      });
    }
  } catch (e) {
    console.error('Failed to send 2FA OTP email:', e.message);
    return res.status(500).json({ success: false, error: { code: 'EMAIL_FAILED', message: 'Failed to send verification code' } });
  }

  res.json({ success: true, message: 'Verification code sent to your email' });
}

/**
 * POST /api/auth/2fa/enable/verify
 */
async function enableVerify(req, res) {
  const { otp } = req.body;
  if (!otp) {
    return res.status(400).json({ success: false, error: { code: 'REQ_OTP', message: 'Verification code is required' } });
  }

  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ success: false });

  const tokens = await VerificationToken.find({ user: user._id, type: '2fa' }).sort({ createdAt: -1 });
  if (!tokens.length) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_OTP', message: 'Verification code expired or invalid. Please request a new one.' } });
  }

  const currentToken = tokens[0];

  if (currentToken.attempts >= 5) {
    await VerificationToken.deleteMany({ user: user._id, type: '2fa' });
    return res.status(400).json({ success: false, error: { code: 'MAX_ATTEMPTS', message: 'Too many failed attempts. Please request a new code.' } });
  }

  const isMatch = await currentToken.compareToken(otp);
  if (!isMatch) {
    currentToken.attempts += 1;
    await currentToken.save();
    return res.status(400).json({ success: false, error: { code: 'INVALID_OTP', message: 'Invalid verification code' } });
  }

  await VerificationToken.deleteMany({ user: user._id, type: '2fa' });

  const plainBackupCodes = generateBackupCodes();
  const hashedBackupCodes = await Promise.all(plainBackupCodes.map(c => bcrypt.hash(c, 10)));

  user.twoFactorEnabled = true;
  user.twoFactorMethod = 'email';
  user.twoFactorBackupCodes = hashedBackupCodes;
  user.twoFactorEnabledAt = new Date();

  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'Two-Factor Authentication successfully enabled',
    backupCodes: plainBackupCodes
  });
}

/**
 * POST /api/auth/2fa/disable
 */
async function disable(req, res) {
  const { password, code } = req.body;

  if (!password || !code) {
    return res.status(400).json({ success: false, error: { code: 'MISSING_DATA', message: 'Password and a verification code are required' } });
  }

  const user = await User.findById(req.user._id).select('+password +email');
  if (!user || !user.twoFactorEnabled) {
    return res.status(400).json({ success: false, error: { code: 'NOT_ENABLED', message: '2FA is not enabled' } });
  }

  const isPassMatch = await user.comparePassword(password);
  if (!isPassMatch) {
    return res.status(401).json({ success: false, error: { code: 'INVALID_PASSWORD', message: 'Incorrect password' } });
  }

  let codeValid = false;

  // 1. Check Backup Codes
  for (let i = 0; i < user.twoFactorBackupCodes.length; i++) {
    const isBackupMatch = await bcrypt.compare(code, user.twoFactorBackupCodes[i]);
    if (isBackupMatch) {
      codeValid = true;
      break;
    }
  }

  // 2. Check Active OTP
  if (!codeValid) {
    const tokens = await VerificationToken.find({ user: user._id, type: '2fa' }).sort({ createdAt: -1 });
    if (tokens.length > 0) {
      const isOtpMatch = await tokens[0].compareToken(code);
      if (isOtpMatch) {
        codeValid = true;
        await VerificationToken.deleteMany({ user: user._id, type: '2fa' });
      }
    }
  }

  if (!codeValid) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_CODE', message: 'Invalid verification code or backup code' } });
  }

  user.twoFactorEnabled = false;
  user.twoFactorMethod = 'none';
  user.twoFactorBackupCodes = [];
  user.twoFactorEnabledAt = undefined;
  await user.save({ validateBeforeSave: false });

  res.json({ success: true, message: 'Two-Factor Authentication disabled' });
}

/**
 * POST /api/auth/2fa/login/verify
 */
async function loginVerify(req, res) {
  const { tempToken, code, trustDevice } = req.body;

  if (!tempToken || !code) {
    return res.status(400).json({ success: false, error: { code: 'MISSING_DATA', message: 'Missing required 2FA data' } });
  }

  // JWT_SECRET imported from tokenService (validated at startup)

  let decoded;
  try {
    decoded = jwt.verify(tempToken, JWT_SECRET);
  } catch (_err) {
    return res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Session expired. Please log in again.' } });
  }

  if (!decoded.requires2FA) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Invalid session token' } });
  }

  const user = await User.findById(decoded.userId).select('+email +username +profileImage');
  if (!user || (!user.twoFactorEnabled && user.isDeleted !== true)) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_STATE', message: 'Account state changed. Please try again.' } });
  }

  let codeValid = false;
  let usedBackupCodeIndex = -1;

  // 1. Check Backup Codes
  for (let i = 0; i < user.twoFactorBackupCodes.length; i++) {
    const isBackupMatch = await bcrypt.compare(code, user.twoFactorBackupCodes[i]);
    if (isBackupMatch) {
      codeValid = true;
      usedBackupCodeIndex = i;
      break;
    }
  }

  // 2. Check Active OTP
  if (!codeValid) {
    const tokens = await VerificationToken.find({ user: user._id, type: '2fa' }).sort({ createdAt: -1 });
    if (tokens.length > 0) {
      const currentToken = tokens[0];

      if (currentToken.attempts >= 5) {
        await VerificationToken.deleteMany({ user: user._id, type: '2fa' });
        return res.status(400).json({ success: false, error: { code: 'MAX_ATTEMPTS', message: 'Too many failed attempts. Please login again.' } });
      }

      const isOtpMatch = await currentToken.compareToken(code);
      if (isOtpMatch) {
        codeValid = true;
        await VerificationToken.deleteMany({ user: user._id, type: '2fa' });
      } else {
        currentToken.attempts += 1;
        await currentToken.save();
      }
    }
  }

  if (!codeValid) {
    return res.status(401).json({ success: false, error: { code: 'INVALID_CODE', message: 'Invalid verification code' } });
  }

  if (usedBackupCodeIndex > -1) {
    user.twoFactorBackupCodes.splice(usedBackupCodeIndex, 1);
  }

  user.twoFactorLastUsedAt = new Date();

  // Trusted device handling
  if (trustDevice) {
    const deviceId = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    user.trustedDevices.push({ deviceId, expiresAt });

    res.cookie('trustDevice', deviceId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      expires: expiresAt
    });
  }

  await user.save({ validateBeforeSave: false });

  // Record login session
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.ip;
  const userAgent = req.headers['user-agent'];
  const deviceId = req.body.deviceId || req.headers['x-device-id'] || 'unknown-2fa-device';
  const io = req.app.get('io');
  const { session } = await loginActivityService.recordSession(user._id, ip, userAgent, deviceId, io);

  const token = generateAccessToken(user._id, session ? session._id : null);
  const refreshToken = generateRefreshToken(user._id, session ? session._id : null);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  const userResponse = {
    _id: user._id,
    email: user.email,
    username: user.username,
    nickname: user.nickname || user.username,
    profileImage: user.profileImage,
    profileImagePublicId: user.profileImagePublicId,
    bio: user.bio,
    subjects: user.subjects || [],
    interests: user.interests || [],
    level: user.level || 'intermediate',
    learningStyle: user.learningStyle || 'visual',
    studyStyle: user.studyStyle || 'visual',
    availableTimes: user.availableTimes || [],
    location: user.location || { country: '', city: '' },
    country: user.country || '',
    institution: user.institution || '',
    university: user.university || '',
    major: user.major || '',
    needsOnboarding: user.needsOnboarding,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    phoneNumber: user.phoneNumber,
    twoFactorEnabled: user.twoFactorEnabled,
    role: user.role
  };

  res.json({
    success: true,
    token,
    user: userResponse
  });
}

/**
 * POST /api/auth/2fa/login/request
 */
async function loginRequest(req, res) {
  const { tempToken } = req.body;
  if (!tempToken) {
    return res.status(400).json({ success: false, error: { code: 'MISSING_DATA', message: 'Missing required data' } });
  }

  // JWT_SECRET imported from tokenService (validated at startup)

  let decoded;
  try {
    decoded = jwt.verify(tempToken, JWT_SECRET);
  } catch (_err) {
    return res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Session expired. Please log in again.' } });
  }

  const user = await User.findById(decoded.userId).select('+email');
  if (!user || (!user.twoFactorEnabled && user.isDeleted !== true)) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_STATE', message: 'Invalid request' } });
  }

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const attemptCount = await VerificationToken.countDocuments({
    user: user._id,
    type: '2fa',
    createdAt: { $gt: oneHourAgo }
  });

  if (attemptCount >= 5) {
    return res.status(429).json({ success: false, error: { code: 'RATE_LIMIT', message: 'Too many requests. Please try again later.' } });
  }

  const otp = generateOTP();

  await VerificationToken.create({
    user: user._id,
    token: otp,
    type: '2fa',
    contact: user.email,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000)
  });

  try {
    const sent = await emailService.sendOTP(user.email, otp, 'Two-Factor Authentication Login');
    if (!sent) {
      return res.status(500).json({
        success: false,
        error: { code: 'SEND_VERIFICATION_ERROR', message: 'Failed to send verification code. Please check your email configuration.' }
      });
    }
  } catch (e) {
    console.error('Failed to send 2FA OTP email:', e.message);
    return res.status(500).json({ success: false, error: { code: 'EMAIL_FAILED', message: 'Failed to send verification code' } });
  }

  res.json({ success: true, message: 'Verification code sent to your email' });
}

module.exports = { enableRequest, enableVerify, disable, loginVerify, loginRequest };
