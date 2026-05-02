/**
 * Socket Handlers — orchestrator + meeting events
 *
 * Domain handlers extracted to:
 *   chatHandlers.js     — messaging, typing, read receipts
 *   presenceHandlers.js — online/offline status
 *   sessionHandlers.js  — study session join/leave, WebRTC signaling
 *
 * This file owns:
 *   - Shared state (activeUsers; activeRooms via meetingStateService)
 *   - Connection/disconnect lifecycle
 *   - Meeting/call socket events
 *   - Heartbeat sweep for stale peer cleanup
 */

const Meeting = require('../models/Meeting');
const Session = require('../models/Session');
const {
  getRoom, setRoom, hasRoom, deleteRoom, getRoomState, getFullRoomState,
  addParticipant, removeParticipant, updateParticipant, setRoomHostId, getStalePeers
} = require('../services/meetingStateService');
const { SOCKET_EVENTS } = require('../constants/socketEvents');
const { CONNECTION_STATES, HEARTBEAT_SWEEP_MS, DISCONNECT_GRACE_MS } = require('../../shared/meetingContracts.cjs');

const { registerChatHandlers } = require('./chatHandlers');
const { handleConnectionPresence, registerPresenceHandlers, handleDisconnectPresence } = require('./presenceHandlers');
const { registerSessionHandlers } = require('./sessionHandlers');

// Store active users and their socket connections
const activeUsers = new Map();

// Track disconnected users in grace period: userId -> { roomId, timeout }
const disconnectGrace = new Map();

const setupSocketHandlers = (io) => {
  // ── Heartbeat sweep: clean stale peers every HEARTBEAT_SWEEP_MS ──
  setInterval(() => {
    const stalePeers = getStalePeers();
    for (const { roomId, userId, username } of stalePeers) {
      console.log(`[HEARTBEAT_SWEEP] Removing stale peer ${username} (${userId}) from room ${roomId}`);
      const roomState = getRoom(roomId);
      if (!roomState) continue;

      const wasHost = roomState.hostId === userId;
      removeParticipant(roomId, userId);

      if (wasHost && roomState.participants.size > 0) {
        handleHostLeft(io, roomId, userId);
      } else if (roomState.participants.size === 0) {
        deleteRoom(roomId);
      }

      io.to(`meeting_${roomId}`).emit(SOCKET_EVENTS.PARTICIPANT_LEFT, {
        userId,
        meetingId: roomId,
        reason: 'heartbeat_timeout'
      });
    }
  }, HEARTBEAT_SWEEP_MS);

  io.on('connection', (socket) => {
    console.log(`User ${socket.user.username} connected (${socket.id})`);

    // ── Check if this user is in disconnect grace period — restore ──
    const graceKey = socket.user._id.toString();
    if (disconnectGrace.has(graceKey)) {
      const grace = disconnectGrace.get(graceKey);
      clearTimeout(grace.timeout);
      disconnectGrace.delete(graceKey);

      // Restore connection state
      if (grace.roomId) {
        const room = getRoom(grace.roomId);
        if (room && room.participants.has(graceKey)) {
          updateParticipant(grace.roomId, graceKey, {
            connectionState: CONNECTION_STATES.CONNECTED,
            lastHeartbeat: Date.now()
          });
          socket.join(`meeting_${grace.roomId}`);
          socket.meetingId = grace.roomId;
          socket.meetingRole = room.participants.get(graceKey)?.role || 'participant';

          // Notify peers of reconnection
          socket.to(`meeting_${grace.roomId}`).emit(SOCKET_EVENTS.PARTICIPANT_CONNECTION_STATE, {
            userId: graceKey,
            connectionState: CONNECTION_STATES.CONNECTED,
            meetingId: grace.roomId
          });
          console.log(`[RECONNECT] User ${socket.user.username} reconnected to room ${grace.roomId}`);
        }
      }
    }

    // ── Presence (connect) ──
    handleConnectionPresence(io, socket, activeUsers);

    // ── Domain handlers ──
    registerChatHandlers(io, socket, activeUsers);
    registerSessionHandlers(io, socket);
    registerPresenceHandlers(io, socket, activeUsers);

    // ── Meeting events ──
    registerMeetingHandlers(io, socket);

    // ── Disconnect ──
    socket.on('disconnect', async (reason) => {
      const meetingId = socket.meetingId;

      if (meetingId) {
        console.log(`User ${socket.user?.username} disconnected from live call ${meetingId} (${reason})`);

        try {
          const roomState = getRoom(meetingId);
          if (roomState) {
            const userId = socket.user._id.toString();

            // Mark as reconnecting, give grace period
            updateParticipant(meetingId, userId, {
              connectionState: CONNECTION_STATES.RECONNECTING
            });

            socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_CONNECTION_STATE, {
              userId,
              connectionState: CONNECTION_STATES.RECONNECTING,
              meetingId
            });

            // Start grace period
            const graceTimeout = setTimeout(() => {
              disconnectGrace.delete(userId);

              const currentRoom = getRoom(meetingId);
              if (!currentRoom) return;

              const wasHost = currentRoom.hostId === userId;
              removeParticipant(meetingId, userId);

              if (wasHost && currentRoom.participants.size > 0) {
                handleHostLeft(io, meetingId, userId);
              } else if (currentRoom.participants.size === 0) {
                deleteRoom(meetingId);
              }

              io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_LEFT, {
                userId,
                meetingId,
                reason: 'disconnect_timeout'
              });

              console.log(`[DISCONNECT_GRACE] Grace expired for ${socket.user?.username} in room ${meetingId}`);
            }, DISCONNECT_GRACE_MS);

            disconnectGrace.set(userId, { roomId: meetingId, timeout: graceTimeout });
          }
        } catch (_err) {
          console.error('Error handling meeting disconnect:', _err);
        }
      }

      console.log(`User ${socket.user.username} disconnected (${socket.id}): ${reason}`);
      handleDisconnectPresence(io, socket, activeUsers);
    });

    socket.on('error', (error) => {
      console.error('Socket error for user', socket.user.username, ':', error);
    });
  });
};

