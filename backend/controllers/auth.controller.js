/**
 * Auth Controller — login, refresh, logout, me
 *
 * Extracted from routes/auth.js. Route definitions stay in auth.js;
 * this file owns the handler logic only.
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const LoginSession = require('../models/LoginSession');
const { generateAccessToken, generateRefreshToken, JWT_SECRET, JWT_REFRESH_SECRET } = require('../services/tokenService');
const loginActivityService = require('../services/loginActivityService');
const { maybeSendInactivityNudge } = require('../services/notificationService');

// ── Helpers ──

const isDbReady = () => mongoose.connection.readyState === 1;

const withTimeout = (promise, ms, code = 'DB_TIMEOUT') =>
  Promise.race([
    promise,
    new Promise((_, reject) => {
      const err = new Error('Database query timed out');
      err.code = code;
      setTimeout(() => reject(err), ms);
    })
  ]);

const SAFE_USER_FIELDS = '_id email username password authProvider status suspension isDeleted ' +
  'nickname profileImage profileImagePublicId bio subjects interests ' +
  'level learningStyle studyStyle availableTimes location country ' +
  'institution university major department academicYear expectedGraduation ' +
  'experiences isOnline isEmailVerified isActive lastSeen createdAt stats ' +
  'preferences twoFactorEnabled twoFactorMethod trustedDevices isOnboarded';

const SAFE_ME_FIELDS = '_id email username status suspension isDeleted ' +
  'nickname profileImage profileImagePublicId bio subjects interests ' +
  'level learningStyle studyStyle availableTimes location country ' +
  'institution university major department academicYear expectedGraduation ' +
  'experiences isOnline isEmailVerified isActive lastSeen lastLogin createdAt stats ' +
  'preferences twoFactorEnabled twoFactorMethod trustedDevices isOnboarded';

// ── Handlers ──

/**
 * POST /api/auth/login
 */
