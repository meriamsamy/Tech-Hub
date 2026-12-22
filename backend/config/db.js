/**
 * MongoDB connection (shared). Used by server.js and Vercel serverless entry.
 * Connection is cached to avoid opening unnecessary connections on warm requests.
 */
const mongoose = require('mongoose');
const config = require('./index');

let cached = global.__techhub_mongoose;
if (!cached) {
  cached = global.__techhub_mongoose = { conn: null, promise: null };
}

async function connectDB() {
  if (config.skipDb) return null;

  if (mongoose.connection.readyState === 1) {
    cached.conn = mongoose;
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    }).then((m) => {
      cached.conn = m;
      console.log(`[db] Connected to MongoDB (${mongoose.connection.name})`);
      return m;
    }).catch((err) => {
      cached.promise = null;
      throw err;
    });
  }

  return cached.promise;
}

module.exports = { connectDB };