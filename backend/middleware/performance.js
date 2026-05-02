const { logger } = require('../config/logger');

/**
 * Performance monitoring and optimization middleware
 */
class PerformanceManager {
  constructor() {
    this.metrics = new Map();
    this.slowQueryThreshold = 1000; // 1 second
    this.memoryThreshold = 512 * 1024 * 1024; // 512 MB
  }

  /**
   * Request performance tracking middleware
   */
  trackRequest() {
    return (req, res, next) => {
      const start = process.hrtime.bigint();
      const startMemory = process.memoryUsage();

      // Track request
      req.performance = {
        startTime: start,
        startMemory: startMemory
      };

      // Override res.end to capture metrics (must preserve correct `this` binding)
      const originalEnd = res.end;
      res.end = function (...args) {
        const end = process.hrtime.bigint();
        const endMemory = process.memoryUsage();
        const duration = Number(end - start) / 1000000; // Convert to milliseconds

        // Calculate memory delta
        const memoryDelta = endMemory.heapUsed - startMemory.heapUsed;

        // Log performance metrics
        logger.performance('api_request', duration, {
          method: req.method,
          url: req.originalUrl,
          statusCode: res.statusCode,
          memoryDelta: Math.round(memoryDelta / 1024), // KB
          userAgent: req.get('user-agent'),
          ip: req.ip,
          userId: req.user?._id
        });

        // Track slow requests
        if (duration > this.slowQueryThreshold) {
          logger.warn('Slow API Request Detected', {
            method: req.method,
            url: req.originalUrl,
            duration: `${duration}ms`,
            statusCode: res.statusCode,
            userId: req.user?._id
          });
        }

        // Track high memory usage
        if (Math.abs(memoryDelta) > this.memoryThreshold) {
          logger.warn('High Memory Usage Detected', {
            method: req.method,
            url: req.originalUrl,
            memoryDelta: `${Math.round(memoryDelta / 1024 / 1024)}MB`,
            currentHeap: `${Math.round(endMemory.heapUsed / 1024 / 1024)}MB`
          });
        }

        // Ensure we call the original res.end with the proper `this` (the response object)
        return originalEnd.apply(res, args);
      };

      next();
    };
  }

  /**
   * Database query optimization wrapper
   */
  static wrapQuery(model, operation) {
    return async function (...args) {
      const start = process.hrtime.bigint();

      try {
        const result = await model[operation].apply(model, args);
        const end = process.hrtime.bigint();
        const duration = Number(end - start) / 1000000;

        // Log query performance
        logger.dbQuery(operation, model.collection.name, args[0], duration);

        return result;
      } catch (error) {
        const end = process.hrtime.bigint();
        const duration = Number(end - start) / 1000000;

        logger.dbQuery(operation, model.collection.name, args[0], duration, error);
        throw error;
      }
    };
  }

  /**
   * Response compression optimization
   */
  optimizeResponse() {
    return (req, res, next) => {
      // Override res.json to optimize large responses
      const originalJson = res.json;
      res.json = function (data) {
        if (data && typeof data === 'object') {
          const size = JSON.stringify(data).length;

          // Log large responses
          if (size > 100000) { // 100KB
            logger.warn('Large Response Detected', {
              url: req.originalUrl,
              size: `${Math.round(size / 1024)}KB`,
              dataKeys: Object.keys(data)
            });
          }

          // Optimize response structure for large datasets
          if (data.success && Array.isArray(data.users) && data.users.length > 50) {
            // Add pagination info if missing
            if (!data.pagination) {
              data.pagination = {
                total: data.users.length,
                hasMore: false,
                optimized: true
              };
            }
          }
        }

        return originalJson.call(this, data);
      };

      next();
    };
  }

  /**
   * Memory usage monitoring
   */
  monitorMemory() {
    return (req, res, next) => {
      const memory = process.memoryUsage();

      // Check if memory usage is high
      if (memory.heapUsed > 1024 * 1024 * 1024) { // 1GB
        logger.warn('High Memory Usage Warning', {
          heapUsed: `${Math.round(memory.heapUsed / 1024 / 1024)}MB`,
          heapTotal: `${Math.round(memory.heapTotal / 1024 / 1024)}MB`,
          external: `${Math.round(memory.external / 1024 / 1024)}MB`,
          url: req.originalUrl
        });

        // Force garbage collection if available
        if (global.gc) {
          global.gc();
        }
      }

      next();
    };
  }

