const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const PartnerRequest = require('../models/PartnerRequest');
const User = require('../models/User');
const { cloudinary } = require('../config/cloudinary');
const { notifyMessage, notifyRoomCall, notifyRoomGroupJoin } = require('../services/notificationService');
const { SOCKET_EVENTS } = require('../constants/socketEvents');

// ── Uploads ─────────────────────────────────────

const uploadAvatar = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: { code: 'NO_FILE', message: 'No file uploaded' } });
  }
  try {
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder: 'studynest/group-avatars',
          transformation: [
            { width: 512, height: 512, crop: 'fill', gravity: 'face' },
            { quality: 'auto:good' },
            { fetch_format: 'auto' },
          ],
        },
        (error, result) => { if (error) reject(error); else resolve(result); }
      ).end(req.file.buffer);
    });
    return res.status(200).json({ success: true, url: result.secure_url });
  } catch (_e) {
    return res.status(500).json({ success: false, error: { code: 'UPLOAD_FAILED', message: 'Failed to upload image' } });
  }
};

const uploadMedia = async (req, res) => {
  const { id } = req.params;
  const conversation = await Conversation.isParticipant(id, req.user._id);
  if (!conversation) {
    return res.status(403).json({ success: false, error: { code: 'NOT_AUTHORIZED', message: 'You are not a participant' } });
  }
  if (!req.file) {
    return res.status(400).json({ success: false, error: { code: 'NO_FILE', message: 'No file uploaded' } });
  }
  try {
    const isImage = req.file.mimetype.startsWith('image/');
    const resource_type = isImage ? 'image' : 'auto';
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder: `studynest/messages/${id}`,
          resource_type,
          transformation: isImage ? [{ width: 1600, crop: 'limit' }, { quality: 'auto' }, { fetch_format: 'auto' }] : undefined,
        },
        (error, result) => { if (error) reject(error); else resolve(result); }
      ).end(req.file.buffer);
    });
    return res.status(200).json({ success: true, url: result.secure_url, publicId: result.public_id, resourceType: result.resource_type });
  } catch (_e) {
    return res.status(500).json({ success: false, error: { code: 'UPLOAD_FAILED', message: 'Failed to upload media' } });
  }
};

// ── Conversations ───────────────────────────────

const listConversations = async (req, res) => {
  const conversations = await Conversation.findUserConversations(req.user._id);
  res.status(200).json({ success: true, conversations });
};

const listArchivedConversations = async (req, res) => {
  const conversations = await Conversation.findArchivedConversations(req.user._id);
  res.status(200).json({ success: true, conversations });
};

const getConversation = async (req, res) => {
  const { id } = req.params;
  const conversation = await Conversation.findOne({ _id: id, isActive: true })
    .populate('participants', 'username nickname profileImage lastSeen')
    .populate('lastMessage', 'content type createdAt sender');

  if (!conversation) {
    return res.status(404).json({ success: false, error: { code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found' } });
  }

  const isParticipant = conversation.participants.some((p) => p._id.toString() === req.user._id.toString());
  if (!isParticipant) {
    return res.status(403).json({ success: false, error: { code: 'NOT_AUTHORIZED', message: 'You are not a participant in this conversation' } });
  }

  res.status(200).json({ success: true, conversation });
};

const createConversation = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  const { participantId, type = 'direct', name, description, avatarUrl, participantIds } = req.body;

  if (type === 'direct') {
    const conversation = await Conversation.findOrCreateDirectConversation(req.user._id, participantId);

    const io = req.app.get('io');
    if (io) {
      io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.CONVERSATION_CREATED, { conversation });
      io.to(`user_${participantId}`).emit(SOCKET_EVENTS.CONVERSATION_CREATED, { conversation });
    }

    res.status(201).json({ success: true, conversation });
  } else {
    const conversation = await Conversation.createGroupConversation({
      name, description, avatarUrl, participantIds, createdBy: req.user._id,
    });

    const io = req.app.get('io');
    if (io) {
      const allMembers = [req.user._id.toString(), ...participantIds];
      allMembers.forEach(uid => {
        io.to(`user_${uid}`).emit(SOCKET_EVENTS.CONVERSATION_CREATED, { conversation });
      });
    }

    res.status(201).json({ success: true, conversation });
  }
};

const updateConversation = async (req, res) => {
  const { id } = req.params;
  const updates = (({ name, description, avatarUrl }) => ({ name, description, avatarUrl }))(req.body);
  const conversation = await ensureGroupAdmin(id, req.user._id);

  Object.keys(updates).forEach((k) => {
    if (typeof updates[k] !== 'undefined') conversation[k] = updates[k];
  });
  conversation.lastActivity = new Date();
  await conversation.save();

  const io = req.app.get('io');
  if (io) io.to(`conversation_${id}`).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, { conversationId: id, action: 'info_updated' });

  res.status(200).json({ success: true, conversation });
};

