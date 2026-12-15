// Member 1 — unit tests for the arXiv XML parser and the query validator.
// NOTE: fixtures are hand-written in arXiv's documented Atom format, not captured from the live API.
process.env.ARXIV_MIN_INTERVAL_MS = '0';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { parseFeed } = require('../services/arxiv/arxivParser');
const { buildSearchQuery } = require('../services/arxiv');
const { validatePapersQuery, validateArxivId } = require('../validators/papersValidator');

const fixture = (name) => fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');

test('parseFeed extracts and normalises every required field', () => {
  const { papers, totalResults, startIndex, itemsPerPage } = parseFeed(fixture('arxiv-sample.xml'));
  assert.equal(papers.length, 2);
  assert.deepEqual([totalResults, startIndex, itemsPerPage], [12345, 0, 2]);

  const [p] = papers;
  assert.equal(p.arxivId, '1706.03762');
  assert.equal(p.version, 7);
  assert.equal(p.title, 'Attention Is All You Need'); // newline collapsed
  assert.deepEqual(p.authors, ['Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar']);
  assert.match(p.abstract, /^The dominant sequence transduction models/);
  assert.ok(p.abstract.includes('networks & an encoder')); // entity decoded
  assert.ok(!/\n/.test(p.abstract));
  assert.equal(p.published, '2017-06-12T17:57:34Z');
  assert.equal(p.updated, '2023-08-02T00:41:18Z');
  assert.equal(p.year, 2017);
  assert.equal(p.primaryCategory, 'cs.CL');
  assert.deepEqual(p.categories, ['cs.CL', 'cs.LG']);
  assert.equal(p.url, 'https://arxiv.org/abs/1706.03762');
  assert.equal(p.pdfUrl, 'https://arxiv.org/pdf/1706.03762v7');
  assert.equal(p.doi, null);
  assert.equal(p.journalRef, null);
});

test('parseFeed handles old-style ids, single author/category, doi and journal ref', () => {
  const { papers } = parseFeed(fixture('arxiv-sample.xml'));
  const p = papers[1];
  assert.equal(p.arxivId, 'cs/0112017');
  assert.equal(p.version, 1);
  assert.equal(p.title, 'An Old-Style Identifier Paper (2001)'); // "(2001)" stays text
  assert.deepEqual(p.authors, ['Jane Q. Researcher']);
  assert.deepEqual(p.categories, ['cs.AI']);
  assert.equal(p.url, 'https://arxiv.org/abs/cs/0112017');
  assert.equal(p.doi, '10.1000/example.doi');
  assert.equal(p.journalRef, 'Example Journal 12 (2001) 1-10');
});

test('parseFeed returns an empty list for zero results', () => {
  const result = parseFeed(fixture('arxiv-empty.xml'));
  assert.deepEqual(result.papers, []);
  assert.equal(result.totalResults, 0);
});

test('parseFeed turns an arXiv error entry into a 502 ApiError', () => {
  assert.throws(() => parseFeed(fixture('arxiv-error.xml')), (e) => e.status === 502 && e.code === 'UPSTREAM_ERROR');
});

test('parseFeed rejects non-feed / malformed responses', () => {
  assert.throws(() => parseFeed('<html><body>oops</body></html>'), (e) => e.status === 502 && e.code === 'UPSTREAM_BAD_RESPONSE');
  assert.throws(() => parseFeed(''), (e) => e.status === 502);
});

test('validatePapersQuery applies defaults', () => {
  const v = validatePapersQuery({});
  assert.equal(v.page, 1);
  assert.equal(v.limit, 10);
  assert.equal(v.start, 0);
  assert.equal(v.sortBy, 'submittedDate');
  assert.equal(v.sortOrder, 'descending');
  assert.ok(v.categories.includes('cs.AI'));
});

test('validatePapersQuery computes the arXiv offset and strips query syntax from keywords', () => {
  const v = validatePapersQuery({ q: ' "attention" AND (transformer) cat:cs.CR ', page: '3', limit: '20', category: 'cs.LG,stat.ML' });
  assert.equal(v.start, 40);
  assert.deepEqual(v.terms, ['attention', 'transformer', 'cat', 'cs.CR']);
  assert.equal(v.sortBy, 'relevance');
  assert.equal(buildSearchQuery(v), '(all:attention AND all:transformer AND all:cat AND all:cs.CR) AND (cat:cs.LG OR cat:stat.ML)');
});

test('validatePapersQuery rejects invalid values with field-level details', () => {
  const bad = { q: '"()"', page: '0', limit: '500', category: 'cs.LG; DROP', sortBy: 'popularity', sortOrder: 'sideways' };
  assert.throws(() => validatePapersQuery(bad), (e) => {
    assert.equal(e.status, 400);
    assert.equal(e.code, 'INVALID_PARAMETERS');
    assert.deepEqual(e.details.map((d) => d.field).sort(), ['category', 'limit', 'page', 'q', 'sortBy', 'sortOrder']);
    return true;
  });
  assert.throws(() => validatePapersQuery({ limit: 'abc' }), (e) => e.status === 400);
  assert.throws(() => validatePapersQuery({ q: ['a', 'b'] }), (e) => e.status === 400);
  assert.throws(() => validatePapersQuery({ q: 'x'.repeat(201) }), (e) => e.status === 400);
  assert.throws(() => validatePapersQuery({ page: '1000', limit: '50' }), (e) => e.status === 400); // beyond 30000 window
});

test('validatePapersQuery: category=all removes the category restriction; blank q is allowed', () => {
  const v = validatePapersQuery({ category: 'all', q: '   ' });
  assert.deepEqual(v.categories, []);
  assert.equal(buildSearchQuery(v), '');
});

test('validateArxivId accepts new and old style ids only', () => {
  ['1706.03762', '1706.03762v2', '0704.0001', 'hep-th/9901001', 'cs.AI/0301001v1'].forEach((id) => assert.equal(validateArxivId(id), id));
  ['abc', '1706', '17060.3762', '1706.03762v', '../etc/passwd', ''].forEach((id) =>
    assert.throws(() => validateArxivId(id), (e) => e.status === 400)
  );
});
