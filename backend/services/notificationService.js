'use strict';

/**
 * StudyNest Notification Service
 *
 * Responsibilities:
 * 1. Create & save notifications to MongoDB
 * 2. Respect per-user notification settings
 * 3. Emit real-time events via Socket.IO (user_{userId} room)
 * 4. (Extensible) send emails / push notifications
 *
 * Usage:
 *   const { notify } = require('./notificationService');
 *   await notify(io, { recipient, sender, type, title, message, link, entityId, entityType });
 */

const Notification = require('../models/Notification');

let _pushService = null;
function getPushService() {
    if (!_pushService) {
        try { _pushService = require('./pushService'); } catch { _pushService = null; }
    }
    return _pushService;
}

// ─── Type → preference key mapping ───────────────────────────────────────────
const PREF_MAP = {
    partner_request: 'partnerRequests',
    partner_accepted: 'partnerRequests',
    partner_rejected: 'partnerRequests',
    session_invitation: 'sessionInvites',
    session_reminder: 'sessionReminders',
    session_started: 'sessionReminders',
    session_cancelled: 'sessionReminders',
    message_received: 'messages',
    note_liked: 'notesInteractions',
    note_commented: 'notesInteractions',
    comment_reply: 'notesInteractions',
    goal_achieved: 'activityAlerts',
    streak_milestone: 'activityAlerts',
    streak_expiry_warning: 'activityAlerts',
    weekly_summary: 'activityAlerts',
    system_announcement: 'systemAlerts',
    security_alert: 'systemAlerts',
    security_new_device_login: 'systemAlerts',
    login_recorded: 'systemAlerts', // Security related
    activity_streak: 'activityAlerts',
    room_join: 'messages',
    room_call: 'messages',
    room_joined: 'messages',
};

// Default notification settings (all in-app on)
const DEFAULT_SETTINGS = {
    inApp: true,
    email: false,
    push: false,
    partnerRequests: true,
    messages: true,
    sessionInvites: true,
    sessionReminders: true,
    notesInteractions: true,
    aiAlerts: true,
    activityAlerts: true,
    systemAlerts: true,
};

/**
 * Main notify() helper — call this from any route/service to create + emit.
 *
 * @param {import('socket.io').Server} io  — can be null in test env
 * @param opts
 * @param opts.recipient   {string}  required
 * @param opts.sender      {string}  optional
 * @param opts.type        {string}  required (enum value)
 * @param opts.title       {string}  required
 * @param opts.message     {string}  required
 * @param opts.link        {string}  optional — deep link inside app
 * @param opts.entityId    {string}  optional
 * @param opts.entityType  {string}  optional
 * @param opts.uniqueKey   {string}  optional — for idempotency
 * @returns {Promise<Notification>}
 */
async function notify(io, { recipient, sender, type, title, message, link, entityId, entityType, metadata, severity, uniqueKey }) {
    try {
        const User = require('../models/User');
        const recipientUser = await User.findById(recipient)
            .select('notificationSettings preferences.notifications')
            .lean();

        const settings = {
            ...DEFAULT_SETTINGS,
            ...(recipientUser?.notificationSettings || {}),
        };

        // Security notifications always fire regardless of user preference
        const ALWAYS_SEND = ['login_recorded', 'security_new_device_login', 'security_alert'];
        const isAlwaysSend = ALWAYS_SEND.includes(type);

        if (!isAlwaysSend && !settings.inApp) return null;

        const prefKey = PREF_MAP[type];
        if (!isAlwaysSend && prefKey && settings[prefKey] === false) return null;

        const notif = await Notification.createNotification({
            recipient,
            sender: sender || null,
            type,
            title,
            message,
            data: {
                url: link || null,
                actionRequired: ['partner_request', 'session_invitation'].includes(type),
                priority: ['session_reminder', 'security_alert', 'security_new_device_login', 'login_recorded'].includes(type) ? 'high' : 'medium',
                ...(entityId ? { entityId, entityType } : {}),
            },
            ...(metadata && { metadata }),
            ...(severity && { severity }),
            ...(entityType && { entityType }),
            ...(entityId && { entityId }),
            uniqueKey: uniqueKey || null,
        });

        if (io) {
            const payload = notif.toJSON();
            io.to(`user_${recipient}`).emit('notification_new', payload);

            const unreadCount = await Notification.getUnreadCount(recipient);
            io.to(`user_${recipient}`).emit('notification:unread_count', { count: unreadCount });
        }

        const pushSvc = getPushService();
        if (pushSvc) {
            try {
                await pushSvc.send(recipient, {
                    type,
                    title,
                    message,
                    severity: severity || 'info',
                    link: link || null,
                    metadata: metadata || {},
                });
            } catch (_error) {
                console.warn('Silent activity update fail:', _error.message);
            }
        }

        return notif;
    } catch (err) {
        // Handle unique constraint violation (idempotency)
        if (err.code === 11000) {
            return null;
        }
        console.error(`[NOTIF_CREATE_FAIL] type=${type} recipient=${recipient} msg=${err.message}`, {
            stack: err.stack,
            uniqueKey
        });
        return null;
    }
}

