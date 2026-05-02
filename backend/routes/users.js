const express = require('express');
const { body, validationResult } = require('express-validator');
const multer = require('multer');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { cache } = require('../middleware/cache');
const ctrl = require('../controllers/users.controller');

const router = express.Router();

// ── Multer config ───────────────────────────────

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed.'), false);
  }
});

// ── Validation middleware ───────────────────────

const validateProfileUpdate = [
  body('nickname').optional().isLength({ max: 50 }).withMessage('Nickname cannot exceed 50 characters'),
  body('bio').optional().isLength({ max: 500 }).withMessage('Bio cannot exceed 500 characters'),
  body('institution').optional().isLength({ max: 100 }).withMessage('Institution name cannot exceed 100 characters'),
  body('university').optional().isLength({ max: 100 }).withMessage('University name cannot exceed 100 characters'),
  body('major').optional().isLength({ max: 100 }).withMessage('Major cannot exceed 100 characters'),
  body('department').optional().isLength({ max: 100 }).withMessage('Department cannot exceed 100 characters'),
  body('academicYear').optional().isLength({ max: 50 }).withMessage('Academic year cannot exceed 50 characters'),
  body('expectedGraduation').optional().custom((value) => {
    if (typeof value === 'string' && /^\d{4}$/.test(value)) return true;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return true;
    if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) return true;
    if (value instanceof Date && !Number.isNaN(value.getTime())) return true;
    throw new Error('Expected graduation must be a year or date');
  }),
  body('experiences').optional().isLength({ max: 2000 }).withMessage('Experiences cannot exceed 2000 characters'),
  body('interests').optional().customSanitizer((v) => {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string') return v.split(',').map((s) => s.trim()).filter(Boolean);
    return v;
  }).isArray().withMessage('Interests must be an array'),
  body('interests.*').optional().isString().isLength({ max: 100 }).withMessage('Invalid interest'),
  body('subjects').optional().customSanitizer((v) => {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string') return v.split(',').map((s) => s.trim()).filter(Boolean);
    return v;
  }).isArray().withMessage('Subjects must be an array'),
  body('subjects.*').optional().isString().withMessage('Invalid subject'),
  body('level').optional().isIn(['beginner', 'intermediate', 'advanced']).withMessage('Invalid level'),
  body('learningStyle').optional().isIn(['visual', 'auditory', 'kinesthetic', 'reading']).withMessage('Invalid learning style'),
  body('studyStyle').optional().isIn(['visual', 'auditory', 'kinesthetic', 'reading']).withMessage('Invalid study style'),
  body('language').optional().isIn(['en', 'ar']).withMessage('Invalid language'),
  body('location.country').optional().isLength({ max: 50 }).withMessage('Country name cannot exceed 50 characters'),
  body('location.city').optional().isLength({ max: 50 }).withMessage('City name cannot exceed 50 characters'),
  body('country').optional().isLength({ max: 50 }).withMessage('Country name cannot exceed 50 characters'),
  body('phoneNumber').optional().isString(),
  body('availableTimes').optional().isArray().withMessage('Available times must be an array'),
  body('availableTimes.*.day').optional().isString(),
  body('availableTimes.*.startTime').optional().isString(),
  body('availableTimes.*.endTime').optional().isString(),
  body('dateOfBirth').optional().isISO8601().withMessage('Date of birth must be a valid ISO date'),
  body('isPrivate').optional().isBoolean().withMessage('isPrivate must be a boolean'),
  body('preferences').optional().isObject().withMessage('Preferences must be an object'),
];

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() }
    });
  }
  next();
};

// ── Routes ──────────────────────────────────────

// Profile
router.get('/profile/:id', authenticate, cache.userProfile, asyncHandler(ctrl.getProfile));
router.put('/profile', authenticate, validateProfileUpdate, handleValidationErrors, asyncHandler(ctrl.updateProfile));
router.post('/upload-avatar', authenticate, upload.single('avatar'), asyncHandler(ctrl.uploadAvatar));

// AI helpers
router.get('/me/profile-summary', authenticate, asyncHandler(ctrl.getProfileSummary));
router.get('/me/ai-details', authenticate, asyncHandler(ctrl.getAiDetails));

// Search
router.get('/search', authenticate, cache.userSearch, asyncHandler(ctrl.searchUsers));

// Stats
router.get('/stats', authenticate, cache.userStats, asyncHandler(ctrl.getStats));

// Study hours & streak
router.post('/study-hours/reset', authenticate, asyncHandler(ctrl.resetStudyHours));
router.post('/streak/tick', authenticate, asyncHandler(ctrl.streakTick));
router.get('/streak/check', authenticate, asyncHandler(ctrl.streakCheck));

// Weekly activity
router.get('/weekly-activity', authenticate, asyncHandler(ctrl.getWeeklyActivity));
router.post('/weekly-activity/reset', authenticate, asyncHandler(ctrl.resetWeeklyActivity));

// Preferences
router.put('/preferences', authenticate, asyncHandler(ctrl.updatePreferences));
router.put('/preferences/focus-mode', authenticate, asyncHandler(ctrl.toggleFocusMode));
router.put('/preferences/messaging', authenticate, asyncHandler(ctrl.updateMessagingPreferences));
router.put('/online-status', authenticate, asyncHandler(ctrl.updateOnlineStatus));

// Blocked users
router.get('/blocked', authenticate, asyncHandler(ctrl.getBlockedUsers));

// Account
router.delete('/account', authenticate, asyncHandler(ctrl.deactivateAccount));

// Activity history
router.get('/activity/likes', authenticate, asyncHandler(ctrl.getActivityLikes));
router.get('/activity/comments', authenticate, asyncHandler(ctrl.getActivityComments));

module.exports = router;
