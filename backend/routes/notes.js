const express = require('express');
const { body } = require('express-validator');
const multer = require('multer');
const { authenticate, requireOnboarded, requireEmailVerified } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { cache } = require('../middleware/cache');
const ctrl = require('../controllers/notes.controller');

const router = express.Router();

const fullAuth = [authenticate, requireOnboarded, requireEmailVerified];
const readAuth = [authenticate, requireOnboarded];

// ── Feed & List ─────────────────────────────────

router.get('/feed', readAuth, asyncHandler(ctrl.getFeed));

router.get('/', readAuth, cache.custom((req) => {
  const { type = 'accessible', subject, search, tags, page = 1, limit = 20, cursor, sortBy = 'publishedAt', sortOrder = 'desc' } = req.query;
  return `notes:list:${req.user._id}:${type}:${subject || ''}:${search || ''}:${tags || ''}:${sortBy}:${sortOrder}:${page}:${limit}:${cursor || 'none'}`;
}, { ttl: 300 }), asyncHandler(ctrl.listNotes));

// ── CRUD ────────────────────────────────────────

const createValidation = [
  body('title').notEmpty().withMessage('Note title is required').isLength({ max: 200 }).withMessage('Title cannot exceed 200 characters'),
  body('content').notEmpty().withMessage('Note content is required'),
  body('subject').notEmpty().withMessage('Subject is required'),
  body('visibility').optional().isIn(['public', 'partners', 'only_me', 'specific', 'private']).withMessage('Invalid visibility setting'),
  body('allowedUserIds').optional().isArray().withMessage('allowedUserIds must be an array'),
  body('tags').optional().isArray().withMessage('Tags must be an array'),
  body('contentType').optional().isIn(['markdown', 'html', 'text']).withMessage('Invalid content type'),
];

router.post('/', fullAuth, createValidation, asyncHandler(ctrl.createNote));

router.get('/:id/preview', asyncHandler(ctrl.previewNote));

router.get('/:id', readAuth, cache.custom((req) => `note:${req.params.id}`, { ttl: 1800 }), asyncHandler(ctrl.getNote));

const updateValidation = [
  body('title').optional().isLength({ max: 200 }).withMessage('Title cannot exceed 200 characters'),
  body('content').optional().notEmpty().withMessage('Content cannot be empty'),
  body('visibility').optional().isIn(['public', 'partners', 'only_me', 'specific', 'private']).withMessage('Invalid visibility setting'),
  body('allowedUserIds').optional().isArray().withMessage('allowedUserIds must be an array'),
  body('tags').optional().isArray().withMessage('Tags must be an array'),
];

router.put('/:id', fullAuth, updateValidation, asyncHandler(ctrl.updateNote));

router.delete('/:id', fullAuth, asyncHandler(ctrl.deleteNote));

// ── Views ───────────────────────────────────────

router.post('/:id/view', readAuth, asyncHandler(ctrl.viewNote));

// ── Bookmarks ───────────────────────────────────

router.post('/:id/save', fullAuth, asyncHandler(ctrl.saveNote));
router.delete('/:id/save', fullAuth, asyncHandler(ctrl.unsaveNote));
router.get('/saved/list', readAuth, asyncHandler(ctrl.getSavedNotes));

// ── Likes ───────────────────────────────────────

router.post('/:id/like', fullAuth, asyncHandler(ctrl.likeNote));
router.get('/:id/likes', readAuth, asyncHandler(ctrl.getNoteLikes));

// ── Upload ──────────────────────────────────────

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }
});

router.post('/upload-attachment', fullAuth, upload.single('file'), asyncHandler(ctrl.uploadAttachment));

// ── Comments ────────────────────────────────────

router.get('/:id/comments', readAuth, asyncHandler(ctrl.getComments));

router.post('/:id/comments', fullAuth, [
  body('content').notEmpty().withMessage('Comment content is required').isLength({ max: 5000 }).withMessage('Comment cannot exceed 5000 characters'),
], asyncHandler(ctrl.addComment));

module.exports = router;
