const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('express-async-handler');
const ctrl = require('../controllers/phone.controller');

router.post('/request', authenticate, asyncHandler(ctrl.request));
router.post('/verify', authenticate, asyncHandler(ctrl.verify));
router.delete('/remove', authenticate, asyncHandler(ctrl.removePhone));
router.get('/status', authenticate, asyncHandler(ctrl.status));

module.exports = router;
