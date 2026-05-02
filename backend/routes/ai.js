const express = require('express');
const multer = require('multer');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const ctrl = require('../controllers/ai.controller');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// ── Debug / Test ────────────────────────────────
router.get('/debug-status', ctrl.debugStatus);
router.get('/test-gemini', authenticate, asyncHandler(ctrl.testGemini));

// ── Core AI endpoints ───────────────────────────
router.post('/chat', authenticate, asyncHandler(ctrl.chat));
router.post('/generate-title', authenticate, asyncHandler(ctrl.generateTitle));
router.post('/study-plan', authenticate, asyncHandler(ctrl.studyPlan));
router.post('/analyze-file', authenticate, upload.single('file'), asyncHandler(ctrl.analyzeFile));
router.post('/calculate-match', authenticate, asyncHandler(ctrl.calculateMatch));
router.post('/voice-to-text', authenticate, asyncHandler(ctrl.voiceToText));
router.post('/ask-question', authenticate, asyncHandler(ctrl.askQuestion));

// Method Not Allowed handler for POST-only routes
router.all(['/chat', '/generate-title', '/study-plan', '/analyze-file', '/calculate-match', '/voice-to-text', '/ask-question'], (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: { code: 'METHOD_NOT_ALLOWED', message: `Method ${req.method} not allowed for this endpoint. Use POST.` }
    });
  }
});

module.exports = router;
