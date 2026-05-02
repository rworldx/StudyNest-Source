const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }],
  type: {
    type: String,
    enum: ['direct', 'group'],
    default: 'direct'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  admins: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  name: {
    type: String,
    trim: true,
    maxlength: [100, 'Conversation name cannot exceed 100 characters'],
    // Only required for group conversations
    validate: {
      validator: function (value) {
        return this.type === 'direct' || (this.type === 'group' && value && value.trim().length > 0);
      },
      message: 'Group conversations must have a name'
    }
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  avatarUrl: {
    type: String,
  },
  lastMessage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  },
  lastActivity: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  },
  // Per-user settings (archived, pinned, muted, category) - allows each user to have their own preferences
  userSettings: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    isArchived: {
      type: Boolean,
      default: false
    },
    isPinned: {
      type: Boolean,
      default: false
    },
    isMuted: {
      type: Boolean,
      default: false
    },
    category: {
      type: String,
      enum: ['general', 'study', 'personal', 'work'],
      default: 'general'
    },
    isHidden: {
      type: Boolean,
      default: false
    }
  }],
  // Atomic uniqueness for direct conversations to avoid duplicates/race conditions
  directKey: {
    type: String,
    unique: true,
    index: true,
    sparse: true, // Use sparse to ignore group conversations in the unique index
    validate: {
      validator: function(v) {
        // If it's a direct conversation, directKey is required
        return this.type !== 'direct' || (v && v.length > 0);
      },
      message: 'Direct conversations must have a directKey'
    }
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
conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastActivity: -1 });
conversationSchema.index({ type: 1, isActive: 1 });
conversationSchema.index({ 'userSettings.user': 1 }); // Fast lookup for user-specific settings (archive, pin, etc.)

// Validation for participants
conversationSchema.pre('save', function (next) {
  // Direct conversations must have exactly 2 participants
  if (this.type === 'direct' && this.participants.length !== 2) {
    return next(new Error('Direct conversations must have exactly 2 participants'));
  }

  // Group conversations must have at least 3 participants
  if (this.type === 'group' && this.participants.length < 3) {
    return next(new Error('Group conversations must have at least 3 participants'));
  }

  // Remove duplicate participants
  this.participants = [...new Set(this.participants.map(p => p.toString()))];

  next();
});

// Method to update last activity
conversationSchema.methods.updateLastActivity = function () {
  this.lastActivity = new Date();
  return this.save({ validateBeforeSave: false });
};

// Method to add participant (group only)
conversationSchema.methods.addParticipant = function (userId) {
  if (this.type !== 'group') {
    throw new Error('Can only add participants to group conversations');
  }

  if (this.participants.includes(userId)) {
    throw new Error('User is already a participant');
  }

  this.participants.push(userId);
  this.lastActivity = new Date();
  return this.save();
};

// Method to remove participant (group only)
conversationSchema.methods.removeParticipant = function (userId) {
  if (this.type !== 'group') {
    throw new Error('Can only remove participants from group conversations');
  }

  if (this.participants.length <= 3) {
    throw new Error('Group conversations must have at least 3 participants');
  }

  this.participants = this.participants.filter(p => p.toString() !== userId.toString());
  this.lastActivity = new Date();
  return this.save();
};