/**
 * Convenience wrappers
 */
const notifyPartnerRequest = (io, senderId, recipientId, senderName, requestId) => {
    console.log(`[NOTIF_TRIGGER] partner_request sender=${senderId} recipient=${recipientId}`);
    return notify(io, {
        recipient: recipientId,
        sender: senderId,
        type: 'partner_request',
        title: '🤝 New Partner Request',
        message: `${senderName} sent you a study partner request`,
        link: '/dashboard?tab=partners&section=requests',
        entityId: requestId,
        entityType: 'PartnerRequest',
        uniqueKey: `partner_req:${requestId}`
    });
};

const notifyPartnerAccepted = (io, senderId, recipientId, senderName, chatId) => {
    console.log(`[NOTIF_TRIGGER] partner_accepted sender=${senderId} recipient=${recipientId}`);
    return notify(io, {
        recipient: recipientId,
        sender: senderId,
        type: 'partner_accepted',
        title: '✅ Partner Request Accepted',
        message: `${senderName} accepted your partner request!`,
        link: chatId ? `/dashboard?tab=messages&chatId=${chatId}` : '/dashboard?tab=messages',
        entityId: chatId,
        entityType: 'Conversation',
        uniqueKey: `partner_accepted:${senderId}:${recipientId}`
    });
};

const notifyMessage = (io, senderId, recipientId, senderName, preview, conversationId) => {
    console.log(`[NOTIF_TRIGGER] message_received sender=${senderId} recipient=${recipientId}`);
    return notify(io, {
        recipient: recipientId,
        sender: senderId,
        type: 'message_received',
        title: '💬 New Message',
        message: `${senderName}: "${preview.slice(0, 80)}"`,
        link: '/dashboard',
        entityId: conversationId,
        entityType: 'conversation',
    });
};

/**
 * Triggered when a room invite is sent in a direct chat (Call-like)
 */
const notifyRoomCall = (io, actor, recipientId, { roomId, conversationId: _conversationId }) => {
    console.log(`[NOTIF_TRIGGER] room_call actor=${actor._id} recipient=${recipientId}`);
    const nickname = actor.nickname || actor.username;
    return notify(io, {
        recipient: recipientId,
        sender: actor._id,
        type: 'room_call',
        title: '📞 Incoming Room Call',
        message: `${nickname} is calling you to a room. Join now!`,
        link: `/meeting/${roomId}`,
        entityId: roomId,
        entityType: 'Meeting',
        severity: 'high'
    });
};

/**
 * Triggered when someone joins a room in a group chat
 */
const notifyRoomGroupJoin = (io, actor, recipientIds, { roomId, conversationId: _conversationId, groupName }) => {
    console.log(`[NOTIF_TRIGGER] room_group_join actor=${actor._id} count=${recipientIds.length}`);
    const nickname = actor.nickname || actor.username;
    
    const promises = recipientIds.map(recipientId => notify(io, {
        recipient: recipientId,
        sender: actor._id,
        type: 'room_joined',
        title: '👥 Room Activity',
        message: `${nickname} joined a room in "${groupName}"`,
        link: `/meeting/${roomId}`,
        entityId: roomId,
        entityType: 'Meeting'
    }));
    
    return Promise.all(promises);
};

const notifySessionInvitation = (io, senderId, recipientId, senderName, sessionTitle, sessionId) =>
    notify(io, {
        recipient: recipientId,
        sender: senderId,
        type: 'session_invitation',
        title: '📅 Session Invitation',
        message: `${senderName} invited you to "${sessionTitle}"`,
        link: `/sessions/${sessionId}`,
        entityId: sessionId,
        entityType: 'session',
    });

