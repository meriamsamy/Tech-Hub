
/**
 * Member 1 — API integration tests for Research Papers.
 * Tests the real Express app while mocking the MongoDB repository.
 * No MongoDB connection or external API access is required.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

// Mock the repository BEFORE loading the Express app.
// The controller destructures these functions when it is loaded.
const repository = require('../services/papers/paperRepository');

let searchCalls;
let findByIdCalls;
let searchResult;
let paperByIdResult;

repository.searchLocalPapers = async (params) => {
  searchCalls.push(params);
  return searchResult;
};

repository.findPaperByArxivId = async (arxivId) => {
  findByIdCalls.push(arxivId);
  return paperByIdResult;
};

const app = require('../server');

let server;
let base;

const paper1 = {
  _id: 'paper-1',
  title: 'Attention Is All You Need',
  authors: ['Ashish Vaswani', 'Noam Shazeer'],
  abstract: 'A paper about transformer models.',
  arxivId: '1706.03762',
  year: 2017,
};

const paper2 = {
  _id: 'paper-2',
  title: 'BERT: Pre-training of Deep Bidirectional Transformers',
  authors: ['Jacob Devlin'],
  abstract: 'A paper about language representation.',
  arxivId: '1810.04805',
  year: 2018,
};

const get = async (route) => {
  const response = await fetch(`${base}${route}`);

  let body;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  return {
    status: response.status,
    body,
    headers: response.headers,
  };
};

test.before(async () => {
  server = app.listen(0);

  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});

test.beforeEach(() => {
  searchCalls = [];
  findByIdCalls = [];

  searchResult = {
    papers: [paper1, paper2],
    total: 5,
  };

  paperByIdResult = paper1;
});

// -------------------- GET /api/papers --------------------

test('GET /api/papers returns papers and pagination from MongoDB', async () => {
  const { status, body } = await get(
    '/api/papers?q=transformer&limit=2&page=1'
  );

  assert.equal(status, 200);
  assert.equal(body.success, true);
  assert.equal(body.source, 'MongoDB');
  assert.equal(body.cached, false);

  assert.deepEqual(body.data, [paper1, paper2]);

  assert.deepEqual(body.pagination, {
    page: 1,
    limit: 2,
    totalResults: 5,
    totalPages: 3,
    hasNextPage: true,
    hasPrevPage: false,
  });

  assert.equal(body.query.q, 'transformer');
  assert.equal(body.query.sortBy, 'relevance');

  assert.equal(searchCalls.length, 1);
});

test('search passes normalized query, category, sorting and pagination to repository', async () => {
  await get(
    '/api/papers?q=graph+neural&category=cs.LG&page=3&limit=5&sortBy=submittedDate&sortOrder=asc'
  );

  assert.equal(searchCalls.length, 1);

  const params = searchCalls[0];

  assert.equal(params.q, 'graph neural');
  assert.deepEqual(params.categories, ['cs.LG']);
  assert.equal(params.sortBy, 'publishedDate');
  assert.equal(params.sortOrder, 'ascending');
  assert.equal(params.limit, 5);
  assert.equal(params.start, 10);
});

test('default parameters use the default AI categories and newest-first sorting', async () => {
  const { status, body } = await get('/api/papers');

  assert.equal(status, 200);
  assert.equal(searchCalls.length, 1);

  const params = searchCalls[0];

  assert.ok(Array.isArray(params.categories));
  assert.ok(params.categories.length > 0);

  assert.equal(params.sortBy, 'publishedDate');
  assert.equal(params.sortOrder, 'descending');
  assert.equal(params.limit, 10);
  assert.equal(params.start, 0);

  assert.equal(body.query.sortBy, 'submittedDate');
});

test('category=all searches without category restrictions', async () => {
  const { status } = await get('/api/papers?category=all');

  assert.equal(status, 200);
  assert.equal(searchCalls.length, 1);
  assert.deepEqual(searchCalls[0].categories, []);
});

test('lastUpdatedDate sorting is passed to the repository', async () => {
  const { status } = await get(
    '/api/papers?sortBy=lastUpdatedDate&sortOrder=desc'
  );

  assert.equal(status, 200);
  assert.equal(searchCalls.length, 1);
  assert.equal(searchCalls[0].sortBy, 'lastUpdatedDate');
  assert.equal(searchCalls[0].sortOrder, 'descending');
});

test('empty results return 200 with empty data and a message', async () => {
  searchResult = {
    papers: [],
    total: 0,
  };

  const { status, body } = await get('/api/papers?q=zzzzqqqq');

  assert.equal(status, 200);
  assert.equal(body.success, true);
  assert.deepEqual(body.data, []);
  assert.equal(body.pagination.totalResults, 0);
  assert.equal(body.pagination.totalPages, 0);
  assert.equal(body.pagination.hasNextPage, false);
  assert.match(body.message, /No papers found/);
});

test('pagination correctly identifies the last page', async () => {
  searchResult = {
    papers: [paper2],
    total: 5,
  };

  const { status, body } = await get('/api/papers?page=3&limit=2');

  assert.equal(status, 200);
  assert.deepEqual(body.pagination, {
    page: 3,
    limit: 2,
    totalResults: 5,
    totalPages: 3,
    hasNextPage: false,
    hasPrevPage: true,
  });

  assert.equal(searchCalls[0].start, 4);
});

test('invalid parameters return 400 without calling the repository', async () => {
  const { status, body } = await get(
    '/api/papers?limit=999&page=-1&sortBy=popularity'
  );

  assert.equal(status, 400);
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'INVALID_PARAMETERS');

  assert.deepEqual(
    body.error.details.map((item) => item.field).sort(),
    ['limit', 'page', 'sortBy']
  );

  assert.equal(searchCalls.length, 0);
  assert.equal(findByIdCalls.length, 0);
});

// -------------------- GET /api/papers/:arxivId --------------------

test('GET /api/papers/:id returns a paper found by the repository', async () => {
  paperByIdResult = paper1;

  const { status, body } = await get('/api/papers/1706.03762');

  assert.equal(status, 200);
  assert.equal(body.success, true);
  assert.equal(body.source, 'MongoDB');
  assert.equal(body.cached, false);
  assert.deepEqual(body.data, paper1);

  assert.deepEqual(findByIdCalls, ['1706.03762']);
  assert.equal(searchCalls.length, 0);
});

test('GET /api/papers/:id supports old-style arXiv IDs', async () => {
  const oldStylePaper = {
    ...paper1,
    arxivId: 'hep-th/9901001',
  };

  paperByIdResult = oldStylePaper;

  const { status, body } = await get(
    '/api/papers/hep-th/9901001'
  );

  assert.equal(status, 200);
  assert.equal(body.data.arxivId, 'hep-th/9901001');

  assert.deepEqual(findByIdCalls, ['hep-th/9901001']);
});

test('unknown paper ID returns 404', async () => {
  paperByIdResult = null;

  const { status, body } = await get('/api/papers/9999.99999');

  assert.equal(status, 404);
  assert.equal(body.success, false);
  assert.equal(body.message, 'Paper not found.');

  assert.deepEqual(findByIdCalls, ['9999.99999']);
});

test('malformed arXiv ID returns 400 without querying the repository', async () => {
  const { status, body } = await get('/api/papers/not-an-id');

  assert.equal(status, 400);
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'INVALID_ARXIV_ID');

  assert.equal(findByIdCalls.length, 0);
});

// -------------------- Shared API behaviour --------------------

test('unknown API route returns JSON 404', async () => {
  const { status, body } = await get('/api/nope');

  assert.equal(status, 404);
  assert.equal(body.success, false);
});

test('placeholder routes return 501', async () => {
  const routes = [
    '/api/models',
    '/api/lists',
    '/api/accounts',
    '/api/auth',
    '/api/landing',
    '/api/profile/lists',
  ];

  for (const route of routes) {
    const { status, body } = await get(route);

    assert.equal(status, 501, route);
    assert.equal(body.error.code, 'NOT_IMPLEMENTED', route);
  }
});

test('health endpoint works', async () => {
  const { status } = await get('/api/health');

  assert.equal(status, 200);
});
