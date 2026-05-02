const PartnerRequest = require('../models/PartnerRequest');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Report = require('../models/Report');
const Notification = require('../models/Notification');
const { cacheManager } = require('../middleware/cache');
const { notifyPartnerRequest, notifyPartnerAccepted } = require('../services/notificationService');
const { SOCKET_EVENTS } = require('../constants/socketEvents');

// ── Helpers ─────────────────────────────────────

const getAgeFromDOB = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const today = new Date();
  const birthDate = new Date(dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) age--;
  return age;
};

const calculateMatchPercentage = (user1, user2) => {
  let score = 0;
  let totalFactors = 0;

  // Subject similarity (30%)
  if (user1.subjects && user2.subjects && user1.subjects.length > 0 && user2.subjects.length > 0) {
    const commonSubjects = user1.subjects.filter(subject => user2.subjects.includes(subject));
    score += (commonSubjects.length / Math.max(user1.subjects.length, user2.subjects.length)) * 30;
  }
  totalFactors += 30;

  // Learning style (20%)
  if (user1.learningStyle && user2.learningStyle && user1.learningStyle === user2.learningStyle) score += 20;
  totalFactors += 20;

  // University/institution (15%)
  {
    const uni1 = String(user1.university || user1.institution || '').toLowerCase().trim();
    const uni2 = String(user2.university || user2.institution || '').toLowerCase().trim();
    if (uni1 && uni2 && uni1 === uni2) score += 15;
  }
  totalFactors += 15;

  // Location (15%)
  if (user1.location && user2.location) {
    if (user1.location.country === user2.location.country) {
      score += 10;
      if (user1.location.city === user2.location.city) score += 5;
    }
  }
  totalFactors += 15;

  // Age proximity (5%)
  const age1 = getAgeFromDOB(user1.dateOfBirth);
  const age2 = getAgeFromDOB(user2.dateOfBirth);
  if (age1 !== null && age2 !== null) {
    const ageDiff = Math.abs(age1 - age2);
    if (ageDiff <= 2) score += 5;
    else if (ageDiff <= 5) score += 3.5;
    else if (ageDiff <= 10) score += 2;
  }
  totalFactors += 5;

  // Language (5%)
  if (user1.language && user2.language && user1.language === user2.language) score += 5;
  totalFactors += 5;

  // Interests (10%)
  if (Array.isArray(user1.interests) && Array.isArray(user2.interests) && user1.interests.length > 0 && user2.interests.length > 0) {
    const set2 = new Set(user2.interests.map((s) => String(s).toLowerCase()));
    const common = user1.interests.map((s) => String(s).toLowerCase()).filter((s) => set2.has(s));
    score += (common.length / Math.max(user1.interests.length, user2.interests.length)) * 10;
  }
  totalFactors += 10;

  if (totalFactors === 0) return 0;
  const result = Math.round((score / totalFactors) * 100);
  return Math.max(0, Math.min(100, isNaN(result) ? 0 : result));
};

// ── Request management ──────────────────────────

const sendRequest = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  const { receiverId, message } = req.body;

  if (receiverId === req.user._id.toString()) {
    return res.status(400).json({ success: false, error: { code: 'SELF_REQUEST', message: 'Cannot send partner request to yourself' } });
  }

  const receiver = await User.findOne({ _id: receiverId, isDeleted: { $ne: true } });
  if (!receiver || !receiver.isActive) {
    return res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found or inactive' } });
  }

  const existingRequest = await PartnerRequest.findOne({
    $or: [
      { sender: req.user._id, receiver: receiverId },
      { sender: receiverId, receiver: req.user._id }
    ]
  });

  if (existingRequest) {
    return res.status(400).json({ success: false, error: { code: 'REQUEST_EXISTS', message: 'A partner request already exists between you and this user' } });
  }

  const request = new PartnerRequest({ sender: req.user._id, receiver: receiverId, message });
  await request.save();
  await request.populate('sender receiver', 'username nickname profileImage institution subjects learningStyle');

  const io = req.app.get('io');
  if (io) io.to(`user_${receiverId}`).emit(SOCKET_EVENTS.NEW_PARTNER_REQUEST, request);
  const senderName = req.user.nickname || req.user.username;
  notifyPartnerRequest(io, req.user._id, receiverId, senderName, request._id).catch(() => { });

  await cacheManager.invalidateUser(req.user._id);
  await cacheManager.invalidateUser(receiverId);

  res.status(201).json({ success: true, message: 'Partner request sent successfully', request });
};