async function login(req, res) {
  if (!isDbReady()) {
    return res.status(503).json({
      success: false,
      error: { code: 'SERVICE_WARMING_UP', message: 'Server is warming up. Please try again in a moment.' }
    });
  }

  const reqStartTime = Date.now();
  const timeLog = [];
  const addTimeLog = (step) => timeLog.push(`${step}:${Date.now() - reqStartTime}ms`);

  const timeoutGuard = setTimeout(() => {
    console.error(`[LOGIN_GUARD_TIMEOUT] Login handler exceeded 8s!`, new Error().stack);
    if (!res.headersSent) {
      res.status(503).json({ success: false, error: { code: 'LOGIN_TIMEOUT', message: 'Login service is temporarily overloaded.' } });
    }
  }, 8000);

  res.on('finish', () => {
    clearTimeout(timeoutGuard);
    addTimeLog('total');
    console.log(`[LOGIN_TIMING] ${timeLog.join(' | ')}`);
  });

  try {
    addTimeLog('start');

    const ident = String(req.body.usernameOrEmail || req.body.email || '').trim();
    if (!ident) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Username or email is required' }
      });
    }

    let { password } = req.body;
    let usernameOrEmail = ident;

    const realIp = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.ip;
    console.log(`[Login IP Debug] realIp: ${realIp} (req.ip: ${req.ip}), x-forwarded-for: ${req.headers['x-forwarded-for'] || 'none'}`);

    // Query construction with optional hint support
    let userQuery = null;
    let hintToUse = null;

    if (usernameOrEmail.includes('@')) {
      const emailLower = usernameOrEmail.toLowerCase();
      userQuery = { email: emailLower, isDeleted: { $ne: true } };
      hintToUse = 'users_email_unique_active';
    } else {
      const usernameLower = usernameOrEmail.toLowerCase();
      userQuery = { username: usernameLower, isDeleted: { $ne: true } };
      hintToUse = 'users_username_unique_active';
    }

    addTimeLog('db_find_start');
    let user;
    try {
      const q = User.findOne(userQuery)
        .select(SAFE_USER_FIELDS)
        .maxTimeMS(4000)
        .lean();

      if (process.env.LOGIN_USE_HINT === 'true') {
        q.hint(hintToUse);
      }

      user = await withTimeout(q.exec(), 5000, 'LOGIN_DB_TIMEOUT');
    } catch (e) {
      if (e.code === 'LOGIN_DB_TIMEOUT') {
        console.error('[LOGIN_DB_TIMEOUT] Query timed out after 5s.');
        addTimeLog('db_find_timeout');
        if (!res.headersSent) {
          return res.status(503).json({ success: false, error: { code: 'LOGIN_DB_TIMEOUT', message: 'Database is slow. Please try again.' } });
        }
        return;
      }
      if (e.code === 50 || e.codeName === 'MaxTimeMSExpired') {
        console.error('[LOGIN_DB_TIMEOUT] maxTimeMS exceeded (4s server-side).');
        addTimeLog('db_find_maxtime');
        if (!res.headersSent) {
          return res.status(503).json({ success: false, error: { code: 'LOGIN_DB_TIMEOUT', message: 'Database is slow. Please try again.' } });
        }
        return;
      }
      if (e.message && e.message.includes('hint provided does not correspond')) {
        console.error(`[LOGIN_HINT_INVALID] MongoDB rejected hint: ${hintToUse || 'unknown'}. Error:`, e.message);
        return res.status(500).json({ success: false, error: { code: 'LOGIN_HINT_INVALID', message: 'Database configuration error (invalid index hint). Please contact support.' } });
      }
      throw e;
    }
    addTimeLog('db_find_end');

    if (!user) {
      console.log('[Login Failed] User not found in DB');
      return res.status(401).json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username/email or password' } });
    }

    console.log(`[Login Info] User found: ${user._id} (${user.username})`);

    // Google-only account: registered via Google OAuth and never set a password
    if (user.authProvider === 'google' && !user.password) {
      console.log('[Login Failed] Google-only account attempted password login');
      return res.status(401).json({
        success: false,
        error: {
          code: 'GOOGLE_ACCOUNT',
          message: 'This account was created using Google. Please sign in with Google or use "Forgot Password" to set a password.'
        }
      });
    }

    // Check password
    let isPasswordValid = false;
    try {
      addTimeLog('bcrypt_start');
      if (user.password) {
        isPasswordValid = await bcrypt.compare(password, user.password);
      }
      addTimeLog('bcrypt_end');
    } catch (e) {
      console.error('[Login Error] bcrypt.compare failed:', e.message);
    }

    if (!isPasswordValid) {
      console.log('[Login Failed] Password mismatch');
      return res.status(401).json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username/email or password' } });
    }

    // Enforce status (suspended/banned)
    if (user.status === 'banned') {
      console.log('[Login Failed] User is banned');
      return res.status(403).json({ success: false, error: { code: 'USER_BANNED', message: 'Your account has been permanently banned.' } });
    }

    if (user.status === 'suspended') {
      const now = new Date();
      const suspUntil = user.suspension?.until ? new Date(user.suspension.until) : null;
      if (suspUntil && suspUntil > now) {
        console.log('[Login Failed] User is suspended');
        return res.status(403).json({
          success: false,
          error: { code: 'USER_SUSPENDED', message: `Your account is suspended until ${suspUntil.toLocaleDateString()}. Reason: ${user.suspension.reason || 'None'}` }
        });
      } else {
        User.updateOne({ _id: user._id }, { $set: { status: 'active' }, $unset: { suspension: 1 } })
          .catch(err => console.error('[Login] Failed to clear expired suspension:', err.message));
      }
    }

    // Update last login (fire-and-forget)
    User.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } })
      .catch(err => console.error('[Login Error] Update lastLogin:', err.message));

    // JWT_SECRET imported from tokenService (validated at startup)

    // --- 2FA Check & Device Trust ---
    if (user.twoFactorEnabled) {
      const cookies = req.headers.cookie;
      let isTrusted = false;
      if (cookies) {
        const match = cookies.match(/trustDevice=([^;]+)/);
        if (match) {
          const deviceId = match[1];
          const trustedDevice = user.trustedDevices?.find(d => d.deviceId === deviceId && d.expiresAt > new Date());
          if (trustedDevice) {
            isTrusted = true;
            console.log(`[Login Info] 2FA bypassed via trusted device: ${deviceId}`);
          }
        }
      }

      if (!isTrusted) {
        const tempToken = jwt.sign(
          { userId: user._id, requires2FA: true },
          JWT_SECRET,
          { expiresIn: '5m' }
        );
        console.log('[Login Info] 2FA required for user');
        return res.status(200).json({ success: true, requires2FA: true, tempToken });
      }
    }

    // Record login session synchronously to get sessionId
    addTimeLog('record_session_start');
    const realIpForRecord = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.ip;
    const ip = realIpForRecord;
    const userAgent = req.headers['user-agent'];
    const deviceId = req.body.deviceId || req.headers['x-device-id'];
    const io = req.app.get('io');
    const { session } = await loginActivityService.recordSession(user._id, ip, userAgent, deviceId, io);
    addTimeLog('record_session_end');

    // Trigger inactivity nudge BEFORE we update lastSeen
    maybeSendInactivityNudge(io, user).catch(e => console.error('[NUDGE_FAIL]', e));

    // Generate JWT tokens with sessionId
    addTimeLog('jwt_start');
    const token = generateAccessToken(user._id, session ? session._id : null);
    const refreshToken = generateRefreshToken(user._id, session ? session._id : null);
    addTimeLog('jwt_end');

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
      department: user.department || '',
      academicYear: user.academicYear || '',
      expectedGraduation: user.expectedGraduation,
      experiences: user.experiences || '',
      isOnline: !!user.isOnline,
      isEmailVerified: !!user.isEmailVerified,
      isActive: user.isActive !== false,
      lastSeen: user.lastSeen || new Date(),
      createdAt: user.createdAt,
      stats: user.stats || { totalStudyHours: 0, totalStudyMinutes: 0, currentStreak: 0, longestStreak: 0 },
      preferences: user.preferences || {},
      twoFactorEnabled: !!user.twoFactorEnabled,
      phoneNumber: user.phoneNumber || '',
      countryCode: user.countryCode || '',
      dateOfBirth: user.dateOfBirth,
      isPrivate: !!user.isPrivate,
      isOnboarded: !!user.isOnboarded,
      lastLogin: user.lastLogin
    };

    res.json({ success: true, message: 'Login successful', token, user: userResponse, refreshToken });

  } catch (error) {
    const traceId = `login_${Date.now()}`;
    console.error(`[LOGIN_500] [${traceId}] Exception caught in login handler:`, {
      name: error.name, code: error.code, message: error.message,
      errmsg: error.errmsg, errorLabels: error.errorLabels, stack: error.stack
    });

    if (error.code === 'LOGIN_DB_TIMEOUT' || error.message?.includes('timed out')) {
      if (!res.headersSent) {
        return res.status(503).json({ success: false, error: { code: 'LOGIN_DB_TIMEOUT', message: 'Database is slow. Please try again.' } });
      }
      return;
    }

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: {
          code: 'LOGIN_ERROR',
          message: 'An internal login error occurred. Please try again or contact support if the issue persists.',
          traceId: process.env.NODE_ENV === 'development' ? traceId : undefined,
          details: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
      });
    }
  }
}

