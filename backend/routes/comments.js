const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticate, requireOnboarded, requireEmailVerified } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const Comment = require('../models/Comment');

const router = express.Router();
const fullAuth = [authenticate, requireOnboarded, requireEmailVerified];

// @route   PUT /api/comments/:id/like
// @desc    Like/unlike a comment
// @access  Private
router.put('/:id/like', fullAuth, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const comment = await Comment.findById(id).populate('author', 'username nickname profileImage');
  if (!comment) {
    return res.status(404).json({
      success: false,
      error: { code: 'COMMENT_NOT_FOUND', message: 'Comment not found' }
    });
  }

  await comment.toggleLike(req.user._id);

  res.status(200).json({
    success: true,
    liked: comment.likes.some(l => l.user.toString() === req.user._id.toString()),
    likeCount: comment.likes.length,
  });
}));

// Shared reply handler (used by both /reply and /replies)
const replyValidators = [
  body('content')
    .notEmpty().withMessage('Reply content is required')
    .isLength({ max: 2000 }).withMessage('Reply cannot exceed 2000 characters'),
];

const replyHandler = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() }
    });
  }

  const { id } = req.params;
  const { content } = req.body;

  const comment = await Comment.findById(id);
  if (!comment) {
    return res.status(404).json({
      success: false,
      error: { code: 'COMMENT_NOT_FOUND', message: 'Comment not found' }
    });
  }

  comment.replies.push({
    author: req.user._id,
    content,
    likes: [],
    createdAt: new Date(),
  });

  await comment.save();
  await comment.populate('replies.author', 'username nickname profileImage');

  const reply = comment.replies[comment.replies.length - 1];

  res.status(201).json({
    success: true,
    reply: {
      id: reply._id,
      content: reply.content,
      author: reply.author,
      likes: 0,
      createdAt: reply.createdAt,
    }
  });
});

// @route   POST /api/comments/:id/reply
// @desc    Reply to a comment (source of truth)
// @access  Private
router.post('/:id/reply', fullAuth, replyValidators, replyHandler);

// @route   POST /api/comments/:id/replies  (alias for backward compatibility)
router.post('/:id/replies', fullAuth, replyValidators, replyHandler);

module.exports = router;