const cancelRequest = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  const { receiverId } = req.body;

  const result = await PartnerRequest.deleteOne({ sender: req.user._id, receiver: receiverId, status: 'pending' });

  if (result.deletedCount === 0) {
    return res.status(404).json({ success: false, error: { code: 'REQUEST_NOT_FOUND', message: 'Pending partner request not found or already processed' } });
  }

  await cacheManager.invalidateUser(req.user._id);
  await cacheManager.invalidateUser(receiverId);

  res.status(200).json({ success: true, message: 'Partner request cancelled successfully' });
};

const getRequests = async (req, res) => {
  const { type = 'received' } = req.query;

  const filter = type === 'received'
    ? { receiver: req.user._id, status: 'pending' }
    : { sender: req.user._id, status: 'pending' };

  const requests = await PartnerRequest.find(filter)
    .populate('sender receiver', 'username nickname profileImage institution subjects learningStyle')
    .sort({ createdAt: -1 });

  const validRequests = requests.filter(request => request.sender && request.receiver);

  if (requests.length !== validRequests.length) {
    console.warn(`[Partners API] Ignored ${requests.length - validRequests.length} malformed partner request(s) missing sender or receiver.`);
  }

  const transformed = validRequests.map(request => {
    const otherUser = type === 'received' ? request.sender : request.receiver;
    return {
      id: request._id,
      message: request.message,
      status: request.status,
      createdAt: request.createdAt,
      senderId: request.sender._id,
      senderName: request.sender.nickname || request.sender.username,
      senderUsername: request.sender.username,
      senderAvatar: request.sender.profileImage,
      receiverId: request.receiver._id,
      receiverName: request.receiver.nickname || request.receiver.username,
      receiverAvatar: request.receiver.profileImage,
      fromUserId: otherUser._id,
      fromUserName: otherUser.nickname || otherUser.username,
      fromUserAvatar: otherUser.profileImage
    };
  });

  res.status(200).json({ success: true, data: transformed });
};

