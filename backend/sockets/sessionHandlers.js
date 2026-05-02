/**
 * Session Socket Handlers — study session join/leave, WebRTC signaling, partner events
 *
 * Extracted from socketHandlers.js.
 */

const Session = require('../models/Session');
const { SOCKET_EVENTS } = require('../constants/socketEvents');

/**
 * Register session-related socket event handlers
 */
function registerSessionHandlers(io, socket) {
  // Handle session-related events
  socket.on(SOCKET_EVENTS.JOIN_SESSION, async (data) => {
    try {
      const { sessionId } = data;

      const session = await Session.findById(sessionId);
      if (!session) {
        socket.emit('error', { message: 'Session not found' });
        return;
      }

      // Check if user is a participant
      const isParticipant = session.participants.some(
        p => p.user.toString() === socket.user._id.toString() && !p.leftAt
      );

      if (!isParticipant && session.creator.toString() !== socket.user._id.toString()) {
        socket.emit('error', { message: 'Not authorized to join this session' });
        return;
      }

      socket.join(`session_${sessionId}`);
      console.log(`User ${socket.user.username} joined session ${sessionId}`);

      // Notify other participants
      socket.to(`session_${sessionId}`).emit(SOCKET_EVENTS.PARTICIPANT_JOINED_SESSION, {
        user: {
          _id: socket.user._id,
          username: socket.user.username,
          nickname: socket.user.nickname,
          profileImage: socket.user.profileImage
        },
        sessionId
      });

    } catch (_error) {
      console.error('Error joining session:', _error);
      socket.emit('error', { message: 'Failed to join session' });
    }
  });

  socket.on(SOCKET_EVENTS.LEAVE_SESSION, (data) => {
    const { sessionId } = data;
    socket.leave(`session_${sessionId}`);

    // Notify other participants
    socket.to(`session_${sessionId}`).emit(SOCKET_EVENTS.PARTICIPANT_LEFT_SESSION, {
      userId: socket.user._id,
      sessionId
    });

    console.log(`User ${socket.user.username} left session ${sessionId}`);
  });

  // Handle WebRTC signaling for video/audio calls
  socket.on(SOCKET_EVENTS.WEBRTC_OFFER, (data) => {
    const { sessionId, offer, targetUserId } = data;

    if (targetUserId) {
      io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.WEBRTC_OFFER, {
        offer,
        fromUserId: socket.user._id,
        sessionId
      });
    } else {
      socket.to(`session_${sessionId}`).emit(SOCKET_EVENTS.WEBRTC_OFFER, {
        offer,
        fromUserId: socket.user._id,
        sessionId
      });
    }
  });

  socket.on(SOCKET_EVENTS.WEBRTC_ANSWER, (data) => {
    const { sessionId, answer, targetUserId } = data;

    io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.WEBRTC_ANSWER, {
      answer,
      fromUserId: socket.user._id,
      sessionId
    });
  });

  socket.on(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, (data) => {
    const { sessionId, candidate, targetUserId } = data;

    if (targetUserId) {
      io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
        candidate,
        fromUserId: socket.user._id,
        sessionId
      });
    } else {
      socket.to(`session_${sessionId}`).emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
        candidate,
        fromUserId: socket.user._id,
        sessionId
      });
    }
  });

  // Handle partner request notifications
  socket.on(SOCKET_EVENTS.PARTNER_REQUEST_SENT, (data) => {
    const { receiverId, request } = data;
    io.to(`user_${receiverId}`).emit(SOCKET_EVENTS.NEW_PARTNER_REQUEST, request);
  });

  socket.on(SOCKET_EVENTS.PARTNER_REQUEST_RESPONDED, (data) => {
    const { senderId, request } = data;
    io.to(`user_${senderId}`).emit(SOCKET_EVENTS.PARTNER_REQUEST_UPDATE, request);
  });
}

module.exports = { registerSessionHandlers };
