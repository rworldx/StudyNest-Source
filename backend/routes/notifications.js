'use strict';

const express = require('express');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { DEFAULT_SETTINGS } = require('../services/notificationService');
const { SOCKET_EVENTS } = require('../constants/socketEvents');

const router = express.Router();

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/notifications
// Fetch paginated notifications for authenticated user
// Query: ?page=1&limit=20&type=&unread=
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, type, unread } = req.query;
  const pg = Math.max(1, parseInt(page) || 1);
  const lim = Math.min(50, Math.max(1, parseInt(limit) || 20));

  const query = { recipient: req.user._id, isDeleted: false };
  if (type) {
    const types = type.split(',').map(t => t.trim()).filter(Boolean);
    query.type = types.length === 1 ? types[0] : { $in: types };
  }
  if (unread === 'true') query.isRead = false;

  const [rawNotifications, total] = await Promise.all([
    Notification.find(query)
      .populate('sender', 'username nickname profileImage')
      .sort({ createdAt: -1 })
      .skip((pg - 1) * lim)
      .limit(lim)
      .lean(),
    Notification.countDocuments(query),
  ]);

  const notifications = rawNotifications.map(n => {
    if (n.sender) {
      n.actor = n.sender;
      delete n.sender;
    }
    return n;
  });

  res.status(200).json({
    success: true,
    data: {
      notifications,
      pagination: {
        page: pg,
        limit: lim,
        total,
        totalPages: Math.ceil(total / lim),
        hasMore: pg * lim < total,
      },
    },
  });
}));

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/notifications/counts
// Get notifications count per category
// ─────────────────────────────────────────────────────────────────────────────
router.get('/counts', authenticate, asyncHandler(async (req, res) => {
  const counts = await Notification.getCategoryCounts(req.user._id);
  res.status(200).json({ success: true, data: { counts } });
}));

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/notifications/unread-count
// ─────────────────────────────────────────────────────────────────────────────
router.get('/unread-count', authenticate, asyncHandler(async (req, res) => {
  const count = await Notification.getUnreadCount(req.user._id);
  res.status(200).json({ success: true, data: { count } });
}));

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/notifications/preview
// Latest notifications for dropdown (read + unread, default 10)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/preview', authenticate, asyncHandler(async (req, res) => {
  const lim = Math.min(20, Math.max(1, parseInt(req.query.limit) || 10));

  const [rawNotifications, count] = await Promise.all([
    Notification.find({
      recipient: req.user._id,
      isDeleted: false,
    })
      .populate('sender', 'username nickname profileImage')
      .sort({ createdAt: -1 })
      .limit(lim)
      .lean(),
    Notification.getUnreadCount(req.user._id),
  ]);

  const notifications = rawNotifications.map(n => {
    if (n.sender) {
      n.actor = n.sender;
      delete n.sender;
    }
    return n;
  });

  res.status(200).json({ success: true, data: { notifications, count } });
}));

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/notifications/:id/read
// Mark single notification as read
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/:id/read', authenticate, asyncHandler(async (req, res) => {
  const notif = await Notification.findOne({
    _id: req.params.id,
    recipient: req.user._id,
    isDeleted: false,
  });

  if (!notif) return res.status(404).json({ success: false, error: { message: 'Notification not found' } });

  await notif.markAsRead();

  const io = req.app.get('io');
  if (io) {
    const count = await Notification.getUnreadCount(req.user._id);
    io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.NOTIFICATION_UNREAD_COUNT, { count });
  }

  res.status(200).json({ success: true, data: { notification: notif } });
}));

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/notifications/read-all
// Mark all unread as read
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/read-all', authenticate, asyncHandler(async (req, res) => {
  const result = await Notification.markAllAsRead(req.user._id);

  const io = req.app.get('io');
  if (io) {
    io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.NOTIFICATION_UNREAD_COUNT, { count: 0 });
  }

  res.status(200).json({ success: true, data: { modified: result.modifiedCount } });
}));

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/notifications/:id
// Soft delete (sets isDeleted = true)
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  const notif = await Notification.findOne({
    _id: req.params.id,
    recipient: req.user._id,
  });

  if (!notif) return res.status(404).json({ success: false, error: { message: 'Notification not found' } });

  await notif.markAsDeleted();

  res.status(200).json({ success: true });
}));

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/notifications (delete all read)
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/', authenticate, asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: true },
    { $set: { isDeleted: true, deletedAt: new Date() } }
  );
  res.status(200).json({ success: true });
}));

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/notifications/settings
// Get notification preferences
// ─────────────────────────────────────────────────────────────────────────────
router.get('/settings', authenticate, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('notificationSettings').lean();
  const settings = { ...DEFAULT_SETTINGS, ...(user?.notificationSettings || {}) };
  res.status(200).json({ success: true, data: { settings } });
}));

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/notifications/settings
// Update notification preferences
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/settings', authenticate, asyncHandler(async (req, res) => {
  const allowed = [
    'inApp', 'email', 'push',
    'partnerRequests', 'messages', 'sessionInvites', 'sessionReminders',
    'notesInteractions', 'aiAlerts', 'activityAlerts', 'systemAlerts',
  ];
  const updates = {};
  for (const key of allowed) {
    if (typeof req.body[key] === 'boolean') {
      updates[`notificationSettings.${key}`] = req.body[key];
    }
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, select: 'notificationSettings' }
  );

  const settings = { ...DEFAULT_SETTINGS, ...(user?.notificationSettings || {}) };
  res.status(200).json({ success: true, data: { settings } });
}));

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/notifications/test (dev only)
// Create a test notification for yourself
// ─────────────────────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  router.post('/test', authenticate, asyncHandler(async (req, res) => {
    const { type = 'system_announcement', title = 'Test Notification', message = 'This is a test' } = req.body;
    const { notify } = require('../services/notificationService');
    const io = req.app.get('io');
    const notif = await notify(io, {
      recipient: req.user._id,
      type, title, message,
    });
    res.status(201).json({ success: true, data: { notification: notif } });
  }));
}

// @route   POST /api/notifications/dev-ping
// @desc    Test notification creation (Gated by dev env or admin)
// @access  Private
router.post('/dev-ping', authenticate, async (req, res) => {
  if (process.env.NODE_ENV !== 'development' && !req.user.isAdmin) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }

  const Notification = require('../models/Notification');
  try {
    const n = await Notification.createNotification({
      recipient: req.user._id,
      type: 'system_announcement',
      title: 'Dev Ping ✅',
      message: `Direct DB insert test at ${new Date().toISOString()}`,
      data: { priority: 'low' }
      // Explicitly NO uniqueKey for ping
    });

    res.json({
      success: true,
      message: 'Notification created successfully',
      data: {
        id: n._id,
        type: n.type,
        createdAt: n.createdAt
      }
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Failed to create test notification',
      error: err.message
    });
  }
});

module.exports = router;