const respondToRequest = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  const { id } = req.params;
  const { status } = req.body;

  const request = await PartnerRequest.findById(id);
  if (!request) {
    return res.status(404).json({ success: false, error: { code: 'REQUEST_NOT_FOUND', message: 'Partner request not found' } });
  }

  if (request.receiver.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, error: { code: 'NOT_AUTHORIZED', message: 'You can only respond to requests sent to you' } });
  }

  if (request.status !== 'pending') {
    return res.status(400).json({ success: false, error: { code: 'REQUEST_ALREADY_RESPONDED', message: 'This request has already been responded to' } });
  }

  request.status = status;
  request.respondedAt = new Date();
  await request.save();

  // Mark matching notification as read
  try {
    await Notification.updateMany(
      { recipient: req.user._id, entityId: id, type: 'partner_request' },
      { $set: { isRead: true, readAt: new Date() } }
    );
    const io = req.app.get('io');
    if (io) io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.NOTIFICATIONS_UPDATED);
  } catch (err) {
    console.error('Error clearing partner request notification:', err);
  }

  await request.populate('sender receiver', 'username nickname profileImage institution subjects learningStyle');

  let senderPartnerCount = 0;
  let receiverPartnerCount = 0;

  if (status === 'accepted') {
    senderPartnerCount = await PartnerRequest.countDocuments({
      $or: [
        { sender: request.sender._id, status: 'accepted' },
        { receiver: request.sender._id, status: 'accepted' }
      ]
    });

    receiverPartnerCount = await PartnerRequest.countDocuments({
      $or: [
        { sender: request.receiver._id, status: 'accepted' },
        { receiver: request.receiver._id, status: 'accepted' }
      ]
    });

    try {
      await User.findByIdAndUpdate(request.sender._id, { $inc: { 'stats.partnersConnected': 1 } });
      await User.findByIdAndUpdate(request.receiver._id, { $inc: { 'stats.partnersConnected': 1 } });
    } catch (err) {
      console.error('Failed to increment partnersConnected stats:', err);
    }
  }

  // Mark notification as read (second pass for sender-based lookup)
  try {
    await Notification.updateMany(
      { recipient: req.user._id, sender: request.sender._id, type: 'partner_request', isRead: false },
      { isRead: true, readAt: new Date() }
    );
  } catch (err) {
    console.error('Failed to mark partner request notification as read:', err);
  }

  const io = req.app.get('io');
  if (io) {
    io.to(`user_${request.sender._id}`).emit(SOCKET_EVENTS.PARTNER_REQUEST_UPDATE, { request, partnerCount: senderPartnerCount });
  }

  let conversationId = undefined;
  if (status === 'accepted') {
    const receiverName = req.user.nickname || req.user.username;

    try {
      const conversation = await Conversation.findOrCreateDirectConversation(request.sender._id, request.receiver._id);
      conversationId = conversation._id;

      notifyPartnerAccepted(io, req.user._id, request.sender._id, receiverName, conversation._id).catch(() => { });

      const existingMessagesCount = await Message.countDocuments({ conversation: conversation._id });

      if (existingMessagesCount === 0) {
        const systemMessage = new Message({
          conversation: conversation._id,
          sender: null,
          content: 'messages.sayHiPartner',
          type: 'system'
        });
        await systemMessage.save();

        conversation.lastMessage = systemMessage._id;
        conversation.lastActivity = new Date();
        await conversation.save();

        if (io) {
          io.to(`conversation_${conversation._id}`).emit(SOCKET_EVENTS.NEW_MESSAGE, { message: systemMessage, conversationId: conversation._id });
        }
        io.to(`user_${request.sender._id}`).emit(SOCKET_EVENTS.CHAT_UPDATED, conversation);
        io.to(`user_${request.receiver._id}`).emit(SOCKET_EVENTS.CHAT_UPDATED, conversation);
      }

      if (io) {
        const senderId = request.sender._id.toString();
        const receiverId = request.receiver._id.toString();
        io.to(`user_${senderId}`).emit(SOCKET_EVENTS.RELATIONSHIP_UPDATED, { userId: receiverId, status: 'partners' });
        io.to(`user_${receiverId}`).emit(SOCKET_EVENTS.RELATIONSHIP_UPDATED, { userId: senderId, status: 'partners' });
      }
    } catch (err) {
      console.error('[Partners] Auto-chat creation failed:', err);
      notifyPartnerAccepted(io, req.user._id, request.sender._id, receiverName).catch(() => { });
    }
  }

  await cacheManager.invalidateUser(request.sender._id);
  await cacheManager.invalidateUser(request.receiver._id);

  res.status(200).json({
    success: true,
    message: `Partner request ${status} successfully`,
    data: { request, senderPartnerCount, receiverPartnerCount, conversationId, partnerId: request.sender._id }
  });
};

// ── Partner list & removal ──────────────────────

