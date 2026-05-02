const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

module.exports = async () => {
  // Ensure all connections are closed
  await mongoose.disconnect();

  if (globalThis.__MONGOD__) {
    await globalThis.__MONGOD__.stop();
  }

  // Clean up temp URI file
  const configPath = path.join(__dirname, '.test-mongo-uri');
  if (fs.existsSync(configPath)) {
    fs.unlinkSync(configPath);
  }
};