const notifySessionReminder = (io, recipientId, sessionTitle, sessionId, minutesBefore) =>
    notify(io, {
        recipient: recipientId,
        type: 'session_reminder',
        title: '⏰ Session Starting Soon',
        message: `"${sessionTitle}" starts in ${minutesBefore} minutes`,
        link: `/sessions/${sessionId}`,
        entityId: sessionId,
        entityType: 'session',
        uniqueKey: `session_reminder:${sessionId}:${recipientId}:${minutesBefore || 'fixed'}`
    });

const notifySessionStarted = (io, recipientId, sessionTitle, sessionId) => {
    console.log(`[NOTIF_TRIGGER] session_started recipient=${recipientId} session=${sessionId}`);
    return notify(io, {
        recipient: recipientId,
        type: 'session_started',
        title: '🎬 Session Started',
        message: `"${sessionTitle}" has started! Join now.`,
        link: `/sessions/${sessionId}`,
        entityId: sessionId,
        entityType: 'session',
        uniqueKey: `session_started:${sessionId}:${recipientId}`
    });
};

const notifyNoteLiked = (io, senderId, recipientId, senderName, noteId) => {
    console.log(`[NOTIF_TRIGGER] note_liked sender=${senderId} note=${noteId}`);
    return notify(io, {
        recipient: recipientId,
        sender: senderId,
        type: 'note_liked',
        title: '❤️ Someone liked your note',
        message: `${senderName} liked your note`,
        link: '/dashboard',
        entityId: noteId,
        entityType: 'note',
        uniqueKey: `note_liked:${senderId}:${noteId}`
    });
};

const notifyNoteCommented = (io, senderId, recipientId, senderName, noteId, commentPreview) =>
    notify(io, {
        recipient: recipientId,
        sender: senderId,
        type: 'note_commented',
        title: '💬 New comment on your note',
        message: `${senderName}: "${commentPreview.slice(0, 80)}"`,
        link: '/dashboard',
        entityId: noteId,
        entityType: 'note',
    });

const notifyStreakMilestone = (io, recipientId, streakDays) =>
    notify(io, {
        recipient: recipientId,
        type: 'streak_milestone',
        title: '🔥 Streak Milestone!',
        message: `Amazing! You've reached a ${streakDays}-day study streak!`,
        link: '/dashboard',
    });

const notifyActivityStreak = (io, recipientId, { streakDays, qualifiedMinutes: _qualifiedMinutes, date, timezone: _timezone }) => {
    console.log(`[NOTIF_TRIGGER] activity_streak recipient=${recipientId} days=${streakDays}`);
    return notify(io, {
        recipient: recipientId,
        type: 'activity_streak',
        title: 'Streak updated',
        message: `You reached a ${streakDays}-day study streak!`,
        severity: 'info',
        metadata: { streakDays, qualifiedMinutes: _qualifiedMinutes, date, timezone: _timezone },
        link: '/dashboard',
        uniqueKey: `activity_streak:${recipientId}:${date || new Date().toISOString().split('T')[0]}`
    });
};

const notifyGoalAchieved = (io, recipientId, goalDescription) =>
    notify(io, {
        recipient: recipientId,
        type: 'goal_achieved',
        title: '🏆 Goal Achieved!',
        message: goalDescription,
        link: '/dashboard',
    });

const notifySecurityAlert = (io, recipientId, message) =>
    notify(io, {
        recipient: recipientId,
        type: 'security_alert',
        title: '🔒 Security Alert',
        message,
        link: '/settings',
        severity: 'warning',
    });

/**
 * New-device login notification with full session metadata.
 * @param {import('socket.io').Server} io
 * @param {string} recipientId
 * @param {Object} session - LoginSession document
 */
const notifyNewDeviceLogin = (io, recipientId, session) => {
    const loc = session.location || {};
    const dev = session.device || {};
    const locationLabel = [loc.city, loc.country].filter(Boolean).join(', ') || 'Unknown location';
    const deviceLabel = dev.deviceName || 'Unknown Device';
    const ip = session.ipAddress || 'Unknown';
    const metadata = {
        deviceLabel,
        ip,
        locationLabel,
        timezone: loc.timezone || 'UTC',
        browser: dev.browser || 'Unknown',
        os: dev.os || 'Unknown',
        deviceType: dev.deviceType || 'unknown',
        timeLocalISO: new Date().toISOString()
    };

    return notify(io, {
        recipient: recipientId,
        type: 'security_new_device_login',
        title: '🔒 New device signed in',
        message: 'A new device signed in to your account.',
        link: '/settings?tab=privacy',
        severity: 'warning',
        entityType: 'login_session',
        entityId: session._id,
        metadata: {
            ...metadata,
            locationNote: 'Location may not be exact'
        },
    });
};

