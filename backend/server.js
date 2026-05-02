const { createServer } = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/database');
const { setupSocketHandlers } = require('./sockets/socketHandlers');
const { socketAuth } = require('./middleware/socketAuth');
const setupSessionNotifications = require('./jobs/notificationScheduler');
const { restoreFromRedis } = require('./services/meetingStateService');

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ["GET", "POST"],
    credentials: true,
    allowedHeaders: ["Authorization"]
  }
});

app.set('io', io);

const startServer = async () => {
  try {
    // 1. Database
    await connectDB();
    
    // 2. Redis
    try {
      const { redis } = await import('./config/redis.mjs');
      if (redis) app.set('redis', redis);
    } catch (err) {
      console.warn('⚠️ Redis initialization failed:', err.message);
    }

    // 3. Sockets
    io.use(socketAuth);
    setupSocketHandlers(io);

    // 4. Restore State
    await restoreFromRedis().catch(err => 
      console.warn('[Startup] Meeting state restore failed:', err.message)
    );

    // 5. HTTP Listener (ONLY if not testing)
    if (process.env.NODE_ENV !== 'test') {
      const PORT = process.env.PORT || 3002;
      server.listen(PORT, '0.0.0.0', () => {
        console.log(`🚀 StudyNest API server running on port ${PORT} [${process.env.NODE_ENV}]`);
        setupSessionNotifications(io, app.get('redis'));
      });
    }

    return { server, io, app };
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    if (process.env.NODE_ENV === 'production') process.exit(1);
    throw err;
  }
};

const shutdown = (signal) => {
  console.log(`🛑 ${signal} received. Shutting down gracefully...`);
  server.close(() => {
    mongoose.connection.close(false).then(() => process.exit(0));
  });
};

if (require.main === module) {
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  startServer();
}

module.exports = { app, server, io, startServer };