// ── Meeting Handlers ──

function registerMeetingHandlers(io, socket) {

  // ── JOIN_MEETING ──
  socket.on(SOCKET_EVENTS.JOIN_MEETING, async (data) => {
    try {
      const { meetingId, entityType: _entityType = 'meeting' } = data;

      let hostIdForCall = null;
      let isLocked = false;
      let meetingType = 'instant';

      let meeting = null;
      const mongoose = require('mongoose');

      if (mongoose.Types.ObjectId.isValid(meetingId)) {
        meeting = await Meeting.findById(meetingId);
      }
      if (!meeting) {
        meeting = await Meeting.findOne({ roomId: meetingId });
      }
      if (!meeting) {
        if (mongoose.Types.ObjectId.isValid(meetingId)) {
          const session = await Session.findById(meetingId);
          if (session && session.roomId) {
            meeting = await Meeting.findOne({ roomId: session.roomId });
          }
        } else {
          const session = await Session.findOne({ roomId: meetingId });
          if (session && session.roomId) {
            meeting = await Meeting.findOne({ roomId: session.roomId });
          }
        }
      }

      if (!meeting) {
        console.warn(`[Socket] Meeting/Session NOT found for ID: ${meetingId}`);
        socket.emit('error', { message: 'Meeting not found or failed to join call' });
        return;
      }

      hostIdForCall = meeting.hostId.toString();
      isLocked = meeting.settings?.isLocked || false;
      meetingType = meeting.type || 'instant';

      const actualRoomId = meeting._id.toString();

      if (!hasRoom(actualRoomId)) {
        setRoom(actualRoomId, {
          id: actualRoomId,
          hostId: hostIdForCall,
          meetingType,
          isLocked,
          participants: new Map(),
          recording: { isRecording: false, startedAt: null }
        });
      }

      const roomState = getRoom(actualRoomId);

      // Determine role — creator is host, or first joiner if creator never joined
      let role = 'participant';
      if (socket.user._id.toString() === roomState.hostId) {
        role = 'host';
      } else if (roomState.participants.size === 0) {
        // First person to actually join the socket — make them host
        role = 'host';
        roomState.hostId = socket.user._id.toString();
      } else if (roomState.participants.has(socket.user._id.toString())) {
        role = roomState.participants.get(socket.user._id.toString()).role;
      }

      // Add participant with normalized schema (mic/cam OFF by default)
      addParticipant(actualRoomId, socket.user._id.toString(), {
        userId: socket.user._id.toString(),
        username: socket.user.username,
        nickname: socket.user.nickname,
        profileImage: socket.user.profileImage,
        role,
        isAudioOn: false,
        isVideoOn: false,
        isScreenSharing: false,
        isRecording: false,
        isHandRaised: false,
        connectionState: CONNECTION_STATES.CONNECTED,
        joinedAt: new Date()
      });

      socket.join(`meeting_${actualRoomId}`);
      socket.meetingRole = role;
      socket.meetingId = actualRoomId;
      console.log(`User ${socket.user.username} joined live call ${actualRoomId} as ${role}`);

      // Notify existing participants — include shouldOffer: true
      // Signaling rule: existing participants create offers, new joiner answers
      socket.to(`meeting_${actualRoomId}`).emit(SOCKET_EVENTS.PARTICIPANT_JOINED, {
        user: {
          _id: socket.user._id.toString(),
          username: socket.user.username,
          nickname: socket.user.nickname,
          profileImage: socket.user.profileImage
        },
        role,
        meetingId: actualRoomId,
        shouldOffer: true  // existing peers should create offer for new joiner
      });

      // Emit full meeting state to the joining socket
      const fullState = getFullRoomState(actualRoomId);
      socket.emit(SOCKET_EVENTS.MEETING_STATE, {
        meetingId: actualRoomId,
        role,
        hostId: roomState.hostId,
        meetingType,
        participants: fullState ? fullState.participants.filter(p => p.userId !== socket.user._id.toString()) : [],
        shouldOffer: false  // new joiner should NOT create offers, only answer
      });

    } catch (_error) {
      console.error('Error joining call:', _error);
      socket.emit('error', { message: 'Failed to join call' });
    }
  });

  // ── LEAVE_MEETING ──
  socket.on(SOCKET_EVENTS.LEAVE_MEETING, async (data) => {
    const meetingId = socket.meetingId || data.meetingId;
    if (!meetingId) return;

    // Clear any pending grace period
    const userId = socket.user._id.toString();
    if (disconnectGrace.has(userId)) {
      clearTimeout(disconnectGrace.get(userId).timeout);
      disconnectGrace.delete(userId);
    }

    socket.leave(`meeting_${meetingId}`);
    socket.meetingId = null;
    socket.meetingRole = null;

    try {
      const roomState = getRoom(meetingId);
      if (roomState) {
        const wasHost = roomState.hostId === userId;

        removeParticipant(meetingId, userId);

        if (wasHost && roomState.participants.size > 0) {
          await handleHostLeft(io, meetingId, userId);
        } else if (roomState.participants.size === 0) {
          deleteRoom(meetingId);
        }
      }
    } catch (_err) {
      console.error("Error processing leave_meeting:", _err);
    }

    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_LEFT, {
      userId: socket.user._id.toString(),
      meetingId
    });

    console.log(`User ${socket.user.username} left meeting ${meetingId}`);
  });

  // ── HEARTBEAT ──
  socket.on(SOCKET_EVENTS.PARTICIPANT_HEARTBEAT, (data) => {
    const meetingId = socket.meetingId || data?.meetingId;
    if (!meetingId) return;

    updateParticipant(meetingId, socket.user._id.toString(), {
      lastHeartbeat: Date.now(),
      connectionState: CONNECTION_STATES.CONNECTED
    });
  });

  // ── WebRTC signaling ──
  socket.on(SOCKET_EVENTS.MEETING_WEBRTC_OFFER, (data) => {
    const { meetingId: dataMeetingId, offer, targetUserId } = data;
    const meetingId = socket.meetingId || dataMeetingId;

    const payload = {
      offer,
      fromUserId: socket.user._id.toString(),
      fromUser: {
        _id: socket.user._id.toString(),
        username: socket.user.username,
        nickname: socket.user.nickname,
        profileImage: socket.user.profileImage
      },
      role: socket.meetingRole || 'participant',
      meetingId
    };

    if (targetUserId) {
      io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.MEETING_WEBRTC_OFFER, payload);
    } else {
      socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_WEBRTC_OFFER, payload);
    }
  });

  socket.on(SOCKET_EVENTS.MEETING_WEBRTC_ANSWER, (data) => {
    const { meetingId: dataMeetingId, answer, targetUserId } = data;
    const meetingId = socket.meetingId || dataMeetingId;

    io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.MEETING_WEBRTC_ANSWER, {
      answer,
      fromUserId: socket.user._id.toString(),
      meetingId
    });
  });

  socket.on(SOCKET_EVENTS.MEETING_WEBRTC_ICE_CANDIDATE, (data) => {
    const { meetingId: dataMeetingId, candidate, targetUserId } = data;
    const meetingId = socket.meetingId || dataMeetingId;

    if (targetUserId) {
      io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.MEETING_WEBRTC_ICE_CANDIDATE, {
        candidate,
        fromUserId: socket.user._id.toString(),
        meetingId
      });
    } else {
      socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_WEBRTC_ICE_CANDIDATE, {
        candidate,
        fromUserId: socket.user._id.toString(),
        meetingId
      });
    }
  });

  // ── Media control events ──
  socket.on(SOCKET_EVENTS.AUDIO_TOGGLE, (data) => {
    const { meetingId: dataMeetingId, isAudioOn } = data;
    const meetingId = socket.meetingId || dataMeetingId;

    const roomState = getRoom(meetingId);
    if (roomState) {
      const participant = roomState.participants.get(socket.user._id.toString());
      if (participant && participant.role === 'viewer') {
        socket.emit('error', { message: 'Viewers cannot toggle audio' });
        return;
      }
    }

    updateParticipant(meetingId, socket.user._id.toString(), { isAudioOn });

    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_AUDIO_CHANGED, {
      userId: socket.user._id.toString(),
      isAudioOn,
      meetingId
    });
  });

  socket.on(SOCKET_EVENTS.VIDEO_TOGGLE, (data) => {
    const { meetingId: dataMeetingId, isVideoOn } = data;
    const meetingId = socket.meetingId || dataMeetingId;

    const roomState = getRoom(meetingId);
    if (roomState) {
      const participant = roomState.participants.get(socket.user._id.toString());
      if (participant && participant.role === 'viewer') {
        socket.emit('error', { message: 'Viewers cannot toggle video' });
        return;
      }
    }

    updateParticipant(meetingId, socket.user._id.toString(), { isVideoOn });

    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_VIDEO_CHANGED, {
      userId: socket.user._id.toString(),
      isVideoOn,
      meetingId
    });
  });

  // Generic media state change
  socket.on(SOCKET_EVENTS.MEDIA_STATE_CHANGE, (data) => {
    const { meetingId: dataMeetingId, mediaState: ms } = data;
    const meetingId = socket.meetingId || dataMeetingId;
    if (!meetingId || !ms) return;

    const userId = socket.user._id.toString();
    const updates = {
      isAudioOn: !!ms.isAudioOn,
      isVideoOn: !!ms.isVideoOn,
    };
    if (ms.isScreenSharing !== undefined) {
      updates.isScreenSharing = !!ms.isScreenSharing;
    }
    updateParticipant(meetingId, userId, updates);

    // Broadcast state changes to peers
    if (ms.isScreenSharing !== undefined) {
      const event = ms.isScreenSharing
        ? SOCKET_EVENTS.PARTICIPANT_SCREEN_SHARE_STARTED
        : SOCKET_EVENTS.PARTICIPANT_SCREEN_SHARE_ENDED;
      socket.to(`meeting_${meetingId}`).emit(event, { userId: socket.user._id.toString(), meetingId });
    }
    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_AUDIO_CHANGED, {
      userId: socket.user._id.toString(), isAudioOn: !!ms.isAudioOn, meetingId
    });
    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_VIDEO_CHANGED, {
      userId: socket.user._id.toString(), isVideoOn: !!ms.isVideoOn, meetingId
    });
  });

  socket.on(SOCKET_EVENTS.SCREEN_SHARE_STOP, (data) => {
    const { meetingId } = data;
    updateParticipant(meetingId, socket.user._id.toString(), { isScreenSharing: false });
    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_SCREEN_SHARE_ENDED, {
      userId: socket.user._id.toString(),
      meetingId
    });
  });

  // ── Host ends meeting ──
  socket.on(SOCKET_EVENTS.END_MEETING, async (data) => {
    const { meetingId } = data;
    try {
      const roomState = getRoom(meetingId);
      if (!roomState) return;

      if (roomState.hostId !== socket.user._id.toString()) {
        return socket.emit('error', { message: 'Only host can end meeting' });
      }

      io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_ENDED, {
        reason: 'host_ended',
        meetingId
      });

      const sockets = await io.in(`meeting_${meetingId}`).fetchSockets();
      sockets.forEach(s => {
        s.leave(`meeting_${meetingId}`);
        if (s.meetingId === meetingId) s.meetingId = null;
      });

      deleteRoom(meetingId);
      console.log(`Live Call ${meetingId} ended by host ${socket.user.username}`);

    } catch (_err) {
      console.error('Error ending meeting:', _err);
    }
  });

  // ── Role updates ──
  socket.on(SOCKET_EVENTS.UPDATE_ROLE, async (data) => {
    const { meetingId, targetUserId, newRole } = data;

    try {
      const roomState = getRoom(meetingId);
      if (!roomState) return;

      const requesterId = socket.user._id.toString();
      const requester = roomState.participants.get(requesterId);
      if (!requester) return;

      const isHost = requester.role === 'host';
      const isCoHost = requester.role === 'co-host';

      if (!isHost && !isCoHost) {
        return socket.emit('error', { message: 'Not authorized' });
      }

      if (isCoHost && newRole === 'host') {
        return socket.emit('error', { message: 'Only the host can transfer host role' });
      }
      const target = roomState.participants.get(targetUserId);
      if (isCoHost && target && target.role === 'host') {
        return socket.emit('error', { message: 'Cannot change the host\'s role' });
      }

      if (!updateParticipant(meetingId, targetUserId, { role: newRole })) return;

      io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_UPDATED, {
        userId: targetUserId,
        role: newRole
      });

      io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.ROLE_UPDATED, {
        role: newRole,
        meetingId
      });

      // Host transfer
      if (newRole === 'host') {
        setRoomHostId(meetingId, targetUserId);
        updateParticipant(meetingId, requesterId, { role: 'co-host' });

        io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.HOST_CHANGED, { newHostId: targetUserId });
        io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.YOU_ARE_HOST, { meetingId });
        io.to(`user_${requesterId}`).emit(SOCKET_EVENTS.ROLE_UPDATED, { role: 'co-host', meetingId });
      }

    } catch (_err) {
      console.error('Error updating role:', _err);
    }
  });

  // ── Meeting chat ──

  // Join/leave meeting chat room (mirrors meeting room join but for chat namespace)
  socket.on(SOCKET_EVENTS.JOIN_MEETING_CHAT, (data) => {
    const meetingId = socket.meetingId || data?.meetingId;
    if (meetingId) {
      socket.join(`meeting_chat_${meetingId}`);
    }
  });

  socket.on(SOCKET_EVENTS.LEAVE_MEETING_CHAT, (data) => {
    const meetingId = socket.meetingId || data?.meetingId;
    if (meetingId) {
      socket.leave(`meeting_chat_${meetingId}`);
    }
  });

  // Send chat message — broadcast to all OTHER participants (sender adds locally)
  socket.on(SOCKET_EVENTS.MEETING_CHAT_SEND_MESSAGE, async (data) => {
    try {
      const { meetingId: dataMeetingId, message } = data;
      const meetingId = socket.meetingId || dataMeetingId;

      const roomState = getRoom(meetingId);
      if (!roomState) {
        socket.emit('error', { message: 'Meeting session not found' });
        return;
      }

      // Forward the message as-is (frontend builds the full message object)
      // Use socket.to() (not io.to()) so the SENDER does not receive a duplicate
      socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_CHAT_MESSAGE, {
        message,
        meetingId
      });

    } catch (_error) {
      console.error('Error sending meeting chat message:', _error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  // Typing indicators — relay to others in the meeting
  socket.on(SOCKET_EVENTS.MEETING_CHAT_TYPING_START, (data) => {
    const meetingId = socket.meetingId || data?.meetingId;
    if (!meetingId) return;
    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_CHAT_TYPING_START, {
      userId: socket.user._id.toString(),
      username: socket.user.nickname || socket.user.username,
      meetingId
    });
  });

  socket.on(SOCKET_EVENTS.MEETING_CHAT_TYPING_STOP, (data) => {
    const meetingId = socket.meetingId || data?.meetingId;
    if (!meetingId) return;
    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_CHAT_TYPING_STOP, {
      userId: socket.user._id.toString(),
      username: socket.user.nickname || socket.user.username,
      meetingId
    });
  });

  // Reactions — broadcast to all (including sender for immediate UI sync)
  socket.on(SOCKET_EVENTS.MEETING_CHAT_ADD_REACTION, (data) => {
    const meetingId = socket.meetingId || data?.meetingId;
    if (!meetingId) return;
    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_CHAT_REACTION, {
      messageId: data.messageId,
      emoji: data.emoji,
      userId: socket.user._id.toString(),
      action: 'add',
      meetingId
    });
  });

  socket.on(SOCKET_EVENTS.MEETING_CHAT_REMOVE_REACTION, (data) => {
    const meetingId = socket.meetingId || data?.meetingId;
    if (!meetingId) return;
    socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_CHAT_REACTION, {
      messageId: data.messageId,
      emoji: data.emoji,
      userId: socket.user._id.toString(),
      action: 'remove',
      meetingId
    });
  });

  // ── Host actions ──
  socket.on(SOCKET_EVENTS.HOST_ACTION, async (data) => {
    try {
      const { meetingId, action, targetUserId, payload } = data;

      const roomState = getRoom(meetingId);
      if (!roomState) {
        socket.emit('error', { message: 'Meeting not found' });
        return;
      }

      const requesterId = socket.user._id.toString();
      const requester = roomState.participants.get(requesterId);
      const target = roomState.participants.get(targetUserId);

      if (!requester) {
        socket.emit('error', { message: 'You are not in this call' });
        return;
      }

      const isHost = requester.role === 'host';
      const isCoHost = requester.role === 'co-host';

      if (!isHost && !isCoHost) {
        socket.emit('error', { message: 'Unauthorized: insufficient permissions' });
        return;
      }

      if (isCoHost && target && target.role === 'host') {
        socket.emit('error', { message: 'Co-hosts cannot manage the Host' });
        return;
      }

      switch (action) {
        case 'mute_participant':
          if (target) {
            updateParticipant(meetingId, targetUserId, { isAudioOn: false });
            io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.FORCE_MUTE, { meetingId });
            socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_AUDIO_CHANGED, {
              userId: targetUserId,
              isAudioOn: false,
              meetingId
            });
          }
          break;

        case 'remove_participant':
          if (target) {
            removeParticipant(meetingId, targetUserId);
            io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.REMOVED_FROM_MEETING, { meetingId });
            socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_REMOVED, {
              userId: targetUserId,
              meetingId
            });
          }
          break;

        case 'promote_participant':
          if (isCoHost && payload.role === 'host') {
            socket.emit('error', { message: 'Only Host can transfer host role' });
            return;
          }
          if (target) {
            const newRole = payload.role;
            updateParticipant(meetingId, targetUserId, { role: newRole });

            io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.ROLE_UPDATED, {
              role: newRole,
              meetingId
            });
            io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_PROMOTED, {
              userId: targetUserId,
              role: newRole,
              meetingId
            });

            if (newRole === 'host' && isHost) {
              setRoomHostId(meetingId, targetUserId);
              updateParticipant(meetingId, requesterId, { role: 'co-host' });

              io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.HOST_CHANGED, { newHostId: targetUserId });
              io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.YOU_ARE_HOST, { meetingId });
              io.to(`user_${requesterId}`).emit(SOCKET_EVENTS.ROLE_UPDATED, { role: 'co-host', meetingId });
            }
          }
          break;

        case 'end_meeting':
          if (!isHost) {
            socket.emit('error', { message: 'Only Host can end the meeting' });
            return;
          }
          deleteRoom(meetingId);
          io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_ENDED_BY_HOST, { meetingId });
          break;

        case 'mute_all':
          for (const [pId] of roomState.participants.entries()) {
            const p = roomState.participants.get(pId);
            if (pId !== requesterId && p && p.role !== 'host') {
              updateParticipant(meetingId, pId, { isAudioOn: false });
            }
          }
          socket.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.ALL_PARTICIPANTS_MUTED, { meetingId });
          break;
      }

    } catch (_error) {
      console.error('Error handling host action:', _error);
      socket.emit('error', { message: 'Failed to perform action' });
    }
  });

  // ── Recording events ──
  socket.on(SOCKET_EVENTS.START_RECORDING, async (data) => {
    try {
      const { meetingId } = data;

      const roomState = getRoom(meetingId);
      if (!roomState) {
        socket.emit('error', { message: 'Call not found in memory' });
        return;
      }

      const recRequester = roomState.participants.get(socket.user._id.toString());
      if (!recRequester || (recRequester.role !== 'host' && recRequester.role !== 'co-host')) {
        socket.emit('error', { message: 'Only host or co-host can start recording' });
        return;
      }

      if (roomState.recording && roomState.recording.isRecording) return;

      roomState.recording = { isRecording: true, startedAt: new Date() };

      // Mark the requester as recording
      updateParticipant(meetingId, socket.user._id.toString(), { isRecording: true });

      io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.RECORDING_STARTED, {
        meetingId,
        startedBy: socket.user.username
      });

    } catch (_error) {
      console.error('Error starting recording:', _error);
      socket.emit('error', { message: 'Failed to start recording' });
    }
  });

  socket.on(SOCKET_EVENTS.STOP_RECORDING, async (data) => {
    try {
      const { meetingId } = data;

      const roomState = getRoom(meetingId);
      if (!roomState) return;

      const stopRecRequester = roomState.participants.get(socket.user._id.toString());
      if (!stopRecRequester || (stopRecRequester.role !== 'host' && stopRecRequester.role !== 'co-host')) {
        socket.emit('error', { message: 'Only host or co-host can stop recording' });
        return;
      }

      if (roomState.recording && roomState.recording.isRecording) {
        roomState.recording.isRecording = false;
        let duration = 0;
        if (roomState.recording.startedAt) {
          duration = Math.round((new Date() - roomState.recording.startedAt) / (1000 * 60));
        }

        // Clear recording flag on participant
        updateParticipant(meetingId, socket.user._id.toString(), { isRecording: false });

        io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.RECORDING_STOPPED, {
          meetingId,
          duration
        });
      }

    } catch (_error) {
      console.error('Error stopping recording:', _error);
      socket.emit('error', { message: 'Failed to stop recording' });
    }
  });
}

