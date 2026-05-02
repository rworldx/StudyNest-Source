const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');

// Import enhanced logging
const { logger, requestLogger, errorLogger } = require('./config/logger');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss');
const hpp = require('hpp');
const cookieParser = require('cookie-parser');
const { createServer } = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const partnerRoutes = require('./routes/partners');
const sessionRoutes = require('./routes/sessions');
const messageRoutes = require('./routes/messages');
const noteRoutes = require('./routes/notes');
const commentRoutes = require('./routes/comments');
const aiRoutes = require('./routes/ai');
const notificationRoutes = require('./routes/notifications');

// Import middleware
const { errorHandler } = require('./middleware/errorHandler');
const { socketAuth } = require('./middleware/socketAuth');

// Import database connection
const connectDB = require('./config/database');

// Import socket handlers
const { setupSocketHandlers } = require('./sockets/socketHandlers');

const app = express();
const server = createServer(app);

// Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ["GET", "POST"],
    credentials: true
  }
});

// CORS configuration - MUST BE FIRST
app.use(cors({
  origin: true,
  credentials: true
}));
app.options('*', cors());

// Connect to MongoDB only
connectDB();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// Rate limiting - INCREASED FOR DEVELOPMENT
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 1000, // INCREASED: limit each IP to 1000 requests per windowMs (was 100)
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP, please try again later.',
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);



// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Data sanitization
app.use(mongoSanitize());

// XSS protection middleware
app.use((req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    for (let key in req.body) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = xss(req.body[key]);
      }
    }
  }
  next();
});

// Prevent parameter pollution
app.use(hpp());

// Compression middleware
app.use(compression());

// Enhanced logging middleware
app.use(requestLogger);

// Morgan for additional HTTP logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev', {
    stream: { write: (message) => logger.http(message.trim()) }
  }));
} else {
  app.use(morgan('combined', {
    stream: { write: (message) => logger.http(message.trim()) }
  }));
}

// Socket.IO authentication middleware
io.use(socketAuth);

// Setup Socket.IO event handlers
setupSocketHandlers(io);

// Make io accessible in routes
app.set('io', io);

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const healthData = {
      success: true,
      message: 'StudyNest API is running',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: require('./package.json').version,
      services: {
        mongodb: mongoose.connection.readyState === 1,
        redis: false // Redis disabled for testing
      },
      performance: logger.getStats()
    };

    // Log health check
    logger.healthCheck('api', 'healthy', healthData);

    res.status(200).json(healthData);
  } catch (error) {
    logger.healthCheck('api', 'unhealthy', { error: error.message });
    res.status(503).json({
      success: false,
      message: 'Service temporarily unavailable',
      error: error.message
    });
  }
});

// API versioning and routes
const apiV1Router = express.Router();

// Version 1 API routes
apiV1Router.use('/auth', authRoutes);
apiV1Router.use('/users', userRoutes);
apiV1Router.use('/partners', partnerRoutes);
apiV1Router.use('/sessions', sessionRoutes);
apiV1Router.use('/conversations', messageRoutes);
apiV1Router.use('/notes', noteRoutes);
apiV1Router.use('/comments', commentRoutes);
apiV1Router.use('/ai', aiRoutes);
apiV1Router.use('/notifications', notificationRoutes);

// Mount API versions
app.use('/api/v1', apiV1Router);
app.use('/api', apiV1Router); // Default to v1 for backward compatibility

// Handle 404 errors
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Route ${req.originalUrl} not found`,
    }
  });
});

// Error logging middleware
app.use(errorLogger);

// Global error handler
app.use(errorHandler);

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Process terminated');
    mongoose.connection.close();
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...');
  server.close(() => {
    console.log('Process terminated');
    mongoose.connection.close();
  });
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`🚀 StudyNest API server is running on port ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
  console.log(`📡 Socket.IO enabled on port ${PORT}`);
  console.log('⚠️  Redis caching disabled for development');
});

module.exports = { app, server, io };