const getMyPartners = async (req, res) => {
  const partners = await PartnerRequest.findPartners(req.user._id);

  const validPartners = partners.filter(pr => pr.sender && pr.receiver);
  if (partners.length !== validPartners.length) {
    console.warn(`[Partners API] Ignored ${partners.length - validPartners.length} malformed partnership(s) missing sender or receiver.`);
  }

  const partnersList = validPartners.map(pr => {
    const isUserSender = pr.sender._id.toString() === req.user._id.toString();
    const partner = isUserSender ? pr.receiver : pr.sender;
    return {
      id: partner._id,
      username: partner.username,
      nickname: partner.nickname,
      avatar: partner.profileImage,
      institution: partner.institution,
      subjects: partner.subjects || [],
      learningStyle: partner.learningStyle,
      partnerSince: pr.respondedAt || pr.createdAt
    };
  });

  res.status(200).json({ success: true, partners: partnersList, count: partnersList.length });
};

const removePartner = async (req, res) => {
  const { partnerId } = req.params;

  const partnership = await PartnerRequest.findOne({
    $or: [
      { sender: req.user._id, receiver: partnerId, status: 'accepted' },
      { sender: partnerId, receiver: req.user._id, status: 'accepted' }
    ]
  });

  if (!partnership) {
    return res.status(404).json({ success: false, error: { code: 'PARTNERSHIP_NOT_FOUND', message: 'Partnership not found' } });
  }

  await PartnerRequest.deleteOne({ _id: partnership._id });

  const io = req.app.get('io');
  if (io) {
    const otherUserId = partnership.sender.toString() === req.user._id.toString()
      ? partnership.receiver.toString()
      : partnership.sender.toString();
    io.to(`user_${otherUserId}`).emit(SOCKET_EVENTS.PARTNERSHIP_REMOVED, { userId: req.user._id.toString() });
  }

  await cacheManager.invalidateUser(req.user._id);
  await cacheManager.invalidateUser(partnerId);

  res.status(200).json({ success: true, message: 'Partner removed successfully' });
};

// ── Discovery & suggestions ─────────────────────