  /**
   * Query optimization hints
   */
  optimizeQueries() {
    return (req, res, next) => {
      // Add query optimization hints based on request patterns
      if (req.path.includes('/search')) {
        req.queryHints = {
          useIndex: true,
          limit: Math.min(parseInt(req.query.limit) || 20, 100),
          projection: {
            password: 0,
            refreshTokens: 0,
            resetPasswordOTP: 0
          }
        };
      }

      if (req.path.includes('/stats')) {
        req.queryHints = {
          cache: true,
          ttl: 600, // 10 minutes
          aggregation: true
        };
      }

      next();
    };
  }

  /**
   * Rate limiting with performance metrics
   */
  intelligentRateLimit() {
    const requestCounts = new Map();
    const performanceHistory = new Map();

    return (req, res, next) => {
      const key = req.ip || 'unknown';
      const now = Date.now();
      const windowSize = 60000; // 1 minute

      // Clean old entries
      const cutoff = now - windowSize;
      for (const [k, data] of requestCounts) {
        if (data.timestamp < cutoff) {
          requestCounts.delete(k);
        }
      }

      // Get current request count
      const current = requestCounts.get(key) || { count: 0, timestamp: now };

      if (now - current.timestamp > windowSize) {
        current.count = 0;
        current.timestamp = now;
      }

      current.count++;
      requestCounts.set(key, current);

      // Check performance-based limits
      const userPerformance = performanceHistory.get(key);
      let limit = 100; // Base limit

      if (userPerformance) {
        const avgResponseTime = userPerformance.totalTime / userPerformance.requests;

        // Reduce limit for slow clients
        if (avgResponseTime > 5000) {
          limit = 20;
        } else if (avgResponseTime > 2000) {
          limit = 50;
        }
      }

      if (current.count > limit) {
        logger.securityEvent('rate_limit_exceeded', 'warn', {
          ip: key,
          requests: current.count,
          limit: limit,
          userAgent: req.get('user-agent')
        });

        return res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests',
            retryAfter: Math.ceil((windowSize - (now - current.timestamp)) / 1000)
          }
        });
      }

      next();
    };
  }

  /**
   * Connection pooling optimization
   */
  optimizeConnections() {
    return (req, res, next) => {
      // Set connection-specific headers
      res.set({
        'Connection': 'keep-alive',
        'Keep-Alive': 'timeout=5, max=1000'
      });

      // Monitor connection count
      const connections = req.socket.server.connections || 0;
      if (connections > 1000) {
        logger.warn('High Connection Count', {
          connections: connections,
          url: req.originalUrl
        });
      }

      next();
    };
  }

  /**
   * Performance dashboard data
   */
  async getPerformanceMetrics() {
    const memory = process.memoryUsage();
    const uptime = process.uptime();

    return {
      memory: {
        heapUsed: Math.round(memory.heapUsed / 1024 / 1024),
        heapTotal: Math.round(memory.heapTotal / 1024 / 1024),
        external: Math.round(memory.external / 1024 / 1024),
        arrayBuffers: Math.round(memory.arrayBuffers / 1024 / 1024)
      },
      uptime: Math.round(uptime),
      performance: logger.getStats(),
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Automated performance optimization
   */
  autoOptimize() {
    return async (req, res, next) => {
      // Auto-enable caching for expensive operations
      if (req.path.includes('/search') || req.path.includes('/stats')) {
        req.enableCache = true;
      }

      // Auto-limit large result sets
      if (req.query.limit && parseInt(req.query.limit) > 100) {
        req.query.limit = '100';
        logger.info('Auto-limited query result size', {
          url: req.originalUrl,
          originalLimit: req.query.limit
        });
      }

      // Auto-project large documents
      if (req.path.includes('/profile') && !req.query.fields) {
        req.query.fields = 'username,nickname,profileImage,institution,subjects,stats';
      }

      next();
    };
  }
}

// Create singleton instance
const performanceManager = new PerformanceManager();

// Export middleware functions
const performance = {
  track: performanceManager.trackRequest(),
  optimize: performanceManager.optimizeResponse(),
  memory: performanceManager.monitorMemory(),
  queries: performanceManager.optimizeQueries(),
  rateLimit: performanceManager.intelligentRateLimit(),
  connections: performanceManager.optimizeConnections(),
  auto: performanceManager.autoOptimize()
};

module.exports = {
  performanceManager,
  performance,
  PerformanceManager
};
