const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI;

    if (!mongoURI) {
      throw new Error('MONGODB_URI environment variable is not defined');
    }

    const conn = await mongoose.connect(mongoURI, {
      dbName: process.env.MONGODB_DB_NAME || 'studynest_production',
      // Production-grade connection pooling
      maxPoolSize: parseInt(process.env.MONGO_MAX_POOL_SIZE) || 20,
      minPoolSize: parseInt(process.env.MONGO_MIN_POOL_SIZE) || 2,
      maxIdleTimeMS: 30000,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      retryWrites: true,
      autoIndex: process.env.MONGO_AUTO_INDEX === 'true',
      heartbeatFrequencyMS: 10000,
      // Read/Write preferences — use 'local' readConcern to avoid cross-region majority coordination latency.
      // Default (local) reads from primary directly = fast. Majority requires replica set coordination = slow on cross-region.
      readConcern: { level: 'local' },
      writeConcern: { w: 'majority', wtimeout: 5000 },
      // Connection optimization  
      bufferCommands: false, // Prevent masking DB outages
      family: 4, // Use IPv4
      // Compression for large documents
      compressors: ['zlib'],
      zlibCompressionLevel: 6
    });

    console.log(`📊 MongoDB Connected: ${conn.connection.host}`);
    console.log(`🗄️  Database: ${conn.connection.name}`);

    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️  MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('🔄 MongoDB reconnected');
    });

    // Create indexes only via explicit env flag or migration script.
    // Do NOT run createIndex on every startup in production — it can be heavy on free tier.
    if (process.env.RUN_DB_INDEXES === 'true') {
      await createIndexes();
    }

    // Ensure all model collections exist in MongoDB (Mongoose only creates on first doc insert).
    // This is a lightweight no-op if the collection already exists.
    const db = conn.connection.db;
    const existing = (await db.listCollections().toArray()).map(c => c.name);
    const requiredCollections = [
      'aiconversations', 'bookmarks', 'comments', 'conversations',
      'loginsessions', 'meetings', 'messages', 'notelikes', 'notes',
      'noteviews', 'notifications', 'partnerrequests', 'pendingregistrations',
      'pushtokens', 'reports', 'rooms', 'sessions', 'users',
      'verificationtokens', 'weeklyactivities'
    ];
    for (const name of requiredCollections) {
      if (!existing.includes(name)) {
        await db.createCollection(name);
        console.log(`📦 Created missing collection: ${name}`);
      }
    }

  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.log('⚠️  Continuing without database connection for testing...');
    // Don't exit in development mode
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
  }
};

// Critical auth indexes - [DEPRECATED] Managed via createIndexes() below or direct migrations
// Use RUN_DB_INDEXES=true to trigger.

