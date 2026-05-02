const express = require('express');
const router = express.Router();
const Meeting = require('../models/Meeting');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const PartnerRequest = require('../models/PartnerRequest');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');
const mongoose = require('mongoose');
const { SOCKET_EVENTS } = require('../constants/socketEvents');
const isValidObjectId = (v) => mongoose.Types.ObjectId.isValid(v);

/**
 * Post a "started a room" invite into a conversation and broadcast it.
 *
 * Called from BOTH branches of POST /meetings/instant:
 *   - new meeting created → first invite
 *   - existing active meeting reused (dedup) → fresh invite so the receiver
 *     always sees the click in the chat. Without this, clicking the room
 *     button after an active room already exists would silently navigate
 *     into the room with no chat trace.
 *
 * Best-effort: errors are logged and swallowed so meeting creation/reuse
 * never fails because of an invite-message failure.
 */
const postRoomInviteToConversation = async ({ req, conversationId, meeting, title, hostName }) => {
    if (!conversationId || !isValidObjectId(conversationId)) return;
    try {
        const inviteMessage = await Message.create({
            conversation: conversationId,
            type: 'system',
            subtype: 'invite',
            content: `${hostName} started a room`,
            meta: {
                kind: 'room',
                entityId: meeting._id.toString(),
                title: title || meeting.title || 'Room',
                conversationId: conversationId
            }
        });

        await Conversation.findByIdAndUpdate(conversationId, {
            lastMessage: inviteMessage._id,
            updatedAt: new Date()
        });

        const io = req.app.get('io');
        if (!io) return;

        const wireMessage = { ...inviteMessage.toJSON(), conversationId: conversationId.toString() };
        io.to(`conversation_${conversationId}`).emit(SOCKET_EVENTS.NEW_MESSAGE, wireMessage);
        io.to(`conversation_${conversationId}`).emit(SOCKET_EVENTS.MESSAGE_NEW, wireMessage);

        io.to(`conversation_${conversationId}`).emit(SOCKET_EVENTS.ROOM_CREATED, {
            meetingId: meeting._id.toString(),
            roomId: meeting.roomId,
            title: title || meeting.title || 'Room',
            createdBy: {
                _id: req.user._id,
                username: req.user.username,
                nickname: req.user.nickname,
                profileImage: req.user.profileImage
            },
            conversationId
        });

        try {
            const conversation = await Conversation.findById(conversationId).select('participants').lean();
            if (conversation && conversation.participants) {
                const { notify } = require('../services/notificationService');
                const otherParticipants = conversation.participants
                    .map(p => p.toString())
                    .filter(pId => pId !== req.user._id.toString());

                for (const recipientId of otherParticipants) {
                    notify(io, {
                        recipient: recipientId,
                        sender: req.user._id,
                        type: 'room_join',
                        title: title || meeting.title || 'Room Invite',
                        message: `${hostName} started a room`,
                        link: `/meeting/${encodeURIComponent(meeting._id.toString())}`,
                        entityId: meeting._id.toString(),
                        entityType: 'meeting',
                        // include time bucket so dedup doesn't suppress repeated invites
                        // for the same already-active room (host re-clicks the button)
                        uniqueKey: `room_invite_${meeting._id}_${recipientId}_${Math.floor(Date.now() / 60000)}`
                    }).catch(err => {
                        console.warn(`[MEETING_NOTIFY] Failed to notify ${recipientId}:`, err.message);
                    });
                }
            }
        } catch (notifyErr) {
            console.warn('[MEETING_NOTIFY_ERROR]', notifyErr.message);
        }
    } catch (msgErr) {
        console.warn('[MEETING_INVITE_MSG_ERROR]', msgErr.message);
    }
};

// @route   POST /api/meetings/instant
// @desc    Create an instant meeting — atomic: meeting + invite message + notifications
// @access  Private
const createInstantMeeting = async (req, res) => {
    try {
        const hostName = req.user.nickname || req.user.username || req.user.email || req.user._id.toString();
        const { conversationId, title } = req.body || {};

        // ── 1. Dedup: one active instant room per conversation ─────────
        if (conversationId && isValidObjectId(conversationId)) {
            const existing = await Meeting.findOne({
                conversationId,
                status: 'active',
                type: 'instant'
            });
            if (existing) {
                console.log(`[MEETING_DEDUP] Reusing meeting ${existing._id} (RID: ${existing.roomId}) for conversation ${conversationId}`);

                // Re-post the invite into the conversation so every click on the
                // chat room button leaves a visible trace, even when the meeting
                // record is reused. Best-effort — never fails the request.
                await postRoomInviteToConversation({
                    req,
                    conversationId,
                    meeting: existing,
                    title,
                    hostName
                });

                return res.status(200).json({
                    success: true,
                    data: {
                        meeting: existing,
                        roomId: existing.roomId,
                        meetingId: existing._id
                    },
                    reused: true
                });
            }
        }

        // ── 2. Create meeting ──────────────────────────────────────────
        const meeting = new Meeting({
            type: 'instant',
            title: title || undefined,
            hostId: req.user._id,
            hostUsername: hostName,
            conversationId: conversationId && isValidObjectId(conversationId) ? conversationId : undefined,
            participants: [{
                userId: req.user._id,
                username: hostName,
                role: 'host',
                joinedAt: new Date(),
                mediaState: {
                    isAudioOn: false,
                    isVideoOn: false,
                    isScreenSharing: false
                }
            }],
            status: 'active',
            startedAt: new Date()
        });

        await meeting.save();
        console.log(`[MEETING_CREATE_SUCCESS] Created instant meeting ${meeting._id} (RID: ${meeting.roomId}) for user ${req.user._id}${conversationId ? ` conv=${conversationId}` : ''}`);

        // ── 3. Post invite message into the conversation (best-effort) ──
        await postRoomInviteToConversation({
            req,
            conversationId,
            meeting,
            title,
            hostName
        });

        res.status(201).json({
            success: true,
            data: {
                meeting: meeting,
                roomId: meeting.roomId,
                meetingId: meeting._id
            }
        });
    } catch (error) {
        console.error('[MEETING_CREATE_ERROR] Full error stack:', error);

        if (error.name === 'ValidationError') {
            console.error('[MEETING_VALIDATION_ERROR] Details:', Object.keys(error.errors).map(key => ({
                field: key,
                message: error.errors[key].message,
                value: error.errors[key].value
            })));
        }

        res.status(500).json({
            success: false,
            error: {
                code: 'CREATE_MEETING_ERROR',
                message: 'Failed to create instant meeting',
                details: process.env.NODE_ENV === 'development' ? error.message : undefined
            }
        });
    }
};


