const Session = require('../models/Session');
const WeeklyActivity = require('../models/WeeklyActivity');
const User = require('../models/User');
const PartnerRequest = require('../models/PartnerRequest');
const { cacheManager } = require('../middleware/cache');
const { canAccessSession, canJoinSession } = require('../helpers/accessControl');
const { SOCKET_EVENTS } = require('../constants/socketEvents');
const { notifySessionInvitation } = require('../services/notificationService');

// ── Create ──────────────────────────────────────

const createSession = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  let { title, description, type = 'public', subject, scheduledFor, durationMinutes, maxParticipants = 50 } = req.body;
  let allowedUserIds = req.body.allowedUserIds || [];

  // Normalize legacy values
  if (type === 'private') type = 'specific';
  if (type === 'partner') type = 'partners';

  if (type === 'specific') {
    const validObjectId = /^[0-9a-fA-F]{24}$/;
    if (!allowedUserIds.every(id => validObjectId.test(String(id)))) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid user ID in allowedUserIds' } });
    }
    allowedUserIds = [...new Set(allowedUserIds.map(String))].filter(id => id !== String(req.user._id));
    if (!allowedUserIds.length) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'allowedUserIds required for specific sessions' } });
    }
    if (allowedUserIds.length > 50) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'allowedUserIds cannot exceed 50 users' } });
    }
    const partnerDocs = await PartnerRequest.findPartners(req.user._id);
    const partnerIdSet = new Set(partnerDocs.map(p =>
      p.sender._id.toString() === req.user._id.toString() ? p.receiver._id.toString() : p.sender._id.toString()
    ));
    const invalid = allowedUserIds.filter(id => !partnerIdSet.has(id));
    if (invalid.length) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'All allowedUserIds must be your partners' } });
    }
  } else {
    allowedUserIds = [];
  }

  const session = new Session({
    title, description, creator: req.user._id, type, subject,
    scheduledFor: new Date(scheduledFor), durationMinutes, maxParticipants, allowedUserIds,
    participants: [{ user: req.user._id, joinedAt: new Date() }]
  });

  await session.save();
  await session.populate('creator', 'username nickname profileImage');
  await cacheManager.invalidateUser(req.user._id);

  const io = req.app.get('io');
  if (io) {
    if (type === 'public') {
      io.emit(SOCKET_EVENTS.SESSION_CREATED, { session });
    } else if (type === 'partners') {
      const partnerDocs2 = await PartnerRequest.findPartners(req.user._id);
      const pids = partnerDocs2.map(r =>
        r.sender._id.toString() === req.user._id.toString() ? r.receiver._id : r.sender._id
      );
      io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.SESSION_CREATED, { session });
      pids.forEach(pid => io.to(`user_${pid}`).emit(SOCKET_EVENTS.SESSION_CREATED, { session }));
    } else if (type === 'specific') {
      io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.SESSION_CREATED, { session });
      allowedUserIds.forEach(uid => io.to(`user_${uid}`).emit(SOCKET_EVENTS.SESSION_CREATED, { session }));
    } else {
      io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.SESSION_CREATED, { session });
    }
  }

  // Send invitation notifications to invited users
  const senderName = req.user.nickname || req.user.username;
  if (io) {
    if (type === 'specific' && allowedUserIds.length > 0) {
      for (const uid of allowedUserIds) {
        notifySessionInvitation(io, req.user._id, uid, senderName, session.title, session._id).catch(() => {});
      }
    } else if (type === 'partners') {
      const partnerDocs3 = await PartnerRequest.findPartners(req.user._id);
      const partnerIds = partnerDocs3.map(r =>
        r.sender._id.toString() === req.user._id.toString() ? r.receiver._id : r.sender._id
      );
      for (const pid of partnerIds) {
        notifySessionInvitation(io, req.user._id, pid, senderName, session.title, session._id).catch(() => {});
      }
    }
  }

  res.status(201).json({ success: true, message: 'Study session created successfully', session });
};

// ── Read ────────────────────────────────────────

