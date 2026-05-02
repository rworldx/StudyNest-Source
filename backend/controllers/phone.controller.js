/**
 * Phone Controller — request OTP, verify, remove, status
 *
 * Extracted from routes/phoneRoutes.js. Route definitions stay in phoneRoutes.js;
 * this file owns the handler logic only.
 */

const User = require('../models/User');
const VerificationToken = require('../models/VerificationToken');
const emailService = require('../services/emailService');
const { generateOTP } = require('../services/otpService');

// ── Constants ──

const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_REQUESTS_PER_HOUR = 3;
const MAX_OTP_REQUESTS_PER_PHONE = 3;
const MAX_VERIFY_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 30;

// ── Helpers ──

const normalizePhone = (phone) => phone.trim().replace(/\s+/g, ' ');
const isValidPhone = (phone) => /^\+\d{1,4}\s?\d{4,15}$/.test(phone);

// ── Handlers ──

/**
 * POST /api/phone/request
 */
async function request(req, res) {
  const { phone } = req.body;

  if (!phone || !isValidPhone(phone)) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_PHONE',
        message: 'Please enter a valid phone number including country code (e.g. +968 91234567)'
      }
    });
  }

  const normalizedPhone = normalizePhone(phone);

  const existingUser = await User.findOne({
    phoneNumber: normalizedPhone,
    isDeleted: { $ne: true },
    _id: { $ne: req.user._id }
  });
  if (existingUser) {
    return res.status(409).json({
      success: false,
      error: {
        code: 'PHONE_EXISTS',
        message: 'This phone number is already registered to another account.'
      }
    });
  }

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  const userRequestCount = await VerificationToken.countDocuments({
    user: req.user._id,
    type: 'phone_verification',
    createdAt: { $gte: oneHourAgo }
  });
  if (userRequestCount >= MAX_OTP_REQUESTS_PER_HOUR) {
    return res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_USER',
        message: "You've requested too many codes. Please wait an hour before trying again."
      }
    });
  }

  const phoneRequestCount = await VerificationToken.countDocuments({
    contact: normalizedPhone,
    type: 'phone_verification',
    createdAt: { $gte: oneHourAgo }
  });
  if (phoneRequestCount >= MAX_OTP_REQUESTS_PER_PHONE) {
    return res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_PHONE',
        message: 'Too many verification requests for this number. Please wait before trying again.'
      }
    });
  }

  const cooldownCutoff = new Date(Date.now() - RESEND_COOLDOWN_SECONDS * 1000);
  const recentToken = await VerificationToken.findOne({
    user: req.user._id,
    type: 'phone_verification',
    createdAt: { $gte: cooldownCutoff }
  });
  if (recentToken) {
    const secondsLeft = Math.ceil(
      (recentToken.createdAt.getTime() + RESEND_COOLDOWN_SECONDS * 1000 - Date.now()) / 1000
    );
    return res.status(429).json({
      success: false,
      error: {
        code: 'RESEND_COOLDOWN',
        message: `Please wait ${secondsLeft} seconds before requesting a new code.`,
        data: { secondsLeft }
      }
    });
  }

  await VerificationToken.deleteMany({ user: req.user._id, type: 'phone_verification' });

  const otp = generateOTP();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  const verificationToken = new VerificationToken({
    user: req.user._id,
    token: otp,
    type: 'phone_verification',
    contact: normalizedPhone,
    expiresAt,
    attempts: 0
  });
  await verificationToken.save();

  await User.updateOne(
    { _id: req.user._id },
    { $set: { pendingPhoneNumber: normalizedPhone } },
    { validateBeforeSave: false }
  );

  const user = await User.findById(req.user._id).select('email nickname');
  try {
    await emailService.sendOTP(user.email, otp, 'phone-verification');
    console.log(`[Phone OTP] Sent to ${user.email} for phone ${normalizedPhone}`);
  } catch (e) {
    console.error('[Phone OTP] Email delivery failed:', e.message);
  }

  return res.json({
    success: true,
    message: `A verification code was sent to ${user.email}`,
    data: { expiresInMinutes: OTP_EXPIRY_MINUTES, cooldownSeconds: RESEND_COOLDOWN_SECONDS }
  });
}

/**
 * POST /api/phone/verify
 */
