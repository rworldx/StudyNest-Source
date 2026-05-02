const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    lowercase: true,
    trim: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please enter a valid email'
    ]
  },
  googleId: {
    type: String,
    unique: true,
    sparse: true,
    select: false
  },
  authProvider: {
    type: String,
    enum: ['local', 'google'],
    default: 'local'
  },
  password: {
    type: String,
    required: [
      function () {
        // Password required only if not Google auth
        // Check both document context (this) and update context (this.getUpdate)
        const update = this.getUpdate ? this.getUpdate() : null;
        const googleId = this.googleId || (update && (update.googleId || (update.$set && update.$set.googleId)));
        const authProvider = this.authProvider || (update && (update.authProvider || (update.$set && update.$set.authProvider)));

        // Final condition: if we have a googleId or authProvider is 'google', password is OPTIONAL.
        return !(googleId || authProvider === 'google');
      },
      'Password is required'
    ],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false
  },
  username: {
    type: String,
    required: [true, 'Username is required'],
    trim: true,
    minlength: [3, 'Username must be at least 3 characters'],
    maxlength: [30, 'Username cannot exceed 30 characters'],
    match: [
      /^[a-zA-Z0-9_.]+$/,
      'Username can only contain letters, numbers, underscores, and periods'
    ],
    validate: {
      validator: function (v) {
        return !v.includes('@');
      },
      message: 'Username cannot contain @ symbol'
    }
  },
  nickname: {
    type: String,
    required: false,
    trim: true,
    maxlength: [50, 'Nickname cannot exceed 50 characters']
  },
  phoneNumber: {
    type: String,
    trim: true,
    sparse: true,
    match: [
      /^\+\d{1,4}\s?\d{4,15}$/,
      'Phone number must be in international format (e.g., +968 91234567)'
    ]
  },
  // Temporarily stored during phone verification — cleared after confirmation
  pendingPhoneNumber: {
    type: String,
    trim: true,
    default: null
  },
  countryCode: {
    type: String,
    trim: true,
    uppercase: true,
    minlength: [2, 'Country code must be 2 characters'],
    maxlength: [2, 'Country code must be 2 characters']
  },
  bio: {
    type: String,
    trim: true,
    maxlength: [500, 'Bio cannot exceed 500 characters']
  },
  // Active status derived from socket connection; persisted lastSeen only
  // Add a denormalized flag for quick checks (optional)
  isOnline: {
    type: Boolean,
    default: false
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date,
    default: null
  },
  status: {
    type: String,
    enum: ['active', 'suspended', 'banned'],
    default: 'active'
  },
  suspension: {
    until: Date,
    reason: String,
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  banHistory: {
    type: [{
      type: { type: String, enum: ['suspension', 'ban'] },
      reason: String,
      duration: Number, // in days, null for permanent
      date: { type: Date, default: Date.now },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    }],
    select: false
  },
  profileImage: {
    type: String,
    default: null,
    validate: {
      validator: function (v) {
        // Prevent saving massive Base64 strings to DB which crash queries
        if (typeof v === 'string' && (v.startsWith('data:') || v.length > 10000)) {
          return false;
        }
        return true;
      },
      message: 'Base64 image strings are not allowed (must be Cloudinary URL).'
    }
  },
  profileImagePublicId: {
    type: String,
    default: null
  },
  dateOfBirth: {
    type: Date,
    validate: {
      validator: function (value) {
        if (!value) return true; // Allow null/undefined
        // Must be at least 13 years old
        const today = new Date();
        const age = today.getFullYear() - value.getFullYear();
        return age >= 13;
      },
      message: 'User must be at least 13 years old'
    }
  },
  institution: {
    type: String,
    trim: true,
    maxlength: [100, 'Institution name cannot exceed 100 characters']
  },
  // Keep backward compatibility while also supporting `university`
  university: {
    type: String,
    trim: true,
    maxlength: [100, 'University name cannot exceed 100 characters']
  },
  // Allow any subject values to be saved from the UI
  subjects: [{
    type: String,
    trim: true
  }],
  // Academic details
  major: {
    type: String,
    trim: true,
    maxlength: [100, 'Major cannot exceed 100 characters']
  },
  department: {
    type: String,
    trim: true,
    maxlength: [100, 'Department cannot exceed 100 characters']
  },
  academicYear: {
    type: String,
    trim: true,
    maxlength: [50, 'Academic year cannot exceed 50 characters']
  },
  expectedGraduation: {
    type: Date
  },
  experiences: {
    type: String,
    trim: true,
    maxlength: [2000, 'Experiences cannot exceed 2000 characters']
  },
  interests: [{
    type: String,
    trim: true,
    maxlength: 100
  }],
  level: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'intermediate'
  },
  learningStyle: {
    type: String,
    enum: ['visual', 'auditory', 'kinesthetic', 'reading'],
    default: 'visual'
  },
  // Also store studyStyle if sent by clients; normalize to learningStyle in routes
  studyStyle: {
    type: String,
    enum: ['visual', 'auditory', 'kinesthetic', 'reading'],
    default: 'visual'
  },
  language: {
    type: String,
    enum: ['en', 'ar'],
    default: 'en'
  },
  location: {
    country: {
      type: String,
      trim: true,
      maxlength: [50, 'Country name cannot exceed 50 characters']
    },
    city: {
      type: String,
      trim: true,
      maxlength: [50, 'City name cannot exceed 50 characters']
    }
  },
  // Duplicate top-level country for easier filtering and display in some UIs
  country: {
    type: String,
    trim: true,
    maxlength: [50, 'Country name cannot exceed 50 characters']
  },
  timezone: {
    type: String,
    trim: true,
    default: 'UTC'
  },
  // Availability time slots
  availableTimes: [{
    day: { type: String, trim: true },
    startTime: { type: String, trim: true },
    endTime: { type: String, trim: true }
  }],
  preferences: {
    darkMode: {
      type: Boolean,
      default: false
    },
    notifications: {
      messages: {
        type: Boolean,
        default: true
      },
      sessions: {
        type: Boolean,
        default: true
      },
      partnerRequests: {
        type: Boolean,
        default: true
      }
    },
    privacy: {
      profileVisibility: {
        type: String,
        enum: ['public', 'partners', 'private'],
        default: 'public'
      },
      // Whether to show online indicator
      showOnlineStatus: {
        type: Boolean,
        default: true
      },
      // Whether to show email in profile
      showEmail: {
        type: Boolean,
        default: false
      },
      // Whether to show phone in profile
      showPhone: {
        type: Boolean,
        default: false
      },
      // Whether to show study activity stats
      showStudyActivity: {
        type: Boolean,
        default: true
      }
    },
    // Focus Mode - mutes all message notifications globally
    focusMode: {
      type: Boolean,
      default: false
    },
    // Messaging preferences
    messaging: {
      // Sort order for chat list
      sortBy: {
        type: String,
        enum: ['recent', 'unread', 'pinned'],
        default: 'recent'
      },
      // Filter category (null means all)
      filterCategory: {
        type: String,
        enum: ['all', 'general', 'study', 'personal', 'work'],
        default: 'all'
      },
      // Compact sidebar mode
      compactSidebar: {
        type: Boolean,
        default: false
      },
      // Enter to send (vs Ctrl+Enter)
      enterToSend: {
        type: Boolean,
        default: true
      }
    }
  },
  // Account privacy type
  isPrivate: {
    type: Boolean,
    default: false
  },
  stats: {
    totalStudyHours: {
      type: Number,
      default: 0,
      min: 0
    },
    totalStudyMinutes: {
      type: Number,
      default: 0,
      min: 0
    },
    currentStreak: {
      type: Number,
      default: 0,
      min: 0
    },
    longestStreak: {
      type: Number,
      default: 0,
      min: 0
    },
    totalStudyDays: {
      type: Number,
      default: 0,
      min: 0
    },
    joinedSessions: {
      type: Number,
      default: 0,
      min: 0
    },
    notesShared: {
      type: Number,
      default: 0,
      min: 0
    },
    rollingStudyMinutes: {
      type: Number,
      default: 0,
      min: 0
    },
    currentWindowStartAt: {
      type: Date,
      default: null
    },
    qualifiedCurrentWindow: {
      type: Boolean,
      default: false
    },
    lastQualifiedAt: {
      type: Date,
      default: null
    },
    streakExpiresAt: {
      type: Date,
      default: null
    },
    currentCycleMinutes: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  lastStreakUpdate: {
    type: Date,
    default: null
  },
  notificationSettings: {
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: false },
    push: { type: Boolean, default: false },
    partnerRequests: { type: Boolean, default: true },
    messages: { type: Boolean, default: true },
    sessionInvites: { type: Boolean, default: true },
    sessionReminders: { type: Boolean, default: true },
    notesInteractions: { type: Boolean, default: true },
    aiAlerts: { type: Boolean, default: true },
    activityAlerts: { type: Boolean, default: true },
    systemAlerts: { type: Boolean, default: true },
  },
  isOnboarded: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  // Users blocked by this user
  blockedUsers: {
    type: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      createdAt: { type: Date, default: Date.now }
    }],
    select: false
  },
  lastSeen: {
    type: Date,
    default: Date.now
  },
  lastLogin: {
    type: Date,
    default: null
  },
  refreshTokens: {
    type: [{
      token: String,
      createdAt: {
        type: Date,
        default: Date.now,
        expires: 604800 // 7 days in seconds
      }
    }],
    select: false
  },

  // Additional verification statuses
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  isPhoneVerified: {
    type: Boolean,
    default: false
  },

  // Two-factor authentication
  twoFactorSecret: {
    type: String,
    select: false
  },
  twoFactorEnabled: {
    type: Boolean,
    default: false
  },
  twoFactorMethod: {
    type: String,
    enum: ['none', 'email', 'app', 'sms'],
    default: 'none'
  },
  twoFactorBackupCodes: [{
    type: String
  }],
  twoFactorEnabledAt: {
    type: Date
  },
  twoFactorLastUsedAt: {
    type: Date
  },

  // Trusted devices to bypass 2FA for a period
  trustedDevices: {
    type: [{
      deviceId: String,
      expiresAt: Date,
      addedAt: { type: Date, default: Date.now }
    }],
    select: false
  },

  // Login tracking
  lastLoginIP: {
    type: String,
    select: false
  },
  lastLoginUserAgent: {
    type: String,
    select: false
  },
  loginAttempts: {
    type: Number,
    default: 0,
    select: false
  },
  lockUntil: {
    type: Date,
    select: false
  }
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: function (doc, ret) {
      delete ret.password;
      delete ret.refreshTokens;
      delete ret.__v;
      return ret;
    }
  },
  toObject: {
    virtuals: true,
    transform: function (doc, ret) {
      delete ret.password;
      delete ret.refreshTokens;
      delete ret.__v;
      return ret;
    }
  }
});