const getSessionPreview = async (req, res) => {
  const { id } = req.params;
  const session = await Session.findOne({ _id: id, isDeleted: { $ne: true } })
    .populate('creator', 'username nickname profileImage');

  if (!session) {
    return res.status(200).json({ success: true, exists: false });
  }

  const now = new Date();
  const startAt = new Date(session.scheduledFor);
  const endAt = new Date(startAt.getTime() + (session.durationMinutes || 60) * 60000);

  let status = 'upcoming';
  if (now >= startAt && now <= endAt) status = 'active';
  else if (now > endAt) status = 'past';

  const isPublic = session.type === 'public';

  res.status(200).json({
    success: true, exists: true, isPublic,
    requiresAuth: true, requiresPermission: session.type !== 'public', status,
    session: {
      id: session._id, title: session.title, subject: session.subject,
      description: session.description, type: session.type,
      scheduledFor: session.scheduledFor, durationMinutes: session.durationMinutes,
      host: {
        id: session.creator?._id,
        nickname: session.creator?.nickname || session.creator?.username,
        profileImage: session.creator?.profileImage
      },
      participantCount: session.participants?.length || 0,
      maxParticipants: session.maxParticipants || 50
    }
  });
};

const getSession = async (req, res) => {
  const { id } = req.params;
  const session = await Session.findOne({ _id: id, isDeleted: { $ne: true } })
    .populate('creator', 'username nickname profileImage')
    .populate('participants.user', 'username nickname profileImage');

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Study session not found' } });
  }

  if (!(await canAccessSession(req.user._id, session))) {
    return res.status(403).json({ success: false, error: { code: 'ACCESS_RESTRICTED', message: 'You do not have access to this session' } });
  }

  // Auto-start session if it's time and not yet active
  const now = new Date();
  const sessionStart = new Date(session.scheduledFor);
  const timeDiff = now.getTime() - sessionStart.getTime();

  if (!session.isActive && timeDiff >= -15 * 60 * 1000 && timeDiff <= 60 * 60 * 1000) {
    try {
      await session.startSession();
    } catch (_error) {
      console.log('Session auto-start failed (may already be active):', _error.message);
    }
  }

  res.status(200).json({ success: true, session });
};

const listSessions = async (req, res) => {
  const { type: _type, subject, date, limit = 20, status, cursor } = req.query;
  const now = new Date();
  const parsedLimit = Math.min(Math.max(parseInt(limit), 1), 100);

  let baseQuery = { isDeleted: { $ne: true } };
  if (status === 'my') {
    baseQuery.$or = [
      { creator: req.user._id },
      { 'participants.user': req.user._id }
    ];
  } else {
    const partnerDocs = await PartnerRequest.findPartners(req.user._id);
    const pids = partnerDocs.map(r =>
      r.sender && r.sender._id.toString() === req.user._id.toString()
        ? (r.receiver?._id || r.receiver)
        : (r.sender?._id || r.sender)
    );

    baseQuery.$or = [
      { type: 'public' },
      { type: 'partners', creator: { $in: pids } },
      { type: 'specific', allowedUserIds: req.user._id },
      { creator: req.user._id },
    ];

    switch (status) {
      case 'upcoming':
        baseQuery.scheduledFor = { $gt: now };
        baseQuery.isCompleted = false;
        break;
      case 'active':
        baseQuery.isActive = true;
        baseQuery.isCompleted = false;
        break;
      case 'completed':
        baseQuery.isCompleted = true;
        break;
      default:
        baseQuery.isCompleted = false;
        break;
    }
  }

  if (subject) baseQuery.subject = subject;
  if (date) {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    baseQuery.scheduledFor = { $gte: startOfDay, $lte: endOfDay };
  }

  const cursorFilter = cursor ? { _id: { $lt: cursor } } : {};
  const sort = { _id: -1 };
  const results = await Session.find({ ...baseQuery, ...cursorFilter })
    .populate('creator', 'username nickname profileImage')
    .populate('participants.user', 'username nickname profileImage')
    .sort(sort)
    .limit(parsedLimit + 1);

  const hasMore = results.length > parsedLimit;
  const slice = hasMore ? results.slice(0, parsedLimit) : results;

  let totalCount = undefined;
  try { totalCount = await Session.countDocuments(baseQuery); } catch (_err) { /* ignore */ }

  res.status(200).json({
    success: true, data: slice, sessions: slice,
    pagination: {
      hasMore,
      nextCursor: hasMore ? String(slice[slice.length - 1]._id) : null,
      totalCount: typeof totalCount === 'number' ? totalCount : slice.length
    }
  });
};

// ── Join / Leave ────────────────────────────────