/**
 * POST /api/auth/refresh
 */
async function refresh(req, res) {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) {
      return res.status(400).json({ success: false, error: { code: 'NO_REFRESH_TOKEN', message: 'Refresh token is required' } });
    }

    // JWT_REFRESH_SECRET imported from tokenService (validated at startup)
    let payload;
    try {
      payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET, { issuer: 'studynest-api', audience: 'studynest-client' });
    } catch (_e) {
      return res.status(401).json({ success: false, error: { code: 'INVALID_REFRESH_TOKEN', message: 'Invalid or expired refresh token' } });
    }

    const user = await User.findById(payload.userId).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }

    const newToken = generateAccessToken(user._id, payload.sessionId || null);
    return res.json({ success: true, token: newToken });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({ success: false, error: { code: 'REFRESH_ERROR', message: 'Failed to refresh token' } });
  }
}

/**
 * POST /api/auth/logout
 */
async function logout(req, res) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      // JWT_SECRET imported from tokenService (validated at startup)
      try {
        const decoded = jwt.verify(authHeader.substring(7), JWT_SECRET, { issuer: 'studynest-api', audience: 'studynest-client' });
        if (decoded.sessionId) {
          await LoginSession.findByIdAndUpdate(decoded.sessionId, { isCurrent: false, isActive: false });
        }
        if (decoded.userId) {
          await User.findByIdAndUpdate(decoded.userId, { isOnline: false, lastSeen: new Date() });
        }
      } catch {
        // Token expired or invalid — still allow logout to succeed
      }
    }
    res.json({ success: true, message: 'Logged out successfully' });
  } catch {
    res.json({ success: true, message: 'Logged out successfully' });
  }
}

/**
 * GET /api/auth/me
 */
async function getMe(req, res) {
  try {
    const user = await User.findById(req.user._id)
      .select(SAFE_ME_FIELDS)
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }

    res.json({ success: true, data: { user } });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to get user data' } });
  }
}

module.exports = { login, refresh, logout, getMe };
