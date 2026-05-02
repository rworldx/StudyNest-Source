const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  conversation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Conversation',
    required: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: function () {
      return this.type !== 'system';
    }
  },
  content: {
    type: String,
    required: function () {
      return this.type === 'text';
    },
    maxlength: [2000, 'Message content cannot exceed 2000 characters'],
    trim: true
  },
  type: {
    type: String,
    enum: ['text', 'image', 'file', 'voice', 'system'],
    default: 'text'
  },
  fileUrl: {
    type: String,
    required: function () {
      return ['image', 'file', 'voice'].includes(this.type);
    }
  },
  fileName: {
    type: String,
    required: function () {
      return ['file'].includes(this.type);
    }
  },
  fileSize: {
    type: Number,
    required: function () {
      return ['image', 'file', 'voice'].includes(this.type);
    },
    max: [10 * 1024 * 1024, 'File size cannot exceed 10MB'] // 10MB limit
  },
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  },
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: {
      type: Date,
      default: Date.now
    }
  }],
  isEdited: {
    type: Boolean,
    default: false
  },
  editedAt: {
    type: Date
  },
  replyTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  },
  // Subtype for rich message rendering (e.g., invites)
  subtype: {
    type: String,
    enum: ['invite'],
    index: true
  },
  // Metadata for rich messages - strictly validated for invites, flexible for voice/file
  meta: {
    kind: {
      type: String,
      enum: ['note', 'session', 'room'],
      required: function() { return this.subtype === 'invite'; }
    },
    entityId: {
      type: String,
      required: function() { return this.subtype === 'invite'; }
    },
    title: {
      type: String,
      required: function() { return this.subtype === 'invite'; }
    },
    previewSubject: String,
    previewSnippet: String,
    previewHost: String,
    // Voice message metadata
    durationMs: Number,
    mime: String,
    // File metadata
    mimeType: String,
    fileName: String,
    fileSize: Number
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
messageSchema.index({ conversation: 1, createdAt: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });
messageSchema.index({ conversation: 1, isRead: 1 });

// Middleware to mark as edited when content changes
messageSchema.pre('save', function (next) {
  if (this.isModified('content') && !this.isNew) {
    this.isEdited = true;
    this.editedAt = new Date();
  }
  next();
});

// Method to mark as read by a user
messageSchema.methods.markAsRead = function (userId) {
  // Check if already marked as read by this user
  const existingRead = this.readBy.find(r => r.user.toString() === userId.toString());

  if (!existingRead) {
    this.readBy.push({
      user: userId,
      readAt: new Date()
    });
  }

  // For direct conversations, mark the message as read
  if (this.readBy.length > 0 && !this.isRead) {
    this.isRead = true;
    this.readAt = new Date();
  }

  return this.save({ validateBeforeSave: false });
};

// Method to check if read by user
messageSchema.methods.isReadByUser = function (userId) {
  return this.readBy.some(r => r.user.toString() === userId.toString());
};

// Static method to get messages for conversation
messageSchema.statics.getConversationMessages = function (conversationId, options = {}) {
  const {
    page = 1,
    limit = 50,
    before = null
  } = options;

  const query = { conversation: conversationId };

  if (before) {
    query.createdAt = { $lt: new Date(before) };
  }

  return this.find(query)
    .populate('sender', 'username nickname profileImage')
    .populate('replyTo', 'content type sender')
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
};

// Static method to mark all messages as read
messageSchema.statics.markAllAsRead = function (conversationId, userId) {
  return this.updateMany(
    {
      conversation: conversationId,
      sender: { $ne: userId },
      'readBy.user': { $ne: userId }
    },
    {
      $push: {
        readBy: {
          user: userId,
          readAt: new Date()
        }
      },
      $set: {
        isRead: true,
        readAt: new Date()
      }
    }
  );
};

// Static method to get unread count for user
messageSchema.statics.getUnreadCount = function (userId, conversationId = null) {
  const query = {
    sender: { $ne: userId },
    'readBy.user': { $ne: userId }
  };

  if (conversationId) {
    query.conversation = conversationId;
  }

  return this.countDocuments(query);
};

// Static method to delete old messages (cleanup)
messageSchema.statics.deleteOldMessages = function (daysOld = 365) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);

  return this.deleteMany({
    createdAt: { $lt: cutoffDate },
    type: { $in: ['image', 'file', 'voice'] } // Only delete file messages
  });
};

// Virtual for file type detection
messageSchema.virtual('fileType').get(function () {
  if (!this.fileName) return null;

  const extension = this.fileName.split('.').pop().toLowerCase();

  const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'];
  const documentExts = ['pdf', 'doc', 'docx', 'txt', 'rtf'];
  const videoExts = ['mp4', 'avi', 'mov', 'mkv', 'webm'];
  const audioExts = ['mp3', 'wav', 'ogg', 'm4a'];

  if (imageExts.includes(extension)) return 'image';
  if (documentExts.includes(extension)) return 'document';
  if (videoExts.includes(extension)) return 'video';
  if (audioExts.includes(extension)) return 'audio';

  return 'file';
});

// Virtual for formatted file size
messageSchema.virtual('formattedFileSize').get(function () {
  if (!this.fileSize) return null;

  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(this.fileSize) / Math.log(1024));
  return Math.round(this.fileSize / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
});

module.exports = mongoose.model('Message', messageSchema);