const joinSession = async (req, res) => {
  const { id } = req.params;
  const session = await Session.findOne({ _id: id, isDeleted: { $ne: true } });

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Study session not found' } });
  }

  if (session.isCancelled) {
    return res.status(400).json({ success: false, error: { code: 'SESSION_CANCELLED', message: 'This session has been cancelled' } });
  }

  if (!(await canJoinSession(req.user._id, session))) {
    return res.status(403).json({ success: false, error: { code: 'ACCESS_RESTRICTED', message: 'You do not have permission to join this session' } });
  }

  // Atomic capacity check — re-read active participant count to prevent race
  const activeCount = session.participants.filter(p => !p.leftAt).length;
  const maxCap = session.maxParticipants || 50;
  if (activeCount >= maxCap) {
    return res.status(400).json({ success: false, error: { code: 'SESSION_FULL', message: 'This session has reached maximum capacity (50 participants)' } });
  }

  try {
    await session.addParticipant(req.user._id);
    await session.populate('creator participants.user', 'username nickname profileImage');

    const io = req.app.get('io');
    if (io) {
      if (session.type === 'public') {
        io.emit(SOCKET_EVENTS.PARTICIPANT_JOINED_SESSION, { user: req.user, session });
      } else {
        io.to(`session_${id}`).emit(SOCKET_EVENTS.PARTICIPANT_JOINED_SESSION, { user: req.user, session });
      }
    }

    await cacheManager.invalidateUser(req.user._id);

    res.status(200).json({ success: true, message: 'Successfully joined the study session', session, roomToken: session.roomId });
  } catch (error) {
    res.status(400).json({ success: false, error: { code: 'JOIN_SESSION_ERROR', message: error.message } });
  }
};

const leaveSession = async (req, res) => {
  const { id } = req.params;
  const session = await Session.findOne({ _id: id, isDeleted: { $ne: true } });

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Study session not found' } });
  }

  try {
    await session.removeParticipant(req.user._id);

    const participant = session.participants.find(
      p => p.user.toString() === req.user._id.toString()
    );

    const io = req.app.get('io');
    if (io) {
      if (session.type === 'public') {
        io.emit(SOCKET_EVENTS.PARTICIPANT_LEFT_SESSION, { userId: req.user._id, session });
      } else {
        io.to(`session_${id}`).emit(SOCKET_EVENTS.PARTICIPANT_LEFT_SESSION, { userId: req.user._id, session });
      }
    }

    await cacheManager.invalidateUser(req.user._id);

    res.status(200).json({ success: true, message: 'Successfully left the study session', studyTime: participant ? participant.studyTime : 0 });
  } catch (error) {
    res.status(400).json({ success: false, error: { code: 'LEAVE_SESSION_ERROR', message: error.message } });
  }
};

// ── Start / End ─────────────────────────────────

const startSession = async (req, res) => {
  const { id } = req.params;
  const session = await Session.findOne({ _id: id, isDeleted: { $ne: true } });

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Study session not found' } });
  }

  const isParticipant = session.participants.some(
    p => p.user.toString() === req.user._id.toString() && !p.leftAt
  );

  if (!isParticipant) {
    return res.status(403).json({ success: false, error: { code: 'NOT_PARTICIPANT', message: 'You must be a participant to start this session' } });
  }

  // Host early join: host can enter 15 minutes before scheduled start; others wait for scheduled time
  const HOST_EARLY_JOIN_MINUTES = 15;
  const isCreator = String(session.creator?._id || session.creator) === String(req.user._id);
  if (session.scheduledFor) {
    const scheduledStart = new Date(session.scheduledFor);
    const earlyJoinTime = new Date(scheduledStart.getTime() - HOST_EARLY_JOIN_MINUTES * 60000);
    const now = new Date();
    if (now < earlyJoinTime && !isCreator) {
      return res.status(400).json({ success: false, error: { code: 'SESSION_NOT_OPEN', message: 'This session is not open yet' } });
    }
    if (now < scheduledStart && !isCreator) {
      return res.status(400).json({ success: false, error: { code: 'HOST_ONLY_EARLY_JOIN', message: 'Only the host can enter during the preparation window (15 minutes before start)' } });
    }
  }

  try {
    await session.startSession();

    const io = req.app.get('io');
    if (io) {
      if (session.type === 'public') {
        io.emit(SOCKET_EVENTS.SESSION_STARTED, { session, startedBy: req.user });
      } else {
        io.to(`session_${id}`).emit(SOCKET_EVENTS.SESSION_STARTED, { session, startedBy: req.user });
      }
    }

    res.status(200).json({ success: true, message: 'Session started successfully', session });
  } catch (error) {
    res.status(400).json({ success: false, error: { code: 'START_SESSION_ERROR', message: error.message } });
  }
};

