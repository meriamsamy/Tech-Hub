
const config = require('../../config');

const arxivService = require('../arxiv');
const openAlexService = require('../openalex');

const {
  normalizeArxivPaper,
  normalizeOpenAlexPaper,
} = require('./paperNormalizer');

const {
  upsertManySafely,
  findPapersWithOpenAlexId,
  upsertPaper,
} = require('./paperRepository');

const DEFAULT_SYNC_LIMIT = 5;

async function syncArxiv(limit = DEFAULT_SYNC_LIMIT) {
  const result = await arxivService.searchPapers({
    terms: [],
    categories: config.arxiv.defaultCategories,
    start: 0,
    page: 1,
    limit,
    sortBy: 'submittedDate',
    sortOrder: 'descending',
  });

  const papers = result.papers.map(normalizeArxivPaper);
  const saveResult = await upsertManySafely(papers);

  return {
    fetched: saveResult.fetched,
    saved: saveResult.savedCount,
    failed: saveResult.failedCount,
    errors: saveResult.failed,
  };
}

async function syncOpenAlex(limit = DEFAULT_SYNC_LIMIT) {
  const result = await openAlexService.fetchAllPapers({
    maxResults: limit,
    perPage: limit,
  });

  const papers = result.papers.map(normalizeOpenAlexPaper);
  const saveResult = await upsertManySafely(papers);

  return {
    fetched: saveResult.fetched,
    saved: saveResult.savedCount,
    failed: saveResult.failedCount,
    errors: saveResult.failed,
  };
}

// Backfill existing OpenAlex records with their latest metadata.
async function backfillOpenAlex() {
  const existingPapers = await findPapersWithOpenAlexId();

  const report = {
    fetched: existingPapers.length,
    saved: 0,
    failed: 0,
    errors: [],
  };

  for (const existingPaper of existingPapers) {
    try {
      const work = await openAlexService.fetchWorkById(
        existingPaper.openalexId
      );

      if (!work) {
        throw new Error('OpenAlex work was not found.');
      }

      const normalizedPaper = normalizeOpenAlexPaper(work);

      await upsertPaper(normalizedPaper);

      report.saved++;
    } catch (error) {
      report.failed++;

      report.errors.push({
        openalexId: existingPaper.openalexId,
        title: existingPaper.title,
        message: error.message,
      });
    }
  }

  return report;
}

async function runSourceSync(syncFunction, limit) {
  try {
    const result = await syncFunction(limit);

    return {
      success: result.failed === 0,
      ...result,
    };
  } catch (error) {
    return {
      success: false,
      fetched: 0,
      saved: 0,
      failed: 0,
      errors: [],
      error: error.message,
    };
  }
}

async function syncPapers({ limit = DEFAULT_SYNC_LIMIT } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new RangeError('Sync limit must be an integer between 1 and 100.');
  }

  const startedAt = new Date();

  const report = {
    startedAt,
    sources: {},
  };

  report.sources.arxiv = await runSourceSync(syncArxiv, limit);
  report.sources.openalex = await runSourceSync(syncOpenAlex, limit);

  report.finishedAt = new Date();

  report.success =
    report.sources.arxiv.success || report.sources.openalex.success;

  return report;
}

module.exports = {
  syncPapers,
  syncArxiv,
  syncOpenAlex,
  backfillOpenAlex,
};
