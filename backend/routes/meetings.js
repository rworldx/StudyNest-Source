const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { createInstantMeeting, router: singularMeetingRouter } = require('./meetingRoutes');
const { body, param } = require('express-validator');
const ctrl = require('../controllers/meetings.controller');

// ── Validation ──

const validateMeetingCreation = [
  body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be between 1 and 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('scheduledFor').optional().isISO8601().withMessage('Invalid date format'),
  body('isPublic').optional().isBoolean().withMessage('isPublic must be a boolean'),
  body('password').optional().isLength({ min: 4, max: 50 }).withMessage('Password must be between 4 and 50 characters')
];

const validateRoomId = [
  param('roomId').trim().isLength({ min: 1 }).withMessage('Room ID is required')
];

// ── Routes ──

if (typeof createInstantMeeting !== 'function') {
  throw new Error('createInstantMeeting is not a function. Check meetingRoutes exports.');
}
router.post('/instant', authenticate, createInstantMeeting);

// Non-parameterised routes first
router.post('/create', authenticate, validateMeetingCreation, ctrl.create);
router.get('/my-meetings', authenticate, ctrl.myMeetings);

// Parameterised routes
router.get('/:roomId/join', authenticate, validateRoomId, ctrl.join);
router.post('/:roomId/leave', authenticate, validateRoomId, ctrl.leave);
router.post('/:roomId/mute', authenticate, validateRoomId, ctrl.mute);
router.post('/:roomId/remove', authenticate, validateRoomId, ctrl.remove);
router.post('/:roomId/promote', authenticate, validateRoomId, ctrl.promote);
router.post('/:roomId/end', authenticate, validateRoomId, ctrl.end);

// Mount singular meeting routes (access checks, details, etc.)
router.use('/', singularMeetingRouter);

module.exports = router;