// ── Meeting Helpers ──

async function handleHostLeft(io, meetingId, userId) {
  try {
    const roomState = getRoom(meetingId);
    if (!roomState) return;

    const remaining = Array.from(roomState.participants.values()).filter(p => p.userId !== userId);

    if (remaining.length === 0) {
      deleteRoom(meetingId);
      return;
    }

    // Host succession: co-host (earliest) > participant (earliest) > viewer (earliest)
    const roleHierarchy = ['co-host', 'participant', 'viewer'];
    let newHost = null;
    for (const role of roleHierarchy) {
      const candidates = remaining.filter(p => p.role === role);
      if (candidates.length > 0) {
        newHost = candidates.reduce((earliest, p) =>
          p.joinedAt < earliest.joinedAt ? p : earliest
          , candidates[0]);
        break;
      }
    }
    if (!newHost) {
      newHost = remaining.reduce((earliest, p) =>
        p.joinedAt < earliest.joinedAt ? p : earliest
        , remaining[0]);
    }

    if (newHost) {
      setRoomHostId(meetingId, newHost.userId);
      updateParticipant(meetingId, newHost.userId, { role: 'host' });

      io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.HOST_CHANGED, {
        newHostId: newHost.userId
      });
      io.to(`user_${newHost.userId}`).emit(SOCKET_EVENTS.YOU_ARE_HOST, { meetingId });
      console.log(`Host dynamically transferred to ${newHost.username} in call ${meetingId}`);
    }
  } catch (_err) {
    console.error("Error in handleHostLeft:", _err);
  }
}

// ── Exported utilities ──

function getOnlineUsersCount() {
  return activeUsers.size;
}

function getOnlineUsers() {
  return Array.from(activeUsers.values());
}

function isUserOnline(userId) {
  return activeUsers.has(userId.toString());
}

module.exports = {
  setupSocketHandlers,
  getOnlineUsersCount,
  getOnlineUsers,
  isUserOnline,
  getActiveRoomState: getRoomState,
};
