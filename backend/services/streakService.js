'use strict';

/**
 * StudyNest Strict 24h Streak Service
 *
 * Rules:
 * 1. User must study 30 minutes to earn +1 streak.
 * 2. Those 30 minutes do NOT have to be continuous, but they MUST accumulate
 *    within a single rolling 24-hour qualification window. Minutes from
 *    earlier than 24h ago are dropped — they cannot combine with today's
 *    study time to qualify.
 * 3. Once earned, a 24h "protected" deadline (`streakExpiresAt`) is set:
 *    - Locked: no additional streak increments during this window.
 *    - Lifetime totals (hours/minutes) still update.
 * 4. After the protected 24h: if 30 minutes weren't hit again within the
 *    next qualification window, the streak resets to 0.
 *
 * Window state stored on `user.stats`:
 *   - currentWindowStartAt   — when the active qualification window opened
 *   - currentCycleMinutes    — minutes accumulated inside that window
 *   - streakExpiresAt        — protected-window deadline after qualifying
 *   - currentStreak          — current streak count
 */

const User = require('../models/User');
const WeeklyActivity = require('../models/WeeklyActivity');
const { notify } = require('./notificationService');

const DAILY_GOAL_MINUTES = 30;
const MAX_MINUTES_PER_CALL = 60;
const MAX_DAILY_MINUTES = 480;
const QUALIFICATION_WINDOW_MS = 24 * 60 * 60 * 1000;

const STREAK_MILESTONES = [3, 5, 10, 25, 50, 100];

function dayIndex(date) {
    return (date.getDay() + 6) % 7;
}

/**
 * Reset user's streak stats to zero and notify
 */
async function resetStreak(user, io = null) {
    if (!user.stats) user.stats = {};
    const oldStreak = user.stats.currentStreak || 0;
    const expiresAt = user.stats.streakExpiresAt;

    user.stats.currentStreak = 0;
    user.stats.currentCycleMinutes = 0;
    user.stats.currentWindowStartAt = null;
    user.stats.lastQualifiedAt = null;
    user.stats.streakExpiresAt = null;
    await user.save();

    if (oldStreak > 0) {
        // Send streak_lost notification
        await notify(io, {
            recipient: user._id,
            type: 'streak_lost',
            title: '⚠️ Streak lost',
            message: `Your study streak has been reset because you missed the 24-hour deadline.`,
            severity: 'warning',
            link: '/dashboard',
            uniqueKey: `streak_lost:${user._id}:${expiresAt ? new Date(expiresAt).getTime() : 'reset'}`
        });
    }
    return true;
}

/**
 * Check if the streak has expired and reset it if so.
 *
 * Two independent expirations are checked here:
 *   1. Protected-window expiry (`streakExpiresAt`) — user qualified previously
 *      and the 24h follow-up window passed without re-qualifying → streak resets.
 *   2. Qualification-window expiry (`currentWindowStartAt`) — user accumulated
 *      some minutes toward the next +1 but failed to reach 30 within 24h →
 *      stale cycle progress is dropped (without touching the streak count itself).
 */
async function checkMissedDay(userId, io = null) {
    const user = await User.findById(userId);
    if (!user || !user.stats) return { wasReset: false };

    const now = new Date();

    // 1. Protected-window expiry → streak reset
    if (user.stats.streakExpiresAt && now >= new Date(user.stats.streakExpiresAt)) {
        const wasAlive = user.stats.currentStreak > 0;
        await resetStreak(user, io);
        return { wasReset: wasAlive, currentStreak: 0 };
    }

    // 2. Qualification-window expiry → drop stale cycle minutes only
    if (user.stats.currentWindowStartAt) {
        const ageMs = now.getTime() - new Date(user.stats.currentWindowStartAt).getTime();
        if (ageMs >= QUALIFICATION_WINDOW_MS) {
            user.stats.currentCycleMinutes = 0;
            user.stats.currentWindowStartAt = null;
            await user.save();
        }
    }

    return { wasReset: false, currentStreak: user.stats.currentStreak || 0 };
}

/**
 * Core function to add study minutes and manage streak transitions.
 */
