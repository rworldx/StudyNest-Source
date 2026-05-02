#!/usr/bin/env node
/**
 * Production Entry Point for StudyNest Backend
 */

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'production';
}

const { startServer } = require('./server');

console.log('==================================================');
console.log(`🚀 StudyNest Server Starting [${process.env.NODE_ENV}]`);
console.log(`🕒 Time: ${new Date().toISOString()}`);
console.log('==================================================');

startServer().catch(err => {
  console.error('❌ Fatal startup error:', err);
  process.exit(1);
});