// @route   GET /api/meetings/:id/access
// @desc    Check if user has access to a meeting room
// @access  Private
router.get('/:id/access', authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user._id.toString();

        if (!id || id === 'undefined' || id.length < 5) {
            return res.status(400).json({
                success: false,
                error: { code: 'INVALID_ROOM_ID', message: 'Invalid meeting room ID' }
            });
        }

        // 1. Find the meeting record (support both roomId and _id)
        let meeting = await Meeting.findOne({ roomId: id });
        if (!meeting) {
            meeting = await Meeting.findById(id).catch(() => null);
        }

        // 2. Host and public meetings always get access
        if (meeting) {
            if (meeting.hostId.toString() === userId) {
                return res.json({ success: true, allowed: true });
            }
            if (meeting.isPublic) {
                return res.json({ success: true, allowed: true });
            }
            const isExistingParticipant = meeting.participants?.some(
                p => p.userId?.toString() === userId
            );
            if (isExistingParticipant) {
                return res.json({ success: true, allowed: true });
            }
        }

        // 3. Check conversation membership via the meeting's conversationId (primary path)
        let conversationId = meeting?.conversationId || null;

        // Fallback: look up invite message (legacy support)
        if (!conversationId) {
            const inviteMsg = await Message.findOne({
                type: 'system',
                $or: [
                    { subtype: 'invite', 'meta.kind': 'room', 'meta.entityId': id },
                    ...(meeting ? [
                        { subtype: 'invite', 'meta.kind': 'room', 'meta.entityId': meeting._id.toString() }
                    ] : [])
                ]
            }).sort({ createdAt: -1 });

            if (inviteMsg) {
                conversationId = inviteMsg.meta?.conversationId || inviteMsg.conversation;
            }
        }

        if (!conversationId || !isValidObjectId(conversationId.toString())) {
            return res.status(403).json({
                success: false,
                allowed: false,
                reason: 'not_found',
                message: 'Room context not found or invalid'
            });
        }

        // 4. Verify conversation participation and partnership
        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user._id
        });

        if (!conversation) {
            return res.status(403).json({
                success: false,
                allowed: false,
                reason: 'not_participant',
                message: 'You are not a participant in this conversation'
            });
        }

        if (conversation.type === 'direct') {
            const otherUserId = conversation.participants.find(p => p.toString() !== userId)?.toString();
            if (otherUserId) {
                const isPartner = await PartnerRequest.arePartners(userId, otherUserId);
                if (!isPartner) {
                    return res.status(403).json({
                        success: false,
                        allowed: false,
                        reason: 'not_partners',
                        message: 'You must be partners to join this room'
                    });
                }

                const currentUser = await User.findById(userId).select('+blockedUsers');
                const isBlockedByMe = currentUser && currentUser.blockedUsers.some(b => b.user.toString() === otherUserId);
                const otherUser = await User.findById(otherUserId).select('+blockedUsers');
                const hasBlockedMe = otherUser && otherUser.blockedUsers.some(b => b.user.toString() === userId);

                if (isBlockedByMe || hasBlockedMe) {
                    return res.status(403).json({
                        success: false,
                        allowed: false,
                        reason: 'blocked',
                        message: 'Access denied due to block'
                    });
                }
            }
        }

        res.json({
            success: true,
            allowed: true
        });
    } catch (error) {
        console.error('[ACCESS_CHECK_ERROR]', {
            id: req.params.id,
            userId: req.user?._id,
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            success: false,
            error: {
                code: 'ACCESS_CHECK_ERROR',
                message: 'Failed to check room access'
            }
        });
    }
});

// @route   GET /api/meetings/:id
// @desc    Get meeting details
// @access  Private
router.get('/:id', authenticate, async (req, res) => {
    try {
        const meeting = await Meeting.findById(req.params.id)
            .populate('hostId', 'username nickname profileImage')
            .populate('participants.userId', 'username nickname profileImage');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                error: {
                    code: 'MEETING_NOT_FOUND',
                    message: 'Meeting not found'
                }
            });
        }

        res.json({
            success: true,
            data: meeting
        });
    } catch (error) {
        console.error('Error fetching meeting:', error);
        res.status(500).json({
            success: false,
            error: {
                code: 'FETCH_MEETING_ERROR',
                message: 'Failed to fetch meeting details'
            }
        });
    }
});

module.exports = { router, createInstantMeeting };
