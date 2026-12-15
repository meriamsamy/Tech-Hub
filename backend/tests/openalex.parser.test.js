const test = require('node:test');
const assert = require('node:assert/strict');

const {
  reconstructAbstract,
  normalizeWork,
  parseResponse,
} = require('../services/openalex/openalexParser');

const sampleWork = {
  id: 'https://openalex.org/W2741809807',
  title: 'Attention Is All You Need',
  publication_date: '2017-06-12',
  publication_year: 2017,
  doi: 'https://doi.org/10.48550/arXiv.1706.03762',
  authorships: [
    { author: { display_name: 'Ashish Vaswani' } },
    { author: { display_name: 'Noam Shazeer' } },
  ],
  abstract_inverted_index: {
    Attention: [0],
    Is: [1],
    All: [2],
    You: [3],
    Need: [4],
  },
  primary_topic: {
  field: {
    id: 'https://openalex.org/fields/17',
  },
  subfield: { display_name: 'Artificial Intelligence' },
},
  topics: [
    { subfield: { display_name: 'Artificial Intelligence' } },
    { subfield: { display_name: 'Machine Learning' } },
  ],
  primary_location: {
    landing_page_url: 'https://example.com/paper',
    source: { display_name: 'Example Journal' },
  },
  best_oa_location: {
    pdf_url: 'https://example.com/paper.pdf',
  },
};

test('reconstructAbstract restores words to their original positions', () => {
  const invertedIndex = {
    world: [1],
    Hello: [0],
    '!': [2],
  };

  assert.equal(reconstructAbstract(invertedIndex), 'Hello world !');
});

test('reconstructAbstract handles empty or invalid input', () => {
  assert.equal(reconstructAbstract(null), '');
  assert.equal(reconstructAbstract(undefined), '');
  assert.equal(reconstructAbstract({}), '');
});

test('normalizeWork extracts and normalizes paper fields', () => {
  const paper = normalizeWork(sampleWork);

  assert.equal(paper.openalexId, 'W2741809807');
  assert.equal(paper.title, 'Attention Is All You Need');
  assert.deepEqual(paper.authors, ['Ashish Vaswani', 'Noam Shazeer']);
  assert.equal(paper.abstract, 'Attention Is All You Need');
  assert.equal(paper.publishedDate, '2017-06-12');
  assert.equal(paper.year, 2017);
  assert.equal(paper.primaryCategory, 'Artificial Intelligence');
  assert.equal(paper.primaryFieldId, '17');
  assert.deepEqual(paper.categories, [
    'Artificial Intelligence',
    'Machine Learning',
  ]);
  assert.equal(paper.doi, '10.48550/arxiv.1706.03762');
  assert.equal(paper.url, 'https://example.com/paper');
  assert.equal(paper.pdfUrl, 'https://example.com/paper.pdf');
  assert.equal(paper.journalRef, 'Example Journal');
});

test('normalizeWork handles missing optional fields', () => {
  const paper = normalizeWork({
    id: 'https://openalex.org/W123',
    title: 'Simple Paper',
  });

  assert.deepEqual(paper.authors, []);
  assert.equal(paper.abstract, '');
  assert.equal(paper.year, null);
  assert.equal(paper.primaryCategory, null);
  assert.equal(paper.primaryFieldId, null);
  assert.deepEqual(paper.categories, []);
  assert.equal(paper.doi, null);
  assert.equal(paper.pdfUrl, null);
});

test('normalizeWork rejects invalid records', () => {
  assert.throws(
    () => normalizeWork(null),
    (error) => error.status === 502 && error.code === 'UPSTREAM_BAD_RESPONSE'
  );

  assert.throws(
    () => normalizeWork({ id: 'https://openalex.org/W123' }),
    (error) => error.status === 502 && error.code === 'UPSTREAM_BAD_RESPONSE'
  );
});

test('parseResponse returns normalized papers and metadata', () => {
  const result = parseResponse({
    meta: { count: 1 },
    results: [sampleWork],
  });

  assert.equal(result.papers.length, 1);
  assert.equal(result.papers[0].title, 'Attention Is All You Need');
  assert.deepEqual(result.meta, { count: 1 });
});

test('parseResponse accepts empty results', () => {
  const result = parseResponse({
    meta: { count: 0 },
    results: [],
  });

  assert.deepEqual(result.papers, []);
  assert.equal(result.meta.count, 0);
});

test('parseResponse rejects invalid responses', () => {
  assert.throws(
    () => parseResponse(null),
    (error) => error.status === 502 && error.code === 'UPSTREAM_BAD_RESPONSE'
  );

  assert.throws(
    () => parseResponse({ results: 'invalid' }),
    (error) => error.status === 502 && error.code === 'UPSTREAM_BAD_RESPONSE'
  );
});