const getSuggestions = async (req, res) => {
  const { limit = 10 } = req.query;

  const currentUser = await User.findOne({ _id: req.user._id, isDeleted: { $ne: true } });

  const existingPartnerIds = await PartnerRequest.find({
    $or: [{ sender: req.user._id }, { receiver: req.user._id }]
  }).distinct('sender receiver').then(ids =>
    ids.filter(id => id.toString() !== req.user._id.toString())
  );

  let suggestions = await User.find({
    _id: { $nin: [req.user._id, ...existingPartnerIds] },
    isActive: true,
    isDeleted: { $ne: true }
  })
    .select('username nickname profileImage institution university subjects learningStyle location age language interests')
    .limit(limit * 2);

  suggestions = await Promise.all(suggestions.map(async (user) => {
    const baseObj = user.toObject();
    let matchPercentage = calculateMatchPercentage(currentUser, user);
    try {
      const axios = require('axios');
      const apiBase = process.env.INTERNAL_API_URL || process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 3001}`;
      const resp = await axios.post(
        `${apiBase}/api/ai/calculate-match`,
        { targetUserId: user._id },
        { headers: { Authorization: req.headers.authorization } }
      );
      if (resp.data && resp.data.success && typeof resp.data.percentage === 'number') {
        matchPercentage = resp.data.percentage;
      }
    } catch (_e) { /* ignore */ }
    return { ...baseObj, matchPercentage, age: user.age };
  }));

  suggestions = suggestions.sort((a, b) => b.matchPercentage - a.matchPercentage).slice(0, limit);

  res.status(200).json({ success: true, suggestions });
};

const discoverPartners = async (req, res) => {
  const { page = 1, limit = 20, cursor, subjects, learningStyle, country, institution, search, level, online, isOnline: isOnlineParam, day: _day, time: _time } = req.query;

  const parsedLimit = Math.min(Math.max(parseInt(limit), 1), 100);

  const currentUser = await User.findOne({ _id: req.user._id, isDeleted: { $ne: true } }).select('+blockedUsers');
  const blockedByMe = (currentUser.blockedUsers || []).map(b => String(b.user));

  const blockedMeRaw = await User.find({ 'blockedUsers.user': req.user._id }).select('_id').lean();
  const blockedMe = blockedMeRaw.map(u => String(u._id));

  const excludeIds = [...new Set([String(req.user._id), ...blockedByMe, ...blockedMe])];

  const query = {
    _id: { $nin: excludeIds },
    isActive: true,
    isDeleted: { $ne: true },
    isOnboarded: true,
    'preferences.privacy.profileVisibility': { $ne: 'private' }
  };

  if (subjects) query.subjects = { $in: String(subjects).split(',') };
  if (learningStyle) query.learningStyle = learningStyle;
  if (country) query['location.country'] = country;
  if (institution) query.institution = new RegExp(institution, 'i');
  if (level) query.level = level;

  if (online !== undefined) {
    if (online === '1' || online === 'true') query.isOnline = true;
    else if (online === '0' || online === 'false') query.isOnline = false;
  } else if (isOnlineParam !== undefined) {
    if (isOnlineParam === 'true' || isOnlineParam === '1') query.isOnline = true;
    else if (isOnlineParam === 'false' || isOnlineParam === '0') query.isOnline = false;
  }

  if (search) {
    query.$or = [
      { username: new RegExp(search, 'i') },
      { nickname: new RegExp(search, 'i') },
      { institution: new RegExp(search, 'i') }
    ];
  }

  if (cursor) {
    query._id = { $gt: cursor, $nin: excludeIds };
  }

  const sort = { _id: 1 };

  let candidates = await User.find(query)
    .select('_id username nickname profileImage institution university subjects learningStyle preferences location level interests isOnline lastSeen dateOfBirth')
    .sort(sort)
    .limit(parsedLimit + 1)
    .lean();

  const hasMore = candidates.length > parsedLimit;
  const slice = hasMore ? candidates.slice(0, parsedLimit) : candidates;

  // Batch fetch relationship statuses
  const candidateIds = slice.map(u => u._id);
  const partnerRequests = await PartnerRequest.find({
    $or: [
      { sender: currentUser._id, receiver: { $in: candidateIds } },
      { receiver: currentUser._id, sender: { $in: candidateIds } }
    ]
  }).lean();

  const relationshipMap = {};
  partnerRequests.forEach(pr => {
    const isSender = String(pr.sender) === String(currentUser._id);
    const partnerId = isSender ? String(pr.receiver) : String(pr.sender);
    if (pr.status === 'accepted') relationshipMap[partnerId] = 'partner';
    else if (pr.status === 'pending') relationshipMap[partnerId] = isSender ? 'pending_sent' : 'pending_received';
  });

  const withMatch = slice.map((user) => {
    const matchPercentage = calculateMatchPercentage(currentUser, user);
    const relationshipStatus = relationshipMap[String(user._id)] || 'none';
    const visibility = user?.preferences?.privacy?.profileVisibility || 'public';
    const accountType = visibility === 'public' ? 'public' : 'private';

    let userIsOnline = user.isOnline;
    let lastSeen = user.lastSeen;
    if (user?.preferences?.privacy?.showOnlineStatus === false) {
      userIsOnline = false;
      lastSeen = undefined;
    }

    return {
      _id: user._id,
      username: user.username,
      nickname: user.nickname,
      profileImage: user.profileImage,
      institution: user.institution,
      university: user.university,
      subjects: accountType === 'public' ? user.subjects : [],
      learningStyle: accountType === 'public' ? user.learningStyle : undefined,
      location: accountType === 'public' ? user.location : undefined,
      level: user.level,
      interests: user.interests,
      isOnline: userIsOnline,
      lastSeen,
      matchPercentage,
      relationshipStatus,
      accountType,
    };
  });

  withMatch.sort((a, b) => b.matchPercentage - a.matchPercentage);

  res.status(200).json({
    success: true,
    users: withMatch,
    partners: withMatch,
    pagination: {
      hasMore,
      nextCursor: hasMore ? slice[slice.length - 1]._id : null,
      page: parseInt(page),
      limit: parsedLimit
    }
  });
};

// ── Block / Unblock / Report ────────────────────

const blockUser = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  const { targetUserId } = req.body;
  const userId = req.user._id;

  if (targetUserId === userId.toString()) {
    return res.status(400).json({ success: false, error: { code: 'CANNOT_BLOCK_SELF', message: 'You cannot block yourself' } });
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
  }

  const user = await User.findById(userId).select('+blockedUsers');

  const alreadyBlocked = user.blockedUsers.some(b => b.user.toString() === targetUserId);
  if (alreadyBlocked) {
    return res.status(400).json({ success: false, error: { code: 'ALREADY_BLOCKED', message: 'User is already blocked' } });
  }

  user.blockedUsers.push({ user: targetUserId });
  await user.save({ validateBeforeSave: false });

  await PartnerRequest.deleteMany({
    $or: [
      { sender: userId, receiver: targetUserId },
      { sender: targetUserId, receiver: userId }
    ]
  });

  const io = req.app.get('io');
  if (io) {
    io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.PARTNERSHIP_REMOVED, { userId: userId.toString() });
    io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.RELATIONSHIP_UPDATED, { userId: userId.toString(), status: 'blocked_me' });
    io.to(`user_${userId}`).emit(SOCKET_EVENTS.RELATIONSHIP_UPDATED, { userId: targetUserId, status: 'blocked_by_me' });
  }

  await cacheManager.invalidateUser(userId);
  await cacheManager.invalidateUser(targetUserId);

  res.status(200).json({ success: true, message: 'User blocked successfully' });
};

const unblockUser = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  const { targetUserId } = req.body;
  const userId = req.user._id;

  const user = await User.findById(userId).select('+blockedUsers');

  const idx = user.blockedUsers.findIndex(b => b.user.toString() === targetUserId);
  if (idx === -1) {
    return res.status(400).json({ success: false, error: { code: 'NOT_BLOCKED', message: 'User is not blocked' } });
  }

  user.blockedUsers.splice(idx, 1);
  await user.save({ validateBeforeSave: false });

  const io = req.app.get('io');
  if (io) {
    io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.RELATIONSHIP_UPDATED, { userId: userId.toString(), status: 'none' });
    io.to(`user_${userId}`).emit(SOCKET_EVENTS.RELATIONSHIP_UPDATED, { userId: targetUserId, status: 'none' });
  }

  await cacheManager.invalidateUser(userId);
  await cacheManager.invalidateUser(targetUserId);

  res.status(200).json({ success: true, message: 'User unblocked successfully' });
};

const reportUser = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  const { targetUserId, reason, details } = req.body;
  const userId = req.user._id;

  if (targetUserId === userId.toString()) {
    return res.status(400).json({ success: false, error: { code: 'CANNOT_REPORT_SELF', message: 'You cannot report yourself' } });
  }

  const existingReport = await Report.findOne({ reporter: userId, targetUser: targetUserId, status: 'pending' });
  if (existingReport) {
    return res.status(400).json({ success: false, error: { code: 'ALREADY_REPORTED', message: 'You have already reported this user' } });
  }

  const report = new Report({ reporter: userId, targetUser: targetUserId, reason, details: details || '' });
  await report.save();

  res.status(201).json({ success: true, message: 'Report submitted successfully. Thank you for helping keep our community safe.' });
};

module.exports = {
  calculateMatchPercentage,
  sendRequest,
  cancelRequest,
  getRequests,
  respondToRequest,
  getMyPartners,
  removePartner,
  getSuggestions,
  discoverPartners,
  blockUser,
  unblockUser,
  reportUser,
};
