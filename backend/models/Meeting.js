const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  username: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['host', 'co-host', 'participant', 'viewer'],
    default: 'participant'
  },
  joinedAt: {
    type: Date,
    default: Date.now
  },
  leftAt: {
    type: Date
  },
  mediaState: {
    isAudioOn: { type: Boolean, default: true },
    isVideoOn: { type: Boolean, default: true },
    isScreenSharing: { type: Boolean, default: false }
  },
  permissions: {
    canSpeak: { type: Boolean, default: true },
    canVideo: { type: Boolean, default: true },
    canScreenShare: { type: Boolean, default: true },
    canChat: { type: Boolean, default: true },
    canRaiseHand: { type: Boolean, default: true }
  }
});

const meetingSettingsSchema = new mongoose.Schema({
  isLocked: { type: Boolean, default: false },
  waitingRoomEnabled: { type: Boolean, default: false },
  allowChat: { type: Boolean, default: true },
  allowScreenShare: { type: Boolean, default: true },
  allowReactions: { type: Boolean, default: true },
  recordingEnabled: { type: Boolean, default: false },
  maxParticipants: { type: Number, default: 100 },
  requireApproval: { type: Boolean, default: false },
  autoMuteOnJoin: { type: Boolean, default: false },
  allowPrivateChat: { type: Boolean, default: true }
});

const meetingSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['session', 'instant'],
    default: 'session',
    required: true
  },
  title: {
    type: String,
    trim: true,
    maxlength: 100,
    // Only required for sessions
    required: function () { return this.type === 'session'; }
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500
  },
  roomId: {
    type: String,
    required: true,
    unique: true,
    default: () => Math.random().toString(36).substring(2, 11) + Math.random().toString(36).substring(2, 11)
  },
  hostId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  hostUsername: {
    type: String,
    required: true
  },
  participants: [participantSchema],
  settings: {
    type: meetingSettingsSchema,
    default: () => ({})
  },
  status: {
    type: String,
    enum: ['scheduled', 'active', 'ended', 'cancelled'],
    default: 'scheduled'
  },
  scheduledFor: {
    type: Date
  },
  startedAt: {
    type: Date
  },
  endedAt: {
    type: Date
  },
  duration: {
    type: Number, // in minutes
    default: 0
  },
  recording: {
    isEnabled: { type: Boolean, default: false },
    startedAt: { type: Date },
    endedAt: { type: Date },
    fileUrl: { type: String },
    fileSize: { type: Number }
  },
  analytics: {
    totalParticipants: { type: Number, default: 0 },
    maxConcurrentParticipants: { type: Number, default: 0 },
    totalMessages: { type: Number, default: 0 },
    averageQuality: { type: String, default: 'good' },
    networkIssues: { type: Number, default: 0 }
  },
  tags: [{
    type: String,
    trim: true
  }],
  conversationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Conversation',
    index: true
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  password: {
    type: String,
    select: false // Don't include in queries by default
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance
meetingSchema.index({ hostId: 1, status: 1 });
meetingSchema.index({ createdAt: -1 });
meetingSchema.index({ 'participants.userId': 1 });

// Virtual fields
meetingSchema.virtual('currentParticipantCount').get(function () {
  return this.participants.filter(p => !p.leftAt).length;
});

meetingSchema.virtual('isActive').get(function () {
  return this.status === 'active';
});

// Instance methods
meetingSchema.methods.addParticipant = function (userData) {
  const existingParticipant = this.participants.find(
    p => p.userId.toString() === userData.userId && !p.leftAt
  );

  if (existingParticipant) {
    throw new Error('User is already in the meeting');
  }

  this.participants.push({
    userId: userData.userId,
    username: userData.username,
    role: userData.role || 'participant',
    joinedAt: new Date()
  });

  // Update analytics
  this.analytics.totalParticipants = Math.max(
    this.analytics.totalParticipants,
    this.currentParticipantCount
  );

  this.analytics.maxConcurrentParticipants = Math.max(
    this.analytics.maxConcurrentParticipants,
    this.currentParticipantCount
  );

  return this.save();
};

meetingSchema.methods.removeParticipant = function (userId) {
  const participant = this.participants.find(
    p => p.userId.toString() === userId && !p.leftAt
  );

  if (!participant) {
    throw new Error('Participant not found in meeting');
  }

  participant.leftAt = new Date();
  return this.save();
};

meetingSchema.methods.updateParticipantRole = function (userId, newRole) {
  const participant = this.participants.find(
    p => p.userId.toString() === userId && !p.leftAt
  );

  if (!participant) {
    throw new Error('Participant not found in meeting');
  }

  participant.role = newRole;
  return this.save();
};

meetingSchema.methods.updateParticipantMediaState = function (userId, mediaState) {
  const participant = this.participants.find(
    p => p.userId.toString() === userId && !p.leftAt
  );

  if (!participant) {
    throw new Error('Participant not found in meeting');
  }

  Object.assign(participant.mediaState, mediaState);
  return this.save();
};

meetingSchema.methods.startMeeting = function () {
  if (this.status !== 'scheduled') {
    throw new Error('Meeting cannot be started in current status');
  }

  this.status = 'active';
  this.startedAt = new Date();
  return this.save();
};

meetingSchema.methods.endMeeting = function () {
  if (this.status !== 'active') {
    throw new Error('Meeting is not active');
  }

  this.status = 'ended';
  this.endedAt = new Date();

  if (this.startedAt) {
    this.duration = Math.round((this.endedAt - this.startedAt) / (1000 * 60));
  }

  // Mark all participants as left
  this.participants.forEach(participant => {
    if (!participant.leftAt) {
      participant.leftAt = this.endedAt;
    }
  });

  return this.save();
};

meetingSchema.methods.autoPromoteHost = async function () {
  // 1. Check if an active host still exists (Double check for race conditions)
  // We re-fetch to ensure we have latest state if needed, but 'this' should be populated.
  // Ideally, we trust 'this' but filtering is safer.
  const activeHost = this.participants.find(
    p => p.role === 'host' && !p.leftAt && p.isOnline
  );

  if (activeHost) return null; // Host is still there and online

  // 2. Find all eligible candidates (Online, Not Left, Not Host)
  const candidates = this.participants.filter(p =>
    !p.leftAt &&
    p.isOnline &&
    p.role !== 'host'
  );

  if (candidates.length === 0) {
    // No one left to promote, or no one online
    // Consider ending the meeting if no one is left at all
    const allParticipantsLeft = this.participants.every(p => p.leftAt || !p.isOnline);
    if (allParticipantsLeft) {
      return this.endMeeting();
    }
    return null; // No suitable candidate for promotion
  }

  // 3. Sort by Priority: Co-host > Participant, then joinedAt ASC
  candidates.sort((a, b) => {
    // Priority 1: Role (Co-host first)
    if (a.role === 'co-host' && b.role !== 'co-host') return -1;
    if (a.role !== 'co-host' && b.role === 'co-host') return 1;

    // Priority 2: Joined Time (Earliest first)
    return new Date(a.joinedAt) - new Date(b.joinedAt);
  });

  const newHost = candidates[0];

  // 4. CRITICAL: Clear ANY existing host roles to prevent duplicates (Race Condition Fix)
  this.participants.forEach(p => {
    if (p.role === 'host') {
      p.role = 'participant'; // Downgrade old/zombie hosts to participant
    }
  });

  // 5. Assign new Host
  newHost.role = 'host';
  this.hostId = newHost.userId;
  this.hostUsername = newHost.username;

  await this.save();
  return newHost;
};

// Static methods
meetingSchema.statics.findByRoomId = function (roomId) {
  return this.findOne({ roomId, status: { $ne: 'ended' } })
    .populate('hostId', 'nickname email profileImage')
    .populate('participants.userId', 'nickname email profileImage');
};

meetingSchema.statics.findActiveByUser = function (userId) {
  return this.find({
    'participants.userId': userId,
    'participants.leftAt': { $exists: false },
    status: 'active'
  }).populate('hostId', 'nickname email profileImage');
};

meetingSchema.statics.getUserMeetingHistory = function (userId, limit = 10) {
  return this.find({
    $or: [
      { hostId: userId },
      { 'participants.userId': userId }
    ],
    status: { $in: ['ended', 'active'] }
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('hostId', 'nickname email profileImage');
};

// Middleware
meetingSchema.pre('save', function (next) {
  next();
});

// Cleanup old meetings (can be run as a scheduled job)
meetingSchema.statics.cleanupOldMeetings = function (daysOld = 30) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);

  return this.deleteMany({
    status: 'ended',
    endedAt: { $lt: cutoffDate }
  });
};

meetingSchema.statics.isParticipant = async function (meetingId, userId) {
  const meeting = await this.findOne({
    _id: meetingId,
    'participants.userId': userId
  });
  return !!meeting;
};

module.exports = mongoose.model('Meeting', meetingSchema);