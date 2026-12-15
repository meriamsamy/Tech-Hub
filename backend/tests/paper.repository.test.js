
const test = require('node:test');
const assert = require('node:assert/strict');

const Paper = require('../models/Paper');

const {
  buildSourceQuery,
  buildIdentifierQuery,
  buildPaperSearchQuery,
  mergePaperData,
  searchLocalPapers,
  findPaperByArxivId,
  upsertPaper,
  upsertMany,
} = require('../services/papers/paperRepository');

// -------------------- Source Queries --------------------

test('buildSourceQuery creates queries for source IDs', () => {
  assert.deepEqual(
    buildSourceQuery([
      { name: 'arxiv', externalId: '2401.12345' },
      { name: 'openalex', externalId: 'W123456' },
    ]),
    [
      {
        sources: {
          $elemMatch: {
            name: 'arxiv',
            externalId: '2401.12345',
          },
        },
      },
      {
        sources: {
          $elemMatch: {
            name: 'openalex',
            externalId: 'W123456',
          },
        },
      },
    ]
  );
});

test('buildSourceQuery ignores invalid source records', () => {
  assert.deepEqual(
    buildSourceQuery([
      null,
      {},
      { name: 'arxiv' },
      { name: 'openalex', externalId: 'W123' },
    ]),
    [
      {
        sources: {
          $elemMatch: {
            name: 'openalex',
            externalId: 'W123',
          },
        },
      },
    ]
  );
});

// -------------------- Identifier Queries --------------------

test('buildIdentifierQuery includes DOI and dedicated source IDs', () => {
  assert.deepEqual(
    buildIdentifierQuery({
      doi: 'https://doi.org/10.1234/ABC',
      arxivId: '2401.12345',
      openalexId: 'W123456',
    }),
    {
      $or: [
        { doi: '10.1234/abc' },
        { arxivId: '2401.12345' },
        { openalexId: 'W123456' },
      ],
    }
  );
});

test('buildIdentifierQuery supports source IDs only', () => {
  assert.deepEqual(
    buildIdentifierQuery({
      arxivId: '2401.12345',
    }),
    { arxivId: '2401.12345' }
  );
});

test('buildIdentifierQuery keeps legacy source lookup', () => {
  assert.deepEqual(
    buildIdentifierQuery({
      sources: [
        { name: 'openalex', externalId: 'W123456' },
      ],
    }),
    {
      sources: {
        $elemMatch: {
          name: 'openalex',
          externalId: 'W123456',
        },
      },
    }
  );
});

test('buildIdentifierQuery returns null without identifiers', () => {
  assert.equal(
    buildIdentifierQuery({ title: 'Paper without IDs' }),
    null
  );
});

// -------------------- Local Search Query --------------------

const computerScienceFilter = {
  $or: [
    {
      sources: {
        $elemMatch: { name: 'arxiv' },
      },
    },
    {
      $and: [
        {
          sources: {
            $elemMatch: { name: 'openalex' },
          },
        },
        { primaryFieldId: '17' },
      ],
    },
  ],
};

test('buildPaperSearchQuery searches text', () => {
  assert.deepEqual(
    buildPaperSearchQuery({ q: 'machine learning' }),
    {
      $and: [
        computerScienceFilter,
        { $text: { $search: 'machine learning' } },
      ],
    }
  );
});

test('buildPaperSearchQuery filters by categories', () => {
  assert.deepEqual(
    buildPaperSearchQuery({
      categories: ['cs.AI', 'cs.LG'],
    }),
    {
      $and: [
        computerScienceFilter,
        { categories: { $in: ['cs.AI', 'cs.LG'] } },
      ],
    }
  );
});

test('buildPaperSearchQuery filters by year range', () => {
  assert.deepEqual(
    buildPaperSearchQuery({
      fromYear: 2020,
      toYear: 2025,
    }),
    {
      $and: [
        computerScienceFilter,
        {
          year: {
            $gte: 2020,
            $lte: 2025,
          },
        },
      ],
    }
  );
});

test('buildPaperSearchQuery combines text, categories and year range', () => {
  assert.deepEqual(
    buildPaperSearchQuery({
      q: 'neural networks',
      categories: ['cs.AI'],
      fromYear: 2020,
      toYear: 2025,
    }),
    {
      $and: [
        computerScienceFilter,
        { $text: { $search: 'neural networks' } },
        { categories: { $in: ['cs.AI'] } },
        {
          year: {
            $gte: 2020,
            $lte: 2025,
          },
        },
      ],
    }
  );
});

