const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');
const LoginSession = require('../models/LoginSession');
const loginActivityService = require('../services/loginActivityService');
const { JWT_SECRET, JWT_REFRESH_SECRET, verifyToken } = require('../services/tokenService');

// Authentication middleware
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'NO_TOKEN',
          message: 'Access token is required'
        }
      });
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    try {
      const decoded = verifyToken(token, JWT_SECRET);

      if (decoded.scope === 'onboarding') {
        return res.status(403).json({
          success: false,
          error: { code: 'ONBOARDING_TOKEN', message: 'Onboarding token cannot access this endpoint.' }
        });
      }

      // Find user and check if account is active
      const user = await User.findById(decoded.userId).select('+refreshTokens');

      if (!user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User account not found'
          }
        });
      }

      if (!user.isActive || user.isDeleted) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'ACCOUNT_INACTIVE',
            message: 'User account is inactive or has been deleted'
          }
        });
      }

      // Elite: Enforce status (suspended/banned)
      if (user.status === 'banned') {
        return res.status(403).json({
          success: false,
          error: { code: 'USER_BANNED', message: 'Your account has been permanently banned.' }
        });
      }

      if (user.status === 'suspended') {
        const now = new Date();
        if (user.suspension && user.suspension.until && user.suspension.until > now) {
          return res.status(403).json({
            success: false,
            error: {
              code: 'USER_SUSPENDED',
              message: `Your account is suspended until ${user.suspension.until.toLocaleDateString()}. Reason: ${user.suspension.reason || 'None'}`
            }
          });
        } else {
          // Suspension expired, reactivate
          user.status = 'active';
          user.suspension = undefined;
          await user.save({ validateBeforeSave: false });
        }
      }

      // Update last seen (asynchronously)
      user.updateLastSeen().catch(err => {
        console.error('Error updating last seen:', err);
      });

      // Session Validation & Activity Update
      if (decoded.sessionId) {
        const session = await LoginSession.findById(decoded.sessionId);
        if (!session || !session.isActive) {
          return res.status(401).json({
            success: false,
            error: {
              code: 'SESSION_TERMINATED',
              message: 'Session has been terminated. Please log in again.'
            }
          });
        }

        // Update activity with throttling (handled inside service)
        loginActivityService.updateActivity(decoded.sessionId).catch(() => { });
        req.sessionId = decoded.sessionId;
      }

      req.user = {
        _id: user._id,
        id: user._id.toString(),
        email: user.email,
        username: user.username,
        nickname: user.nickname,
        profileImage: user.profileImage,
        isEmailVerified: user.isEmailVerified,
        isOnboarded: user.isOnboarded,
        preferences: user.preferences,
        stats: user.stats
      };

      next();
    } catch (_tokenError) {
      if (_tokenError.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          error: {
            code: 'TOKEN_EXPIRED',
            message: 'Access token has expired'
          }
        });
      } else if (_tokenError.name === 'JsonWebTokenError') {
        return res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_TOKEN',
            message: 'Invalid access token'
          }
        });
      } else {
        throw _tokenError;
      }
    }
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(500).json({
      success: false,
      error: {
        code: 'AUTH_ERROR',
        message: 'Authentication failed'
      }
    });
  }
};

// Optional authentication middleware (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(); // Continue without authentication
    }

    const token = authHeader.substring(7);

    try {
      const decoded = verifyToken(token, JWT_SECRET);

      // STRICT: Only find existing user. NEVER create.
      const user = await User.findById(decoded.userId);

      if (user && user.isActive && !user.isDeleted && user.status === 'active') {
        req.user = {
          _id: user._id,
          id: user._id.toString(),
          email: user.email,
          username: user.username,
          nickname: user.nickname,
          profileImage: user.profileImage,
          isEmailVerified: user.isEmailVerified,
          isOnboarded: user.isOnboarded,
          preferences: user.preferences,
          stats: user.stats
        };

        // Update last seen (asynchronously)
        user.updateLastSeen().catch(err => {
          console.error('Error updating last seen:', err);
        });
      }
    } catch (_tokenError) {
      // Token invalid or expired, but continue anyway
      // Do NOT log excessively in production to avoid log spam
    }

    next();
  } catch (error) {
    console.error('Optional authentication error:', error);
    next(); // Continue even if there's an error
  }
};

