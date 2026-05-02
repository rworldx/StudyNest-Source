const bcrypt = require('bcryptjs');
const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');
const PartnerRequest = require('../models/PartnerRequest');
const { generateAccessToken, generateRefreshToken } = require('../services/tokenService');

let counter = 0;

/**
 * Create a fully onboarded user directly in the DB (skips signup/onboarding flow).
 * Returns { user, password } where password is the plaintext password.
 */
async function createUser(overrides = {}) {
  counter++;
  const password = overrides.password || 'TestPass123!';
  const hashedPassword = await bcrypt.hash(password, 10);

  const defaults = {
    email: `testuser${counter}@example.com`,
    username: `testuser${counter}`,
    password: hashedPassword,
    nickname: `Test User ${counter}`,
    isActive: true,
    isDeleted: false,
    isOnboarded: true,
    isEmailVerified: true,
    status: 'active',
    authProvider: 'local',
    subjects: ['Mathematics'],
    level: 'intermediate',
    learningStyle: 'visual',
    studyStyle: 'visual',
    stats: { totalStudyHours: 0, totalStudyMinutes: 0, currentStreak: 0, longestStreak: 0 },
    preferences: {},
  };

  const user = await User.create({ ...defaults, ...overrides, password: hashedPassword });
  return { user, password };
}

/**
 * Create a user and return auth tokens for that user.
 */
async function createAuthenticatedUser(overrides = {}) {
  const { user, password } = await createUser(overrides);
  const accessToken = generateAccessToken(user._id, null);
  const refreshToken = generateRefreshToken(user._id, null);
  return { user, password, accessToken, refreshToken };
}

/**
 * Create a PendingRegistration (pre-onboarding state).
 */
async function createPendingRegistration(overrides = {}) {
  counter++;
  const password = overrides.password || 'TestPass123!';
  const defaults = {
    email: `pending${counter}@example.com`,
    provider: 'password',
    passwordHash: password,
    emailVerified: false,
  };
  const pending = await PendingRegistration.create({ ...defaults, ...overrides });
  return { pending, password };
}

/**
 * Create an accepted partnership between two users.
 */
async function createPartnership(userId1, userId2) {
  return PartnerRequest.create({
    sender: userId1,
    receiver: userId2,
    status: 'accepted',
    respondedAt: new Date(),
  });
}

/**
 * Create two authenticated users who are partners.
 * Returns { user1, token1, user2, token2, partnership }.
 */
async function createPartnerPair() {
  const { user: user1, accessToken: token1 } = await createAuthenticatedUser();
  const { user: user2, accessToken: token2 } = await createAuthenticatedUser();
  const partnership = await createPartnership(user1._id, user2._id);
  return { user1, token1, user2, token2, partnership };
}

module.exports = {
  createUser,
  createAuthenticatedUser,
  createPendingRegistration,
  createPartnership,
  createPartnerPair,
};
