/**
 * Email & Phone Verification Controller
 *
 * Handles email/phone verification, and email/phone change flows.
 * Extracted from routes/auth.js.
 */

const User = require('../models/User');
const VerificationToken = require('../models/VerificationToken');
const emailService = require('../services/emailService');
const { generateOTP } = require('../services/otpService');

// ── Handlers ──

/**
 * POST /api/auth/send-email-verification
 */
async function sendEmailVerification(req, res) {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' }
      });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        error: { code: 'EMAIL_ALREADY_VERIFIED', message: 'Email is already verified' }
      });
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await VerificationToken.deleteMany({ user: user._id, type: 'email-verification' });
    const verificationToken = new VerificationToken({
      user: user._id,
      token: otp,
      type: 'email-verification',
      contact: user.email,
      expiresAt
    });
    await verificationToken.save();

    const sent = await emailService.sendOTP(user.email, otp, 'email-verification');
    if (!sent) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'SEND_VERIFICATION_ERROR',
          message: 'Failed to send verification email. Please check your internet connection or email configuration.'
        }
      });
    }

    res.status(200).json({
      success: true,
      message: 'Verification code sent to your email address'
    });

  } catch (error) {
    console.error('Send email verification error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SEND_VERIFICATION_ERROR', message: 'Failed to send verification code' }
    });
  }
}

/**
 * POST /api/auth/verify-email
 */
async function verifyEmail(req, res) {
  try {
    const { otp } = req.body;

    const verificationToken = await VerificationToken.findOne({
      user: req.user._id,
      type: 'email-verification',
      expiresAt: { $gt: Date.now() }
    });

    if (!verificationToken || !(await verificationToken.compareToken(otp))) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_OTP', message: 'Invalid or expired verification code' }
      });
    }

    await User.findByIdAndUpdate(req.user._id, { isEmailVerified: true });
    await VerificationToken.deleteOne({ _id: verificationToken._id });

    res.status(200).json({
      success: true,
      message: 'Email verified successfully'
    });

  } catch (error) {
    console.error('Verify email error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'VERIFY_EMAIL_ERROR', message: 'Failed to verify email' }
    });
  }
}

/**
 * POST /api/auth/send-phone-verification
 */
async function sendPhoneVerification(req, res) {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' }
      });
    }

    if (user.isPhoneVerified) {
      return res.status(400).json({
        success: false,
        error: { code: 'PHONE_ALREADY_VERIFIED', message: 'Phone number is already verified' }
      });
    }

    if (!user.phoneNumber) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_PHONE_NUMBER', message: 'No phone number registered' }
      });
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await VerificationToken.deleteMany({ user: user._id, type: 'phone-verification' });
    const verificationToken = new VerificationToken({
      user: user._id,
      token: otp,
      type: 'phone-verification',
      contact: user.phoneNumber,
      expiresAt
    });
    await verificationToken.save();

    // Send OTP to email (fallback since we don't have SMS)
    const sent = await emailService.sendOTP(user.email, otp, 'phone-verification');
    if (!sent) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'SEND_VERIFICATION_ERROR',
          message: 'Failed to send verification code. Please check your email configuration.'
        }
      });
    }

    res.status(200).json({
      success: true,
      message: 'Verification code sent to your registered email address'
    });

  } catch (error) {
    console.error('Send phone verification error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SEND_VERIFICATION_ERROR', message: 'Failed to send verification code' }
    });
  }
}

/**
 * POST /api/auth/verify-phone
 */
async function verifyPhone(req, res) {
  try {
    const { otp } = req.body;

    const verificationToken = await VerificationToken.findOne({
      user: req.user._id,
      type: 'phone-verification',
      expiresAt: { $gt: Date.now() }
    });

    if (!verificationToken || !(await verificationToken.compareToken(otp))) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_OTP', message: 'Invalid or expired verification code' }
      });
    }

    await User.findByIdAndUpdate(req.user._id, { isPhoneVerified: true });
    await VerificationToken.deleteOne({ _id: verificationToken._id });

    res.status(200).json({
      success: true,
      message: 'Phone number verified successfully'
    });

  } catch (error) {
    console.error('Verify phone error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'VERIFY_PHONE_ERROR', message: 'Failed to verify phone number' }
    });
  }
}

/**
 * POST /api/auth/request-email-change
 */
