const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const pendingRegistrationSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  provider: {
    type: String,
    enum: ['password', 'google'],
    required: true,
  },
  passwordHash: {
    type: String,
    required: function () { return this.provider === 'password'; },
  },
  googleSub: {
    type: String,
    required: function () { return this.provider === 'google'; },
  },
  googleProfile: {
    name: String,
    picture: String,
  },
  emailVerified: {
    type: Boolean,
    default: false,
  },
  draft: {
    // Step 1 — Identity (required)
    username: String,
    birthYear: String,
    birthMonth: String,
    birthDay: String,
    // Step 2 — Matching (required)
    subjects: [String],
    customSubjects: [String],
    learningStyle: String,
    studyLevel: String,
    // Step 3 — Profile (optional)
    nickname: String,
    bio: String,
    avatar: String,
    avatarPublicId: String,
    isPrivate: { type: Boolean, default: false },
    university: String,
    major: String,
    department: String,
    academicYear: String,
    expectedGraduation: String,
    country: String,
    city: String,
    interests: [String],
    experiences: String,
    availableTimes: [mongoose.Schema.Types.Mixed],
  },
  completedSteps: {
    type: [Number],
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
  },
});

pendingRegistrationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

pendingRegistrationSchema.pre('save', async function (next) {
  if (this.provider === 'password' && this.isModified('passwordHash') && this.passwordHash && !this.passwordHash.startsWith('$2a')) {
    this.passwordHash = await bcrypt.hash(this.passwordHash, Number(process.env.BCRYPT_ROUNDS || 10));
  }
  next();
});

module.exports = mongoose.model('PendingRegistration', pendingRegistrationSchema);