async function createIndexes() {
  try {
    const db = mongoose.connection.db;

    // User indexes - optimized for search and authentication
    await db.collection('users').createIndex({ email: 1 }, {
      unique: true,
      background: true,
      name: 'users_email_unique'
    });
    await db.collection('users').createIndex({ username: 1 }, {
      unique: true,
      background: true,
      name: 'users_username_unique'
    });

    // Compound indexes for user search queries
    await db.collection('users').createIndex({
      isActive: 1,
      subjects: 1,
      'location.country': 1
    }, {
      background: true,
      name: 'users_search_compound'
    });

    await db.collection('users').createIndex({
      isActive: 1,
      institution: 1,
      subjects: 1
    }, {
      background: true,
      name: 'users_institution_search'
    });

    await db.collection('users').createIndex({
      isActive: 1,
      lastSeen: -1
    }, {
      background: true,
      name: 'users_activity'
    });

    // Geospatial index for location-based matching
    await db.collection('users').createIndex({
      'location.coordinates': '2dsphere'
    }, {
      background: true,
      name: 'users_geospatial'
    });

    // Partner requests - optimized for relationship queries
    await db.collection('partnerrequests').createIndex({
      sender: 1,
      receiver: 1
    }, {
      unique: true,
      background: true,
      name: 'partner_requests_unique'
    });

    await db.collection('partnerrequests').createIndex({
      receiver: 1,
      status: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'partner_requests_receiver'
    });

    await db.collection('partnerrequests').createIndex({
      sender: 1,
      status: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'partner_requests_sender'
    });

    // Sessions - optimized for scheduling and participation
    await db.collection('sessions').createIndex({
      creator: 1,
      scheduledFor: -1
    }, {
      background: true,
      name: 'sessions_creator_time'
    });

    await db.collection('sessions').createIndex({
      type: 1,
      subject: 1,
      scheduledFor: 1,
      isActive: 1
    }, {
      background: true,
      name: 'sessions_discovery'
    });

    await db.collection('sessions').createIndex({
      'participants.user': 1,
      scheduledFor: -1
    }, {
      background: true,
      name: 'sessions_participants'
    });

    await db.collection('sessions').createIndex({
      isActive: 1,
      scheduledFor: 1
    }, {
      background: true,
      name: 'sessions_active_time'
    });

    // Optimized index for Notification Scheduler
    await db.collection('sessions').createIndex({
      scheduledFor: 1,
      isCompleted: 1,
      isDeleted: 1
    }, {
      background: true,
      name: 'sessions_scheduler_optimized'
    });

    // Rooms - Persistent communication spaces
    await db.collection('rooms').createIndex({
      conversation: 1
    }, {
      unique: true,
      background: true,
      name: 'rooms_conversation_unique'
    });

    // Messages - optimized for conversation threading
    await db.collection('messages').createIndex({
      conversation: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'messages_conversation_time'
    });

    await db.collection('messages').createIndex({
      sender: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'messages_sender_time'
    });

    // TTL index for temporary messages
    // Muted to prevent accidental data loss unless disappearing messages are strictly supported
    // await db.collection('messages').createIndex({
    //   expiresAt: 1
    // }, {
    //   expireAfterSeconds: 0,
    //   background: true,
    //   name: 'messages_ttl'
    // });

    // Conversations - optimized for user message threads
    await db.collection('conversations').createIndex({
      participants: 1
    }, {
      background: true,
      name: 'conversations_participants'
    });

    await db.collection('conversations').createIndex({
      lastActivity: -1,
      isActive: 1
    }, {
      background: true,
      name: 'conversations_activity'
    });

    // AI Conversations - optimized for history
    await db.collection('aiconversations').createIndex({
      conversationId: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'ai_conversations_id_time'
    });

    // Notes - optimized for content discovery
    await db.collection('notes').createIndex({
      author: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'notes_author_time'
    });

    await db.collection('notes').createIndex({
      subject: 1,
      visibility: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'notes_subject_visibility'
    });

    await db.collection('notes').createIndex({
      tags: 1,
      visibility: 1
    }, {
      background: true,
      name: 'notes_tags'
    });

    // Full-text search for notes
    await db.collection('notes').createIndex({
      title: 'text',
      content: 'text',
      tags: 'text'
    }, {
      name: 'notes_text_search',
      background: true,
      weights: { title: 10, content: 5, tags: 1 }
    });

    // Note Likes - decoupled for read/write scale
    await db.collection('notelikes').createIndex({
      note: 1,
      user: 1
    }, {
      unique: true,
      background: true,
      name: 'notelikes_unique'
    });

    // Note Views - for unique persistent tracking
    await db.collection('noteviews').createIndex({
      note: 1,
      viewer: 1
    }, {
      unique: true,
      background: true,
      name: 'noteviews_unique'
    });

    // Bookmarks - private user collections
    await db.collection('bookmarks').createIndex({
      userId: 1,
      noteId: 1
    }, {
      unique: true,
      background: true,
      name: 'bookmarks_unique'
    });

    await db.collection('bookmarks').createIndex({
      userId: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'bookmarks_user_time'
    });

    // Comments - for social discussions
    await db.collection('comments').createIndex({
      note: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'comments_note_time'
    });

    await db.collection('comments').createIndex({
      author: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'comments_author_time'
    });

    await db.collection('comments').createIndex({
      parentCommentId: 1,
      createdAt: 1
    }, {
      background: true,
      name: 'comments_replies'
    });

    // Notifications - optimized for user feeds
    await db.collection('notifications').createIndex({
      recipient: 1,
      isRead: 1,
      createdAt: -1
    }, {
      background: true,
      name: 'notifications_recipient'
    });

    // TTL index for old notifications
    await db.collection('notifications').createIndex({
      createdAt: 1
    }, {
      expireAfterSeconds: 7776000, // 90 days
      background: true,
      name: 'notifications_ttl'
    });
    await db.collection('notifications').createIndex({ uniqueKey: 1 }, {
      unique: true,
      background: true,
      sparse: true,
      name: 'notifications_unique_key'
    });

    // Weekly activity - optimized for analytics
    await db.collection('weeklyactivities').createIndex({
      user: 1,
      year: 1,
      weekNumber: 1
    }, {
      unique: true,
      background: true,
      name: 'weekly_activity_unique'
    });

    await db.collection('weeklyactivities').createIndex({
      year: 1,
      weekNumber: 1
    }, {
      background: true,
      name: 'weekly_activity_global'
    });

    // --- Added from Senior Backend Engineer Review ---

    // Verification Tokens - strictly need TTL
    await db.collection('verificationtokens').createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, background: true, name: 'verification_ttl' }
    );

    // Verification Tokens - Fast lookups
    await db.collection('verificationtokens').createIndex(
      { userId: 1, type: 1, createdAt: -1 },
      { background: true, name: 'verification_user_type' }
    );

    // Login Sessions - for Login Activity system
    await db.collection('loginsessions').createIndex(
      { user: 1, revokedAt: 1, lastActiveAt: -1 },
      { background: true, name: 'login_sessions_active' }
    );
    await db.collection('loginsessions').createIndex(
      { sessionId: 1 },
      { unique: true, background: true, name: 'login_session_id' }
    );

    // Partners (accepted relationships)
    await db.collection('partners').createIndex(
      { userA: 1, userB: 1 },
      { unique: true, background: true, name: 'partners_unique' }
    );

    // Users - text search (username, nickname, bio)
    await db.collection('users').createIndex(
      { username: 'text', nickname: 'text', bio: 'text' },
      { background: true, name: 'users_text_search' }
    );

    // Users - availability matching query indexing
    await db.collection('users').createIndex(
      { 'availability.weekly.day': 1 },
      { background: true, name: 'users_availability_day' }
    );

    // Users - streaks indexing
    await db.collection('users').createIndex(
      { 'streak.lastQualifiedAt': -1 },
      { background: true, name: 'users_streak' }
    );

    console.log('📇 Production-grade database indexes created successfully');
  } catch (error) {
    console.error('⚠️  Error creating indexes:', error.message);
  }
};

module.exports = connectDB;