async function verify(req, res) {
  const { otp } = req.body;

  if (!otp || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_OTP_FORMAT', message: 'Please enter the 6-digit code we sent you.' }
    });
  }

  const token = await VerificationToken.findOne({
    user: req.user._id,
    type: 'phone_verification'
  });

  if (!token) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'NO_PENDING_VERIFICATION',
        message: "No verification in progress. Please request a new code."
      }
    });
  }

  if (token.expiresAt < new Date()) {
    await token.deleteOne();
    return res.status(400).json({
      success: false,
      error: { code: 'OTP_EXPIRED', message: 'Your code has expired. Please request a new one.' }
    });
  }

  token.attempts += 1;

  if (token.attempts > MAX_VERIFY_ATTEMPTS) {
    await token.deleteOne();
    await User.updateOne({ _id: req.user._id }, { $unset: { pendingPhoneNumber: '' } });
    return res.status(429).json({
      success: false,
      error: {
        code: 'MAX_ATTEMPTS_EXCEEDED',
        message: 'Too many incorrect attempts. Please request a new verification code.'
      }
    });
  }

  const isValid = await token.compareToken(otp);
  if (!isValid) {
    await token.save();
    const remaining = MAX_VERIFY_ATTEMPTS - token.attempts;
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_OTP',
        message: `Incorrect code. ${remaining > 0 ? `${remaining} attempt${remaining === 1 ? '' : 's'} remaining.` : 'No attempts remaining.'}`
      }
    });
  }

  const user = await User.findById(req.user._id).select('pendingPhoneNumber');
  if (!user?.pendingPhoneNumber) {
    await token.deleteOne();
    return res.status(400).json({
      success: false,
      error: { code: 'NO_PENDING_PHONE', message: 'No pending phone number found. Please start again.' }
    });
  }

  const conflict = await User.findOne({
    phoneNumber: user.pendingPhoneNumber,
    isDeleted: { $ne: true },
    _id: { $ne: req.user._id }
  });
  if (conflict) {
    await token.deleteOne();
    return res.status(409).json({
      success: false,
      error: { code: 'PHONE_EXISTS', message: 'This phone number has just been registered by another account.' }
    });
  }

  await User.updateOne(
    { _id: req.user._id },
    {
      $set: {
        phoneNumber: user.pendingPhoneNumber,
        isPhoneVerified: true,
        pendingPhoneNumber: null
      }
    },
    { validateBeforeSave: false }
  );

  await token.deleteOne();

  return res.json({
    success: true,
    message: 'Phone number verified and saved successfully.',
    data: { phoneNumber: user.pendingPhoneNumber, isPhoneVerified: true }
  });
}

/**
 * DELETE /api/phone/remove
 */
async function removePhone(req, res) {
  const user = await User.findById(req.user._id).select('phoneNumber twoFactorEnabled');
  if (!user) {
    return res.status(404).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'User not found.' }
    });
  }

  if (!user.phoneNumber) {
    return res.status(400).json({
      success: false,
      error: { code: 'NO_PHONE', message: 'No phone number is linked to your account.' }
    });
  }

  if (user.twoFactorEnabled) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'TWO_FACTOR_ACTIVE',
        message: 'Disable two-factor authentication before removing your phone number.'
      }
    });
  }

  await User.updateOne(
    { _id: req.user._id },
    { $unset: { phoneNumber: '', pendingPhoneNumber: '' }, $set: { isPhoneVerified: false } },
    { validateBeforeSave: false }
  );

  await VerificationToken.deleteMany({ user: req.user._id, type: 'phone_verification' });

  return res.json({ success: true, message: 'Phone number removed successfully.' });
}

/**
 * GET /api/phone/status
 */
async function status(req, res) {
  const cooldownCutoff = new Date(Date.now() - RESEND_COOLDOWN_SECONDS * 1000);
  const recentToken = await VerificationToken.findOne({
    user: req.user._id,
    type: 'phone_verification',
    createdAt: { $gte: cooldownCutoff }
  });

  const hasPending = !!recentToken;
  const secondsLeft = hasPending
    ? Math.max(0, Math.ceil(
      (recentToken.createdAt.getTime() + RESEND_COOLDOWN_SECONDS * 1000 - Date.now()) / 1000
    ))
    : 0;

  return res.json({
    success: true,
    data: {
      hasPendingVerification: hasPending,
      cooldownSeconds: secondsLeft,
      resendAllowed: !hasPending
    }
  });
}

module.exports = { request, verify, removePhone, status };
