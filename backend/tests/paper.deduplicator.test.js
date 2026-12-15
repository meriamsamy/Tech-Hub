
const test = require('node:test');
const assert = require('node:assert/strict');

const {
  getSourceId,
  getDeduplicationKeys,
  findDuplicate,
} = require('../services/papers/paperDeduplicator');

const arxivPaper = {
  doi: 'https://doi.org/10.1234/ABC',
  sources: [
    { name: 'arxiv', externalId: '2401.12345' },
  ],
};

const openAlexPaper = {
  doi: '10.1234/abc',
  sources: [
    { name: 'openalex', externalId: 'W123456' },
  ],
};

test('getSourceId returns the requested source ID', () => {
  assert.equal(getSourceId(arxivPaper, 'arxiv'), '2401.12345');
  assert.equal(getSourceId(arxivPaper, 'openalex'), null);
});

test('getDeduplicationKeys includes normalized DOI and source IDs', () => {
  assert.deepEqual(
    getDeduplicationKeys(arxivPaper),
    ['doi:10.1234/abc', 'arxiv:2401.12345']
  );
});

test('findDuplicate detects papers with the same DOI', () => {
  assert.equal(
    findDuplicate([arxivPaper], openAlexPaper),
    arxivPaper
  );
});

test('findDuplicate detects the same arXiv ID', () => {
  const existing = {
    sources: [{ name: 'arxiv', externalId: '2401.12345' }],
  };

  const incoming = {
    sources: [{ name: 'arxiv', externalId: '2401.12345' }],
  };

  assert.equal(findDuplicate([existing], incoming), existing);
});

test('findDuplicate detects the same OpenAlex ID', () => {
  const existing = {
    sources: [{ name: 'openalex', externalId: 'W123456' }],
  };

  const incoming = {
    sources: [{ name: 'openalex', externalId: 'W123456' }],
  };

  assert.equal(findDuplicate([existing], incoming), existing);
});

test('findDuplicate returns null when papers are different', () => {
  const differentPaper = {
    doi: '10.9999/different',
    sources: [{ name: 'openalex', externalId: 'W999999' }],
  };

  assert.equal(findDuplicate([arxivPaper], differentPaper), null);
});

test('findDuplicate handles empty or invalid inputs', () => {
  assert.equal(findDuplicate([], arxivPaper), null);
  assert.equal(findDuplicate(null, arxivPaper), null);
  assert.equal(findDuplicate([arxivPaper], null), null);
});

test('getDeduplicationKeys handles missing identifiers', () => {
  assert.deepEqual(getDeduplicationKeys({ title: 'Paper without IDs' }), []);
});
