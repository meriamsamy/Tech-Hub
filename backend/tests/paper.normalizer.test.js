
const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeArxivPaper,
  normalizeOpenAlexPaper,
  normalizeDoi,
  normalizeAuthors,
  normalizeCategories,
} = require('../services/papers/paperNormalizer');

test('normalizeArxivPaper converts arXiv data to the unified schema', () => {
  const paper = normalizeArxivPaper({
    arxivId: '2401.12345',
    title: 'Test Paper',
    authors: ['Author One', 'Author Two'],
    abstract: 'Paper abstract',
    published: '2024-01-15T10:00:00Z',
    year: 2024,
    primaryCategory: 'cs.AI',
    categories: ['cs.AI', 'cs.LG'],
    doi: 'https://doi.org/10.1234/TEST',
    url: 'https://arxiv.org/abs/2401.12345',
    pdfUrl: 'https://arxiv.org/pdf/2401.12345',
    journalRef: 'Test Journal',
  });

  assert.equal(paper.title, 'Test Paper');
  assert.deepEqual(paper.authors, ['Author One', 'Author Two']);
  assert.equal(paper.year, 2024);
  assert.equal(paper.doi, '10.1234/test');

  assert.deepEqual(paper.sources, [
    { name: 'arxiv', externalId: '2401.12345' },
  ]);
});

test('normalizeOpenAlexPaper converts OpenAlex data to the unified schema', () => {
  const paper = normalizeOpenAlexPaper({
    openalexId: 'W123456',
    title: 'Another Paper',
    authors: ['Author A'],
    abstract: 'Another abstract',
    publishedDate: '2023-06-20',
    year: 2023,
    primaryCategory: 'Machine Learning',
    categories: ['Machine Learning'],
    doi: '10.1234/example',
    url: 'https://example.com/paper',
    pdfUrl: null,
  });

  assert.equal(paper.title, 'Another Paper');
  assert.equal(paper.year, 2023);
  assert.equal(paper.doi, '10.1234/example');

  assert.deepEqual(paper.sources, [
    { name: 'openalex', externalId: 'W123456' },
  ]);
});

test('normalizers remove duplicate and empty authors', () => {
  assert.deepEqual(
    normalizeAuthors(['Alice', '', 'Bob', 'Alice', null]),
    ['Alice', 'Bob']
  );
});

test('normalizers remove duplicate and empty categories', () => {
  assert.deepEqual(
    normalizeCategories(['AI', '', 'ML', 'AI', null]),
    ['AI', 'ML']
  );
});

test('normalizeDoi handles DOI URLs and plain DOI values', () => {
  assert.equal(
    normalizeDoi('https://doi.org/10.1234/ABC'),
    '10.1234/abc'
  );

  assert.equal(
    normalizeDoi('10.1234/ABC'),
    '10.1234/abc'
  );

  assert.equal(normalizeDoi(null), null);
});

test('normalizer handles missing optional fields', () => {
  const paper = normalizeOpenAlexPaper({
    openalexId: 'W999',
    title: 'Minimal Paper',
  });

  assert.deepEqual(paper.authors, []);
  assert.deepEqual(paper.categories, []);
  assert.equal(paper.abstract, '');
  assert.equal(paper.publishedDate, null);
  assert.equal(paper.year, null);
  assert.equal(paper.doi, null);
});

test('normalizer rejects invalid papers', () => {
  assert.throws(
    () => normalizeArxivPaper(null),
    (error) => error.code === 'INVALID_PAPER'
  );

  assert.throws(
    () => normalizeArxivPaper({ title: 'Missing ID' }),
    (error) => error.code === 'INVALID_PAPER'
  );
});

test('normalizer rejects unsupported sources', () => {
  const { normalizeArxivPaper } = require('../services/papers/paperNormalizer');

  assert.throws(
    () => {
      const { normalizeSource } = require('../services/papers/paperNormalizer');
      normalizeSource({ title: 'Test', id: '123' }, 'unknown');
    },
    (error) => error.code === 'INVALID_PAPER_SOURCE'
  );
});
