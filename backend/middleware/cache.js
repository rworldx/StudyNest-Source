/**
 * CommonJS Bridge for Upstash Redis Caching
 * 
 * This file allows legacy CommonJS routes to use the Upstash Redis 
 * caching layer without breaking the server.
 */

const { Redis } = require('@upstash/redis');
const path = require('path');
if (process.env.NODE_ENV !== 'production') {
    require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
}

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

let redisClient = null;
if (url && token) {
    redisClient = new Redis({ url, token });
}

/**
 * Cache Utilities (CJS version)
 */
const getCache = async (key) => {
    if (!redisClient) return null;
    try {
        // Timeout after 2 seconds to prevent hanging
        const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Redis timeout')), 2000));
        const data = await Promise.race([
            redisClient.get(key),
            timeout
        ]);
        if (!data) return null;
        return typeof data === 'string' ? JSON.parse(data) : data;
    } catch (_error) {
        // Fail silently/open on cache error
        // console.error(`[Cache Error] getCache(${key}):`, error.message);
        return null;
    }
};

const setCache = async (key, value, ttlSeconds = 3600) => {
    if (!redisClient) return false;
    try {
        await redisClient.set(key, JSON.stringify(value), { ex: ttlSeconds });
        return true;
    } catch (error) {
        console.error(`[Cache Error] setCache(${key}):`, error.message);
        return false;
    }
};

/**
 * Middleware Factory
 */
const middleware = (keyGenerator, options = {}) => {
    const { ttl = 3600, condition = () => true } = options;

    return async (req, res, next) => {
        if (!redisClient || !condition(req)) return next();

        try {
            const cacheKey = typeof keyGenerator === 'function' ? await keyGenerator(req) : keyGenerator;
            if (!cacheKey) return next();

            const cachedData = await getCache(cacheKey);
            if (cachedData) {
                return res.status(200).json({
                    ...cachedData,
                    _cached: true,
                    _timestamp: new Date().toISOString()
                });
            }

            const originalJson = res.json;
            res.json = function (data) {
                if (res.statusCode === 200 && data && data.success !== false) {
                    setCache(cacheKey, data, ttl).catch(() => { });
                }
                return originalJson.call(this, data);
            };

            next();
        } catch (error) {
            console.error('[Cache Middleware Error]:', error.message);
            next();
        }
    };
};

const keys = {
    user: (userId, suffix = '') => suffix ? `user:${userId}:${suffix}` : `user:${userId}`,
    search: (type, query) => {
        const queryStr = JSON.stringify(query);
        const hash = Buffer.from(queryStr).toString('base64').substring(0, 16);
        return `search:${type}:${hash}`;
    }
};

// In-memory memoization for cache versions to prevent Redis stampedes (5s expiry)
const verMemo = new Map();

const cache = {
    userProfile: middleware((req) => keys.user(req.params.id || req.user?._id, 'profile'), { ttl: 1800 }),
    userStats: middleware((req) => keys.user(req.user?._id, 'stats'), { ttl: 600 }),
    userSearch: middleware((req) => keys.search('users', req.query), { ttl: 300 }),
    custom: (keyGenerator, options) => middleware(keyGenerator, options),
    // Helper for versioned list caching - supports dynamic params via function(req)
    versioned: (keyParams, options = {}) => {
        return middleware(async (req) => {
            const params = typeof keyParams === 'function' ? await keyParams(req) : keyParams;
            const { userId, type, filterKey } = params;
            if (!userId) return null;
            const version = await cacheManager.getCacheVersion(userId);
            return `${type}:v${version}:${String(userId)}:${filterKey || 'all'}`;
        }, options);
    }
};

const cacheManager = {
    getCacheVersion: async (userId) => {
        if (!redisClient || !userId) return 1;
        const uid = String(userId);
        
        // Anti-stampede memoization (5s)
        const now = Date.now();
        const hit = verMemo.get(uid);
        if (hit && hit.exp > now) return hit.ver;

        try {
            const raw = await getCache(`cachever:${uid}`);
            const ver = Number(raw);
            const clean = Number.isFinite(ver) && ver > 0 ? ver : 1;
            
            // Save to in-memory memo
            verMemo.set(uid, { ver: clean, exp: now + 5000 });
            
            return clean;
        } catch { return 1; }
    },

    invalidateUser: async (userId) => {
        if (!redisClient || !userId) return;
        const uid = String(userId);
        
        // Increment list version to invalidate all versioned lists instantly
        try {
            const currentVer = await cacheManager.getCacheVersion(uid);
            const nextVer = (Number(currentVer) || 1) + 1;
            const ok = await setCache(`cachever:${uid}`, nextVer, 7776000); // 90 days TTL
            
            // 🔥 Sync local memo only if Redis sync succeeds (prevents drift)
            if (ok) {
                verMemo.set(uid, { ver: nextVer, exp: Date.now() + 5000 });
            }
            
            console.log(`🌀 List version incremented for user: ${uid}`);
        } catch (err) {
            console.error('[Cache] Version increment failed:', err.message);
        }

        const keysToDel = [
            // partners variants
            `partners:list:${uid}`,
            `partners:${uid}`,
            `partners:requests:${uid}`,
            
            // profile variants
            `user:${uid}:profile`,
            `profile:${uid}`,
            
            // stats variants
            `user:${uid}:stats`,
            `stats:${uid}`,
            
            // sessions/notes/bookmarks
            `user:${uid}:sessions`,
            `sessions:${uid}`,
            `notes:${uid}`,
            `user:${uid}:notes`,
            `bookmarks:${uid}`
        ];
        try {
            await Promise.all(keysToDel.map(key => redisClient.del(key)));
            console.log(`🧹 Specific caches cleared for user: ${uid}`);
        } catch (error) {
            console.error('[Cache Invalidation Error]:', error.message);
        }
    }
};

module.exports = {
    cache,
    cacheManager,
    getCache,
    setCache,
    middleware,
    keys
};
