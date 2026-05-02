const mongoose = require('mongoose');

const likeSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  likedAt: {
    type: Date,
    default: Date.now,
  },
}, { _id: false });

const replySchema = new mongoose.Schema({
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  content: {
    type: String,
    required: [true, 'Reply content is required'],
    trim: true,
    maxlength: [2000, 'Reply cannot exceed 2000 characters'],
  },
  likes: [likeSchema],
  createdAt: {
    type: Date,
    default: Date.now,
  },
}, { _id: true });

const commentSchema = new mongoose.Schema({
  note: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Note',
    required: true,
    index: true,
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  content: {
    type: String,
    required: [true, 'Comment content is required'],
    trim: true,
    maxlength: [5000, 'Comment cannot exceed 5000 characters'],
  },
  likes: [likeSchema],
  replies: [replySchema],
  parentCommentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment',
    index: true,
    default: null
  }
}, {
  timestamps: { createdAt: true, updatedAt: false },
  toJSON: {
    virtuals: true,
    transform: (doc, ret) => {
      delete ret.__v;
      return ret;
    },
  },
});

// Useful indexes for performance
commentSchema.index({ note: 1, createdAt: -1 });
commentSchema.index({ 'author': 1, createdAt: -1 });

commentSchema.virtual('likeCount').get(function () {
  return this.likes ? this.likes.length : 0;
});

commentSchema.methods.toggleLike = function (userId) {
  const idx = this.likes.findIndex(l => l.user.toString() === userId.toString());
  if (idx >= 0) {
    this.likes.splice(idx, 1);
  } else {
    this.likes.push({ user: userId, likedAt: new Date() });
  }
  return this.save();
};

module.exports = mongoose.model('Comment', commentSchema);


