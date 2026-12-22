/**
 * Vercel serverless entry point for the Tech Hub Express app.
 *
 * This wraps the existing Express app so API routes work on Vercel Functions.
 * MongoDB connection is cached across warm invocations.
 */
const app = require('../server');
const config = require('../config');
const { connectDB } = require('../config/db');
const Paper = require('../models/Paper');

let indexesReadyPromise = null;

async function ensureDatabaseReady() {
  if (config.skipDb) return;

  await connectDB();

  if (!indexesReadyPromise) {
    indexesReadyPromise = Paper.createIndexes().catch((err) => {
      // Allow retry on next request if index creation fails transiently.
      indexesReadyPromise = null;
      throw err;
    });
  }

  await indexesReadyPromise;
}

module.exports = async (req, res) => {
  try {
    await ensureDatabaseReady();
  } catch (err) {
    console.error(`[db] Could not connect to MongoDB: ${err.message}`);
    return res.status(503).json({
      success: false,
      error: {
        status: 503,
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection failed.',
      },
    });
  }

  return app(req, res);
};
