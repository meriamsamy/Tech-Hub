
const test = require('node:test');
const assert = require('node:assert/strict');

const { createPaperSearchService } = require('../services/papers/paperSearchService');

function createDependencies({
  arxivResult = { papers: [] },
  openAlexResult = { papers: [] },
  localResult = { papers: [], total: 0 },
  arxivError = null,
  openAlexError = null,
} = {}) {
  const calls = {
    arxiv: [],
    openAlex: [],
    save: [],
    local: [],
  };

  const dependencies = {
    arxivService: {
      searchPapers: async (params) => {
        calls.arxiv.push(params);
        if (arxivError) throw arxivError;
        return arxivResult;
      },
    },

    openAlexService: {
      searchPapers: async (params) => {
        calls.openAlex.push(params);
        if (openAlexError) throw openAlexError;
        return openAlexResult;
      },
    },

    repository: {
      upsertManySafely: async (papers) => {
        calls.save.push(papers);
        return { fetched: papers.length, savedCount: papers.length, failedCount: 0, failed: [] };
      },

      searchLocalPapers: async (params) => {
        calls.local.push(params);
        return localResult;
      },
    },

    normalizers: {
      normalizeArxivPaper: (paper) => ({ ...paper, normalizedBy: 'arxiv' }),
      normalizeOpenAlexPaper: (paper) => ({ ...paper, normalizedBy: 'openalex' }),
    },
  };

  return { dependencies, calls };
}

const searchParams = {
  q: 'machine learning',
  terms: ['machine', 'learning'],
  categories: ['cs.AI', 'cs.LG'],
  page: 1,
  limit: 10,
  start: 0,
  sortBy: 'relevance',
  sortOrder: 'descending',
};

test('searches local and external sources when query is provided', async () => {
  const { dependencies, calls } = createDependencies({
    arxivResult: { papers: [{ title: 'Arxiv paper' }] },
    openAlexResult: { papers: [{ title: 'OpenAlex paper' }] },
    localResult: { papers: [{ title: 'Saved paper' }], total: 1 },
  });

  const service = createPaperSearchService(dependencies);
  const result = await service.searchPapers(searchParams);

  assert.equal(calls.arxiv.length, 1);
  assert.equal(calls.openAlex.length, 1);
  assert.equal(calls.save.length, 1);
  assert.equal(calls.local.length, 1);
  assert.equal(result.total, 1);
});

test('does not call external sources when query is empty', async () => {
  const { dependencies, calls } = createDependencies();
  const service = createPaperSearchService(dependencies);

  await service.searchPapers({ ...searchParams, q: '', terms: [] });

  assert.equal(calls.arxiv.length, 0);
  assert.equal(calls.openAlex.length, 0);
  assert.equal(calls.save.length, 0);
  assert.equal(calls.local.length, 1);
});

test('continues with OpenAlex when arXiv fails', async () => {
  const { dependencies, calls } = createDependencies({
    arxivError: new Error('arXiv unavailable'),
    openAlexResult: { papers: [{ title: 'OpenAlex paper' }] },
  });

  const service = createPaperSearchService(dependencies);
  await service.searchPapers(searchParams);

  assert.equal(calls.openAlex.length, 1);
  assert.equal(calls.save.length, 1);
  assert.equal(calls.local.length, 1);
});

test('continues with arXiv when OpenAlex fails', async () => {
  const { dependencies, calls } = createDependencies({
    arxivResult: { papers: [{ title: 'Arxiv paper' }] },
    openAlexError: new Error('OpenAlex unavailable'),
  });

  const service = createPaperSearchService(dependencies);
  await service.searchPapers(searchParams);

  assert.equal(calls.arxiv.length, 1);
  assert.equal(calls.save.length, 1);
  assert.equal(calls.local.length, 1);
});

test('returns local results when both external sources fail', async () => {
  const { dependencies, calls } = createDependencies({
    arxivError: new Error('arXiv unavailable'),
    openAlexError: new Error('OpenAlex unavailable'),
    localResult: { papers: [{ title: 'Saved paper' }], total: 1 },
  });

  const service = createPaperSearchService(dependencies);
  const result = await service.searchPapers(searchParams);

  assert.equal(calls.save.length, 0);
  assert.equal(calls.local.length, 1);
  assert.equal(result.total, 1);
});