async function requestEmailChange(req, res) {
  try {
    const { currentPassword, newEmail } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' }
      });
    }

    const isPasswordValid = await user.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_PASSWORD', message: 'Current password is incorrect' }
      });
    }

    const existingUser = await User.findOne({ email: newEmail.toLowerCase() });
    if (existingUser && existingUser._id.toString() !== user._id.toString()) {
      return res.status(400).json({
        success: false,
        error: { code: 'EMAIL_IN_USE', message: 'This email is already registered to another account' }
      });
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await VerificationToken.deleteMany({ user: user._id, type: 'email-change' });
    const verificationToken = new VerificationToken({
      user: user._id,
      token: otp,
      type: 'email-change',
      contact: newEmail.toLowerCase(),
      expiresAt
    });
    await verificationToken.save();

    const sent = await emailService.sendOTP(newEmail, otp, 'email-change');
    if (!sent) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'SEND_VERIFICATION_ERROR',
          message: 'Failed to send verification code. Please check your email configuration.'
        }
      });
    }

    res.status(200).json({
      success: true,
      message: 'Verification code sent to your new email address'
    });

  } catch (error) {
    console.error('Request email change error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'EMAIL_CHANGE_ERROR', message: 'Failed to process email change request' }
    });
  }
}

/**
 * POST /api/auth/confirm-email-change
 */
async function confirmEmailChange(req, res) {
  try {
    const { otp } = req.body;

    const verificationToken = await VerificationToken.findOne({
      user: req.user._id,
      type: 'email-change',
      expiresAt: { $gt: Date.now() }
    });

    if (!verificationToken || !(await verificationToken.compareToken(otp))) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_OTP', message: 'Invalid or expired verification code' }
      });
    }

    await User.findByIdAndUpdate(req.user._id, {
      email: verificationToken.contact,
      isEmailVerified: true
    });
    await VerificationToken.deleteOne({ _id: verificationToken._id });

    res.status(200).json({
      success: true,
      message: 'Email updated successfully'
    });

  } catch (error) {
    console.error('Confirm email change error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'EMAIL_CHANGE_ERROR', message: 'Failed to confirm email change' }
    });
  }
}

/**
 * POST /api/auth/request-phone-change
 */
async function requestPhoneChange(req, res) {
  try {
    const { currentPassword, newPhone } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' }
      });
    }

    const isPasswordValid = await user.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_PASSWORD', message: 'Current password is incorrect' }
      });
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await VerificationToken.deleteMany({ user: user._id, type: 'phone-change' });
    const verificationToken = new VerificationToken({
      user: user._id,
      token: otp,
      type: 'phone-change',
      contact: newPhone,
      expiresAt
    });
    await verificationToken.save();

    const sent = await emailService.sendOTP(user.email, otp, 'phone-change');
    if (!sent) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'SEND_VERIFICATION_ERROR',
          message: 'Failed to send verification code. Please check your email configuration.'
        }
      });
    }

    res.status(200).json({
      success: true,
      message: 'Verification code sent to your registered email address'
    });

  } catch (error) {
    console.error('Request phone change error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'PHONE_CHANGE_ERROR', message: 'Failed to process phone number change request' }
    });
  }
}

/**
 * POST /api/auth/confirm-phone-change
 */
async function confirmPhoneChange(req, res) {
  try {
    const { otp } = req.body;

    const verificationToken = await VerificationToken.findOne({
      user: req.user._id,
      type: 'phone-change',
      expiresAt: { $gt: Date.now() }
    });

    if (!verificationToken || !(await verificationToken.compareToken(otp))) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_OTP', message: 'Invalid or expired verification code' }
      });
    }

    await User.findByIdAndUpdate(req.user._id, {
      phoneNumber: verificationToken.contact,
      isPhoneVerified: true
    });
    await VerificationToken.deleteOne({ _id: verificationToken._id });

    res.status(200).json({
      success: true,
      message: 'Phone number updated successfully'
    });

  } catch (error) {
    console.error('Confirm phone change error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'PHONE_CHANGE_ERROR', message: 'Failed to confirm phone number change' }
    });
  }
}

module.exports = {
  sendEmailVerification,
  verifyEmail,
  sendPhoneVerification,
  verifyPhone,
  requestEmailChange,
  confirmEmailChange,
  requestPhoneChange,
  confirmPhoneChange,
};
