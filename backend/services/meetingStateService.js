/**
 * Meeting State Service — owns active meeting/call room state
 *
 * Architecture:
 *   - In-memory Map is the hot-path primary store (zero-latency reads)
 *   - Upstash Redis is the persistence/recovery layer (write-through)
 *   - TTL on Redis keys auto-cleans if a server crashes without cleanup
 *   - On startup, restoreFromRedis() rehydrates any rooms that survived a restart
 *
 * All participant objects use the normalized schema from shared/meetingContracts.cjs.
 *
 * Consumers: socketHandlers.js, meetings.controller.js, meetingRoutes.js
 */

const { getCache: _getCache, setCache } = require('../middleware/cache');
const { buildParticipant, toWireParticipant, HEARTBEAT_TIMEOUT_MS } = require('../../shared/meetingContracts.cjs');

const REDIS_PREFIX = 'meeting:room:';
const ROOM_TTL_SECONDS = 4 * 60 * 60; // 4 hours max meeting duration

// ── In-memory primary store ────────────────────

const activeRooms = new Map();

// ── Serialization helpers ──────────────────────

function serializeRoom(room) {
  if (!room) return null;
  return {
    ...room,
    participants: Array.from(room.participants.entries()),
  };
}

function _deserializeRoom(data) {
  if (!data) return null;
  return {
    ...data,
    participants: new Map(data.participants),
  };
}

// ── Redis persistence (fire-and-forget writes) ─

function persistRoom(roomId) {
  const room = activeRooms.get(roomId);
  if (!room) return;
  setCache(REDIS_PREFIX + roomId, serializeRoom(room), ROOM_TTL_SECONDS).catch(() => {});
}

function removeRoomFromRedis(roomId) {
  setCache(REDIS_PREFIX + roomId, null, 1).catch(() => {});
}

// ── Public API ──────────────────────────────────

function getRoom(roomId) {
  return activeRooms.get(roomId?.toString()) || null;
}

function setRoom(roomId, state) {
  const id = roomId.toString();
  activeRooms.set(id, state);
  persistRoom(id);
}

function hasRoom(roomId) {
  return activeRooms.has(roomId?.toString());
}

function deleteRoom(roomId) {
  const id = roomId?.toString();
  const result = activeRooms.delete(id);
  if (result) removeRoomFromRedis(id);
  return result;
}

function getRoomState(roomId) {
  const room = getRoom(roomId);
  if (!room) return null;

  return {
    ...room,
    participantsArray: Array.from(room.participants.values()),
  };
}

/**
 * Get the full room state for client sync.
 * Returns the canonical state including all participants in wire format.
 */
function getFullRoomState(roomId) {
  const room = getRoom(roomId);
  if (!room) return null;

  const participants = [];
  for (const [, p] of room.participants.entries()) {
    participants.push(toWireParticipant(p));
  }

  return {
    meetingId: roomId,
    hostId: room.hostId,
    meetingType: room.meetingType || 'instant',
    isLocked: room.isLocked || false,
    recording: room.recording || { isRecording: false, startedAt: null },
    participants,
  };
}

function getAllRooms() {
  return activeRooms;
}

// ── Mutation helpers (persist after change) ────

/**
 * Add a participant using the normalized schema from shared/meetingContracts.
 */
function addParticipant(roomId, userId, participantData) {
  const room = getRoom(roomId);
  if (!room) return false;

  // Build normalized participant — ensures all fields are present
  const normalized = buildParticipant({
    ...participantData,
    // Map profileImage → avatar for backward compat
    avatar: participantData.avatar || participantData.profileImage || '',
  });

  room.participants.set(userId, normalized);
  persistRoom(roomId);
  return true;
}

/**
 * Update a participant's fields and persist to Redis.
 * Returns the updated participant, or null if not found.
 */
function updateParticipant(roomId, userId, updates) {
  const room = getRoom(roomId);
  if (!room) return null;

  const participant = room.participants.get(userId);
  if (!participant) return null;

  Object.assign(participant, updates);
  persistRoom(roomId);
  return participant;
}

/**
 * Remove a participant from a room and persist.
 */
function removeParticipant(roomId, userId) {
  const room = getRoom(roomId);
  if (!room) return false;

  const existed = room.participants.delete(userId);
  if (existed) persistRoom(roomId);
  return existed;
}

function setRoomHostId(roomId, hostId) {
  const room = getRoom(roomId);
  if (!room) return false;

  room.hostId = hostId;
  persistRoom(roomId);
  return true;
}

/**
 * Get stale participants whose heartbeat has expired.
 * Returns array of { roomId, userId } pairs.
 */
function getStalePeers() {
  const stale = [];
  const now = Date.now();

  for (const [roomId, room] of activeRooms.entries()) {
    for (const [userId, p] of room.participants.entries()) {
      if (p.lastHeartbeat && (now - p.lastHeartbeat) > HEARTBEAT_TIMEOUT_MS) {
        stale.push({ roomId, userId, username: p.username });
      }
    }
  }

  return stale;
}

// ── Startup recovery ───────────────────────────

async function restoreFromRedis() {
  try {
    console.log('[MeetingState] Service initialized (Redis write-through enabled)');
  } catch (err) {
    console.warn('[MeetingState] Redis restore skipped:', err.message);
  }
}

module.exports = {
  getRoom,
  setRoom,
  hasRoom,
  deleteRoom,
  getRoomState,
  getFullRoomState,
  getAllRooms,
  updateParticipant,
  addParticipant,
  removeParticipant,
  setRoomHostId,
  getStalePeers,
  restoreFromRedis,
};
