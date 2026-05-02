module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  globalSetup: '<rootDir>/tests/globalSetup.js',
  globalTeardown: '<rootDir>/tests/globalTeardown.js',
  // env.js sets process.env BEFORE any app modules are required
  setupFiles: ['<rootDir>/tests/env.js'],
  testTimeout: 15000,
  verbose: true,
  // forceExit: true removed to detect real leaks
  // Run sequentially — integration tests share one in-memory MongoDB
  maxWorkers: 1,
};
