'use strict';

const express = require('express');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const pushService = require('../services/pushService');

const router = express.Router();

/**
 * POST /api/push-tokens
 * Register a push notification token for the current user.
 * Body: { platform: 'ios'|'android'|'web', token: string, deviceId?: string }
 */
router.post('/', authenticate, asyncHandler(async (req, res) => {
  const { platform, token, deviceId } = req.body;

  if (!platform || !token) {
    return res.status(400).json({
      success: false,
      error: { message: 'platform and token are required' }
    });
  }

  if (!['ios', 'android', 'web'].includes(platform)) {
    return res.status(400).json({
      success: false,
      error: { message: 'platform must be ios, android, or web' }
    });
  }

  const pushToken = await pushService.registerToken(
    req.user._id,
    platform,
    token,
    deviceId || null
  );

  res.status(201).json({ success: true, data: { pushToken } });
}));

/**
 * DELETE /api/push-tokens
 * Unregister a push notification token.
 * Body: { token: string }
 */
router.delete('/', authenticate, asyncHandler(async (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({
      success: false,
      error: { message: 'token is required' }
    });
  }

  await pushService.unregisterToken(req.user._id, token);
  res.status(200).json({ success: true });
}));

module.exports = router;