// Refresh token middleware
const refreshAuth = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'NO_REFRESH_TOKEN',
          message: 'Refresh token is required'
        }
      });
    }

    try {
      const decoded = verifyToken(refreshToken, JWT_REFRESH_SECRET);

      // Find user and check if refresh token exists
      const user = await User.findById(decoded.userId).select('+refreshTokens');

      if (!user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User account not found'
          }
        });
      }

      if (!user.isActive || user.isDeleted) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'ACCOUNT_INACTIVE',
            message: 'User account is inactive or deleted'
          }
        });
      }

      if (user.status === 'banned' || user.status === 'suspended') {
        return res.status(403).json({
          success: false,
          error: {
            code: 'INVALID_ACCOUNT_STATUS',
            message: 'Refresh token invalid due to account suspension or ban'
          }
        });
      }

      // Check if refresh token exists in user's token list
      const tokenExists = user.refreshTokens.some(
        tokenObj => tokenObj.token === refreshToken
      );

      if (!tokenExists) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_REFRESH_TOKEN',
            message: 'Refresh token is invalid or has been revoked'
          }
        });
      }

      // Check if sessionId in token is still valid
      if (decoded.sessionId) {
        const session = await LoginSession.findById(decoded.sessionId);
        if (!session || !session.isActive) {
          return res.status(401).json({
            success: false,
            error: {
              code: 'SESSION_TERMINATED',
              message: 'The session associated with this refresh token has been terminated'
            }
          });
        }
        req.sessionId = decoded.sessionId;
      }

      req.user = user;
      next();
    } catch (tokenError) {
      if (tokenError.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          error: {
            code: 'REFRESH_TOKEN_EXPIRED',
            message: 'Refresh token has expired'
          }
        });
      } else {
        return res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_REFRESH_TOKEN',
            message: 'Invalid refresh token'
          }
        });
      }
    }
  } catch (error) {
    console.error('Refresh authentication error:', error);
    return res.status(500).json({
      success: false,
      error: {
        code: 'REFRESH_AUTH_ERROR',
        message: 'Refresh token authentication failed'
      }
    });
  }
};

// Role-based authorization middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'NOT_AUTHENTICATED',
          message: 'Authentication required'
        }
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: 'Insufficient permissions to access this resource'
        }
      });
    }

    next();
  };
};

// Check if user owns resource
const checkOwnership = (_resourceUserField = 'user') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'NOT_AUTHENTICATED',
          message: 'Authentication required'
        }
      });
    }

    // The actual ownership check will be done in the route handler
    // This middleware just ensures the user is authenticated
    next();
  };
};

const onboardingAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: { code: 'NO_TOKEN', message: 'Onboarding token is required' } });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token, JWT_SECRET);

    if (decoded.scope !== 'onboarding' || !decoded.pendingId) {
      return res.status(403).json({ success: false, error: { code: 'INVALID_SCOPE', message: 'Valid onboarding token required.' } });
    }

    const pending = await PendingRegistration.findById(decoded.pendingId);
    if (!pending) {
      return res.status(404).json({ success: false, error: { code: 'PENDING_NOT_FOUND', message: 'Registration session expired or not found.' } });
    }

    req.pendingRegistration = pending;
    req.pendingId = decoded.pendingId;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, error: { code: 'TOKEN_EXPIRED', message: 'Onboarding session expired. Please sign up again.' } });
    }
    return res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Invalid onboarding token.' } });
  }
};

const requireOnboarded = (req, res, next) => {
  if (!req.user?.isOnboarded) {
    return res.status(403).json({
      success: false,
      error: { code: 'ONBOARDING_REQUIRED', message: 'Complete onboarding to continue.' }
    });
  }
  next();
};

const requireEmailVerified = (req, res, next) => {
  if (!req.user?.isEmailVerified) {
    return res.status(403).json({
      success: false,
      error: { code: 'EMAIL_NOT_VERIFIED', message: 'Verify your email to unlock this feature.' }
    });
  }
  next();
};

module.exports = {
  authenticate,
  onboardingAuth,
  optionalAuth,
  refreshAuth,
  authorize,
  checkOwnership,
  requireOnboarded,
  requireEmailVerified
};
