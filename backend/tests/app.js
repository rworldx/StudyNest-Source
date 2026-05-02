/**
 * Lightweight Express app for integration tests.
 * Now points to the real app.js which is isolated from side effects.
 */
const app = require('../app');

// Ensure any test-specific settings are applied if needed
// For example, stubbing io if it wasn't already stubbed in app.js
if (!app.get('io')) {
  const ioStub = {
    to: () => ioStub,
    emit: () => {},
    in: () => ioStub,
  };
  app.set('io', ioStub);
}

module.exports = app;