const endSession = async (req, res) => {
  const { id } = req.params;
  const session = await Session.findOne({ _id: id, isDeleted: { $ne: true } }).populate('participants.user', 'username nickname');

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Study session not found' } });
  }

  const isCreator = session.creator.toString() === req.user._id.toString();
  const isParticipant = session.participants.some(
    p => p.user._id.toString() === req.user._id.toString() && !p.leftAt
  );

  if (!isCreator && !isParticipant) {
    return res.status(403).json({ success: false, error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Only the creator or participants can end this session' } });
  }

  try {
    await session.endSession();

    const endTime = new Date();
    for (const participant of session.participants) {
      if (participant.studyTime > 0) {
        await WeeklyActivity.updateFromSession(participant.user._id, {
          sessionId: session._id, endTime,
          studyMinutes: participant.studyTime, subject: session.subject
        });

        const user = await User.findById(participant.user._id);
        if (user) {
          user.stats.joinedSessions += 1;
          await user.save();
        }
      }
    }

    const io = req.app.get('io');
    if (io) {
      if (session.type === 'public') {
        io.emit(SOCKET_EVENTS.SESSION_ENDED, { session, endedBy: req.user });
      } else {
        io.to(`session_${id}`).emit(SOCKET_EVENTS.SESSION_ENDED, { session, endedBy: req.user });
      }
    }

    for (const participant of session.participants) {
      await cacheManager.invalidateUser(participant.user._id);
    }

    res.status(200).json({ success: true, message: 'Session ended successfully', session });
  } catch (error) {
    res.status(400).json({ success: false, error: { code: 'END_SESSION_ERROR', message: error.message } });
  }
};

// ── Activity & Goals ────────────────────────────

const getMyActivity = async (req, res) => {
  const { weeks = 8 } = req.query;
  const currentWeekActivity = await WeeklyActivity.getCurrentWeekActivity(req.user._id);
  const recentWeeks = await WeeklyActivity.getRecentWeeks(req.user._id, parseInt(weeks));
  const stats = await WeeklyActivity.getUserWeeklyStats(req.user._id, parseInt(weeks));

  const dailyHours = {
    monday: Math.round(currentWeekActivity.dailyStudyMinutes[0] / 60 * 100) / 100,
    tuesday: Math.round(currentWeekActivity.dailyStudyMinutes[1] / 60 * 100) / 100,
    wednesday: Math.round(currentWeekActivity.dailyStudyMinutes[2] / 60 * 100) / 100,
    thursday: Math.round(currentWeekActivity.dailyStudyMinutes[3] / 60 * 100) / 100,
    friday: Math.round(currentWeekActivity.dailyStudyMinutes[4] / 60 * 100) / 100,
    saturday: Math.round(currentWeekActivity.dailyStudyMinutes[5] / 60 * 100) / 100,
    sunday: Math.round(currentWeekActivity.dailyStudyMinutes[6] / 60 * 100) / 100
  };

  const totalWeekHours = Math.round(currentWeekActivity.totalStudyMinutes / 60 * 100) / 100;

  res.status(200).json({
    success: true,
    weeklyActivity: {
      totalWeekHours, dailyHours,
      currentWeek: { ...currentWeekActivity.toObject(), totalStudyHours: totalWeekHours },
      recentWeeks: recentWeeks.map(week => ({
        ...week.toObject(),
        totalStudyHours: Math.round(week.totalStudyMinutes / 60 * 100) / 100
      })),
      stats: {
        ...stats,
        totalHours: Math.round(stats.totalMinutes / 60 * 100) / 100,
        averageHoursPerWeek: Math.round(stats.averageMinutesPerWeek / 60 * 100) / 100
      }
    }
  });
};

const setWeeklyGoal = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  const { goalHours } = req.body;
  const goalMinutes = Math.round(goalHours * 60);

  const currentWeekActivity = await WeeklyActivity.getCurrentWeekActivity(req.user._id);
  await currentWeekActivity.setWeeklyGoal(goalMinutes);

  res.status(200).json({ success: true, message: 'Weekly goal set successfully', weeklyGoal: { hours: goalHours, minutes: goalMinutes } });
};