test('buildPaperSearchQuery applies Computer Science filter without other filters', () => {
  assert.deepEqual(
    buildPaperSearchQuery(),
    {
      $and: [computerScienceFilter],
    }
  );
});
// -------------------- Local Search Execution --------------------

test('searchLocalPapers returns papers and total count', async (t) => {
  const originalFind = Paper.find;
  const originalCountDocuments = Paper.countDocuments;

  const expectedPapers = [
    { title: 'Paper One' },
    { title: 'Paper Two' },
  ];

  Paper.find = () => ({
    sort() {
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => expectedPapers,
  });

  Paper.countDocuments = async () => 2;

  t.after(() => {
    Paper.find = originalFind;
    Paper.countDocuments = originalCountDocuments;
  });

  const result = await searchLocalPapers();

  assert.deepEqual(result.papers, expectedPapers);
  assert.equal(result.total, 2);
});

test('searchLocalPapers sorts by last updated date', async (t) => {
  const originalFind = Paper.find;
  const originalCountDocuments = Paper.countDocuments;

  let receivedSort;

  Paper.find = () => ({
    sort(value) {
      receivedSort = value;
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => [],
  });

  Paper.countDocuments = async () => 0;

  t.after(() => {
    Paper.find = originalFind;
    Paper.countDocuments = originalCountDocuments;
  });

  await searchLocalPapers({
    sortBy: 'lastUpdatedDate',
    sortOrder: 'ascending',
  });

  assert.deepEqual(receivedSort, {
    lastSyncedAt: 1,
  });
});


test('searchLocalPapers sorts by published date ascending', async (t) => {
  const originalFind = Paper.find;
  const originalCountDocuments = Paper.countDocuments;

  let receivedSort;

  Paper.find = () => ({
    sort(value) {
      receivedSort = value;
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => [],
  });

  Paper.countDocuments = async () => 0;

  t.after(() => {
    Paper.find = originalFind;
    Paper.countDocuments = originalCountDocuments;
  });

  await searchLocalPapers({
    sortBy: 'submittedDate',
    sortOrder: 'ascending',
  });

  assert.deepEqual(receivedSort, {
    publishedDate: 1,
  });
});

test('searchLocalPapers sorts by published date descending', async (t) => {
  const originalFind = Paper.find;
  const originalCountDocuments = Paper.countDocuments;

  let receivedSort;

  Paper.find = () => ({
    sort(value) {
      receivedSort = value;
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => [],
  });

  Paper.countDocuments = async () => 0;

  t.after(() => {
    Paper.find = originalFind;
    Paper.countDocuments = originalCountDocuments;
  });

  await searchLocalPapers({
    sortBy: 'submittedDate',
    sortOrder: 'descending',
  });

  assert.deepEqual(receivedSort, {
    publishedDate: -1,
  });
});

test('searchLocalPapers sorts by relevance when search query exists', async (t) => {
  const originalFind = Paper.find;
  const originalCountDocuments = Paper.countDocuments;

  let receivedSort;
  let receivedProjection;

  Paper.find = (query, projection) => {
    receivedProjection = projection;

    return {
      sort(value) {
        receivedSort = value;
        return this;
      },
      skip() {
        return this;
      },
      limit() {
        return this;
      },
      lean: async () => [],
    };
  };

  Paper.countDocuments = async () => 0;

  t.after(() => {
    Paper.find = originalFind;
    Paper.countDocuments = originalCountDocuments;
  });

  await searchLocalPapers({
    q: 'machine learning',
    sortBy: 'relevance',
  });

  assert.deepEqual(receivedProjection, {
    score: { $meta: 'textScore' },
  });

  assert.deepEqual(receivedSort, {
    score: { $meta: 'textScore' },
    publishedDate: -1,
  });
});

test('searchLocalPapers uses published date when relevance has no query', async (t) => {
  const originalFind = Paper.find;
  const originalCountDocuments = Paper.countDocuments;

  let receivedSort;

  Paper.find = () => ({
    sort(value) {
      receivedSort = value;
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => [],
  });

  Paper.countDocuments = async () => 0;

  t.after(() => {
    Paper.find = originalFind;
    Paper.countDocuments = originalCountDocuments;
  });

  await searchLocalPapers({
    sortBy: 'relevance',
    sortOrder: 'ascending',
  });

  assert.deepEqual(receivedSort, {
    publishedDate: 1,
  });
});

test('searchLocalPapers applies pagination correctly', async (t) => {
  const originalFind = Paper.find;
  const originalCountDocuments = Paper.countDocuments;

  let receivedSkip;
  let receivedLimit;

  Paper.find = () => ({
    sort() {
      return this;
    },
    skip(value) {
      receivedSkip = value;
      return this;
    },
    limit(value) {
      receivedLimit = value;
      return this;
    },
    lean: async () => [],
  });

  Paper.countDocuments = async () => 0;

  t.after(() => {
    Paper.find = originalFind;
    Paper.countDocuments = originalCountDocuments;
  });

  await searchLocalPapers({
    start: 20,
    limit: 10,
  });

  assert.equal(receivedSkip, 20);
  assert.equal(receivedLimit, 10);
});

// -------------------- Find Paper By arXiv ID --------------------

test('findPaperByArxivId searches using dedicated arXiv ID and legacy source ID', async (t) => {
  const originalFindOne = Paper.findOne;

  let receivedQuery;

  const expectedPaper = {
    title: 'Machine Learning Paper',
    arxivId: '2401.12345',
  };

  Paper.findOne = (query) => {
    receivedQuery = query;

    return {
      lean: async () => expectedPaper,
    };
  };

  t.after(() => {
    Paper.findOne = originalFindOne;
  });

  const result = await findPaperByArxivId('2401.12345');

  assert.deepEqual(receivedQuery, {
    $or: [
      { arxivId: '2401.12345' },
      {
        sources: {
          $elemMatch: {
            name: 'arxiv',
            externalId: '2401.12345',
          },
        },
      },
    ],
  });

  assert.deepEqual(result, expectedPaper);
});

test('findPaperByArxivId trims the provided ID', async (t) => {
  const originalFindOne = Paper.findOne;

  let receivedQuery;

  Paper.findOne = (query) => {
    receivedQuery = query;

    return {
      lean: async () => null,
    };
  };

  t.after(() => {
    Paper.findOne = originalFindOne;
  });

  const result = await findPaperByArxivId(' 2401.12345 ');

  assert.equal(result, null);
  assert.deepEqual(receivedQuery.$or[0], {
    arxivId: '2401.12345',
  });
});
// -------------------- Paper Merging --------------------

test('mergePaperData combines fields, authors, categories and sources', () => {
  const existing = {
    title: 'Original Title',
    abstract: 'Original abstract',
    authors: ['Alice'],
    categories: ['AI'],
    sources: [
      { name: 'arxiv', externalId: '2401.12345' },
    ],
    doi: null,
  };

  const incoming = {
    title: 'Updated Title',
    abstract: 'Updated abstract',
    authors: ['Alice', 'Bob'],
    categories: ['AI', 'Machine Learning'],
    sources: [
      { name: 'arxiv', externalId: '2401.12345' },
      { name: 'openalex', externalId: 'W123456' },
    ],
    doi: '10.1234/example',
  };

  mergePaperData(existing, incoming);

  assert.equal(existing.title, 'Updated Title');
  assert.equal(existing.abstract, 'Updated abstract');
  assert.deepEqual(existing.authors, ['Alice', 'Bob']);
  assert.deepEqual(existing.categories, ['AI', 'Machine Learning']);
  assert.equal(existing.sources.length, 2);
  assert.equal(existing.doi, '10.1234/example');
  assert.ok(existing.lastSyncedAt instanceof Date);
});

test('mergePaperData combines dedicated source IDs', () => {
  const existing = {
    title: 'Original Title',
    arxivId: '2401.12345',
    openalexId: null,
    authors: ['Alice'],
    categories: ['AI'],
    sources: [
      { name: 'arxiv', externalId: '2401.12345' },
    ],
  };

  const incoming = {
    title: 'Updated Title',
    arxivId: null,
    openalexId: 'W123456',
    authors: ['Bob'],
    categories: ['Machine Learning'],
    sources: [
      { name: 'openalex', externalId: 'W123456' },
    ],
  };

  mergePaperData(existing, incoming);

  assert.equal(existing.arxivId, '2401.12345');
  assert.equal(existing.openalexId, 'W123456');
  assert.equal(existing.sources.length, 2);
});

test('mergePaperData preserves existing values when incoming fields are empty', () => {
  const existing = {
    title: 'Existing Title',
    abstract: 'Existing abstract',
    authors: ['Alice'],
    categories: ['AI'],
    sources: [],
  };

  mergePaperData(existing, {
    title: '',
    abstract: '',
    authors: [],
    categories: [],
    sources: [],
  });

  assert.equal(existing.title, 'Existing Title');
  assert.equal(existing.abstract, 'Existing abstract');
  assert.deepEqual(existing.authors, ['Alice']);
  assert.deepEqual(existing.categories, ['AI']);
});

// -------------------- Upsert --------------------

test('upsertPaper rejects papers without identifiers', async () => {
  await assert.rejects(
    () => upsertPaper({ title: 'Paper without IDs' }),
    /Paper must have a DOI or at least one source ID/
  );
});

test('upsertPaper rejects conflicting identifiers matching multiple papers', async (t) => {
  const originalFind = Paper.find;

  Paper.find = async () => [
    { title: 'Paper matched by DOI' },
    { title: 'Paper matched by arXiv ID' },
  ];

  t.after(() => {
    Paper.find = originalFind;
  });

  await assert.rejects(
    () =>
      upsertPaper({
        doi: '10.1234/example',
        arxivId: '2401.12345',
        sources: [
          { name: 'arxiv', externalId: '2401.12345' },
        ],
      }),
    /Conflicting paper identifiers match multiple existing papers/
  );
});

test('upsertPaper updates an existing paper', async (t) => {
  const originalFind = Paper.find;

  const existing = {
    title: 'Old Title',
    authors: ['Alice'],
    categories: ['AI'],
    sources: [
      { name: 'arxiv', externalId: '2401.12345' },
    ],
    save: async function () {
      return this;
    },
  };

  Paper.find = async () => [existing];

  t.after(() => {
    Paper.find = originalFind;
  });

  const result = await upsertPaper({
    title: 'New Title',
    authors: ['Bob'],
    categories: ['Machine Learning'],
    sources: [
      { name: 'openalex', externalId: 'W123456' },
    ],
  });

  assert.equal(result.title, 'New Title');
  assert.deepEqual(result.authors, ['Alice', 'Bob']);
  assert.equal(result.sources.length, 2);
});

test('upsertPaper creates a new paper when no match exists', async (t) => {
  const originalFind = Paper.find;
  const originalCreate = Paper.create;

  Paper.find = async () => [];

  Paper.create = async (data) => ({
    ...data,
    created: true,
  });

  t.after(() => {
    Paper.find = originalFind;
    Paper.create = originalCreate;
  });

  const result = await upsertPaper({
    title: 'New Paper',
    doi: '10.1234/new',
    sources: [
      { name: 'arxiv', externalId: '2401.12345' },
    ],
  });

  assert.equal(result.created, true);
  assert.equal(result.title, 'New Paper');
});

test('upsertPaper handles duplicate key errors by finding and merging', async (t) => {
  const originalFind = Paper.find;
  const originalFindOne = Paper.findOne;
  const originalCreate = Paper.create;

  const existing = {
    title: 'Existing Paper',
    authors: ['Alice'],
    categories: ['AI'],
    sources: [
      { name: 'arxiv', externalId: '2401.12345' },
    ],
    save: async function () {
      return this;
    },
  };

  Paper.find = async () => [];
  Paper.findOne = async () => existing;

  Paper.create = async () => {
    const error = new Error('Duplicate key');
    error.code = 11000;
    throw error;
  };

  t.after(() => {
    Paper.find = originalFind;
    Paper.findOne = originalFindOne;
    Paper.create = originalCreate;
  });

  const result = await upsertPaper({
    title: 'Updated Paper',
    sources: [
      { name: 'openalex', externalId: 'W123456' },
    ],
  });

  assert.equal(result.title, 'Updated Paper');
  assert.equal(result.sources.length, 2);
});

// -------------------- Upsert Many --------------------

test('upsertMany rejects non-array input', async () => {
  await assert.rejects(
    () => upsertMany('invalid'),
    /Papers must be an array/
  );
});

test('upsertMany processes papers in order', async (t) => {
  const originalFind = Paper.find;
  const originalCreate = Paper.create;

  Paper.find = async () => [];
  Paper.create = async (data) => data;

  t.after(() => {
    Paper.find = originalFind;
    Paper.create = originalCreate;
  });

  const results = await upsertMany([
    {
      title: 'Paper One',
      sources: [{ name: 'arxiv', externalId: '2401.11111' }],
    },
    {
      title: 'Paper Two',
      sources: [{ name: 'openalex', externalId: 'W222222' }],
    },
  ]);

  assert.equal(results.length, 2);
  assert.equal(results[0].title, 'Paper One');
  assert.equal(results[1].title, 'Paper Two');
});
