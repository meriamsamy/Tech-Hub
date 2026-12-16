/**
 * MongoDB connection (shared). Used by server.js and seed.js.
 */
const mongoose = require('mongoose');
const config = require('./index');

async function connectDB() {
  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: 5000
  });

  console.log(`[db] Connected to MongoDB (${mongoose.connection.name})`);
}

module.exports = { connectDB };