// Static method to find or create direct conversation (Atomic & Production-Grade)
conversationSchema.statics.findOrCreateDirectConversation = async function (userId1, userId2) {
  const a = String(userId1);
  const b = String(userId2);
  const directKey = a.localeCompare(b) < 0 ? `${a}:${b}` : `${b}:${a}`;

  try {
    // Attempt atomic upsert
    let conversation = await this.findOneAndUpdate(
      { type: 'direct', directKey },
      {
        $set: { isActive: true },
        $currentDate: { lastActivity: true },
        $setOnInsert: {
          type: 'direct',
          participants: [userId1, userId2],
          directKey,
          userSettings: [
            { user: userId1 },
            { user: userId2 }
          ]
        }
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    ).populate('participants', 'username nickname profileImage lastSeen');

    return conversation;
  } catch (error) {
    // If a duplicate key error occurs (race condition), find the existing one
    if (error.code === 11000) {
      return this.findOne({ type: 'direct', directKey })
        .populate('participants', 'username nickname profileImage lastSeen');
    }
    throw error;
  }
};

// Static method to find user conversations
conversationSchema.statics.findUserConversations = function (userId) {
  return this.find({
    participants: userId,
    isActive: true
  })
    .populate('participants', 'username nickname profileImage lastSeen')
    .populate({ path: 'lastMessage', select: 'content type createdAt sender meta', populate: { path: 'sender', select: 'username nickname profileImage' } })
    .sort({ lastActivity: -1 });
};

// Static method to check if user is participant
conversationSchema.statics.isParticipant = function (conversationId, userId) {
  return this.findOne({
    _id: conversationId,
    participants: userId
  });
};

// Virtual for display name (for direct conversations)
conversationSchema.virtual('displayName').get(function () {
  if (this.type === 'group') {
    return this.name;
  }

  // For direct conversations, return the other participant's name
  // This will be handled in the frontend with current user context
  return null;
});

// Virtual for unread count (to be populated separately)
conversationSchema.virtual('unreadCount', {
  ref: 'Message',
  localField: '_id',
  foreignField: 'conversation',
  count: true,
  match: { isRead: false }
});

// Helper to check admin
conversationSchema.methods.isAdmin = function (userId) {
  return Array.isArray(this.admins) && this.admins.some(a => a.toString() === userId.toString());
};

// Get user-specific settings for a conversation
conversationSchema.methods.getUserSettings = function (userId) {
  const userIdStr = userId.toString();
  const settings = this.userSettings?.find(s => s.user?.toString() === userIdStr);
  return settings || { isArchived: false, isPinned: false, isMuted: false, category: 'general', isHidden: false };
};

// Update user-specific settings for a conversation
conversationSchema.methods.updateUserSettings = async function (userId, updates) {
  const userIdStr = userId.toString();
  const existingIndex = this.userSettings?.findIndex(s => s.user?.toString() === userIdStr);

  if (existingIndex >= 0) {
    // Update existing settings
    Object.assign(this.userSettings[existingIndex], updates);
  } else {
    // Create new settings entry
    if (!this.userSettings) this.userSettings = [];
    this.userSettings.push({ user: userId, ...updates });
  }

  return this.save({ validateBeforeSave: false });
};

// Static method to find user conversations with their settings (excluding archived)
conversationSchema.statics.findUserConversationsWithSettings = async function (userId, includeArchived = false) {
  const conversations = await this.find({
    participants: userId,
    isActive: true
  })
    .populate('participants', 'username nickname profileImage lastSeen')
    .populate({ path: 'lastMessage', select: 'content type createdAt sender meta', populate: { path: 'sender', select: 'username nickname profileImage' } })
    .sort({ lastActivity: -1 })
    .lean();

  // Add user-specific settings to each conversation
  return conversations.map(conv => {
    const settings = conv.userSettings?.find(s => s.user?.toString() === userId.toString());
    const userSettings = settings || { isArchived: false, isPinned: false, isMuted: false, category: 'general', isHidden: false };

    // Filter out archived if not requested, and ALWAYS filter out hidden
    if ((!includeArchived && userSettings.isArchived) || userSettings.isHidden) {
      return null;
    }

    return {
      ...conv,
      userSettings: userSettings
    };
  }).filter(Boolean);
};

// Static method to get only archived conversations for a user
conversationSchema.statics.findArchivedConversations = async function (userId) {
  const conversations = await this.find({
    participants: userId,
    isActive: true,
    'userSettings.user': userId,
    'userSettings.isArchived': true
  })
    .populate('participants', 'username nickname profileImage lastSeen')
    .populate({ path: 'lastMessage', select: 'content type createdAt sender meta', populate: { path: 'sender', select: 'username nickname profileImage' } })
    .sort({ lastActivity: -1 })
    .lean();

  return conversations.map(conv => {
    const settings = conv.userSettings?.find(s => s.user?.toString() === userId.toString());
    // Filter out if hidden even in archived view (though usually archived chats aren't hidden simultaneously)
    if (settings?.isHidden) return null;
    return {
      ...conv,
      userSettings: settings || { isArchived: true, isPinned: false, isMuted: false, category: 'general', isHidden: false }
    };
  }).filter(Boolean);
};

// Static method to create a group conversation
conversationSchema.statics.createGroupConversation = async function ({ name, description, avatarUrl, participantIds, createdBy }) {
  // Ensure creator is in the list
  const uniqueParticipants = Array.from(new Set([...(participantIds || []).map(p => p.toString()), createdBy.toString()]));
  if (uniqueParticipants.length < 3) {
    throw new Error('Group conversations must have at least 3 participants');
  }

  const conversation = new this({
    type: 'group',
    name,
    description,
    avatarUrl,
    participants: uniqueParticipants,
    admins: [createdBy],
    createdBy,
  });
  await conversation.save();
  return conversation
    .populate('participants', 'username nickname profileImage lastSeen')
    .then(c => c);
};

module.exports = mongoose.model('Conversation', conversationSchema);
