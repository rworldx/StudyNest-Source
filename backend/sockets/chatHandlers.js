/**
 * Chat Socket Handlers — messaging, typing, read receipts
 *
 * Extracted from socketHandlers.js. Each handler receives (io, socket, activeUsers).
 */

const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const { SOCKET_EVENTS } = require('../constants/socketEvents');

/**
 * Register chat-related socket event handlers
 */
function registerChatHandlers(io, socket, activeUsers) {
  // Handle joining conversation rooms
  async function joinChat(data) {
    try {
      const { conversationId } = data;

      const conversation = await Conversation.isParticipant(conversationId, socket.user._id);
      if (!conversation) {
        socket.emit('error', { message: 'Not authorized to join this conversation' });
        return;
      }

      socket.join(`conversation_${conversationId}`);
      console.log(`User ${socket.user.username} joined conversation ${conversationId}`);
    } catch (_error) {
      console.error('Error joining conversation:', _error);
      socket.emit('error', { message: 'Failed to join conversation' });
    }
  }

  socket.on(SOCKET_EVENTS.JOIN_CONVERSATION, joinChat);
  socket.on(SOCKET_EVENTS.CHAT_JOIN, joinChat);

  // Handle leaving conversation rooms
  socket.on(SOCKET_EVENTS.LEAVE_CONVERSATION, (data) => {
    const { conversationId } = data;
    socket.leave(`conversation_${conversationId}`);
    console.log(`User ${socket.user.username} left conversation ${conversationId}`);
  });

  // Handle sending messages
  socket.on(SOCKET_EVENTS.SEND_MESSAGE, async (data) => {
    try {
      const { conversationId, content, type = 'text', replyTo } = data;

      const conversation = await Conversation.isParticipant(conversationId, socket.user._id);
      if (!conversation) {
        socket.emit('error', { message: 'Not authorized to send message to this conversation' });
        return;
      }

      const message = new Message({
        conversation: conversationId,
        sender: socket.user._id,
        content,
        type,
        replyTo
      });

      await message.save();
      await message.populate('sender', 'username nickname profileImage');

      if (replyTo) {
        await message.populate('replyTo', 'content type sender');
      }

      await Conversation.findByIdAndUpdate(conversationId, {
        lastMessage: message._id,
        lastActivity: new Date()
      });

      const payload = { message, conversationId };
      io.to(`conversation_${conversationId}`).emit(SOCKET_EVENTS.NEW_MESSAGE, payload);
      io.to(`conversation_${conversationId}`).emit(SOCKET_EVENTS.MESSAGE_NEW, payload);

      const chatUpdate = {
        conversationId,
        lastMessage: message,
        timestamp: message.createdAt
      };

      conversation.participants.forEach(pId => {
        io.to(`user_${pId}`).emit(SOCKET_EVENTS.CHAT_UPDATED, chatUpdate);
      });

      await sendMessageNotifications(io, conversationId, message, socket.user._id, activeUsers);

    } catch (_error) {
      console.error('Error sending message:', _error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  // Handle message read status
  socket.on(SOCKET_EVENTS.MARK_MESSAGE_READ, async (data) => {
    try {
      const { messageId } = data;

      const message = await Message.findById(messageId).populate('conversation');
      if (!message) {
        socket.emit('error', { message: 'Message not found' });
        return;
      }

      const isParticipant = message.conversation.participants.some(
        p => p.toString() === socket.user._id.toString()
      );

      if (!isParticipant) {
        socket.emit('error', { message: 'Not authorized to mark this message as read' });
        return;
      }

      await message.markAsRead(socket.user._id);

      io.to(`user_${message.sender}`).emit(SOCKET_EVENTS.MESSAGE_READ, {
        messageId,
        readBy: socket.user._id,
        readAt: new Date(),
        conversationId: message.conversation._id
      });

    } catch (_error) {
      console.error('Error marking message as read:', _error);
      socket.emit('error', { message: 'Failed to mark message as read' });
    }
  });

  socket.on(SOCKET_EVENTS.MARK_CONVERSATION_READ, async (data) => {
    try {
      const { conversationId } = data;
      const userId = socket.user._id;

      const conversation = await Conversation.isParticipant(conversationId, userId);
      if (!conversation) {
        socket.emit('error', { message: 'Not authorized' });
        return;
      }

      await Message.markAllAsRead(conversationId, userId);

      socket.to(`conversation_${conversationId}`).emit(SOCKET_EVENTS.CONVERSATION_READ, {
        conversationId,
        readBy: userId,
        readAt: new Date()
      });

    } catch (_error) {
      console.error('Error marking conversation as read:', _error);
      socket.emit('error', { message: 'Failed to mark conversation as read' });
    }
  });

  // Handle typing indicators
  socket.on(SOCKET_EVENTS.TYPING_START, (data) => {
    const { conversationId } = data;
    socket.to(`conversation_${conversationId}`).emit(SOCKET_EVENTS.USER_TYPING, {
      userId: socket.user._id,
      username: socket.user.username,
      conversationId
    });
  });

  socket.on(SOCKET_EVENTS.TYPING_STOP, (data) => {
    const { conversationId } = data;
    socket.to(`conversation_${conversationId}`).emit(SOCKET_EVENTS.USER_STOPPED_TYPING, {
      userId: socket.user._id,
      conversationId
    });
  });
}

// Helper function to send message notifications to offline users
async function sendMessageNotifications(io, conversationId, message, senderId, activeUsers) {
  try {
    const conversation = await Conversation.findById(conversationId).populate('participants');

    const offlineParticipants = conversation.participants.filter(participant => {
      return participant._id.toString() !== senderId.toString() &&
        !activeUsers.has(participant._id.toString());
    });

    // TODO: Implement push notification service for offline users
    console.log(`Sending push notifications to ${offlineParticipants.length} offline users`);

  } catch (_error) {
    console.error('Error sending message notifications:', _error);
  }
}

module.exports = { registerChatHandlers };
