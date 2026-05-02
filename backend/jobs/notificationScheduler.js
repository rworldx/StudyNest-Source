'use strict';

const cron = require('node-cron');
const Session = require('../models/Session');
const User = require('../models/User');
const { notifySessionReminder, notifySessionStarted, notify } = require('../services/notificationService');
const { checkMissedDay, DAILY_GOAL_MINUTES: _DAILY_GOAL_MINUTES } = require('../services/streakService');

/**
 * Helper: get all active participant user IDs from a session (excluding creator optionally)
 */
function getParticipantIds(session, excludeCreatorId) {
    const ids = [];
    if (!session.participants) return ids;
    for (const p of session.participants) {
        const isObj = p && typeof p === 'object' && !Array.isArray(p);
        const pUserId = isObj && p.user ? String(p.user) : String(p);
        if (isObj && p.leftAt) continue;
        if (excludeCreatorId && pUserId === excludeCreatorId) continue;
        ids.push(pUserId);
    }
    return ids;
}

/**
 * Session Notification Scheduler
 * Runs every minute to find sessions starting soon or starting now.
 *
 * Notification schedule for every session:
 *   T-60min  — All participants + host reminded (1 hour before)
 *   T-30min  — All participants + host reminded (30 minutes before)
 *   T-15min  — Host gets special "prepare your session" reminder
 *   T-0      — All participants notified that session has started
 */
function setupSessionNotifications(io, redis) {
    if (global.__sessionSchedulerStarted) {
        console.warn('[sessionScheduler] Scheduler already running, skipping re-registration.');
        return;
    }
    global.__sessionSchedulerStarted = true;

    if (!redis) {
        console.warn('[sessionScheduler] Redis not available, running without distributed lock (dangerous in multi-instance)');
    }

    // Run every minute
    cron.schedule('* * * * *', async () => {
        const lockKey = 'lock:scheduler:session_notifications';
        const lockTTL = 90;

        try {
            // Acquire distributed lock
            if (redis) {
                const acquired = await redis.set(lockKey, 'locked', { nx: true, ex: lockTTL });
                if (!acquired) return;
            }

            const now = new Date();
            console.log(`[sessionScheduler] Running tick at ${now.toISOString()}`);

            // ─── PART 1: 1-hour reminder (T-60m) ───
            // Window: [now + 59m, now + 61m]
            const hour1Start = new Date(now.getTime() + 59 * 60000);
            const hour1End = new Date(now.getTime() + 61 * 60000);

            const sessionsFor1Hour = await Session.find({
                scheduledFor: { $gte: hour1Start, $lte: hour1End },
                isCompleted: false,
                isDeleted: false,
                isCancelled: { $ne: true }
            }).lean();

            for (const session of sessionsFor1Hour) {
                const creatorId = String(session.creator);
                // Notify host
                await notifySessionReminder(io, creatorId, session.title, session._id, 60);
                // Notify all participants
                const pIds = getParticipantIds(session, creatorId);
                for (const pid of pIds) {
                    await notifySessionReminder(io, pid, session.title, session._id, 60);
                }
            }

            // ─── PART 2: 30-minute reminder (T-30m) ───
            // Window: [now + 29m, now + 31m]
            const min30Start = new Date(now.getTime() + 29 * 60000);
            const min30End = new Date(now.getTime() + 31 * 60000);

            const sessionsFor30Min = await Session.find({
                scheduledFor: { $gte: min30Start, $lte: min30End },
                isCompleted: false,
                isDeleted: false,
                isCancelled: { $ne: true }
            }).lean();

            for (const session of sessionsFor30Min) {
                const creatorId = String(session.creator);
                await notifySessionReminder(io, creatorId, session.title, session._id, 30);
                const pIds = getParticipantIds(session, creatorId);
                for (const pid of pIds) {
                    await notifySessionReminder(io, pid, session.title, session._id, 30);
                }
            }

            // ─── PART 3: Host 15-minute reminder (T-15m) ───
            // Window: [now + 14m, now + 16m]
            const hostWindowStart = new Date(now.getTime() + 14 * 60000);
            const hostWindowEnd = new Date(now.getTime() + 16 * 60000);

            const sessionsForHost = await Session.find({
                scheduledFor: { $gte: hostWindowStart, $lte: hostWindowEnd },
                isCompleted: false,
                isDeleted: false,
                isCancelled: { $ne: true }
            }).lean();

            for (const session of sessionsForHost) {
                await notifySessionReminder(io, session.creator, session.title, session._id, 15);
            }

            // ─── PART 4: Session start alerts (T-0) ───
            // Window: [now - 1m, now + 1m]
            const startWindowStart = new Date(now.getTime() - 1 * 60000);
            const startWindowEnd = new Date(now.getTime() + 1 * 60000);

            const sessionsToStart = await Session.find({
                scheduledFor: { $gte: startWindowStart, $lte: startWindowEnd },
                isCompleted: false,
                isDeleted: false,
                isCancelled: { $ne: true }
            }).lean();

            for (const session of sessionsToStart) {
                const creatorId = String(session.creator);
                // Notify host
                await notifySessionStarted(io, creatorId, session.title, session._id);
                // Notify all participants
                const pIds = getParticipantIds(session, creatorId);
                for (const pid of pIds) {
                    await notifySessionStarted(io, pid, session.title, session._id);
                }
            }

            const totalProcessed = sessionsFor1Hour.length + sessionsFor30Min.length + sessionsForHost.length + sessionsToStart.length;
            if (totalProcessed > 0) {
                console.log(`[sessionScheduler] Processed: ${sessionsFor1Hour.length} 1hr, ${sessionsFor30Min.length} 30min, ${sessionsForHost.length} host-15min, ${sessionsToStart.length} start alerts.`);
            }

            // ─── PART 5: Streak Expiry Warnings & Resets ───
            const allActiveStreaks = await User.find({
                'stats.currentStreak': { $gt: 0 },
                'stats.streakExpiresAt': { $exists: true, $ne: null },
                isActive: true,
                isDeleted: false
            }).select('_id stats');

            let warningCount = 0;
            let resetCount = 0;
            const nowTime = now.getTime();

            for (const user of allActiveStreaks) {
                const expiryAt = new Date(user.stats.streakExpiresAt).getTime();

                if (nowTime >= expiryAt) {
                    try {
                        await checkMissedDay(user._id, io);
                        resetCount++;
                        continue;
                    } catch (err) {
                        console.error(`[sessionScheduler] failed streak reset for user ${user._id}:`, err.message);
                    }
                }

                const warningAt = expiryAt - 60 * 60 * 1000;
                if (nowTime >= warningAt) {
                    try {
                        const uniqueKey = `streak_expiry_warning:${user._id}:${expiryAt}`;
                        await notify(io, {
                            recipient: user._id,
                            type: 'streak_expiry_warning',
                            title: 'Streak Expiring Soon',
                            message: `Your streak will reset in 1 hour if you do not study.`,
                            severity: 'warning',
                            link: '/dashboard',
                            uniqueKey
                        });
                        warningCount++;
                    } catch (err) {
                        console.error(`[sessionScheduler] failed expiry warning for user ${user._id}:`, err.message);
                    }
                }
            }

            if (warningCount > 0 || resetCount > 0) {
                console.log(`[sessionScheduler] Processed ${warningCount} warnings and ${resetCount} streak resets.`);
            }

        } catch (err) {
            console.error('[sessionScheduler] Error in cron tick:', err.message);
        }
    });

    console.log('Session Notification Scheduler initialized (1m interval) — reminders at T-60m, T-30m, T-15m(host), T-0');
}

module.exports = setupSessionNotifications;