const deleteConversation = async (req, res) => {
  const { id } = req.params;
  const conversation = await ensureGroupAdmin(id, req.user._id);

  conversation.isActive = false;
  conversation.lastActivity = new Date();
  await conversation.save({ validateBeforeSave: false });

  const io = req.app.get('io');
  if (io) io.to(`conversation_${id}`).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, { conversationId: id, action: 'deleted' });

  res.status(200).json({ success: true, message: 'Conversation deleted' });
};

// ── Messages ────────────────────────────────────

const getMessages = async (req, res) => {
  const { id } = req.params;
  const { page = 1, limit = 50, before } = req.query;

  const conversation = await Conversation.isParticipant(id, req.user._id);
  if (!conversation) {
    return res.status(403).json({ success: false, error: { code: 'NOT_AUTHORIZED', message: 'You are not a participant in this conversation' } });
  }

  const messages = await Message.getConversationMessages(id, { page: parseInt(page), limit: parseInt(limit), before });
  messages.reverse();

  res.status(200).json({
    success: true,
    messages,
    pagination: { currentPage: parseInt(page), limit: parseInt(limit), hasMore: messages.length === parseInt(limit) }
  });
};

const sendMessage = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() } });
  }

  const { id } = req.params;
  const { content, type = 'text', replyTo, subtype, meta } = req.body;

  const conversation = await Conversation.isParticipant(id, req.user._id);
  if (!conversation) {
    return res.status(403).json({ success: false, error: { code: 'NOT_AUTHORIZED', message: 'You are not a participant in this conversation' } });
  }

  // Idempotency check for invites
  if (subtype === 'invite' && meta?.entityId) {
    const fiveSecondsAgo = new Date(Date.now() - 5000);
    const existingInvite = await Message.findOne({
      conversation: id, sender: req.user._id, subtype: 'invite',
      'meta.entityId': meta.entityId, createdAt: { $gte: fiveSecondsAgo }
    }).populate('sender', 'username nickname profileImage');

    if (existingInvite) {
      return res.status(200).json({ success: true, message: existingInvite, idempotent: true });
    }
  }

  // DM enforcement
  if (conversation.type === 'direct') {
    const userId = req.user._id.toString();
    const otherUserId = conversation.participants.find(pId => pId.toString() !== userId)?.toString();

    if (otherUserId) {
      const currentUser = await User.findById(userId).select('+blockedUsers');
      const isBlockedByMe = currentUser && currentUser.blockedUsers.some(b => b.user.toString() === otherUserId);
      const otherUser = await User.findById(otherUserId).select('+blockedUsers');
      const hasBlockedMe = otherUser && otherUser.blockedUsers.some(b => b.user.toString() === userId);

      if (isBlockedByMe || hasBlockedMe) {
        return res.status(403).json({
          success: false,
          error: { code: 'DM_BLOCKED', message: isBlockedByMe ? 'You blocked this user' : 'You cannot message this user' }
        });
      }

      const isPartner = await PartnerRequest.arePartners(userId, otherUserId);
      if (!isPartner) {
        return res.status(403).json({ success: false, error: { code: 'DM_NOT_PARTNERS', message: 'You must be partners to send direct messages' } });
      }
    }
  }

  const messageData = { conversation: id, sender: req.user._id, content, type, replyTo };
  if (meta) messageData.meta = meta;
  if (subtype === 'invite') {
    messageData.subtype = subtype;
    messageData.type = 'system';
  }

  const message = new Message(messageData);
  await message.save();
  await message.populate('sender', 'username nickname profileImage');
  if (replyTo) await message.populate('replyTo', 'content type sender');

  await conversation.updateLastActivity();
  await Conversation.findByIdAndUpdate(id, { lastMessage: message._id });

  if (conversation.userSettings && conversation.userSettings.length > 0) {
    await Conversation.updateOne({ _id: id }, { $set: { 'userSettings.$[].isHidden': false } });
  }

  const fullConv = await Conversation.findById(id).select('participants name');

  const io = req.app.get('io');
  if (io) {
    const payload = { message, conversationId: id };
    io.to(`conversation_${id}`).emit(SOCKET_EVENTS.NEW_MESSAGE, payload);
    io.to(`conversation_${id}`).emit(SOCKET_EVENTS.MESSAGE_NEW, payload);

    if (fullConv && fullConv.participants) {
      const chatUpdate = { conversationId: id, lastMessage: message, timestamp: message.createdAt };
      fullConv.participants.forEach(pId => {
        io.to(`user_${pId.toString()}`).emit(SOCKET_EVENTS.CHAT_UPDATED, chatUpdate);
      });
    }
  }

  try {
    const senderName = req.user.nickname || req.user.username;
    const preview = type === 'text' ? content : `Sent a ${type}`;
    if (fullConv && fullConv.participants) {
      const recipientIds = fullConv.participants.filter(pId => pId.toString() !== req.user._id.toString());

      if (type === 'system' && (subtype === 'invite' || subtype === 'room_invite') && (meta?.kind === 'room' || meta?.roomId)) {
        const roomId = meta?.roomId || meta?.entityId;
        if (conversation.type === 'direct') {
          const recId = recipientIds[0];
          if (recId) notifyRoomCall(io, req.user, recId, { roomId, conversationId: id }).catch(() => { });
        } else {
          notifyRoomGroupJoin(io, req.user, recipientIds, { roomId, conversationId: id, groupName: fullConv.name }).catch(() => { });
        }
      } else {
        recipientIds.forEach(recId => {
          notifyMessage(io, req.user._id, recId, senderName, preview, id).catch(() => { });
        });
      }
    }
  } catch (_err) {
    console.error('Failed to send message notifications:', _err);
  }

  res.status(201).json({ success: true, message });
};

