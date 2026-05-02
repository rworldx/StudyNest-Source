const UAParser = require('ua-parser-js');
const axios = require('axios');
const LoginSession = require('../models/LoginSession');
const { logger } = require('../config/logger');

const transientFlags = new Map();

class LoginActivityService {
    /**
     * Anti-spam helper: set a flag that expires after X seconds.
     * Returns true if it was first set, false if it already exists.
     */
    async setFlagIfMissing(key, ttlSeconds) {
        if (transientFlags.has(key)) return false;
        
        transientFlags.set(key, true);
        setTimeout(() => transientFlags.delete(key), ttlSeconds * 1000);
        return true;
    }

    /**
     * Extract real client IP including proxy headers
     */
    getClientIP(req) {
        const forwarded = req.headers['x-forwarded-for'];
        if (forwarded) {
            return forwarded.split(',')[0].trim();
        }
        return req.ip || req.connection.remoteAddress;
    }

    /**
     * Parse the User-Agent string to get device info with premium, human-readable naming
     * e.g. "Mac Chrome — Web Browser" instead of "macOS PC • Chrome"
     */
    parseUserAgent(uaString) {
        const parser = new UAParser(uaString);
        const result = parser.getResult();

        const browserName = result.browser.name || 'Unknown Browser';
        const osName = result.os.name || 'Unknown OS';
        const deviceType = result.device.type || 'desktop';

        // Helper to format OS names cleanly
        const cleanOsName = (() => {
            if (osName.includes('Mac')) return 'Mac';
            if (osName.includes('Windows')) return 'Windows PC';
            if (osName.includes('iOS')) return 'iPhone';
            if (osName.includes('Android')) return 'Android Phone';
            if (osName.includes('Linux')) return 'Linux PC';
            return osName;
        })();

        // Helper to determine the descriptive layout
        const layoutType = (() => {
            if (deviceType === 'desktop') return 'Web Browser';
            if (deviceType === 'mobile') return 'Mobile Device';
            if (deviceType === 'tablet') return 'Tablet';
            return 'Device';
        })();

        // Netflix-style Premium Naming
        // Examples: 
        // "Mac Chrome — Web Browser"
        // "Windows PC Chrome — Web Browser"
        // "iPhone Safari — Mobile Device"
        let deviceName = `${cleanOsName} ${browserName} — ${layoutType}`;

        // Sometimes browser is unknown, fallback gracefully
        if (browserName === 'Unknown Browser') {
            deviceName = `${cleanOsName} — ${layoutType}`;
        }

        return {
            browser: browserName,
            os: osName,
            deviceType: deviceType,
            deviceName: deviceName,
            fullBrowser: `${browserName} ${result.browser.version || ''}`.trim()
        };
    }

    /**
     * Fetch approximate location from IP Address
     */
    async getGeolocation(ip) {
        // Skip for local IPs
        if (!ip || ip === '::1' || ip === '127.0.0.1' || ip === '::ffff:127.0.0.1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
            return {
                country: 'Local',
                city: 'Development',
                region: 'Internal',
                timezone: 'UTC',
                latitude: 0,
                longitude: 0
            };
        }

        try {
            // Using ipapi.co (free tier)
            const response = await axios.get(`https://ipapi.co/${ip}/json/`, { timeout: 3000 });
            const data = response.data;

            if (data.error) {
                throw new Error(data.reason || 'Unknown geolocation error');
            }

            return {
                country: data.country_name || 'Unknown',
                city: data.city || 'Unknown',
                region: data.region || 'Unknown',
                timezone: data.timezone || 'UTC',
                latitude: data.latitude || 0,
                longitude: data.longitude || 0
            };
        } catch (error) {
            console.warn(`⚠️ Geolocation failed for IP ${ip}:`, error.message);
            return {
                country: 'Unknown',
                city: 'Unknown',
                region: 'Unknown',
                timezone: 'UTC',
                latitude: 0,
                longitude: 0
            };
        }
    }

