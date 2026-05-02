/**
 * Session & Account Controller — login sessions, account deletion
 *
 * Extracted from routes/auth.js.
 */

const bcrypt = require('bcryptjs');
const User = require('../models/User');
const LoginSession = require('../models/LoginSession');
const { cacheManager } = require('../middleware/cache');
const loginActivityService = require('../services/loginActivityService');

// ── Handlers ──

/**
 * DELETE /api/auth/account
 */
async function deleteAccount(req, res) {
  const user = await User.findById(req.user._id);

  if (!user) {
    return res.status(404).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'User not found' }
    });
  }

  // 1. Anonymize unique fields to allow re-registration
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  user.email = `deleted_${user._id}_${randomSuffix}@studynest.local`;
  user.username = `deleted_user_${user._id}_${randomSuffix}`;
  user.phoneNumber = null;

  // 2. Clear PII
  user.nickname = 'Deleted User';
  user.bio = null;
  user.profileImage = null;
  user.profileImagePublicId = null;
  user.location = null;
  user.subjects = [];
  user.interests = [];
  user.experiences = null;
  user.university = null;
  user.institution = null;
  user.department = null;
  user.major = null;
  user.availableTimes = [];
  user.dateOfBirth = null;

  // 3. Security cleanup
  user.password = await bcrypt.hash(Math.random().toString(36), 10);
  user.refreshToken = [];
  user.twoFactorEnabled = false;
  user.twoFactorSecret = undefined;
  user.isEmailVerified = false;
  user.isPhoneVerified = false;
  user.loginAttempts = 0;

  // 4. Mark as deleted
  user.isDeleted = true;
  user.deletedAt = new Date();
  user.isActive = false;
  user.deletionReason = req.body.reason || 'User requested deletion';
  user.deletionType = 'user';

  await user.save();

  // 5. Invalidate cache
  if (cacheManager && cacheManager.invalidateUser) {
    await cacheManager.invalidateUser(user._id);
  }

  res.status(200).json({
    success: true,
    message: 'Account deleted successfully'
  });
}

/**
 * GET /api/auth/sessions
 */
async function getSessions(req, res) {
  let sessions = await LoginSession.find({
    userId: req.user._id,
    expiresAt: { $gt: new Date() },
    isActive: true
  }).sort({ lastActiveAt: -1 });

  // Auto-capture logic: If NO sessions found, but user is currently authenticated,
  // record the current device.
  if (sessions.length === 0 || (req.sessionId && !sessions.find(s => s._id.toString() === req.sessionId))) {
    const ip = loginActivityService.getClientIP(req);
    const userAgent = req.headers['user-agent'];
    const io = req.app.get('io');
    const { session } = await loginActivityService.recordSession(req.user._id, ip, userAgent, req.headers['x-device-id'] || null, io);
    if (session) {
      sessions = [session];
    }
  }

  // Double check current session marking
  if (req.sessionId) {
    sessions.forEach(s => {
      s.isCurrent = (s._id.toString() === req.sessionId);
    });
  }

  res.json({
    success: true,
    data: sessions
  });
}

/**
 * DELETE /api/auth/sessions/others
 */
async function deleteOtherSessions(req, res) {
  const currentSessionId = req.sessionId;

  await LoginSession.updateMany(
    {
      userId: req.user._id,
      _id: { $ne: currentSessionId },
      isActive: true
    },
    {
      $set: {
        isActive: false,
        isCurrent: false,
        revokedAt: new Date(),
        revokedReason: 'logout_other_sessions'
      }
    }
  );

  res.json({ success: true, message: 'All other sessions terminated' });
}

/**
 * DELETE /api/auth/sessions/:id
 */
async function deleteSession(req, res) {
  const session = await LoginSession.findOne({
    _id: req.params.id,
    userId: req.user._id,
    isActive: true
  });

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Session not found or already terminated' } });
  }

  if (req.sessionId && session._id.toString() === req.sessionId.toString()) {
    return res.status(400).json({ success: false, error: { code: 'CANNOT_DELETE_CURRENT', message: "You can't remove the session you're currently using." } });
  }

  session.isActive = false;
  session.isCurrent = false;
  session.revokedAt = new Date();
  session.revokedReason = 'user_requested_delete';
  await session.save();

  res.json({ success: true, message: 'Session terminated' });
}

/**
 * PATCH /api/auth/sessions/:id/trust
 */
async function toggleTrust(req, res) {
  const session = await LoginSession.findOne({
    _id: req.params.id,
    userId: req.user._id
  });

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Session not found' } });
  }

  session.isTrusted = !session.isTrusted;
  await session.save();

  res.json({ success: true, isTrusted: session.isTrusted });
}

module.exports = { deleteAccount, getSessions, deleteOtherSessions, deleteSession, toggleTrust };
