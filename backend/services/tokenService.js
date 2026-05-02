const jwt = require('jsonwebtoken');

// Fail-fast: require secrets from environment — never use hardcoded fallbacks
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

if (!JWT_SECRET || !JWT_REFRESH_SECRET) {
  throw new Error(
    'FATAL: JWT_SECRET and JWT_REFRESH_SECRET must be set in environment variables. ' +
    'Server cannot start without them.'
  );
}

const generateAccessToken = (userId, sessionId) => {
  return jwt.sign(
    { userId, sessionId },
    JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRE || '15m',
      issuer: 'studynest-api',
      audience: 'studynest-client'
    }
  );
};

const generateRefreshToken = (userId, sessionId) => {
  return jwt.sign(
    { userId, sessionId },
    JWT_REFRESH_SECRET,
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d',
      issuer: 'studynest-api',
      audience: 'studynest-client'
    }
  );
};

const generateOnboardingToken = (pendingId) => {
  return jwt.sign(
    { pendingId, scope: 'onboarding' },
    JWT_SECRET,
    {
      expiresIn: '24h',
      issuer: 'studynest-api',
      audience: 'studynest-client'
    }
  );
};

const verifyToken = (token, secret) => {
  return jwt.verify(token, secret, {
    issuer: 'studynest-api',
    audience: 'studynest-client'
  });
};

module.exports = {
  JWT_SECRET,
  JWT_REFRESH_SECRET,
  generateAccessToken,
  generateRefreshToken,
  generateOnboardingToken,
  verifyToken,
};
