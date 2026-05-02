const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Note title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  content: {
    type: String,
    required: [true, 'Note content is required'],
    trim: true,
    maxlength: [50000, 'Content cannot exceed 50,000 characters']
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  authorDeleted: {
    type: Boolean,
    default: false
  },
  authorSnapshot: {
    nickname: String,
    profileImage: String
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    enum: [
      'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science',
      'Engineering', 'Medicine', 'Business', 'Economics', 'Psychology',
      'Literature', 'History', 'Geography', 'Philosophy', 'Art',
      'Music', 'Languages', 'Law', 'Architecture', 'Nursing',
      'Pharmacy', 'Dentistry', 'Other'
    ]
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [30, 'Tag cannot exceed 30 characters']
  }],
  visibility: {
    type: String,
    enum: ['public', 'partners', 'only_me', 'specific', 'private'],
    default: 'only_me'
  },
  allowedUserIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  attachments: [{
    name: {
      type: String,
      required: true
    },
    url: {
      type: String,
      required: true
    },
    type: {
      type: String,
      enum: ['image', 'document', 'video', 'audio', 'other'],
      required: true
    },
    size: {
      type: Number,
      required: true,
      max: [1024 * 1024 * 1024, 'File size cannot exceed 1GB'] // 1GB limit
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  version: {
    type: Number,
    default: 1
  },
  isPublished: {
    type: Boolean,
    default: true
  },
  publishedAt: {
    type: Date,
    default: Date.now
  },
  lastModified: {
    type: Date,
    default: Date.now
  },
  contentType: {
    type: String,
    enum: ['markdown', 'html', 'text'],
    default: 'text'
  },
  // Persisted counters for performance
  likeCount: {
    type: Number,
    default: 0
  },
  viewCount: {
    type: Number,
    default: 0
  },
  attachmentCount: {
    type: Number,
    default: 0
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
noteSchema.index({ author: 1, createdAt: -1 });
noteSchema.index({ subject: 1, visibility: 1 });
noteSchema.index({ tags: 1 });
noteSchema.index({
  title: 'text',
  content: 'text',
  tags: 'text'
}, {
  name: 'notes_text_search',
  weights: {
    title: 3,
    tags: 2,
    content: 1
  }
});
noteSchema.index({ visibility: 1, isPublished: 1, publishedAt: -1 });
noteSchema.index({ isDeleted: 1 });
noteSchema.index({ allowedUserIds: 1 });
noteSchema.index({ lastModified: -1 });

// Virtual for attachment count (could also be persisted)
noteSchema.virtual('_attachmentCount').get(function () {
  return this.attachments ? this.attachments.length : 0;
});

noteSchema.pre('save', function (next) {
  if (this.isModified() && !this.isNew) {
    this.lastModified = new Date();
    this.version += 1;
  }

  if (this.isModified('attachments')) this.attachmentCount = this.attachments.length;

  // Treat legacy 'private' as 'only_me'
  if (this.visibility === 'private') this.visibility = 'only_me';

  if (this.visibility !== 'specific') {
    this.allowedUserIds = [];
  }

  next();
});

// Method to add like - Refactored to use NoteLike collection
noteSchema.methods.addLike = async function (userId) {
  const NoteLike = mongoose.model('NoteLike');

  // Check if user already liked
  const existingLike = await NoteLike.findOne({ note: this._id, user: userId });

  if (existingLike) {
    throw new Error('User has already liked this note');
  }

  await NoteLike.create({
    note: this._id,
    user: userId
  });

  this.likeCount += 1;
  return this.save();
};

// Method to remove like - Refactored to use NoteLike collection
noteSchema.methods.removeLike = async function (userId) {
  const NoteLike = mongoose.model('NoteLike');
  const result = await NoteLike.deleteOne({ note: this._id, user: userId });

  if (result.deletedCount === 0) {
    throw new Error('User has not liked this note');
  }

  this.likeCount = Math.max(0, this.likeCount - 1);
  return this.save();
};




// Method to check if user has liked - Refactored for NoteLike collection
noteSchema.methods.isLikedByUser = async function (userId) {
  const NoteLike = mongoose.model('NoteLike');
  const like = await NoteLike.findOne({ note: this._id, user: userId });
  return !!like;
};

// Static method to find public notes
noteSchema.statics.findPublicNotes = function (filters = {}) {
  const query = {
    visibility: 'public',
    isPublished: true
  };

  if (filters.subject) {
    query.subject = filters.subject;
  }

  if (filters.tags && filters.tags.length > 0) {
    query.tags = { $in: filters.tags };
  }

  if (filters.author) {
    query.author = filters.author;
  }

  if (filters.search) {
    query.$text = { $search: filters.search };
  }

  const sortOptions = {};
  if (filters.search) {
    sortOptions.score = { $meta: 'textScore' };
  } else {
    sortOptions[filters.sortBy || 'publishedAt'] = filters.sortOrder === 'asc' ? 1 : -1;
  }

  return this.find(query)
    .populate('author', 'username nickname profileImage institution')
    .sort(sortOptions);
};

// Static method to find user notes
noteSchema.statics.findUserNotes = function (userId, filters = {}) {
  const query = { author: userId };

  if (filters.subject) {
    query.subject = filters.subject;
  }

  if (filters.tags && filters.tags.length > 0) {
    query.tags = { $in: filters.tags };
  }

  if (filters.visibility) {
    query.visibility = filters.visibility;
  }

  if (filters.search) {
    query.$text = { $search: filters.search };
  }

  const sortOptions = {};
  if (filters.search) {
    sortOptions.score = { $meta: 'textScore' };
  } else {
    sortOptions[filters.sortBy || 'lastModified'] = filters.sortOrder === 'asc' ? 1 : -1;
  }

  return this.find(query).sort(sortOptions);
};

// Static method to find accessible notes for user (including partner notes)
noteSchema.statics.findAccessibleNotes = async function (userId, partnerIds = [], filters = {}) {
  const query = {
    isDeleted: { $ne: true },
    $or: [
      { visibility: 'public', isPublished: { $ne: false } },
      { author: userId },
      { visibility: 'partners', isPublished: { $ne: false }, author: { $in: partnerIds } },
      { visibility: 'specific', allowedUserIds: userId },
    ]
  };

  if (filters.subject) {
    query.subject = filters.subject;
  }

  if (filters.tags && filters.tags.length > 0) {
    query.tags = { $in: filters.tags };
  }

  if (filters.search) {
    query.$text = { $search: filters.search };
  }

  const sortOptions = {};
  if (filters.search) {
    sortOptions.score = { $meta: 'textScore' };
  } else {
    sortOptions[filters.sortBy || 'publishedAt'] = filters.sortOrder === 'asc' ? 1 : -1;
  }

  return this.find(query)
    .populate('author', 'username nickname profileImage institution')
    .sort(sortOptions);
};

// Static method to get trending notes (based on recent likes and views)
noteSchema.statics.getTrendingNotes = function (days = 7, limit = 10) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);

  return this.aggregate([
    {
      $match: {
        visibility: 'public',
        isPublished: true,
        publishedAt: { $gte: cutoffDate }
      }
    },
    {
      $lookup: {
        from: 'notelikes',
        let: { noteId: '$_id' },
        pipeline: [
          { $match: { $expr: { $and: [{ $eq: ['$note', '$$noteId'] }, { $gte: ['$likedAt', cutoffDate] }] } } },
          { $count: 'count' }
        ],
        as: 'recentLikesCount'
      }
    },
    {
      $addFields: {
        recentLikes: { $ifNull: [{ $arrayElemAt: ['$recentLikesCount.count', 0] }, 0] },
        recentViews: { $ifNull: ['$viewCount', 0] }
      }
    },
    {
      $addFields: {
        trendingScore: {
          $add: [
            { $multiply: ['$recentLikes', 3] }, // Likes are worth 3 points
            '$recentViews' // Views are worth 1 point
          ]
        }
      }
    },
    {
      $sort: { trendingScore: -1, publishedAt: -1 }
    },
    {
      $limit: limit
    },
    {
      $lookup: {
        from: 'users',
        localField: 'author',
        foreignField: '_id',
        as: 'author',
        pipeline: [
          {
            $project: {
              username: 1,
              nickname: 1,
              profileImage: 1,
              institution: 1
            }
          }
        ]
      }
    },
    {
      $unwind: '$author'
    }
  ]);
};

module.exports = mongoose.model('Note', noteSchema);