const markMessageRead = async (req, res) => {
  const { id } = req.params;
  const message = await Message.findById(id);

  if (!message) {
    return res.status(404).json({ success: false, error: { code: 'MESSAGE_NOT_FOUND', message: 'Message not found' } });
  }

  const conversation = await Conversation.isParticipant(message.conversation, req.user._id);
  if (!conversation) {
    return res.status(403).json({ success: false, error: { code: 'NOT_AUTHORIZED', message: 'You are not authorized to read this message' } });
  }

  await message.markAsRead(req.user._id);
  res.status(200).json({ success: true, message: 'Message marked as read' });
};

// ── DM status ───────────────────────────────────

const getConversationStatus = async (req, res) => {
  const { id } = req.params;
  const conversation = await Conversation.isParticipant(id, req.user._id);

  if (!conversation) {
    return res.status(403).json({ success: false, error: { code: 'NOT_AUTHORIZED', message: 'You are not a participant' } });
  }

  if (conversation.type === 'group') {
    return res.status(200).json({ success: true, canSend: true, reason: 'ok', isPartner: false, isBlockedByMe: false, hasBlockedMe: false });
  }

  const userId = req.user._id.toString();
  const otherUserId = conversation.participants.find(pId => pId.toString() !== userId)?.toString();

  if (!otherUserId) {
    return res.status(200).json({ success: true, canSend: false, reason: 'invalid_chat' });
  }

  const currentUser = await User.findById(userId).select('+blockedUsers');
  const isBlockedByMe = currentUser && currentUser.blockedUsers.some(b => b.user.toString() === otherUserId);
  const otherUser = await User.findById(otherUserId).select('+blockedUsers');
  const hasBlockedMe = otherUser && otherUser.blockedUsers.some(b => b.user.toString() === userId);
  const isPartner = await PartnerRequest.arePartners(userId, otherUserId);

  let canSend = true;
  let reason = 'ok';
  if (isBlockedByMe || hasBlockedMe) { canSend = false; reason = 'blocked'; }
  else if (!isPartner) { canSend = false; reason = 'not_partners'; }

  res.status(200).json({ success: true, canSend, reason, isPartner, isBlockedByMe, hasBlockedMe: !!hasBlockedMe });
};

// ── Group management ────────────────────────────

