/**
 * Canonical socket event names — single source of truth.
 *
 * Both backend (CommonJS) and frontend (ESM/TS) import from this file.
 * Every socket event used anywhere in the codebase MUST be defined here.
 *
 * Naming convention: UPPER_SNAKE for constant keys, lower_snake for wire values.
 */

const SOCKET_EVENTS = {
  // ── Notes ──────────────────────────────────────
  NEW_NOTE: 'new_note',
  NOTE_UPDATED: 'note_updated',
  NOTE_DELETED: 'note_deleted',
  NOTE_LIKED: 'note_liked',
  NEW_COMMENT: 'new_comment',

  // ── Study Sessions ─────────────────────────────
  SESSION_CREATED: 'session_created',
  SESSION_STARTED: 'session_started',
  SESSION_ENDED: 'session_ended',
  PARTICIPANT_JOINED_SESSION: 'participant_joined_session',
  PARTICIPANT_LEFT_SESSION: 'participant_left_session',

  // ── Messages / Chat ────────────────────────────
  NEW_MESSAGE: 'new_message',
  MESSAGE_NEW: 'message:new',               // alias used alongside NEW_MESSAGE
  MESSAGE_READ: 'message_read',
  CONVERSATION_CREATED: 'conversation_created',
  CONVERSATION_UPDATED: 'conversation_updated',
  CONVERSATION_READ: 'conversation_read',
  CHAT_UPDATED: 'chat:updated',

  // Client → Server chat commands
  CHAT_JOIN: 'chat:join',                      // legacy alias for JOIN_CONVERSATION
  JOIN_CONVERSATION: 'join_conversation',
  LEAVE_CONVERSATION: 'leave_conversation',
  SEND_MESSAGE: 'send_message',
  MARK_MESSAGE_READ: 'mark_message_read',
  MARK_CONVERSATION_READ: 'mark_conversation_read',

  // ── Typing ─────────────────────────────────────
  TYPING_START: 'typing_start',
  TYPING_STOP: 'typing_stop',
  USER_TYPING: 'user_typing',               // server → client broadcast
  USER_STOPPED_TYPING: 'user_stopped_typing',

  // ── Partners ───────────────────────────────────
  NEW_PARTNER_REQUEST: 'new_partner_request',
  PARTNER_REQUEST_ACCEPTED: 'partner_request_accepted',
  PARTNER_REQUEST_UPDATE: 'partner_request_update',
  PARTNERSHIP_REMOVED: 'partnership_removed',
  RELATIONSHIP_UPDATED: 'relationship_updated',

  // ── Notifications ──────────────────────────────
  NOTIFICATION_NEW: 'notification_new',
  NOTIFICATIONS_NEW: 'notifications:new',    // alias listened by some frontend hooks
  NOTIFICATION_UNREAD_COUNT: 'notification:unread_count',
  NOTIFICATIONS_UPDATED: 'notifications_updated',

  // ── Presence ───────────────────────────────────
  USER_ONLINE: 'user_online',
  USER_OFFLINE: 'user_offline',
  SELF_PRESENCE_UPDATE: 'self_presence_update',
  ONLINE_USERS: 'online_users',
  UPDATE_ACTIVE_STATUS: 'update_active_status',
  PARTNER_STATUS_CHANGE: 'partner_status_change',

  // ── Profile ────────────────────────────────────
  PROFILE_UPDATED: 'profile_updated',

  // ── Meetings / Video Calls ─────────────────────
  // Lifecycle
  PARTICIPANT_JOINED: 'participant_joined',
  PARTICIPANT_LEFT: 'participant_left',
  PARTICIPANT_OFFLINE: 'participant_offline',
  MEETING_ENDED: 'meeting_ended',
  MEETING_ENDED_BY_HOST: 'meeting_ended_by_host',

  // Client → Server meeting commands
  JOIN_MEETING: 'join_meeting',
  LEAVE_MEETING: 'leave_meeting',
  END_MEETING: 'end_meeting',
  AUDIO_TOGGLE: 'audio_toggle',
  VIDEO_TOGGLE: 'video_toggle',
  SCREEN_SHARE_STOP: 'screen_share_stop',
  UPDATE_ROLE: 'update_role',
  HOST_ACTION: 'host_action',
  START_RECORDING: 'start_recording',
  STOP_RECORDING: 'stop_recording',

  // Media state
  PARTICIPANT_AUDIO_CHANGED: 'participant_audio_changed',
  PARTICIPANT_VIDEO_CHANGED: 'participant_video_changed',
  PARTICIPANT_SCREEN_SHARE_STARTED: 'participant_screen_share_started',
  PARTICIPANT_SCREEN_SHARE_ENDED: 'participant_screen_share_ended',
  PARTICIPANT_UPDATED: 'participant_updated',
  MEDIA_STATE_CHANGE: 'media_state_change',
  MEETING_STATE: 'meeting_state',

  // Host / roles
  HOST_CHANGED: 'host_changed',
  YOU_ARE_HOST: 'you_are_host',
  ROLE_UPDATED: 'role_updated',
  PARTICIPANT_PROMOTED: 'participant_promoted',
  PARTICIPANT_REMOVED: 'participant_removed',
  REMOVED_FROM_MEETING: 'removed_from_meeting',
  FORCE_MUTE: 'force_mute',
  ALL_PARTICIPANTS_MUTED: 'all_participants_muted',

  // Recording
  RECORDING_STARTED: 'recording_started',
  RECORDING_STOPPED: 'recording_stopped',

  // Meeting chat
  JOIN_MEETING_CHAT: 'join_meeting_chat',
  LEAVE_MEETING_CHAT: 'leave_meeting_chat',
  MEETING_CHAT_SEND_MESSAGE: 'meeting_chat_send_message',
  MEETING_CHAT_MESSAGE: 'meeting_chat_message',
  MEETING_CHAT_TYPING_START: 'meeting_chat_typing_start',
  MEETING_CHAT_TYPING_STOP: 'meeting_chat_typing_stop',
  MEETING_CHAT_ADD_REACTION: 'meeting_chat_add_reaction',
  MEETING_CHAT_REMOVE_REACTION: 'meeting_chat_remove_reaction',
  MEETING_CHAT_REACTION: 'meeting_chat_reaction',
  MEETING_PARTICIPANT_JOINED: 'meeting_participant_joined',
  MEETING_PARTICIPANT_LEFT: 'meeting_participant_left',

  // Meeting state sync & heartbeat
  MEETING_STATE_SYNC: 'meeting_state_sync',     // server → client: full state push
  PARTICIPANT_HEARTBEAT: 'participant_heartbeat', // client → server: keepalive
  PARTICIPANT_CONNECTION_STATE: 'participant_connection_state', // server → client: connection state change
  ROOM_CREATED: 'room_created',                   // server → conversation: atomic room creation
  ROOM_INVITE_NOTIFICATION: 'room_invite_notification', // server → user: room invite notification

  // ── WebRTC Signaling ───────────────────────────
  WEBRTC_OFFER: 'webrtc_offer',
  WEBRTC_ANSWER: 'webrtc_answer',
  WEBRTC_ICE_CANDIDATE: 'webrtc_ice_candidate',
  MEETING_WEBRTC_OFFER: 'meeting_webrtc_offer',
  MEETING_WEBRTC_ANSWER: 'meeting_webrtc_answer',
  MEETING_WEBRTC_ICE_CANDIDATE: 'meeting_webrtc_ice_candidate',

  // ── Session WebRTC (study sessions) ────────────
  JOIN_SESSION: 'join_session',
  LEAVE_SESSION: 'leave_session',

  // ── Partner request (socket-level) ─────────────
  PARTNER_REQUEST_SENT: 'partner_request_sent',
  PARTNER_REQUEST_RESPONDED: 'partner_request_responded',
};

// CommonJS export for backend (Node.js)
// Vite/Rollup handles CJS → ESM interop via build.commonjsOptions
module.exports = { SOCKET_EVENTS };
