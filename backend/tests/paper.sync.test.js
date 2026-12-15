
const test = require('node:test');
const assert = require('node:assert/strict');

const config = require('../config');

const arxivService = require('../services/arxiv');
const openAlexService = require('../services/openalex');
const repository = require('../services/papers/paperRepository');

const originalUpsertManySafely = repository.upsertManySafely;
const originalSearchPapers = arxivService.searchPapers;
const originalFetchAllPapers = openAlexService.fetchAllPapers;

const originalFetchWorkById = openAlexService.fetchWorkById;
const originalFindPapersWithOpenAlexId = repository.findPapersWithOpenAlexId;
const originalUpsertPaper = repository.upsertPaper;

let findPapersWithOpenAlexIdMock = async () => [];
let upsertPaperMock = async (paper) => paper;

repository.findPapersWithOpenAlexId = (...args) =>
  findPapersWithOpenAlexIdMock(...args);

repository.upsertPaper = (...args) =>
  upsertPaperMock(...args);

let upsertManySafelyMock = async (papers) => ({
  saved: papers,
  failed: [],
  fetched: papers.length,
  savedCount: papers.length,
  failedCount: 0,
});

repository.upsertManySafely = (...args) =>
  upsertManySafelyMock(...args);

const {
  syncPapers,
  syncArxiv,
  syncOpenAlex,
  backfillOpenAlex,
} = require('../services/papers/paperSyncService');

test.after(() => {
  repository.upsertManySafely = originalUpsertManySafely;
  arxivService.searchPapers = originalSearchPapers;
  openAlexService.fetchAllPapers = originalFetchAllPapers;
  repository.findPapersWithOpenAlexId = originalFindPapersWithOpenAlexId;
  repository.upsertPaper = originalUpsertPaper;
  openAlexService.fetchWorkById = originalFetchWorkById;
});

test('syncPapers fetches, normalizes and saves papers from both sources', async () => {
  const savedBatches = [];

  arxivService.searchPapers = async () => ({
    papers: [{
      arxivId: '2612.11111',
      title: 'Arxiv Test Paper',
      authors: ['Author A'],
      published: '2026-12-01T00:00:00Z',
      year: 2026,
    }],
  });

  openAlexService.fetchAllPapers = async () => ({
    papers: [{
      openalexId: 'W1234567890',
      title: 'OpenAlex Test Paper',
      authors: ['Author B'],
      publishedDate: '2026-12-02T00:00:00Z',
      year: 2026,
    }],
  });

  upsertManySafelyMock = async (papers) => {
    savedBatches.push(papers);

    return {
      saved: papers,
      failed: [],
      fetched: papers.length,
      savedCount: papers.length,
      failedCount: 0,
    };
  };

  const result = await syncPapers({ limit: 5 });

  assert.equal(result.sources.arxiv.success, true);
  assert.equal(result.sources.arxiv.fetched, 1);
  assert.equal(result.sources.arxiv.saved, 1);
  assert.equal(result.sources.arxiv.failed, 0);

  assert.equal(result.sources.openalex.success, true);
  assert.equal(result.sources.openalex.fetched, 1);
  assert.equal(result.sources.openalex.saved, 1);
  assert.equal(result.sources.openalex.failed, 0);

  assert.equal(savedBatches.length, 2);
  assert.equal(savedBatches[0][0].arxivId, '2612.11111');
  assert.equal(savedBatches[1][0].openalexId, 'W1234567890');
  assert.equal(result.success, true);
});

test('syncPapers continues with OpenAlex when arXiv fails', async () => {
  arxivService.searchPapers = async () => {
    throw new Error('arXiv is unavailable');
  };

  openAlexService.fetchAllPapers = async () => ({
    papers: [{
      openalexId: 'W1234567890',
      title: 'OpenAlex Test Paper',
      authors: ['Author B'],
      publishedDate: '2026-12-02T00:00:00Z',
      year: 2026,
    }],
  });

  const result = await syncPapers({ limit: 5 });

  assert.equal(result.sources.arxiv.success, false);
  assert.match(result.sources.arxiv.error, /arXiv is unavailable/);

  assert.equal(result.sources.openalex.success, true);
  assert.equal(result.sources.openalex.fetched, 1);
  assert.equal(result.sources.openalex.saved, 1);

  assert.equal(result.success, true);
});

test('syncPapers keeps arXiv results when OpenAlex fails', async () => {
  arxivService.searchPapers = async () => ({
    papers: [{
      arxivId: '2612.11111',
      title: 'Arxiv Test Paper',
      authors: ['Author A'],
      published: '2026-12-01T00:00:00Z',
      year: 2026,
    }],
  });

  openAlexService.fetchAllPapers = async () => {
    throw new Error('OpenAlex is unavailable');
  };

  const result = await syncPapers({ limit: 5 });

  assert.equal(result.sources.arxiv.success, true);
  assert.equal(result.sources.arxiv.fetched, 1);
  assert.equal(result.sources.arxiv.saved, 1);

  assert.equal(result.sources.openalex.success, false);
  assert.match(result.sources.openalex.error, /OpenAlex is unavailable/);

  assert.equal(result.success, true);
});

