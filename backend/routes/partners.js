const express = require('express');
const { body } = require('express-validator');
const { authenticate, requireOnboarded, requireEmailVerified } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { cache, cacheManager } = require('../middleware/cache');
const ctrl = require('../controllers/partners.controller');

const router = express.Router();

const fullAuth = [authenticate, requireOnboarded, requireEmailVerified];
const readAuth = [authenticate, requireOnboarded];

// ── Validation ──────────────────────────────────

const receiverIdValidation = [
  body('receiverId').notEmpty().withMessage('Receiver ID is required').isMongoId().withMessage('Invalid receiver ID'),
];

const targetUserIdValidation = [
  body('targetUserId').notEmpty().withMessage('Target user ID is required').isMongoId().withMessage('Invalid user ID'),
];

// ── Request management ──────────────────────────

router.post('/request', fullAuth, [
  ...receiverIdValidation,
  body('message').optional().isLength({ max: 500 }).withMessage('Message cannot exceed 500 characters'),
], asyncHandler(ctrl.sendRequest));

router.post('/request/cancel', fullAuth, receiverIdValidation, asyncHandler(ctrl.cancelRequest));

router.get('/requests', readAuth, asyncHandler(ctrl.getRequests));

router.put('/request/:id', fullAuth, [
  body('status').isIn(['accepted', 'rejected']).withMessage('Status must be either "accepted" or "rejected"'),
], asyncHandler(ctrl.respondToRequest));

// ── Partner list & removal ──────────────────────

router.get('/my-partners', readAuth, cache.custom((req) => `partners:list:${req.user._id}`, { ttl: 600 }), asyncHandler(ctrl.getMyPartners));

router.delete('/:partnerId', fullAuth, asyncHandler(ctrl.removePartner));

// ── Discovery & suggestions ─────────────────────

router.get('/suggestions', readAuth, asyncHandler(ctrl.getSuggestions));

router.get('/discover', readAuth, cache.custom(async (req) => {
  const { page = 1, limit = 20, cursor, subjects, learningStyle, country, institution, search, level, online, isOnline, day, time } = req.query;
  const subjectsNorm = subjects ? String(subjects).split(',').sort().join(',') : '';
  let onlineNorm = '';
  if (online !== undefined) onlineNorm = (online === '1' || online === 'true') ? 'online' : 'offline';
  else if (isOnline !== undefined) onlineNorm = (isOnline === 'true' || isOnline === '1') ? 'online' : 'offline';
  const version = await cacheManager.getCacheVersion(req.user._id);
  const filterKey = `${subjectsNorm}:${learningStyle || ''}:${country || ''}:${institution || ''}:${search || ''}:${level || ''}:${onlineNorm}:${day || ''}:${time || ''}:${page}:${limit}:${cursor || 'none'}`;
  return `partners:discover:v${version}:${String(req.user._id)}:${filterKey}`;
}, { ttl: 300 }), asyncHandler(ctrl.discoverPartners));

// ── Block / Unblock / Report ────────────────────

router.post('/block', fullAuth, targetUserIdValidation, asyncHandler(ctrl.blockUser));

router.post('/unblock', fullAuth, targetUserIdValidation, asyncHandler(ctrl.unblockUser));

router.post('/report', fullAuth, [
  ...targetUserIdValidation,
  body('reason').isIn(['spam', 'harassment', 'inappropriate', 'fake_account', 'other']).withMessage('Invalid report reason'),
  body('details').optional().isLength({ max: 2000 }).withMessage('Details cannot exceed 2000 characters'),
], asyncHandler(ctrl.reportUser));

module.exports = router;
