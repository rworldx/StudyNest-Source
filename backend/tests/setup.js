const mongoose = require('mongoose');

/**
 * Connect to the in-memory MongoDB instance.
 * Env vars are already set by env.js (setupFiles).
 */
async function connectTestDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI, {
      dbName: process.env.MONGODB_DB_NAME || 'studynest_test',
    });
  }
}

async function disconnectTestDB() {
  await mongoose.connection.close();
}

async function clearTestDB() {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
}

module.exports = { connectTestDB, disconnectTestDB, clearTestDB };
