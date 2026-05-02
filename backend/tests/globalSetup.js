const { MongoMemoryServer } = require('mongodb-memory-server');
const path = require('path');
const fs = require('fs');

module.exports = async () => {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  // Write URI to a temp file so worker processes can read it
  const configPath = path.join(__dirname, '.test-mongo-uri');
  fs.writeFileSync(configPath, uri);

  // Store reference for teardown
  globalThis.__MONGOD__ = mongod;
};
