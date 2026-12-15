const test = require('node:test');
const assert = require('node:assert/strict');

const config = require('../config');
const {
  fetchWorks,
  fetchWorkById,
  buildUrl,
  buildWorkUrl,
} = require('../services/openalex/openalexClient');

// -------------------- buildUrl --------------------

test('buildUrl creates the OpenAlex works endpoint', () => {
  const url = new URL(buildUrl({
    search: 'machine learning',
    per_page: 10,
  }));

  assert.equal(url.origin, 'https://api.openalex.org');
  assert.equal(url.pathname, '/works');
  assert.equal(url.searchParams.get('search'), 'machine learning');
  assert.equal(url.searchParams.get('per_page'), '10');
});

test('buildUrl includes API key without exposing it in output', () => {
  const url = new URL(buildUrl());

  if (config.openalex.apiKey) {
    assert.equal(
      url.searchParams.get('api_key'),
      config.openalex.apiKey
    );
  } else {
    assert.equal(url.searchParams.has('api_key'), false);
  }
});

test('buildUrl skips empty parameters', () => {
  const url = new URL(buildUrl({
    search: '',
    filter: null,
    per_page: 5,
  }));

  assert.equal(url.searchParams.has('search'), false);
  assert.equal(url.searchParams.has('filter'), false);
  assert.equal(url.searchParams.get('per_page'), '5');
});

// -------------------- buildWorkUrl --------------------

test('buildWorkUrl creates the individual work endpoint', () => {
  const url = new URL(buildWorkUrl('W123'));

  assert.equal(url.origin, 'https://api.openalex.org');
  assert.equal(url.pathname, '/works/W123');
});

test('buildWorkUrl includes API key when configured', () => {
  const url = new URL(buildWorkUrl('W123'));

  if (config.openalex.apiKey) {
    assert.equal(
      url.searchParams.get('api_key'),
      config.openalex.apiKey
    );
  } else {
    assert.equal(url.searchParams.has('api_key'), false);
  }
});

test('buildWorkUrl rejects invalid OpenAlex IDs', () => {
  assert.throws(
    () => buildWorkUrl('invalid-id'),
    {
      name: 'TypeError',
      message: 'Invalid OpenAlex work ID.',
    }
  );

  assert.throws(() => buildWorkUrl(''));
  assert.throws(() => buildWorkUrl('WABC'));
});

// -------------------- fetchWorks --------------------

test('fetchWorks returns parsed JSON on success', async (t) => {
  const originalFetch = global.fetch;

  t.after(() => {
    global.fetch = originalFetch;
  });

  global.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      results: [{ id: 'W123', title: 'Test Paper' }],
    }),
  });

  const result = await fetchWorks({ per_page: 1 });

  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].title, 'Test Paper');
});

test('fetchWorks handles HTTP 429 without retrying', async (t) => {
  const originalFetch = global.fetch;
  let calls = 0;

  t.after(() => {
    global.fetch = originalFetch;
  });

  global.fetch = async () => {
    calls++;

    return {
      ok: false,
      status: 429,
      headers: {
        get: () => '5',
      },
    };
  };

  await assert.rejects(
    fetchWorks({ per_page: 1 }),
    (error) => error.code === 'UPSTREAM_RATE_LIMITED'
  );

  assert.equal(calls, 1);
});

test('fetchWorks retries a server error', async (t) => {
  const originalFetch = global.fetch;
  let calls = 0;

  t.after(() => {
    global.fetch = originalFetch;
  });

  global.fetch = async () => {
    calls++;

    if (calls === 1) {
      return {
        ok: false,
        status: 500,
        headers: { get: () => null },
      };
    }

    return {
      ok: true,
      status: 200,
      json: async () => ({ results: [] }),
    };
  };

  const result = await fetchWorks({ per_page: 1 });

  assert.deepEqual(result.results, []);
  assert.equal(calls, 2);
});

test('fetchWorks rejects invalid JSON', async (t) => {
  const originalFetch = global.fetch;

  t.after(() => {
    global.fetch = originalFetch;
  });

  global.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => {
      throw new SyntaxError('Invalid JSON');
    },
  });

  await assert.rejects(
    fetchWorks({ per_page: 1 }),
    (error) => error.code === 'UPSTREAM_BAD_RESPONSE'
  );
});

// -------------------- fetchWorkById --------------------

test('fetchWorkById returns an individual work on success', async (t) => {
  const originalFetch = global.fetch;

  t.after(() => {
    global.fetch = originalFetch;
  });

  global.fetch = async (url) => {
    assert.match(url, /\/works\/W123/);

    return {
      ok: true,
      status: 200,
      json: async () => ({
        id: 'https://openalex.org/W123',
        title: 'Test Individual Paper',
      }),
    };
  };

  const result = await fetchWorkById('W123');

  assert.equal(result.title, 'Test Individual Paper');
  assert.equal(result.id, 'https://openalex.org/W123');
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