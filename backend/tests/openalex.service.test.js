
const test = require('node:test');
const assert = require('node:assert/strict');

const config = require('../config');
const {
  buildFilters,
  searchPapers,
  fetchWorkById,
  fetchAllPapers,
} = require('../services/openalex');

const originalInterval = config.openalex.minIntervalMs;
const originalFetch = global.fetch;

// Disable waiting between requests during tests.
config.openalex.minIntervalMs = 0;

test.after(() => {
  config.openalex.minIntervalMs = originalInterval;
  global.fetch = originalFetch;
});

function mockResponse(results = [], nextCursor = null, count = results.length) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      meta: {
        count,
        next_cursor: nextCursor,
      },
      results,
    }),
  };
}

function sampleWork(id, title) {
  return {
    id: `https://openalex.org/${id}`,
    title,
    authorships: [],
    topics: [],
  };
}

// -------------------- Filters --------------------

test('buildFilters creates publication date filters', () => {
  const filter = buildFilters({
    fromYear: 2020,
    toYear: 2024,
  });

  assert.equal(
    filter,
    'from_publication_date:2020-01-01,to_publication_date:2024-12-31'
  );
});

test('buildFilters creates category and field filters', () => {
  const filter = buildFilters({
    categories: ['Artificial Intelligence', 'Machine Learning'],
    fieldId: '17',
  });

  assert.equal(
    filter,
    'primary_topic.field.id:17,topics.subfield.display_name:Artificial Intelligence|Machine Learning'
  );
});

test('buildFilters handles empty parameters', () => {
  assert.equal(buildFilters({}), '');
  assert.equal(buildFilters({ categories: [] }), '');
});

// -------------------- Search Papers --------------------

test('searchPapers applies Computer Science and current-date filters', async (t) => {
  const previousFetch = global.fetch;

  t.after(() => {
    global.fetch = previousFetch;
  });

  global.fetch = async (url) => {
    const parsedUrl = new URL(url);
    const filter = parsedUrl.searchParams.get('filter');
    const today = new Date().toISOString().slice(0, 10);

    assert.equal(parsedUrl.searchParams.get('search'), 'machine learning');
    assert.equal(parsedUrl.searchParams.get('per_page'), '10');
    assert.equal(parsedUrl.searchParams.get('cursor'), '*');

    assert.ok(filter.includes('primary_topic.field.id:17'));
    assert.ok(filter.includes(`to_publication_date:${today}`));

    return mockResponse(
      [sampleWork('W123', 'Machine Learning Paper')],
      'next-cursor',
      100
    );
  };

  const result = await searchPapers({
    q: 'machine learning',
    perPage: 10,
  });

  assert.equal(result.papers.length, 1);
  assert.equal(result.papers[0].openalexId, 'W123');
  assert.equal(result.papers[0].title, 'Machine Learning Paper');

  assert.deepEqual(result.pagination, {
    count: 100,
    perPage: 10,
    nextCursor: 'next-cursor',
  });
});

test('searchPapers handles empty results', async (t) => {
  const previousFetch = global.fetch;

  t.after(() => {
    global.fetch = previousFetch;
  });

  global.fetch = async () => mockResponse([], null, 0);

  const result = await searchPapers({ q: 'unknown paper' });

  assert.deepEqual(result.papers, []);
  assert.equal(result.pagination.count, 0);
  assert.equal(result.pagination.nextCursor, null);
});

// -------------------- Fetch Work By ID --------------------

test('fetchWorkById fetches and normalizes an individual work', async (t) => {
  const previousFetch = global.fetch;

  t.after(() => {
    global.fetch = previousFetch;
  });

  global.fetch = async (url) => {
    const parsedUrl = new URL(url);

    assert.equal(parsedUrl.pathname, '/works/W123');

    return {
      ok: true,
      status: 200,
      json: async () => sampleWork('W123', 'Individual Research Paper'),
    };
  };

  const result = await fetchWorkById('W123');

  assert.equal(result.openalexId, 'W123');
  assert.equal(result.title, 'Individual Research Paper');
});

test('fetchWorkById rejects invalid OpenAlex IDs', async () => {
  await assert.rejects(
    fetchWorkById('invalid-id'),
    {
      name: 'TypeError',
      message: 'Invalid OpenAlex work ID.',
    }
  );
});

// -------------------- Fetch All Papers --------------------

test('fetchAllPapers fetches multiple cursor pages', async (t) => {
  const previousFetch = global.fetch;
  let calls = 0;

  t.after(() => {
    global.fetch = previousFetch;
  });

  global.fetch = async (url) => {
    calls++;

    const parsedUrl = new URL(url);

    if (calls === 1) {
      assert.equal(parsedUrl.searchParams.get('cursor'), '*');

      return mockResponse(
        [sampleWork('W1', 'Paper One')],
        'cursor-page-2',
        2
      );
    }

    assert.equal(
      parsedUrl.searchParams.get('cursor'),
      'cursor-page-2'
    );

    return mockResponse(
      [sampleWork('W2', 'Paper Two')],
      null,
      2
    );
  };

  const result = await fetchAllPapers({
    maxResults: 2,
    perPage: 1,
  });

  assert.equal(calls, 2);
  assert.equal(result.papers.length, 2);

  assert.deepEqual(
    result.papers.map((paper) => paper.openalexId),
    ['W1', 'W2']
  );

  assert.equal(result.pagination.fetched, 2);
  assert.equal(result.pagination.count, 2);
  assert.equal(result.pagination.nextCursor, null);
});
