const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Session title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  creator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['public', 'partner', 'partners', 'specific', 'private'],
    default: 'public'
  },
  allowedUserIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    trim: true,
    maxlength: [100, 'Subject name cannot exceed 100 characters']
  },
  scheduledFor: {
    type: Date,
    required: [true, 'Scheduled time is required']
  },
  durationMinutes: {
    type: Number,
    required: [true, 'Duration is required'],
    min: [5, 'Minimum session duration is 5 minutes'],
    max: [480, 'Maximum session duration is 8 hours']
  },
  maxParticipants: {
    type: Number,
    default: 50,
    min: [2, 'Minimum 2 participants required'],
    max: [50, 'Maximum 50 participants allowed']
  },
  participants: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    leftAt: {
      type: Date
    },
    studyTime: {
      type: Number,
      default: 0 // calculated minutes
    }
  }],
  isActive: {
    type: Boolean,
    default: false
  },
  isCompleted: {
    type: Boolean,
    default: false
  },
  roomId: {
    type: String,
    unique: true,
    sparse: true // Only enforce uniqueness for non-null values
  },
  isCancelled: {
    type: Boolean,
    default: false
  },
  cancelledAt: {
    type: Date,
    default: null
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: function (doc, ret) {
      delete ret.__v;
      return ret;
    }
  }
});

// Indexes
sessionSchema.index({ creator: 1, scheduledFor: -1 });
sessionSchema.index({ type: 1, subject: 1, scheduledFor: 1 });
sessionSchema.index({ 'participants.user': 1 });
sessionSchema.index({ isActive: 1, scheduledFor: 1 });
sessionSchema.index({ scheduledFor: 1, isCompleted: 1 });
sessionSchema.index({ isDeleted: 1 });
sessionSchema.index({ allowedUserIds: 1 });

// Partial index for active and visible sessions
sessionSchema.index(
  { type: 1, isCompleted: 1, isDeleted: 1 },
  { partialFilterExpression: { isCompleted: false, isDeleted: false, type: 'public' } }
);

// Virtual for session end time
sessionSchema.virtual('endTime').get(function () {
  if (!this.scheduledFor || !this.durationMinutes) return null;
  return new Date(this.scheduledFor.getTime() + (this.durationMinutes * 60 * 1000));
});

// Virtual for current participant count
sessionSchema.virtual('currentParticipants').get(function () {
  return this.participants.filter(p => !p.leftAt).length;
});

// Virtual for available spots
sessionSchema.virtual('availableSpots').get(function () {
  return this.maxParticipants - this.currentParticipants;
});

// Virtual for session status
sessionSchema.virtual('status').get(function () {
  if (this.isCancelled) return 'cancelled';

  const now = new Date();
  const endTime = this.endTime;

  if (this.isCompleted) return 'completed';
  if (now < this.scheduledFor) return 'scheduled';
  if (now >= this.scheduledFor && now <= endTime && this.isActive) return 'active';
  if (now > endTime) return 'ended';
  return 'scheduled';
});

sessionSchema.pre('save', function (next) {
  if (this.isNew && !this.roomId) {
    this.roomId = `room_${this._id}_${Date.now()}`;
  }
  // Normalize legacy values
  if (this.type === 'private') this.type = 'specific';
  if (this.type === 'partner') this.type = 'partners';

  if (this.type !== 'specific') {
    this.allowedUserIds = [];
  }
  next();
});

// Method to add participant
sessionSchema.methods.addParticipant = function (userId) {
  // Check if user is already a participant
  const existingParticipant = this.participants.find(
    p => p.user.toString() === userId.toString() && !p.leftAt
  );

  if (existingParticipant) {
    throw new Error('User is already a participant');
  }

  // Check if session is full
  if (this.currentParticipants >= this.maxParticipants) {
    throw new Error('Session is full');
  }

  // Check if session has started
  const now = new Date();
  if (now > this.endTime) {
    throw new Error('Session has ended');
  }

  this.participants.push({
    user: userId,
    joinedAt: new Date()
  });

  return this.save();
};

// Method to remove participant
sessionSchema.methods.removeParticipant = function (userId) {
  const participant = this.participants.find(
    p => p.user.toString() === userId.toString() && !p.leftAt
  );

  if (!participant) {
    throw new Error('User is not a participant');
  }

  participant.leftAt = new Date();

  // Calculate study time
  const studyTimeMs = participant.leftAt - participant.joinedAt;
  participant.studyTime = Math.floor(studyTimeMs / (1000 * 60)); // Convert to minutes

  return this.save();
};

// Method to start session
sessionSchema.methods.startSession = function () {
  if (this.isActive) {
    throw new Error('Session is already active');
  }

  const now = new Date();
  if (now < this.scheduledFor) {
    throw new Error('Session has not reached start time yet');
  }

  this.isActive = true;
  return this.save();
};

// Method to end session
sessionSchema.methods.endSession = function () {
  if (!this.isActive) {
    throw new Error('Session is not active');
  }

  this.isActive = false;
  this.isCompleted = true;

  // Set leftAt for all active participants
  const now = new Date();
  this.participants.forEach(participant => {
    if (!participant.leftAt) {
      participant.leftAt = now;
      const studyTimeMs = participant.leftAt - participant.joinedAt;
      participant.studyTime = Math.floor(studyTimeMs / (1000 * 60));
    }
  });

  return this.save();
};

// Static method to find public sessions
sessionSchema.statics.findPublicSessions = function (filters = {}) {
  const query = {
    type: 'public',
    scheduledFor: { $gt: new Date() },
    isCompleted: false
  };

  if (filters.subject) {
    query.subject = filters.subject;
  }

  if (filters.date) {
    const startOfDay = new Date(filters.date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(filters.date);
    endOfDay.setHours(23, 59, 59, 999);

    query.scheduledFor = {
      $gte: startOfDay,
      $lte: endOfDay
    };
  }

  return this.find(query)
    .populate('creator', 'username nickname profileImage')
    .sort({ scheduledFor: 1 });
};

// Static method to find user sessions
sessionSchema.statics.findUserSessions = function (userId, filters = {}) {
  const query = {
    $or: [
      { creator: userId },
      { 'participants.user': userId }
    ]
  };

  if (filters.status) {
    const now = new Date();
    switch (filters.status) {
      case 'upcoming':
        query.scheduledFor = { $gt: now };
        query.isCompleted = false;
        break;
      case 'active':
        query.isActive = true;
        break;
      case 'completed':
        query.isCompleted = true;
        break;
    }
  }

  return this.find(query)
    .populate('creator', 'username nickname profileImage')
    .populate('participants.user', 'username nickname profileImage')
    .sort({ scheduledFor: -1 });
};

module.exports = mongoose.model('Session', sessionSchema);