test('syncArxiv passes the requested limit to arXiv', async () => {
  let receivedParams;

  arxivService.searchPapers = async (params) => {
    receivedParams = params;
    return { papers: [] };
  };

  await syncArxiv(7);

  assert.equal(receivedParams.limit, 7);
  assert.equal(receivedParams.start, 0);
  assert.equal(receivedParams.sortBy, 'submittedDate');
});

test('syncOpenAlex passes the requested limit to OpenAlex', async () => {
  let receivedParams;

  openAlexService.fetchAllPapers = async (params) => {
    receivedParams = params;
    return { papers: [] };
  };

  await syncOpenAlex(8);

  assert.equal(receivedParams.maxResults, 8);
  assert.equal(receivedParams.perPage, 8);
});

test('syncArxiv uses the configured default categories', async () => {
  let receivedParams;

  arxivService.searchPapers = async (params) => {
    receivedParams = params;
    return { papers: [] };
  };

  await syncArxiv(5);

  assert.deepEqual(
    receivedParams.categories,
    config.arxiv.defaultCategories
  );

  assert.ok(receivedParams.categories.length > 0);
});

test('syncPapers reports partial save failures without losing successful saves', async () => {
  arxivService.searchPapers = async () => ({
    papers: [
      {
        arxivId: '2612.11111',
        title: 'First Paper',
        authors: ['Author A'],
        published: '2026-12-01T00:00:00Z',
        year: 2026,
      },
      {
        arxivId: '2612.22222',
        title: 'Second Paper',
        authors: ['Author B'],
        published: '2026-12-02T00:00:00Z',
        year: 2026,
      },
    ],
  });

  openAlexService.fetchAllPapers = async () => ({
    papers: [],
  });

  upsertManySafelyMock = async (papers) => {
    if (papers.length === 0) {
      return {
        saved: [],
        failed: [],
        fetched: 0,
        savedCount: 0,
        failedCount: 0,
      };
    }

    return {
      saved: [papers[0]],
      failed: [{
        index: 1,
        identifier: '2612.22222',
        message: 'Database write failed',
      }],
      fetched: papers.length,
      savedCount: 1,
      failedCount: 1,
    };
  };

  const result = await syncPapers({ limit: 5 });

  assert.equal(result.sources.arxiv.success, false);
  assert.equal(result.sources.arxiv.fetched, 2);
  assert.equal(result.sources.arxiv.saved, 1);
  assert.equal(result.sources.arxiv.failed, 1);

  assert.equal(result.sources.arxiv.errors.length, 1);
  assert.equal(
    result.sources.arxiv.errors[0].identifier,
    '2612.22222'
  );

  assert.equal(result.sources.openalex.success, true);
});

test('syncPapers rejects invalid limits', async () => {
  await assert.rejects(
    () => syncPapers({ limit: 0 }),
    RangeError
  );

  await assert.rejects(
    () => syncPapers({ limit: 101 }),
    RangeError
  );

  await assert.rejects(
    () => syncPapers({ limit: 2.5 }),
    RangeError
  );
});

// -------------------- OpenAlex Backfill --------------------

test('backfillOpenAlex fetches and updates existing papers', async () => {
  findPapersWithOpenAlexIdMock = async () => [
    {
      openalexId: 'W123',
      title: 'Old Paper Title',
    },
  ];

  openAlexService.fetchWorkById = async (id) => {
    assert.equal(id, 'W123');

    return {
      openalexId: 'W123',
      title: 'Updated Paper Title',
      authors: ['Author A'],
      publishedDate: '2026-12-01T00:00:00Z',
      year: 2026,
      primaryFieldId: '17',
    };
  };

  let savedPaper;

  upsertPaperMock = async (paper) => {
    savedPaper = paper;
    return paper;
  };

  const result = await backfillOpenAlex();

  assert.equal(result.fetched, 1);
  assert.equal(result.saved, 1);
  assert.equal(result.failed, 0);

  assert.equal(savedPaper.openalexId, 'W123');
  assert.equal(savedPaper.title, 'Updated Paper Title');
  assert.equal(savedPaper.primaryFieldId, '17');
});

test('backfillOpenAlex continues when one paper fails', async () => {
  findPapersWithOpenAlexIdMock = async () => [
    { openalexId: 'W123', title: 'First Paper' },
    { openalexId: 'W456', title: 'Second Paper' },
  ];

  openAlexService.fetchWorkById = async (id) => {
    if (id === 'W456') {
      throw new Error('OpenAlex work unavailable');
    }

    return {
      openalexId: 'W123',
      title: 'Updated First Paper',
      authors: [],
      publishedDate: '2026-12-01T00:00:00Z',
      year: 2026,
      primaryFieldId: '17',
    };
  };

  upsertPaperMock = async (paper) => paper;

  const result = await backfillOpenAlex();

  assert.equal(result.fetched, 2);
  assert.equal(result.saved, 1);
  assert.equal(result.failed, 1);

  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].openalexId, 'W456');
  assert.match(result.errors[0].message, /OpenAlex work unavailable/);
});

test('backfillOpenAlex handles an empty database result', async () => {
  findPapersWithOpenAlexIdMock = async () => [];

  const result = await backfillOpenAlex();

  assert.deepEqual(result, {
    fetched: 0,
    saved: 0,
    failed: 0,
    errors: [],
  });
});