async function addStudyMinutes(userId, rawMinutes, _tz = 'UTC', source = 'app', io = null) {
    const now = new Date();
    const minutesToAdd = Math.max(0, Math.floor(Number(rawMinutes) || 0));
    const cappedMinutes = Math.min(minutesToAdd, MAX_MINUTES_PER_CALL);

    // 1. Initial expiry check
    await checkMissedDay(userId, io);

    const user = await User.findById(userId);
    if (!user) throw new Error('User not found');

    if (!user.stats) user.stats = {};

    // Update lifetime totals (always)
    const prevTotalMins = (user.stats.totalStudyMinutes || 0);
    const totalMinutesAccumulated = prevTotalMins + cappedMinutes;
    user.stats.totalStudyHours = (user.stats.totalStudyHours || 0) + Math.floor(totalMinutesAccumulated / 60);
    user.stats.totalStudyMinutes = totalMinutesAccumulated % 60;

    // Update weekly activity for charts
    const activity = await WeeklyActivity.getCurrentWeekActivity(userId);
    const idx = dayIndex(now);
    activity.dailyStudyMinutes[idx] = (activity.dailyStudyMinutes[idx] || 0) + cappedMinutes;
    await activity.save();

    let streakUpdated = false;
    let milestoneReached = null;

    // 2. Evaluate Streak State
    const expiresAt = user.stats.streakExpiresAt ? new Date(user.stats.streakExpiresAt) : null;

    // Case A: Protected Window (Safe but locked)
    if (expiresAt && now < expiresAt) {
        // Just record study time in lifetime totals (already done above),
        // but do NOT accumulate toward next +1 yet.
    }
    // Case B: Qualification Window — accumulate toward the next +1
    else {
        // Drop stale progress: if the window opened more than 24h ago and the
        // user never reached 30 minutes inside it, those minutes do NOT carry
        // into a new attempt. The 30 minutes must accumulate within ONE 24h
        // rolling window.
        const windowStart = user.stats.currentWindowStartAt
            ? new Date(user.stats.currentWindowStartAt)
            : null;
        const windowExpired =
            windowStart && (now.getTime() - windowStart.getTime() >= QUALIFICATION_WINDOW_MS);

        if (!windowStart || windowExpired) {
            // Open a fresh qualification window starting now
            user.stats.currentWindowStartAt = now;
            user.stats.currentCycleMinutes = 0;
        }

        user.stats.currentCycleMinutes = (user.stats.currentCycleMinutes || 0) + cappedMinutes;

        if (user.stats.currentCycleMinutes >= DAILY_GOAL_MINUTES) {
            user.stats.currentStreak = (user.stats.currentStreak || 0) + 1;
            user.stats.longestStreak = Math.max(user.stats.longestStreak || 0, user.stats.currentStreak);
            user.stats.totalStudyDays = (user.stats.totalStudyDays || 0) + 1;
            user.stats.lastQualifiedAt = now;
            user.stats.streakExpiresAt = new Date(now.getTime() + QUALIFICATION_WINDOW_MS);
            user.stats.currentCycleMinutes = 0;
            user.stats.currentWindowStartAt = null;
            streakUpdated = true;

            // Check Milestones
            if (STREAK_MILESTONES.includes(user.stats.currentStreak)) {
                milestoneReached = user.stats.currentStreak;
            }
        }
    }

    await user.save();

    // 3. Notifications
    if (streakUpdated) {
        await sendStreakNotifications(io, user, milestoneReached);
    }

    return {
        currentStreak: user.stats.currentStreak || 0,
        longestStreak: user.stats.longestStreak || 0,
        currentCycleMinutes: user.stats.currentCycleMinutes || 0,
        streakExpiresAt: user.stats.streakExpiresAt,
        updatedToday: streakUpdated,
        milestoneReached,
        source
    };
}

/**
 * Handle multi-channel streak notifications
 */
async function sendStreakNotifications(io, user, milestoneReached) {
    // 1. Earned Notification
    await notify(io, {
        recipient: user._id,
        type: 'activity_streak',
        title: '🔥 Streak Increased!',
        message: `You completed your daily study goal. Your streak is now ${user.stats.currentStreak} days.`,
        link: '/dashboard',
        uniqueKey: `streak_earned:${user._id}:${user.stats.currentStreak}`
    });

    // 2. Milestone Notification
    if (milestoneReached) {
        await notify(io, {
            recipient: user._id,
            type: 'streak_milestone',
            title: '⭐ Streak Milestone!',
            message: `Amazing! You reached a ${milestoneReached}-day study streak.`,
            link: '/dashboard',
            uniqueKey: `streak_milestone:${user._id}:${milestoneReached}`
        });
    }
}

/**
 * Get current streak status for a user
 */
async function getTodayStudyMinutes(userId) {
    const user = await User.findById(userId).select('stats');
    return user ? (user.stats.currentCycleMinutes || 0) : 0;
}

module.exports = {
    addStudyMinutes,
    checkMissedDay,
    getTodayStudyMinutes,
    DAILY_GOAL_MINUTES,
    MAX_MINUTES_PER_CALL,
    MAX_DAILY_MINUTES
};
