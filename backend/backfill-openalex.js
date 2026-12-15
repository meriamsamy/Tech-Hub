
const mongoose = require('mongoose');

const { connectDB } = require('./config/db');
const {
  backfillOpenAlex,
} = require('./services/papers/paperSyncService');

async function main() {
  try {
    await connectDB();

    console.log('[backfill] Starting OpenAlex backfill...');

    const result = await backfillOpenAlex();

    console.log('[backfill] Completed:', {
      fetched: result.fetched,
      saved: result.saved,
      failed: result.failed,
    });

    if (result.errors.length > 0) {
      console.error('[backfill] Errors:', result.errors);
    }
  } catch (error) {
    console.error('[backfill] Failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log('[backfill] MongoDB disconnected.');
  }
}

main();
