'use strict';

/**
 * Push Notification Service (adapter pattern)
 *
 * Currently uses a mock/console provider.
 * Replace the provider with FCM (Firebase Cloud Messaging) or APNs when ready.
 */

const PushToken = require('../models/PushToken');

// ─── Provider interface ──────────────────────────────────────────────────────
// Swap this for a real provider (FCM, APNs, Expo, etc.)
const mockProvider = {
    async sendToDevice(token, payload) {
        console.log(`[pushService:mock] Would push to ${token.platform}/${token.token.slice(0, 12)}…`, {
            title: payload.title,
            type: payload.type,
            severity: payload.severity,
        });
        return { success: true, mock: true };
    }
};

let provider = mockProvider;

function setProvider(p) {
    provider = p;
}

/**
 * Register a push token for a user.
 */
async function registerToken(userId, platform, token, deviceId) {
    return PushToken.findOneAndUpdate(
        { token },
        {
            userId,
            platform,
            token,
            deviceId: deviceId || null,
            lastSeenAt: new Date(),
            revokedAt: null,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
}

/**
 * Unregister (revoke) a push token.
 */
async function unregisterToken(userId, token) {
    return PushToken.findOneAndUpdate(
        { userId, token },
        { revokedAt: new Date() }
    );
}

/**
 * Send a push notification to all active tokens of a user.
 * @param {string} userId
 * @param {Object} payload - { type, title, message, severity, link, metadata }
 */
async function send(userId, payload) {
    try {
        const tokens = await PushToken.find({
            userId,
            revokedAt: null,
        }).lean();

        if (!tokens.length) return;

        const results = await Promise.allSettled(
            tokens.map(tok => provider.sendToDevice(tok, payload))
        );

        return results;
    } catch (err) {
        console.error('[pushService] send failed:', err.message);
    }
}

module.exports = {
    registerToken,
    unregisterToken,
    send,
    setProvider,
};
