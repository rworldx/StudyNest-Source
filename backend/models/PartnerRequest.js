const mongoose = require('mongoose');

const partnerRequestSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receiver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected'],
    default: 'pending'
  },
  message: {
    type: String,
    trim: true,
    maxlength: [500, 'Message cannot exceed 500 characters']
  },
  matchPercentage: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  respondedAt: {
    type: Date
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

// Compound index to prevent duplicate requests
partnerRequestSchema.index({ sender: 1, receiver: 1 }, { unique: true });

// Other useful indexes
partnerRequestSchema.index({ receiver: 1, status: 1 });
partnerRequestSchema.index({ sender: 1, status: 1 });
partnerRequestSchema.index({ createdAt: -1 });

// Middleware to set respondedAt when status changes
partnerRequestSchema.pre('save', function (next) {
  if (this.isModified('status') && this.status !== 'pending' && !this.respondedAt) {
    this.respondedAt = new Date();
  }
  next();
});

// Static method to find partners for a user
partnerRequestSchema.statics.findPartners = function (userId) {
  return this.find({
    $or: [
      { sender: userId, status: 'accepted' },
      { receiver: userId, status: 'accepted' }
    ]
  }).populate({
    path: 'sender receiver',
    select: 'username nickname profileImage institution subjects learningStyle lastSeen isDeleted',
    match: { isDeleted: { $ne: true } }
  });
};

// Static method to check if users are partners
partnerRequestSchema.statics.arePartners = async function (userId1, userId2) {
  const partnership = await this.findOne({
    $or: [
      { sender: userId1, receiver: userId2, status: 'accepted' },
      { sender: userId2, receiver: userId1, status: 'accepted' }
    ]
  });
  return !!partnership;
};

// Static method to get pending requests for a user
partnerRequestSchema.statics.getPendingRequests = function (userId, type = 'received') {
  const query = { status: 'pending' };

  if (type === 'received') {
    query.receiver = userId;
  } else if (type === 'sent') {
    query.sender = userId;
  }

  return this.find(query)
    .populate({
      path: 'sender receiver',
      select: 'username nickname profileImage institution subjects learningStyle isDeleted',
      match: { isDeleted: { $ne: true } }
    })
    .sort({ createdAt: -1 });
};

module.exports = mongoose.model('PartnerRequest', partnerRequestSchema);
