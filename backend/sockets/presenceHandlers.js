/**
 * Presence Socket Handlers — online/offline status, user presence
 *
 * Extracted from socketHandlers.js.
 */

const User = require('../models/User');
const { SOCKET_EVENTS } = require('../constants/socketEvents');

/**
 * Handle user connection presence (called once on connect)
 */
function handleConnectionPresence(io, socket, activeUsers) {
  // Add user to active users
  activeUsers.set(socket.user._id.toString(), {
    socketId: socket.id,
    userId: socket.user._id,
    username: socket.user.username,
    nickname: socket.user.nickname,
    profileImage: socket.user.profileImage,
    connectedAt: new Date()
  });

  // Determine presence based on showOnlineStatus preference
  const showOnline = socket.user.preferences?.privacy?.showOnlineStatus !== false;
  const presenceOnline = showOnline;

  try {
    User.findByIdAndUpdate(
      socket.user._id,
      { $set: { isOnline: presenceOnline, lastSeen: new Date() } },
      { new: false }
    ).catch(() => { });
  } catch (_err) {
    console.error('Presence update error:', _err.message);
  }

  // Join user to their personal room
  socket.join(`user_${socket.user._id}`);

  // Tell the connecting client their own presence state so UI syncs immediately
  socket.emit(SOCKET_EVENTS.SELF_PRESENCE_UPDATE, { isOnline: presenceOnline });

  // Broadcast to partners only if visible
  if (presenceOnline) {
    broadcastUserStatus(io, socket.user._id, 'online');
  }

  // Send online users list to newly connected user
  socket.emit(SOCKET_EVENTS.ONLINE_USERS, Array.from(activeUsers.values()));
}

/**
 * Register presence-related socket event handlers
 */
function registerPresenceHandlers(io, socket, _activeUsers) {
  // Handle toggle of showOnlineStatus preference while connected
  socket.on(SOCKET_EVENTS.UPDATE_ACTIVE_STATUS, async (data) => {
    try {
      const wantsOnline = data?.showOnlineStatus !== false;
      await User.findByIdAndUpdate(socket.user._id, { $set: { isOnline: wantsOnline } });
      socket.emit(SOCKET_EVENTS.SELF_PRESENCE_UPDATE, { isOnline: wantsOnline });
      broadcastUserStatus(io, socket.user._id, wantsOnline ? 'online' : 'offline');
    } catch (e) {
      console.error('update_active_status error:', e?.message || e);
    }
  });
}

/**
 * Handle user disconnection presence (called from disconnect handler)
 */
function handleDisconnectPresence(io, socket, activeUsers) {
  activeUsers.delete(socket.user._id.toString());

  try {
    User.findByIdAndUpdate(socket.user._id, { $set: { isOnline: false, lastSeen: new Date() } }, { new: false })
      .catch(() => { });
  } catch (_err) {
    console.error('Presence offline update error:', _err.message);
  }

  broadcastUserStatus(io, socket.user._id, 'offline');
}

/**
 * Broadcast user online/offline status to partners
 */
async function broadcastUserStatus(io, userId, status) {
  try {
    const PartnerRequest = require('../models/PartnerRequest');

    const partners = await PartnerRequest.findPartners(userId);

    partners.forEach(partnership => {
      const partnerId = partnership.sender._id.toString() === userId.toString()
        ? partnership.receiver._id
        : partnership.sender._id;

      io.to(`user_${partnerId}`).emit(SOCKET_EVENTS.PARTNER_STATUS_CHANGE, {
        userId,
        status,
        timestamp: new Date()
      });
    });
  } catch (_error) {
    console.error('Error broadcasting user status:', _error);
  }
}

module.exports = {
  handleConnectionPresence,
  registerPresenceHandlers,
  handleDisconnectPresence,
};
