const jwt = require('jsonwebtoken');
const User = require('../models/User');

const socketAuth = async (socket, next) => {
  try {
    // Get token from auth object
    const token = socket.handshake.auth.token;

    if (!token) {
      return next(new Error('Authentication token required'));
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        issuer: 'studynest-api',
        audience: 'studynest-client'
      });

      // Find user
      const user = await User.findById(decoded.userId);

      if (!user) {
        // STRICT: Reject connection. Do NOT create guest user.
        return next(new Error('User not found'));
      }

      if (!user.isActive) {
        return next(new Error('Account is inactive'));
      }

      socket.user = {
        _id: user._id,
        email: user.email,
        username: user.username,
        nickname: user.nickname,
        profileImage: user.profileImage,
        isEmailVerified: user.isEmailVerified,
        isOnboarded: user.isOnboarded,
        preferences: user.preferences,
      };

      // Update user's last seen
      user.updateLastSeen().catch(err => {
        console.error('Error updating last seen in socket auth:', err);
      });

      next();
    } catch (tokenError) {
      if (tokenError.name === 'TokenExpiredError') {
        return next(new Error('Token expired'));
      } else if (tokenError.name === 'JsonWebTokenError') {
        return next(new Error('Invalid token'));
      } else {
        return next(new Error('Token verification failed'));
      }
    }
  } catch (error) {
    console.error('Socket authentication error:', error);
    next(new Error('Authentication failed'));
  }
};

module.exports = {
  socketAuth
};