    /**
     * Record a login session asynchronously so it doesn't block the fast login route.
     * Returns a deferred session object structure instantly.
     */
    async recordSession(userId, ip, userAgent, deviceId, io) {
        try {
            const deviceInfo = this.parseUserAgent(userAgent);
            const normalizedDeviceId = deviceId || 'unknown-device-id';

            const deferredSessionId = new (require('mongoose').Types.ObjectId)();

            const deviceObj = {
                deviceType: deviceInfo.deviceType || 'Unknown',
                os: deviceInfo.os || 'Unknown',
                browser: deviceInfo.browser || 'Unknown',
                deviceName: deviceInfo.deviceName || 'Unknown Device'
            };

            // Create login notification SYNCHRONOUSLY so it exists in DB
            // before the auth response reaches the frontend.
            if (io) {
                try {
                    const { notifyLoginRecorded } = require('./notificationService');
                    await notifyLoginRecorded(io, userId, {
                        _id: deferredSessionId,
                        device: deviceObj,
                        ipAddress: ip,
                        location: {},
                    });
                } catch (err) {
                    logger.error('Failed to create login notification:', err.message);
                }
            }

            // Fire-and-forget: session DB writes + geolocation in background
            setImmediate(() => {
                this._backgroundSessionRecord(
                    deferredSessionId,
                    userId,
                    ip,
                    userAgent,
                    normalizedDeviceId,
                    deviceObj,
                    deviceInfo,
                    io
                ).catch(err => logger.error('Background session recording failed:', err.message));
            });

            return {
                session: { _id: deferredSessionId },
                isNewDevice: false
            };
        } catch (error) {
            console.error('❌ Failed to construct deferred login session:', error.message);
            return { session: null, isNewDevice: false };
        }
    }

    /**
     * Background pipeline: Records session, fetches GeoIP, and fires emails.
     */
    async _backgroundSessionRecord(deferredId, userId, ip, userAgent, deviceId, deviceObj, deviceInfo, io) {
        // 1. Invalidate old sessions and update user lastLogin
        const User = require('../models/User');
        await Promise.all([
            LoginSession.updateMany(
                { userId, isCurrent: true },
                { isCurrent: false }
            ),
            User.findByIdAndUpdate(userId, { lastLogin: new Date() })
        ]);

        // 2. Check for existing device
        let session = await LoginSession.findOne({ userId, deviceId });
        const isNewDevice = !session;
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        const placeholderLocation = { country: '', city: '', region: '', latitude: 0, longitude: 0 };

        // 3. Upsert session state
        if (session) {
            // Overwrite the original ID with the pre-generated JWT one to maintain lock step
            await LoginSession.findByIdAndDelete(session._id);
            session = await LoginSession.create({
                _id: deferredId,
                userId,
                deviceId,
                ipAddress: ip,
                userAgent,
                location: session.location || placeholderLocation,
                device: deviceObj,
                isTrusted: session.isTrusted || false,
                isCurrent: true,
                expiresAt
            });
        } else {
            session = await LoginSession.create({
                _id: deferredId,
                userId,
                deviceId,
                ipAddress: ip,
                userAgent,
                location: placeholderLocation,
                device: deviceObj,
                isTrusted: false,
                isCurrent: true,
                expiresAt
            });
        }

        // 4. Continue onto Geolocation & Email Pipeline (new-device alert fires here)
        await this._enrichSessionBackground(deferredId, userId, ip, deviceInfo, isNewDevice, io, session);
    }

    /**
     * Background: fetch geolocation and send security email for new devices.
     */
    async _enrichSessionBackground(sessionId, userId, ip, deviceInfo, isNewDevice, io, session) {
        const locationInfo = await this.getGeolocation(ip);
        await LoginSession.findByIdAndUpdate(sessionId, { location: locationInfo });

        if (isNewDevice) {
            const User = require('../models/User');
            const emailService = require('./emailService');
            const user = await User.findById(userId);
            if (user && user.email) {
                emailService.sendSecurityAlert(user.email, {
                    type: 'new-device',
                    username: user.username,
                    device: deviceInfo.deviceName,
                    browser: deviceInfo.fullBrowser,
                    location: `${locationInfo.city}, ${locationInfo.country}`,
                    ip: ip
                }).catch(err => logger.error('Failed to send security alert:', err));
            }
        }

        if (io && session && isNewDevice) {
            try {
                const { notifyNewDeviceLogin } = require('./notificationService');
                session.location = locationInfo;
                await notifyNewDeviceLogin(io, userId, session);
            } catch (err) {
                logger.error('Failed to send new-device notification:', err.message);
            }
        }
    }

    /**
     * Update last active timestamp with 15-minute throttling
     */
    async updateActivity(sessionId) {
        try {
            const session = await LoginSession.findById(sessionId);
            if (!session || !session.isActive) return;

            const now = new Date();
            const lastUpdate = new Date(session.lastActiveAt);

            // 15-minute cooldown (15 * 60 * 1000 ms)
            if (now.getTime() - lastUpdate.getTime() > 15 * 60 * 1000) {
                session.lastActiveAt = now;
                await session.save();
            }
        } catch (_error) {
            // Silent fail for activity updates
        }
    }
}

module.exports = new LoginActivityService();
