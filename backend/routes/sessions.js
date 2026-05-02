const express = require('express');
const { body } = require('express-validator');
const { authenticate, requireOnboarded, requireEmailVerified } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { cache } = require('../middleware/cache');
const ctrl = require('../controllers/sessions.controller');

const router = express.Router();

const fullAuth = [authenticate, requireOnboarded, requireEmailVerified];
const readAuth = [authenticate, requireOnboarded];

// ── Validation ──────────────────────────────────

const createSessionValidation = [
  body('title').notEmpty().withMessage('Session title is required').isLength({ max: 100 }).withMessage('Title cannot exceed 100 characters'),
  body('subject').notEmpty().withMessage('Subject is required'),
  body('scheduledFor').isISO8601().withMessage('Valid scheduled time is required'),
  body('durationMinutes').isInt({ min: 5, max: 480 }).withMessage('Duration must be between 5 and 480 minutes'),
];

const weeklyGoalValidation = [
  body('goalHours').isFloat({ min: 0, max: 168 }).withMessage('Goal hours must be between 0 and 168 (hours in a week)'),
];

// ── Activity & goals (non-parameterised, before /:id) ──

router.get('/my-activity', readAuth, asyncHandler(ctrl.getMyActivity));
router.post('/weekly-goal', fullAuth, weeklyGoalValidation, asyncHandler(ctrl.setWeeklyGoal));

// ── Sessions CRUD ───────────────────────────────

router.post('/', fullAuth, createSessionValidation, asyncHandler(ctrl.createSession));

router.get('/', readAuth, cache.versioned((req) => {
  const { subject, date, limit = 20, status, cursor } = req.query;
  const filterKey = `${subject || ''}:${date || ''}:${limit}:${status || ''}:${cursor || 'none'}`;
  return { userId: req.user._id, type: 'sessions:list', filterKey };
}, { ttl: 300 }), asyncHandler(ctrl.listSessions));

router.get('/:id/preview', asyncHandler(ctrl.getSessionPreview));
router.get('/:id', readAuth, asyncHandler(ctrl.getSession));
router.delete('/:id', fullAuth, asyncHandler(ctrl.deleteSession));

// ── Session lifecycle ───────────────────────────

router.post('/:id/join', fullAuth, asyncHandler(ctrl.joinSession));
router.post('/:id/leave', fullAuth, asyncHandler(ctrl.leaveSession));
router.post('/:id/start', fullAuth, asyncHandler(ctrl.startSession));
router.post('/:id/end', fullAuth, asyncHandler(ctrl.endSession));
router.post('/:id/cancel', fullAuth, asyncHandler(ctrl.cancelSession));
router.put('/:id', fullAuth, asyncHandler(ctrl.editSession));

module.exports = router;
