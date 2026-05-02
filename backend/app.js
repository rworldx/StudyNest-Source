const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss');
const hpp = require('hpp');
const cookieParser = require('cookie-parser');
const { logger, requestLogger, errorLogger } = require('./config/logger');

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
const meetingRoutes = require('./routes/meetings');
const phoneRoutes = require('./routes/phoneRoutes');
const pushTokenRoutes = require('./routes/pushTokens');
const onboardingRoutes = require('./routes/onboarding');

// Import middleware
const { errorHandler } = require('./middleware/errorHandler');
const { performance } = require('./middleware/performance');

const app = express();

// Trust proxy for Render/Vercel/Cloudflare (1 hop)
app.set('trust proxy', 1);

// ─── RENDER HEALTH CHECKS ───
app.get('/health/startup', (req, res) => res.status(200).json({ ok: true, stage: 'startup' }));

app.get('/health/ready', async (req, res) => {
  try {
    const mongoReady = mongoose.connection.readyState === 1;
    const redisClient = app.get('redis');
    let redisReady = true;
    if (redisClient) {
      try { await redisClient.set('healthcheck', 'ok', { ex: 5 }); } 
      catch (_e) { redisReady = false; }
    }
    const isReady = mongoReady && redisReady;
    return res.status(isReady ? 200 : 503).json({ ok: isReady, mongo: mongoReady, redis: !!redisClient && redisReady });
  } catch (error) {
    return res.status(503).json({ ok: false, error: error.message });
  }
});

app.get('/', (req, res) => res.status(200).json({ ok: true, message: 'StudyNest API' }));

// ─── SECURITY & MIDDLEWARE ───
const allowedOrigins = ['https://studynest.dev', 'https://www.studynest.dev', 'http://localhost:5173', 'http://localhost:3000'];

const corsOptions = {
  origin: (origin, cb) => (!origin || allowedOrigins.includes(origin)) ? cb(null, true) : cb(new Error('CORS blocked')),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'Cache-Control',
    'Pragma',
    'If-None-Match',
    'X-Device-Id'
  ],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Detailed Helmet CSP for Google Auth & Cloudinary
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://accounts.google.com/gsi/client"],
      imgSrc: ["'self'", "data:", "https:", "https://lh3.googleusercontent.com"],
      connectSrc: ["'self'", "https://accounts.google.com/gsi/", "https://*.cloudinary.com"],
      frameSrc: ["'self'", "https://accounts.google.com/"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
}));

// API Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 1000 : 10000,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(mongoSanitize());

// Simple XSS protection for body strings
app.use((req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    for (let key in req.body) {
      if (typeof req.body[key] === 'string') req.body[key] = xss(req.body[key]);
    }
  }
  next();
});

app.use(hpp());
app.use(compression());
app.use(requestLogger);
app.use(performance.track);

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev', { stream: { write: (msg) => logger.http(msg.trim()) } }));
}

// ─── ROUTES ───
const apiV1Router = express.Router();
apiV1Router.use('/auth', authRoutes);
apiV1Router.use('/users', userRoutes);
apiV1Router.use('/partners', partnerRoutes);
apiV1Router.use('/sessions', sessionRoutes);
apiV1Router.use('/conversations', messageRoutes);
apiV1Router.use('/notes', noteRoutes);
apiV1Router.use('/comments', commentRoutes);
apiV1Router.use('/ai', aiRoutes);
apiV1Router.use('/notifications', notificationRoutes);
apiV1Router.use('/meetings', meetingRoutes);
apiV1Router.use('/phone', phoneRoutes);
apiV1Router.use('/push-tokens', pushTokenRoutes);
apiV1Router.use('/onboarding', onboardingRoutes);

app.use('/api/diagnostics', require('./routes/diagnostics'));
app.use('/api/v1', apiV1Router);
app.use('/api', apiV1Router);

// 404 & Error Handling
app.use('*', (req, res) => res.status(404).json({ success: false, error: { code: 'ROUTE_NOT_FOUND' } }));
app.use(errorLogger);
app.use(errorHandler);

module.exports = app;
