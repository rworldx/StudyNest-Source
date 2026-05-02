'use strict';

const mongoose = require('mongoose');

const pushTokenSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  platform: {
    type: String,
    enum: ['ios', 'android', 'web'],
    required: true
  },
  token: {
    type: String,
    required: true,
    unique: true
  },
  deviceId: {
    type: String,
    trim: true
  },
  lastSeenAt: {
    type: Date,
    default: Date.now
  },
  revokedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

pushTokenSchema.index({ userId: 1, platform: 1 });

module.exports = mongoose.model('PushToken', pushTokenSchema);
