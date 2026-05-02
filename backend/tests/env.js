/**
 * Set test environment variables BEFORE any app modules are loaded.
 * This file is listed in jest.config.js setupFiles (runs before test framework).
 */
const path = require('path');
const fs = require('fs');

// Read mongo URI from temp file written by globalSetup
const configPath = path.join(__dirname, '.test-mongo-uri');
if (fs.existsSync(configPath)) {
  process.env.MONGODB_URI = fs.readFileSync(configPath, 'utf8').trim();
}

process.env.MONGODB_DB_NAME = 'studynest_test';
process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key';
process.env.NODE_ENV = 'test';
