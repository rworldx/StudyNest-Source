const express = require('express');
const { body } = require('express-validator');
const multer = require('multer');
const { authenticate, requireOnboarded, requireEmailVerified } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const ctrl = require('../controllers/messages.controller');

const router = express.Router();

const fullAuth = [authenticate, requireOnboarded, requireEmailVerified];
const readAuth = [authenticate, requireOnboarded];

// ── Multer config ───────────────────────────────
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

// ── Uploads ─────────────────────────────────────
router.post('/upload-avatar', fullAuth, upload.single('file'), asyncHandler(ctrl.uploadAvatar));
router.post('/:id/upload-media', fullAuth, upload.single('file'), asyncHandler(ctrl.uploadMedia));

// ── Conversation management (non-parameterised, must come before /:id) ──
router.put('/mark-all-read', fullAuth, asyncHandler(ctrl.markAllRead));
router.put('/archive-all', fullAuth, asyncHandler(ctrl.archiveAll));
router.get('/with-settings', readAuth, asyncHandler(ctrl.getWithSettings));
router.put('/messages/:id/read', fullAuth, asyncHandler(ctrl.markMessageRead));
router.get('/archived', readAuth, asyncHandler(ctrl.listArchivedConversations));

// ── Conversations CRUD ──────────────────────────
router.get('/', readAuth, asyncHandler(ctrl.listConversations));

router.post('/', fullAuth, [
  body('type').optional().isIn(['direct', 'group']).withMessage('Type must be either "direct" or "group"'),
  body('participantId')
    .if((value, { req }) => (req.body.type || 'direct') === 'direct')
    .notEmpty().withMessage('Participant ID is required')
    .isMongoId().withMessage('Invalid participant ID'),
  body('name')
    .if((value, { req }) => req.body.type === 'group')
    .notEmpty().withMessage('Group name is required')
    .isString().isLength({ max: 100 }).withMessage('Name too long'),
  body('participantIds')
    .if((value, { req }) => req.body.type === 'group')
    .isArray({ min: 2 }).withMessage('At least 2 other participants required')
    .custom((arr) => arr.every((id) => typeof id === 'string'))
    .withMessage('participantIds must be an array of ids'),
], asyncHandler(ctrl.createConversation));

router.get('/:id', readAuth, asyncHandler(ctrl.getConversation));

router.put('/:id', fullAuth, [
  body('name').optional().isString().isLength({ max: 100 }).withMessage('Name too long'),
  body('description').optional().isString().isLength({ max: 500 }).withMessage('Description too long'),
  body('avatarUrl').optional().isString(),
], asyncHandler(ctrl.updateConversation));

router.delete('/:id', fullAuth, asyncHandler(ctrl.deleteConversation));

// ── Messages ────────────────────────────────────
router.get('/:id/messages', readAuth, asyncHandler(ctrl.getMessages));

router.post('/:id/messages', fullAuth, [
  body('content').custom((val, { req }) => {
    const { type, subtype, meta } = req.body;
    if (type === 'system' && subtype === 'invite') {
      if (!meta || !meta.kind || !meta.entityId || !meta.title) {
        throw new Error('Meta (kind, entityId, title) is required for system invites if content is empty');
      }
      return true;
    }
    if (!val || val.trim().length === 0) throw new Error('Message content is required');
    if (val.length > 2000) throw new Error('Message content cannot exceed 2000 characters');
    return true;
  }),
  body('type').optional().isIn(['text', 'image', 'file', 'voice', 'system']).withMessage('Invalid message type'),
  body('subtype').optional().isIn(['invite']).withMessage('Invalid subtype'),
  body('meta').optional().isObject().withMessage('Meta must be an object').custom((meta, { req }) => {
    if (req.body.subtype === 'invite') {
      const allowedKinds = ['note', 'session', 'room', 'file', 'image', 'video', 'voice'];
      if (!meta.kind || !allowedKinds.includes(meta.kind)) throw new Error(`Invalid invite kind. Allowed: ${allowedKinds.join(', ')}`);
      if (!meta.entityId || typeof meta.entityId !== 'string') throw new Error('Valid meta.entityId is required for invites');
      if (!meta.title || typeof meta.title !== 'string') throw new Error('Valid meta.title is required for invites');
    }
    return true;
  }),
], asyncHandler(ctrl.sendMessage));

// ── DM status ───────────────────────────────────
router.get('/:id/status', readAuth, asyncHandler(ctrl.getConversationStatus));

// ── Group management ────────────────────────────
router.post('/:id/members', fullAuth, [
  body('memberIds').isArray({ min: 1 }).withMessage('memberIds must be a non-empty array'),
], asyncHandler(ctrl.addMembers));

router.delete('/:id/members/:userId', fullAuth, asyncHandler(ctrl.removeMember));

router.put('/:id/members/:userId/admin', fullAuth, [
  body('isAdmin').isBoolean().withMessage('isAdmin must be boolean'),
], asyncHandler(ctrl.toggleAdmin));

router.post('/:id/leave', fullAuth, asyncHandler(ctrl.leaveGroup));

// ── Per-conversation settings ───────────────────
router.put('/:id/settings', fullAuth, [
  body('isArchived').optional().isBoolean(),
  body('isHidden').optional().isBoolean(),
  body('isPinned').optional().isBoolean(),
  body('isMuted').optional().isBoolean(),
  body('category').optional().isIn(['general', 'study', 'personal', 'work']),
], asyncHandler(ctrl.updateSettings));

module.exports = router;
