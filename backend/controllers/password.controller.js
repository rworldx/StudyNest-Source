/**
 * Password Controller — forgot, verify-otp, reset, change
 *
 * Extracted from routes/auth.js. Route definitions stay in auth.js;
 * this file owns the handler logic only.
 */

const User = require('../models/User');
const VerificationToken = require('../models/VerificationToken');
const emailService = require('../services/emailService');
const { generateOTP } = require('../services/otpService');

// ── Handlers ──

/**
 * POST /api/auth/forgot-password
 */
async function forgotPassword(req, res) {
  try {
    const { username, contact, contactType } = req.body;

    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found'
        }
      });
    }

    // Verify contact matches user's stored contact
    if (contactType === 'email') {
      if (user.email.toLowerCase() !== contact.toLowerCase()) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'EMAIL_MISMATCH',
            message: 'Email does not match the account'
          }
        });
      }
    } else if (contactType === 'phone') {
      const normalizePhone = (phone) => phone ? phone.replace(/\s+/g, '') : '';
      if (normalizePhone(user.phoneNumber) !== normalizePhone(contact)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'PHONE_MISMATCH',
            message: 'Phone number does not match the account'
          }
        });
      }
    }

    // Generate OTP and set expiration (10 minutes)
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // Save OTP to VerificationToken collection
    await VerificationToken.deleteMany({ user: user._id, type: 'forgot-password' });
    const verificationToken = new VerificationToken({
      user: user._id,
      token: otp,
      type: 'forgot-password',
      contact,
      expiresAt
    });
    await verificationToken.save();

    // Send OTP via email (even for phone verification, we send to email since we don't have SMS)
    const emailToSend = contactType === 'email' ? contact : user.email;
    const otpType = contactType === 'phone' ? 'phone-verification' : 'forgot-password';

    const sent = await emailService.sendOTP(emailToSend, otp, otpType);
    if (!sent) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'SEND_VERIFICATION_ERROR',
          message: 'Failed to send verification code. Please check your email configuration.'
        }
      });
    }

    const message = contactType === 'email'
      ? 'An OTP has been sent to your email address. Please check your email and enter the 6-digit code.'
      : 'An OTP has been sent to your registered email address for phone number verification. Please check your email and enter the 6-digit code.';

    res.status(200).json({
      success: true,
      message,
      data: {
        contactType,
        contactHint: contactType === 'email'
          ? `${contact.substring(0, 3)}***@${contact.split('@')[1]}`
          : `***${contact.slice(-4)}`
      }
    });

  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'FORGOT_PASSWORD_ERROR',
        message: 'Failed to process password reset request'
      }
    });
  }
}

/**
 * POST /api/auth/verify-otp
 */
async function verifyOTP(req, res) {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' }
      });
    }

    const verificationToken = await VerificationToken.findOne({
      user: user._id,
      type: 'forgot-password',
      expiresAt: { $gt: Date.now() }
    });

    if (!verificationToken || !(await verificationToken.compareToken(otp))) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_OTP',
          message: 'Invalid or expired OTP'
        }
      });
    }

    res.status(200).json({
      success: true,
      message: 'OTP verified successfully. You can now reset your password.'
    });

  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'VERIFY_OTP_ERROR',
        message: 'Failed to verify OTP'
      }
    });
  }
}

/**
 * POST /api/auth/change-password (authenticated)
 */
async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found'
        }
      });
    }

    // Verify current password
    const isPasswordValid = await user.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_PASSWORD',
          message: 'Current password is incorrect'
        }
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });

  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'CHANGE_PASSWORD_ERROR',
        message: 'Failed to change password'
      }
    });
  }
}

/**
 * POST /api/auth/reset-password
 */
async function resetPassword(req, res) {
  try {
    const { username, contact, contactType, otp, newPassword } = req.body;

    // Find user by username
    const user = await User.findOne({ username }).select('+password');
    if (!user) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found'
        }
      });
    }

    // Verify OTP and reset request via VerificationToken
    const verificationToken = await VerificationToken.findOne({
      user: user._id,
      type: 'forgot-password',
      expiresAt: { $gt: Date.now() }
    });

    if (!verificationToken || !(await verificationToken.compareToken(otp))) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_OTP', message: 'Invalid or expired OTP' }
      });
    }

    // Verify contact matches stored contact in verificationToken
    const storedContact = verificationToken.contact;
    const normalizePhone = (phone) => phone ? phone.replace(/\s+/g, '') : '';

    let contactMatches = false;
    if (contactType === 'email') {
      contactMatches = storedContact.toLowerCase() === contact.toLowerCase();
    } else if (contactType === 'phone') {
      contactMatches = normalizePhone(storedContact) === normalizePhone(contact);
    }

    if (!contactMatches) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CONTACT_MISMATCH',
          message: 'Contact does not match reset request'
        }
      });
    }

    // Update password, delete token
    user.password = String(newPassword || '').trim();
    await user.save();
    await VerificationToken.deleteOne({ _id: verificationToken._id });

    // Send security alert
    try {
      const { notifySecurityAlert } = require('../services/notificationService');
      const io = req.app.get('io');
      notifySecurityAlert(io, user._id, 'Your password was just changed. If you did not make this change, please contact support immediately.').catch(() => { });
    } catch (_err) {
      console.error('Failed to send security alert:', _err.message);
    }

    res.status(200).json({
      success: true,
      message: 'Password has been reset successfully. You can now sign in with your new password.'
    });

  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while resetting password'
      }
    });
  }
}

module.exports = { forgotPassword, verifyOTP, changePassword, resetPassword };
