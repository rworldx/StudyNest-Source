const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false // System notifications won't have a sender
  },
  type: {
    type: String,
    enum: [
      'partner_request',
      'partner_accepted',
      'partner_rejected',
      'session_invitation',
      'session_started',
      'session_reminder',
      'session_cancelled',
      'message_received',
      'note_liked',
      'note_commented',
      'goal_achieved',
      'streak_milestone',
      'weekly_summary',
      'system_announcement',
      'security_alert',
      'security_new_device_login',
      'login_recorded',
      'room_join',
      'room_call',
      'room_joined',
      'activity_streak',
      'streak_lost',
      'streak_expiry_warning',
      'comment_reply'
    ],
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: [500, 'Message cannot exceed 500 characters']
  },
  data: {
    // Additional data specific to notification type
    partnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session'
    },
    noteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Note'
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation'
    },
    messageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message'
    },
    url: {
      type: String,
      trim: true
    },
    actionRequired: {
      type: Boolean,
      default: false
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium'
    }
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  severity: {
    type: String,
    enum: ['info', 'warning', 'critical'],
    default: 'info'
  },
  entityType: {
    type: String,
    trim: true
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId
  },
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date
  },
  // For scheduled notifications
  scheduledFor: {
    type: Date
  },
  isSent: {
    type: Boolean,
    default: true
  },
  sentAt: {
    type: Date,
    default: Date.now
  },
  // For push notifications
  pushSent: {
    type: Boolean,
    default: false
  },
  pushSentAt: {
    type: Date
  },
  emailSentAt: {
    type: Date
  },
  uniqueKey: {
    type: String,
    trim: true
  }
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: function (doc, ret) {
      delete ret.__v;
      if (ret.sender) {
        ret.actor = ret.sender;
        delete ret.sender;
      }
      return ret;
    }
  }
});

// Indexes
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1 });
notificationSchema.index({ recipient: 1, type: 1 });
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ scheduledFor: 1, isSent: 1 });
notificationSchema.index({ isDeleted: 1, createdAt: -1 });
notificationSchema.index({ uniqueKey: 1 }, { unique: true, sparse: true });

// Virtual for time ago
notificationSchema.virtual('timeAgo').get(function () {
  const now = new Date();
  const diff = now - this.createdAt;

  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;

  return this.createdAt.toLocaleDateString();
});

// Middleware to set readAt when isRead changes to true
notificationSchema.pre('save', function (next) {
  if (this.isModified('isRead') && this.isRead && !this.readAt) {
    this.readAt = new Date();
  }

  if (this.isModified('isDeleted') && this.isDeleted && !this.deletedAt) {
    this.deletedAt = new Date();
  }

  next();
});

// Method to mark as read
notificationSchema.methods.markAsRead = function () {
  if (!this.isRead) {
    this.isRead = true;
    this.readAt = new Date();
  }
  return this.save({ validateBeforeSave: false });
};

// Method to mark as deleted
notificationSchema.methods.markAsDeleted = function () {
  this.isDeleted = true;
  this.deletedAt = new Date();
  return this.save({ validateBeforeSave: false });
};

// Static method to create notification
notificationSchema.statics.createNotification = async function (notificationData) {
  const {
    recipient,
    sender,
    type,
    title,
    message,
    data = {},
    metadata = {},
    severity,
    entityType,
    entityId,
    scheduledFor,
    uniqueKey
  } = notificationData;

  const notification = new this({
    recipient,
    sender,
    type,
    title,
    message,
    data,
    metadata,
    ...(severity && { severity }),
    ...(entityType && { entityType }),
    ...(entityId && { entityId }),
    scheduledFor,
    isSent: !scheduledFor,
    uniqueKey
  });

  if (!scheduledFor) {
    notification.sentAt = new Date();
  }

  try {
    await notification.save();
    console.log(`[NOTIF_SAVE_OK] id=${notification._id} type=${type} recipient=${recipient}`);
  } catch (err) {
    if (err.code === 11000) {
      console.warn(`[NOTIF_SAVE_DEDUPE] hit uniqueKey=${notification.uniqueKey} type=${type} recipient=${recipient}`);
    } else {
      console.error(`[NOTIF_SAVE_FAIL] code=${err.code} msg=${err.message} type=${type} recipient=${recipient}`, {
        uniqueKey: notification.uniqueKey,
        data: notification.data
      });
    }
    throw err; // Re-throw so service can handle if needed
  }

  // Populate sender information
  if (notification.sender) {
    await notification.populate('sender', 'username nickname profileImage');
  }

  return notification;
};

