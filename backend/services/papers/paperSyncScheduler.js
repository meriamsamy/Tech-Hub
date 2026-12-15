
const config = require('../../config');
const { syncPapers } = require('./paperSyncService');

let timer = null;
let started = false;
let syncing = false;

async function runSync() {
  if (syncing) {
    console.warn('[paper-sync] Previous sync is still running. Skipping.');
    return null;
  }

  syncing = true;

  try {
    console.log('[paper-sync] Starting scheduled sync...');

    const report = await syncPapers({
      limit: config.paperSync.limit,
    });

    console.log('[paper-sync] Sync completed:', {
      success: report.success,
      arxiv: report.sources.arxiv,
      openalex: report.sources.openalex,
    });

    return report;
  } catch (error) {
    console.error('[paper-sync] Scheduled sync failed:', error.message);
    return null;
  } finally {
    syncing = false;
  }
}

function scheduleNext() {
  if (!started) return;

  timer = setTimeout(async () => {
    timer = null;

    await runSync();

    scheduleNext();
  }, config.paperSync.intervalMs);

  timer.unref?.();
}

function startPaperSyncScheduler() {
  if (!config.paperSync.enabled) {
    console.log('[paper-sync] Automatic sync is disabled.');
    return false;
  }

  if (started) return false;

  if (
    !Number.isInteger(config.paperSync.intervalMs) ||
    config.paperSync.intervalMs < 1000 ||
    !Number.isInteger(config.paperSync.limit) ||
    config.paperSync.limit < 1 ||
    config.paperSync.limit > 100
  ) {
    throw new RangeError('[paper-sync] Invalid scheduler configuration.');
  }

  started = true;
  scheduleNext();

  console.log(
    `[paper-sync] Scheduler started. Interval: ${config.paperSync.intervalMs} ms`
  );

  return true;
}

function stopPaperSyncScheduler() {
  started = false;

  if (timer) {
    clearTimeout(timer);
    timer = null;
  }

  console.log('[paper-sync] Scheduler stopped.');
}

module.exports = {
  startPaperSyncScheduler,
  stopPaperSyncScheduler,
  runSync,
};
