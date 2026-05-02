/**
 * Meeting Contracts — canonical schemas shared between backend and frontend.
 *
 * Defines the normalized participant shape, meeting policy types,
 * and socket event payload contracts.
 *
 * Both backend (CommonJS) and frontend (ESM/TS) import from this file.
 */

// ── Connection states ──────────────────────────────
const CONNECTION_STATES = {
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  RECONNECTING: 'reconnecting',
  FAILED: 'failed',
  DISCONNECTED: 'disconnected',
};

// ── Roles ──────────────────────────────────────────
const MEETING_ROLES = ['host', 'co-host', 'participant', 'viewer'];

// ── Meeting types / policies ───────────────────────
const MEETING_TYPES = {
  INSTANT: 'instant',   // room — no schedule, no timer, no capacity
  SESSION: 'session',   // session — scheduled, timer, capacity, registration
};

// ── Heartbeat config ───────────────────────────────
const HEARTBEAT_INTERVAL_MS = 15000;  // client sends every 15s
const HEARTBEAT_TIMEOUT_MS = 45000;   // server considers stale after 45s
const HEARTBEAT_SWEEP_MS = 60000;     // server sweep interval

// ── Reconnect config ──────────────────────────────
const DISCONNECT_GRACE_MS = 30000;    // 30s grace before removing

/**
 * Build a normalized participant object.
 * Call this on the backend when adding a participant to in-memory state,
 * and mirror it on the frontend for the canonical participant shape.
 *
 * @param {object} data
 * @returns {object} NormalizedParticipant
 */
function buildParticipant(data) {
  return {
    userId: data.userId,
    username: data.username || '',
    nickname: data.nickname || '',
    avatar: data.avatar || data.profileImage || '',
    role: data.role || 'participant',
    joinedAt: data.joinedAt || new Date(),
    isAudioOn: data.isAudioOn ?? false,
    isVideoOn: data.isVideoOn ?? false,
    isScreenSharing: data.isScreenSharing ?? false,
    isRecording: data.isRecording ?? false,
    isHandRaised: data.isHandRaised ?? false,
    connectionState: data.connectionState || CONNECTION_STATES.CONNECTING,
    lastHeartbeat: data.lastHeartbeat || Date.now(),
  };
}

/**
 * Serialize a participant for socket payloads (strip internal fields).
 */
function toWireParticipant(p) {
  return {
    userId: p.userId,
    username: p.username,
    nickname: p.nickname,
    avatar: p.avatar,
    role: p.role,
    joinedAt: p.joinedAt,
    isAudioOn: p.isAudioOn,
    isVideoOn: p.isVideoOn,
    isScreenSharing: p.isScreenSharing,
    isRecording: p.isRecording,
    isHandRaised: p.isHandRaised,
    connectionState: p.connectionState,
  };
}

module.exports = {
  CONNECTION_STATES,
  MEETING_ROLES,
  MEETING_TYPES,
  HEARTBEAT_INTERVAL_MS,
  HEARTBEAT_TIMEOUT_MS,
  HEARTBEAT_SWEEP_MS,
  DISCONNECT_GRACE_MS,
  buildParticipant,
  toWireParticipant,
};
