const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const path = require('path');

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss.SSS'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.prettyPrint()
);

// Define console format for development
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({
    format: 'HH:mm:ss'
  }),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    let log = `${timestamp} [${level}]: ${message}`;
    
    if (stack) {
      log += `\n${stack}`;
    }
    
    if (Object.keys(meta).length > 0) {
      log += `\n${JSON.stringify(meta, null, 2)}`;
    }
    
    return log;
  })
);

// Create logs directory path
const logsDir = path.join(__dirname, '../logs');

// Create transports
const transports = [
  // Console transport (always enabled)
  new winston.transports.Console({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: process.env.NODE_ENV === 'production' ? logFormat : consoleFormat,
    handleExceptions: true,
    handleRejections: true
  })
];

// File transports for production (optional, fails gracefully on ephemeral filesystems like Render)
if (process.env.NODE_ENV === 'production') {
  try {
    const fs = require('fs');
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }

    transports.push(
      new DailyRotateFile({
        filename: path.join(logsDir, 'error-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        level: 'error',
        format: logFormat,
        handleExceptions: true,
        handleRejections: true,
        maxSize: '20m',
        maxFiles: '14d',
        zippedArchive: true
      })
    );

    transports.push(
      new DailyRotateFile({
        filename: path.join(logsDir, 'combined-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        format: logFormat,
        maxSize: '20m',
        maxFiles: '7d',
        zippedArchive: true
      })
    );

    transports.push(
      new DailyRotateFile({
        filename: path.join(logsDir, 'access-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        level: 'http',
        format: logFormat,
        maxSize: '50m',
        maxFiles: '7d',
        zippedArchive: true
      })
    );
  } catch (err) {
    console.warn('File logging unavailable (ephemeral filesystem), using console only:', err.message);
  }
}

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  format: logFormat,
  transports: transports,
  exitOnError: false,
  silent: process.env.NODE_ENV === 'test'
});

// Enhanced logging methods
class EnhancedLogger {
  constructor(winstonLogger) {
    this.logger = winstonLogger;
    this.requestCount = 0;
    this.errorCount = 0;
    this.performanceMetrics = new Map();
  }

  // Standard logging methods
  error(message, meta = {}) {
    this.errorCount++;
    this.logger.error(message, {
      ...meta,
      timestamp: new Date().toISOString(),
      errorCount: this.errorCount
    });
  }

  warn(message, meta = {}) {
    this.logger.warn(message, {
      ...meta,
      timestamp: new Date().toISOString()
    });
  }

  info(message, meta = {}) {
    this.logger.info(message, {
      ...meta,
      timestamp: new Date().toISOString()
    });
  }

  debug(message, meta = {}) {
    this.logger.debug(message, {
      ...meta,
      timestamp: new Date().toISOString()
    });
  }

  http(message, meta = {}) {
    this.requestCount++;
    this.logger.http(message, {
      ...meta,
      timestamp: new Date().toISOString(),
      requestCount: this.requestCount
    });
  }

  // Specialized logging methods
  apiRequest(req, res, responseTime) {
    const logData = {
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      responseTime: `${responseTime}ms`,
      userAgent: req.get('user-agent'),
      ip: req.ip || req.connection.remoteAddress,
      userId: req.user?._id,
      contentLength: res.get('content-length'),
      timestamp: new Date().toISOString()
    };

    if (res.statusCode >= 400) {
      this.error('API Request Failed', logData);
    } else {
      this.http('API Request', logData);
    }
  }

  dbQuery(operation, collection, query, duration, error = null) {
    const logData = {
      operation,
      collection,
      query: typeof query === 'object' ? JSON.stringify(query) : query,
      duration: `${duration}ms`,
      timestamp: new Date().toISOString()
    };

    if (error) {
      this.error('Database Query Failed', { ...logData, error: error.message });
    } else {
      this.debug('Database Query', logData);
    }
  }

  authEvent(event, userId, details = {}) {
    this.info('Authentication Event', {
      event,
      userId,
      ...details,
      timestamp: new Date().toISOString()
    });
  }

  securityEvent(event, level = 'warn', details = {}) {
    this[level]('Security Event', {
      event,
      ...details,
      timestamp: new Date().toISOString()
    });
  }

  performance(operation, duration, metadata = {}) {
    const key = `${operation}_${Date.now()}`;
    this.performanceMetrics.set(key, { operation, duration, metadata, timestamp: Date.now() });

    // Clean old metrics (keep only last 1000)
    if (this.performanceMetrics.size > 1000) {
      const firstKey = this.performanceMetrics.keys().next().value;
      this.performanceMetrics.delete(firstKey);
    }

    if (duration > 1000) { // Log slow operations
      this.warn('Slow Operation Detected', {
        operation,
        duration: `${duration}ms`,
        ...metadata,
        timestamp: new Date().toISOString()
      });
    } else {
      this.debug('Performance Metric', {
        operation,
        duration: `${duration}ms`,
        ...metadata,
        timestamp: new Date().toISOString()
      });
    }
  }

  businessEvent(event, userId, details = {}) {
    this.info('Business Event', {
      event,
      userId,
      ...details,
      timestamp: new Date().toISOString()
    });
  }

  // Error tracking with context
  errorWithContext(error, context = {}) {
    this.error(error.message, {
      stack: error.stack,
      name: error.name,
      code: error.code,
      ...context,
      timestamp: new Date().toISOString()
    });
  }

  // Performance monitoring
  getStats() {
    const now = Date.now();
    const recentMetrics = Array.from(this.performanceMetrics.values())
      .filter(metric => now - metric.timestamp < 300000); // Last 5 minutes

    const avgDuration = recentMetrics.length > 0
      ? recentMetrics.reduce((sum, metric) => sum + metric.duration, 0) / recentMetrics.length
      : 0;

    return {
      totalRequests: this.requestCount,
      totalErrors: this.errorCount,
      errorRate: this.requestCount > 0 ? (this.errorCount / this.requestCount) * 100 : 0,
      averageResponseTime: Math.round(avgDuration),
      recentOperations: recentMetrics.length,
      timestamp: new Date().toISOString()
    };
  }

  // Health check logging
  healthCheck(component, status, details = {}) {
    const logData = {
      component,
      status,
      ...details,
      timestamp: new Date().toISOString()
    };

    if (status === 'healthy') {
      this.debug('Health Check', logData);
    } else {
      this.error('Health Check Failed', logData);
    }
  }
}

// Create enhanced logger instance
const enhancedLogger = new EnhancedLogger(logger);

// Request logging middleware
const requestLogger = (req, res, next) => {
  const start = Date.now();

  // Override res.end to capture response time
  const originalEnd = res.end;
  res.end = function(chunk, encoding) {
    const duration = Date.now() - start;
    enhancedLogger.apiRequest(req, res, duration);
    originalEnd.call(this, chunk, encoding);
  };

  next();
};

// Error logging middleware
const errorLogger = (err, req, res, next) => {
  enhancedLogger.errorWithContext(err, {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    userId: req.user?._id,
    body: req.body,
    params: req.params,
    query: req.query
  });

  next(err);
};

module.exports = {
  logger: enhancedLogger,
  requestLogger,
  errorLogger,
  winston: logger
};