// Static method to get user notifications
notificationSchema.statics.getUserNotifications = function (userId, options = {}) {
  const {
    page = 1,
    limit = 20,
    type,
    unreadOnly = false
  } = options;

  const query = {
    recipient: userId,
    isDeleted: false
  };

  if (type) {
    query.type = type;
  }

  if (unreadOnly) {
    query.isRead = false;
  }

  return this.find(query)
    .populate('sender', 'username nickname profileImage')
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
};

// Static method to get unread count
notificationSchema.statics.getUnreadCount = function (userId) {
  return this.countDocuments({
    recipient: userId,
    isRead: false,
    isDeleted: false
  });
};

// Static method to mark all as read
notificationSchema.statics.markAllAsRead = function (userId) {
  return this.updateMany(
    {
      recipient: userId,
      isRead: false,
      isDeleted: false
    },
    {
      $set: {
        isRead: true,
        readAt: new Date()
      }
    }
  );
};

// Static method to delete old notifications
notificationSchema.statics.deleteOldNotifications = function (daysOld = 90) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);

  return this.deleteMany({
    createdAt: { $lt: cutoffDate },
    isRead: true
  });
};

// Static method for partner request notification
notificationSchema.statics.createPartnerRequestNotification = function (senderId, recipientId, message) {
  return this.createNotification({
    recipient: recipientId,
    sender: senderId,
    type: 'partner_request',
    title: 'New Partner Request',
    message: message || 'You have received a new study partner request',
    data: {
      partnerId: senderId,
      actionRequired: true,
      priority: 'medium'
    }
  });
};

// Static method for session reminder
notificationSchema.statics.createSessionReminderNotification = function (userId, sessionId, sessionTitle, reminderTime) {
  return this.createNotification({
    recipient: userId,
    type: 'session_reminder',
    title: 'Session Reminder',
    message: `Your study session "${sessionTitle}" starts soon!`,
    data: {
      sessionId,
      priority: 'high'
    },
    scheduledFor: reminderTime
  });
};

// Static method for message notification
notificationSchema.statics.createMessageNotification = function (senderId, recipientId, conversationId, messagePreview) {
  return this.createNotification({
    recipient: recipientId,
    sender: senderId,
    type: 'message_received',
    title: 'New Message',
    message: messagePreview,
    data: {
      conversationId,
      priority: 'medium'
    }
  });
};

// Static method for goal achievement
notificationSchema.statics.createGoalAchievementNotification = function (userId, goalType, goalDetails) {
  return this.createNotification({
    recipient: userId,
    type: 'goal_achieved',
    title: 'Goal Achieved! 🎉',
    message: `Congratulations! You've achieved your ${goalType} goal.`,
    data: {
      priority: 'medium',
      ...goalDetails
    }
  });
};

// Static method to process scheduled notifications
notificationSchema.statics.processScheduledNotifications = async function () {
  const now = new Date();

  const scheduledNotifications = await this.find({
    scheduledFor: { $lte: now },
    isSent: false,
    isDeleted: false
  });

  for (const notification of scheduledNotifications) {
    notification.isSent = true;
    notification.sentAt = now;
    await notification.save();

    // Here you would trigger the actual notification sending
    // (push notification, email, etc.)
  }

  return scheduledNotifications.length;
};

/**
 * Static method to get counts per category for a user
 */
notificationSchema.statics.getCategoryCounts = async function (userId) {
  const baseQuery = { recipient: userId, isDeleted: false };
  
  const [unread, social, sessions, messages, activity, security] = await Promise.all([
    this.countDocuments({ ...baseQuery, isRead: false }),
    this.countDocuments({ ...baseQuery, type: { $in: ['partner_request', 'partner_accepted', 'partner_rejected'] } }),
    this.countDocuments({ ...baseQuery, type: { $in: ['session_invitation', 'session_started', 'session_reminder', 'session_cancelled'] } }),
    this.countDocuments({ ...baseQuery, type: { $in: ['message_received', 'room_join', 'room_call', 'room_joined'] } }),
    this.countDocuments({ ...baseQuery, type: { $in: ['note_liked', 'note_commented', 'comment_reply', 'goal_achieved', 'streak_milestone', 'weekly_summary', 'system_announcement', 'activity_streak', 'streak_lost', 'streak_expiry_warning'] } }),
    this.countDocuments({ ...baseQuery, type: { $in: ['security_alert', 'security_new_device_login', 'login_recorded'] } }),
  ]);

  return { unread, social, sessions, messages, activity, security };
};

module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