// ── Delete ──────────────────────────────────────

const deleteSession = async (req, res) => {
  const { id } = req.params;
  const session = await Session.findOne({ _id: id, isDeleted: { $ne: true } });

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Study session not found' } });
  }

  if (session.creator.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, error: { code: 'ACCESS_DENIED', message: 'Only the creator can delete this session' } });
  }

  session.isDeleted = true;
  session.deletedAt = new Date();
  await session.save();

  await cacheManager.invalidateUser(req.user._id);

  res.status(200).json({ success: true, message: 'Session deleted successfully' });
};

// ── Cancel ─────────────────────────────────────

const cancelSession = async (req, res) => {
  const { id } = req.params;
  const session = await Session.findOne({ _id: id, isDeleted: { $ne: true } });

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Study session not found' } });
  }

  if (session.creator.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, error: { code: 'ACCESS_DENIED', message: 'Only the creator can cancel this session' } });
  }

  if (session.isCancelled) {
    return res.status(400).json({ success: false, error: { code: 'ALREADY_CANCELLED', message: 'Session is already cancelled' } });
  }

  session.isCancelled = true;
  session.cancelledAt = new Date();
  session.isActive = false;
  await session.save();

  const io = req.app.get('io');
  if (io) {
    const { notifySessionReminder: _r, notify: notifyGeneric } = require('../services/notificationService');
    const senderName = req.user.nickname || req.user.username;

    // Notify all active participants
    const pIds = session.participants
      .filter(p => !p.leftAt && p.user.toString() !== req.user._id.toString())
      .map(p => p.user.toString());

    for (const pid of pIds) {
      notifyGeneric(io, {
        recipient: pid,
        sender: req.user._id,
        type: 'session_cancelled',
        title: 'Session Cancelled',
        message: `"${session.title}" has been cancelled by ${senderName}.`,
        link: `/sessions/${session._id}`,
        entityId: session._id,
        entityType: 'session',
        uniqueKey: `session_cancelled:${session._id}:${pid}`
      }).catch(() => {});
    }

    io.emit(SOCKET_EVENTS.SESSION_ENDED, { session, reason: 'cancelled' });
  }

  await cacheManager.invalidateUser(req.user._id);
  res.status(200).json({ success: true, message: 'Session cancelled successfully', session });
};

// ── Edit ───────────────────────────────────────

const editSession = async (req, res) => {
  const { id } = req.params;
  const session = await Session.findOne({ _id: id, isDeleted: { $ne: true } });

  if (!session) {
    return res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Study session not found' } });
  }

  if (session.creator.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, error: { code: 'ACCESS_DENIED', message: 'Only the creator can edit this session' } });
  }

  if (session.isCompleted || session.isCancelled) {
    return res.status(400).json({ success: false, error: { code: 'SESSION_CLOSED', message: 'Cannot edit a completed or cancelled session' } });
  }

  const { title, description, subject, scheduledFor, durationMinutes, type, maxParticipants } = req.body;

  if (title !== undefined) session.title = title;
  if (description !== undefined) session.description = description;
  if (subject !== undefined) session.subject = subject;
  if (scheduledFor !== undefined) session.scheduledFor = new Date(scheduledFor);
  if (durationMinutes !== undefined) session.durationMinutes = durationMinutes;
  if (type !== undefined) session.type = type;
  if (maxParticipants !== undefined) session.maxParticipants = Math.min(maxParticipants, 50);

  await session.save();
  await session.populate('creator', 'username nickname profileImage');
  await session.populate('participants.user', 'username nickname profileImage');

  await cacheManager.invalidateUser(req.user._id);

  const io = req.app.get('io');
  if (io) {
    io.emit(SOCKET_EVENTS.SESSION_STARTED, { session }); // reuse event to trigger UI update
  }

  res.status(200).json({ success: true, message: 'Session updated successfully', session });
};

module.exports = {
  createSession,
  getSessionPreview,
  getSession,
  listSessions,
  joinSession,
  leaveSession,
  startSession,
  endSession,
  getMyActivity,
  setWeeklyGoal,
  deleteSession,
  cancelSession,
  editSession,
};
