
const test = require('node:test');
const assert = require('node:assert/strict');

const config = require('../config');
const paperSyncService = require('../services/papers/paperSyncService');

const originalSyncPapers = paperSyncService.syncPapers;
const originalEnabled = config.paperSync.enabled;
const originalInterval = config.paperSync.intervalMs;
const originalLimit = config.paperSync.limit;

let syncMock = async () => ({
  success: true,
  sources: {
    arxiv: { success: true },
    openalex: { success: true },
  },
});

paperSyncService.syncPapers = (...args) => syncMock(...args);

const {
  startPaperSyncScheduler,
  stopPaperSyncScheduler,
  runSync,
} = require('../services/papers/paperSyncScheduler');

test.after(() => {
  stopPaperSyncScheduler();
  paperSyncService.syncPapers = originalSyncPapers;
  config.paperSync.enabled = originalEnabled;
  config.paperSync.intervalMs = originalInterval;
  config.paperSync.limit = originalLimit;
});

test('scheduler starts and prevents duplicate starts', () => {
  config.paperSync.enabled = true;
  config.paperSync.intervalMs = 6000;
  config.paperSync.limit = 5;

  stopPaperSyncScheduler();

  assert.equal(startPaperSyncScheduler(), true);
  assert.equal(startPaperSyncScheduler(), false);

  stopPaperSyncScheduler();
});

test('scheduler does not start when disabled', () => {
  config.paperSync.enabled = false;

  assert.equal(startPaperSyncScheduler(), false);

  config.paperSync.enabled = true;
});

test('runSync calls syncPapers with configured limit', async () => {
  let receivedParams;

  syncMock = async (params) => {
    receivedParams = params;

    return {
      success: true,
      sources: {
        arxiv: { success: true },
        openalex: { success: true },
      },
    };
  };

  const result = await runSync();

  assert.equal(receivedParams.limit, config.paperSync.limit);
  assert.equal(result.success, true);
});

test('runSync prevents overlapping executions', async () => {
  let resolveSync;
  let calls = 0;

  syncMock = () => {
    calls++;

    return new Promise((resolve) => {
      resolveSync = resolve;
    });
  };

  const firstRun = runSync();

  await new Promise((resolve) => setImmediate(resolve));

  const secondRun = await runSync();

  assert.equal(secondRun, null);
  assert.equal(calls, 1);

  resolveSync({
    success: true,
    sources: {
      arxiv: { success: true },
      openalex: { success: true },
    },
  });

  await firstRun;
});

test('runSync handles errors without throwing', async () => {
  syncMock = async () => {
    throw new Error('Test sync error');
  };

  const result = await runSync();

  assert.equal(result, null);
});