async function ensureGroupAdmin(conversationId, userId) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation || !conversation.isActive) {
    const error = new Error('Conversation not found');
    error.status = 404;
    throw error;
  }
  if (conversation.type !== 'group') {
    const error = new Error('Operation allowed only for group conversations');
    error.status = 400;
    throw error;
  }
  const isParticipant = conversation.participants.some((p) => p.toString() === userId.toString());
  if (!isParticipant) {
    const error = new Error('Not a participant of this conversation');
    error.status = 403;
    throw error;
  }
  const isAdmin = Array.isArray(conversation.admins) && conversation.admins.some((a) => a.toString() === userId.toString());
  if (!isAdmin) {
    const error = new Error('Insufficient permissions');
    error.status = 403;
    throw error;
  }
  return conversation;
}

const addMembers = async (req, res) => {
  const { id } = req.params;
  const { memberIds } = req.body;
  const conversation = await ensureGroupAdmin(id, req.user._id);

  const uniqueToAdd = Array.from(new Set((memberIds || []).map((m) => m.toString())));
  const existingSet = new Set(conversation.participants.map((p) => p.toString()));
  const toAdd = uniqueToAdd.filter((m) => !existingSet.has(m));

  if (toAdd.length === 0) return res.status(200).json({ success: true, conversation });

  conversation.participants.push(...toAdd);
  conversation.lastActivity = new Date();
  await conversation.save();

  const io = req.app.get('io');
  if (io) io.to(`conversation_${id}`).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, { conversationId: id, action: 'members_added', memberIds: toAdd });

  res.status(200).json({ success: true, conversation });
};