// Virtual for user's age
userSchema.virtual('age').get(function () {
  if (!this.dateOfBirth) return null;
  const today = new Date();
  const birthDate = new Date(this.dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
});

// Index for text search
userSchema.index({
  username: 'text',
  nickname: 'text',
  bio: 'text',
  institution: 'text'
});

// Performance indexes
userSchema.index({ lastSeen: -1 });
userSchema.index({ isDeleted: 1 });
userSchema.index({ status: 1 });

// Partial unique indexes — allow soft-deleted users to reuse email/username
userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false }, name: 'users_email_unique_active' }
);
userSchema.index(
  { username: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false }, name: 'users_username_unique_active' }
);

// Middleware to hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  // Skip if already a bcrypt hash (e.g. migrated from PendingRegistration)
  if (this.password && /^\$2[aby]\$/.test(this.password)) return next();

  try {
    const rounds = Number(process.env.BCRYPT_ROUNDS || 10);
    const salt = await bcrypt.genSalt(rounds);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to check password
userSchema.methods.comparePassword = async function (candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (_error) {
    throw new Error('Password comparison failed');
  }
};

// Method to update last seen
userSchema.methods.updateLastSeen = function () {
  this.lastSeen = new Date();
  return this.save({ validateBeforeSave: false });
};

// Method to add refresh token
userSchema.methods.addRefreshToken = function (token) {
  this.refreshTokens.push({
    token: token,
    createdAt: new Date()
  });

  // Keep only the last 5 refresh tokens
  if (this.refreshTokens.length > 5) {
    this.refreshTokens = this.refreshTokens.slice(-5);
  }

  return this.save({ validateBeforeSave: false });
};

// Method to remove refresh token
userSchema.methods.removeRefreshToken = function (token) {
  this.refreshTokens = this.refreshTokens.filter(
    refreshToken => refreshToken.token !== token
  );
  return this.save({ validateBeforeSave: false });
};

// Method to clear all refresh tokens
userSchema.methods.clearRefreshTokens = function () {
  this.refreshTokens = [];
  return this.save({ validateBeforeSave: false });
};

// Static method to find active users
userSchema.statics.findActiveUsers = function () {
  return this.find({ isActive: true });
};

// Static method for user search with filters
userSchema.statics.searchUsers = function (filters = {}, currentUserId) {
  const query = {
    isActive: { $ne: false },
    isDeleted: { $ne: true },
    isPrivate: { $ne: true },
    _id: { $ne: currentUserId } // Exclude current user
  };

  if (filters.subjects && filters.subjects.length > 0) {
    query.subjects = { $in: filters.subjects };
  }

  if (filters.institution) {
    query.institution = new RegExp(filters.institution, 'i');
  }

  if (filters.country) {
    query['location.country'] = new RegExp(filters.country, 'i');
  }

  if (filters.city) {
    query['location.city'] = new RegExp(filters.city, 'i');
  }

  if (filters.learningStyle) {
    query.learningStyle = filters.learningStyle;
  }

  if (filters.ageRange) {
    const { min, max } = filters.ageRange;
    const today = new Date();

    if (min) {
      const maxBirthDate = new Date(today.getFullYear() - min, today.getMonth(), today.getDate());
      query.dateOfBirth = { ...query.dateOfBirth, $lte: maxBirthDate };
    }

    if (max) {
      const minBirthDate = new Date(today.getFullYear() - max - 1, today.getMonth(), today.getDate());
      query.dateOfBirth = { ...query.dateOfBirth, $gt: minBirthDate };
    }
  }

  if (filters.search) {
    query.$text = { $search: filters.search };
  }

  return this.find(query)
    .select('-password -refreshTokens')
    .sort(filters.search ? { score: { $meta: 'textScore' } } : { lastSeen: -1 });
};

module.exports = mongoose.model('User', userSchema);
