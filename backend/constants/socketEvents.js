/**
 * Re-exports from the shared canonical source of truth.
 * All new event names go in shared/socketEvents.js — not here.
 */
const { SOCKET_EVENTS } = require('../../shared/socketEvents.cjs');

module.exports = { SOCKET_EVENTS };