/**
 * Log login event with rich metadata for user audit.
 * Matches requested "🛡️ Account signed in" style.
 */
const notifyLoginRecorded = (io, recipientId, session) => {
    const loc = session.location || {};
    const dev = session.device || {};
    const deviceLabel = dev.deviceName || 'Unknown Device';
    const ip = session.ipAddress || 'Unknown';

    console.log(`[NOTIF_TRIGGER] login_recorded recipient=${recipientId} session=${session._id}`);

    return notify(io, {
        recipient: recipientId,
        type: 'login_recorded',
        title: '🔒 Account signed in',
        message: 'A device signed in to your account.',
        link: '/settings?tab=privacy', 
        severity: 'info',
        entityType: 'login_session',
        entityId: session._id,
        // Removed uniqueKey to allow notification on every login
        metadata: {
            deviceLabel,
            ip,
            locationLabel: [loc.city, loc.country].filter(Boolean).join(', ') || 'Unknown location',
            timezone: loc.timezone || 'UTC',
            browser: dev.browser || 'Unknown',
            os: dev.os || 'Unknown',
            deviceType: dev.deviceType || 'unknown',
            timeLocalISO: new Date().toISOString(),
            locationNote: 'Location may not be exact'
        },
    });
};

const notifyRoomJoin = (io, senderId, recipientId, senderName, roomId, conversationId) =>
    notify(io, {
        recipient: recipientId,
        sender: senderId,
        type: 'room_join',
        title: '📹 Meeting Started',
        message: `${senderName} joined the meeting room`,
        link: `/meeting/${roomId}`,
        entityId: roomId,
        entityType: 'meeting',
        metadata: { roomId, conversationId }
    });

const INACTIVITY_TEMPLATES = [
    { title: "It's been a while 👋", message: "It’s been a while 👋 Share one study note today — someone will thank you." },
    { title: "Quick win 📈", message: "Quick win: upload a note from your last class and boost your streak." },
    { title: "Study buddy reminder 🤝", message: "Your partners might be studying now. Drop a helpful tip or note 💡" },
    { title: "3 minutes to study ⏰", message: "3 minutes: write one key takeaway from a subject you’re taking." },
    { title: "Keep momentum 🔥", message: "Come back with a goal: study 30 min and keep the momentum going." },
    { title: "Fresh start? 💡", message: "New week, fresh start. Share a summary note and help others." },
    { title: "One note = One win 📚", message: "One note = one revision session. Post something small today." },
    { title: "Restart strong 🚀", message: "You’ve been away. Want to restart strong? Create a short session." }
];

/**
 * Sends a nudge if user has been inactive for > 3 days.
 * Dedupe key: inactive_nudge:${userId}:${lastSeenISO}
 */
const maybeSendInactivityNudge = async (io, user) => {
    if (!user?._id || !user.lastSeen) return;

    const lastSeen = new Date(user.lastSeen);
    const now = new Date();
    const diffDays = Math.abs(now - lastSeen) / (1000 * 60 * 60 * 24);

    if (diffDays < 3) return;

    // Stable ISO for dedupe
    const lastSeenISO = lastSeen.toISOString();
    const uniqueKey = `inactive_nudge:${user._id}:${lastSeenISO}`;

    const pick = INACTIVITY_TEMPLATES[Math.floor(Math.random() * INACTIVITY_TEMPLATES.templates?.length || INACTIVITY_TEMPLATES.length)];

    return notify(io, {
        recipient: user._id,
        type: 'system_announcement',
        title: pick.title,
        message: pick.message,
        link: '/dashboard',
        uniqueKey
    });
};

module.exports = {
    notify,
    notifyPartnerRequest,
    notifyPartnerAccepted,
    notifyMessage,
    notifySessionInvitation,
    notifySessionReminder,
    notifyNoteLiked,
    notifyNoteCommented,
    notifyStreakMilestone,
    notifySecurityAlert,
    notifyNewDeviceLogin,
    notifyLoginRecorded,
    notifyRoomJoin,
    notifyRoomCall,
    notifyRoomGroupJoin,
    notifySessionStarted,
    notifyActivityStreak,
    notifyGoalAchieved,
    maybeSendInactivityNudge,
    DEFAULT_SETTINGS,
    PREF_MAP,
};