const removeMember = async (req, res) => {
  const { id, userId } = req.params;
  const conversation = await Conversation.findById(id);

  if (!conversation || !conversation.isActive) {
    return res.status(404).json({ success: false, error: { code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found' } });
  }
  if (conversation.type !== 'group') {
    return res.status(400).json({ success: false, error: { code: 'NOT_A_GROUP', message: 'Not a group conversation' } });
  }

  const isSelf = req.user._id.toString() === userId.toString();
  if (!isSelf) {
    const isAdmin = Array.isArray(conversation.admins) && conversation.admins.some((a) => a.toString() === req.user._id.toString());
    if (!isAdmin) return res.status(403).json({ success: false, error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Admin permission required' } });
  }

  const isParticipant = conversation.participants.some((p) => p.toString() === userId.toString());
  if (!isParticipant) return res.status(404).json({ success: false, error: { code: 'USER_NOT_IN_GROUP', message: 'User is not in this group' } });

  if (conversation.participants.length <= 3) {
    return res.status(400).json({ success: false, error: { code: 'MIN_PARTICIPANTS', message: 'Group conversations must have at least 3 participants' } });
  }

  conversation.admins = (conversation.admins || []).filter((a) => a.toString() !== userId.toString());
  conversation.participants = conversation.participants.filter((p) => p.toString() !== userId.toString());
  conversation.lastActivity = new Date();
  await conversation.save();

  const io = req.app.get('io');
  if (io) io.to(`conversation_${id}`).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, { conversationId: id, action: 'member_removed', userId });

  res.status(200).json({ success: true, conversation });
};

const toggleAdmin = async (req, res) => {
  const { id, userId } = req.params;
  const { isAdmin } = req.body;
  const conversation = await ensureGroupAdmin(id, req.user._id);

  const isParticipant = conversation.participants.some((p) => p.toString() === userId.toString());
  if (!isParticipant) return res.status(404).json({ success: false, error: { code: 'USER_NOT_IN_GROUP', message: 'User is not in this group' } });

  const adminSet = new Set((conversation.admins || []).map((a) => a.toString()));
  if (isAdmin) adminSet.add(userId.toString());
  else {
    adminSet.delete(userId.toString());
    if (adminSet.size === 0) return res.status(400).json({ success: false, error: { code: 'LAST_ADMIN', message: 'Cannot remove the last admin' } });
  }
  conversation.admins = Array.from(adminSet);
  conversation.lastActivity = new Date();
  await conversation.save();

  const io = req.app.get('io');
  if (io) io.to(`conversation_${id}`).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, { conversationId: id, action: 'admin_changed', userId, isAdmin });

  res.status(200).json({ success: true, conversation });
};

const leaveGroup = async (req, res) => {
  const { id } = req.params;
  const conversation = await Conversation.findById(id);
  if (!conversation || !conversation.isActive) {
    return res.status(404).json({ success: false, error: { code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found' } });
  }
  if (conversation.type !== 'group') {
    return res.status(400).json({ success: false, error: { code: 'NOT_A_GROUP', message: 'Not a group conversation' } });
  }

  const userId = req.user._id.toString();
  const isParticipant = conversation.participants.some((p) => p.toString() === userId);
  if (!isParticipant) return res.status(403).json({ success: false, error: { code: 'NOT_AUTHORIZED', message: 'You are not a participant' } });

  const isAdmin = (conversation.admins || []).some((a) => a.toString() === userId);
  const otherAdmins = (conversation.admins || []).filter((a) => a.toString() !== userId);
  const otherMembers = conversation.participants.filter((p) => p.toString() !== userId && !otherAdmins.some((a) => a.toString() === p.toString()));

  if (isAdmin && otherAdmins.length === 0 && otherMembers.length > 0) {
    const promoted = otherMembers[Math.floor(Math.random() * otherMembers.length)].toString();
    conversation.admins = [promoted];
  }

  if (conversation.participants.length <= 3) {
    return res.status(400).json({ success: false, error: { code: 'MIN_PARTICIPANTS', message: 'Group conversations must have at least 3 participants' } });
  }

  conversation.participants = conversation.participants.filter((p) => p.toString() !== userId);
  conversation.admins = (conversation.admins || []).filter((a) => a.toString() !== userId);
  conversation.lastActivity = new Date();
  await conversation.save();

  const io = req.app.get('io');
  if (io) io.to(`conversation_${id}`).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, { conversationId: id, action: 'member_left', userId });

  res.status(200).json({ success: true, conversation });
};

// ── Conversation management ─────────────────────

const markAllRead = async (req, res) => {
  const userId = req.user._id;

  const conversations = await Conversation.find({ participants: userId, isActive: true }).select('_id');
  const conversationIds = conversations.map(c => c._id);

  const result = await Message.updateMany(
    { conversation: { $in: conversationIds }, sender: { $ne: userId }, readBy: { $ne: userId } },
    { $addToSet: { readBy: userId } }
  );

  res.status(200).json({ success: true, message: 'All messages marked as read', data: { modifiedCount: result.modifiedCount } });
};

const archiveAll = async (req, res) => {
  const userId = req.user._id;
  const { inactiveDays = 30 } = req.body;

  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - inactiveDays);

  const conversations = await Conversation.find({ participants: userId, isActive: true, lastActivity: { $lt: cutoffDate } });

  let archivedCount = 0;
  for (const conv of conversations) {
    await conv.updateUserSettings(userId, { isArchived: true });
    archivedCount++;
  }

  res.status(200).json({ success: true, message: `Archived ${archivedCount} inactive conversations`, data: { archivedCount } });
};

const getWithSettings = async (req, res) => {
  const { includeArchived = false } = req.query;
  const conversations = await Conversation.findUserConversationsWithSettings(req.user._id, includeArchived === 'true');
  res.status(200).json({ success: true, conversations });
};

const updateSettings = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: errors.array() } });
  }

  const { id } = req.params;
  const userId = req.user._id;
  const { isArchived, isHidden, isPinned, isMuted, category } = req.body;

  const conversation = await Conversation.findOne({ _id: id, participants: userId, isActive: true });
  if (!conversation) {
    return res.status(404).json({ success: false, error: { code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found or you are not a participant' } });
  }

  const updates = {};
  if (typeof isArchived === 'boolean') updates.isArchived = isArchived;
  if (typeof isHidden === 'boolean') updates.isHidden = isHidden;
  if (typeof isPinned === 'boolean') updates.isPinned = isPinned;
  if (typeof isMuted === 'boolean') updates.isMuted = isMuted;
  if (category) updates.category = category;

  await conversation.updateUserSettings(userId, updates);

  res.status(200).json({ success: true, message: 'Conversation settings updated', data: { settings: conversation.getUserSettings(userId) } });
};

module.exports = {
  uploadAvatar,
  uploadMedia,
  listConversations,
  listArchivedConversations,
  getConversation,
  createConversation,
  updateConversation,
  deleteConversation,
  getMessages,
  sendMessage,
  markMessageRead,
  getConversationStatus,
  addMembers,
  removeMember,
  toggleAdmin,
  leaveGroup,
  markAllRead,
  archiveAll,
  getWithSettings,
  updateSettings,
};
