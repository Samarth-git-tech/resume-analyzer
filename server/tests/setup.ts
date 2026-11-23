import { beforeAll, afterAll, afterEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

import os from 'os';
import path from 'path';
import fs from 'fs';

// Module-level so these exist before any test file imports src/config/env.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'testjwtsecretsupersecureatleast32charslong!!';
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-uploads-'));

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'testjwtsecretsupersecureatleast32charslong!!';
  
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterEach(async () => {
  if (mongoose.connection.db) {
    const collections = await mongoose.connection.db.collections();
    for (const collection of collections) {
      await collection.deleteMany({});
    }
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

