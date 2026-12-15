/**
 * Member 1: turns arXiv's Atom/XML response into consistent JSON.
 *
 * Normalised paper shape:
 * {
 *   arxivId, version, title, authors[], abstract,
 *   published, updated, year,
 *   primaryCategory, categories[],
 *   url, pdfUrl, doi, journalRef
 * }
 */
const { XMLParser } = require('fast-xml-parser');
const ApiError = require('../../utils/ApiError');

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true, // opensearch:totalResults -> totalResults, arxiv:primary_category -> primary_category
  parseTagValue: false, // keep "2023" in a title as text, not a number
  parseAttributeValue: false,
  trimValues: true,
  isArray: (name) => ['entry', 'author', 'category', 'link'].includes(name),
});

const clean = (value) => {
  if (value === undefined || value === null) return '';
  const text = typeof value === 'object' ? value['#text'] : value;
  return String(text ?? '').replace(/\s+/g, ' ').trim();
};

const toHttps = (url) => (url ? url.replace(/^http:\/\//i, 'https://') : url);

const toInt = (value) => {
  const n = Number.parseInt(clean(value), 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

function splitArxivId(idUrl) {
  const match = /\/abs\/(.+)$/.exec(idUrl);
  if (!match) return null;
  const parts = /^(.*?)(?:v(\d+))?$/.exec(match[1]);
  return { arxivId: parts[1], version: parts[2] ? Number.parseInt(parts[2], 10) : null };
}

function normalizeEntry(entry) {
  const ids = splitArxivId(clean(entry.id));
  if (!ids || !clean(entry.title)) return null;

  const { arxivId, version } = ids;
  const links = entry.link || [];
  const pdfLink = links.find((l) => l['@_title'] === 'pdf' || l['@_type'] === 'application/pdf');

  const categories = (entry.category || []).map((c) => c['@_term']).filter(Boolean);
  const primary = entry.primary_category && entry.primary_category['@_term'];
  const published = clean(entry.published) || null;

  return {
    arxivId,
    version,
    title: clean(entry.title),
    authors: (entry.author || []).map((a) => clean(a.name)).filter(Boolean),
    abstract: clean(entry.summary),
    published,
    updated: clean(entry.updated) || null,
    year: published ? Number.parseInt(published.slice(0, 4), 10) || null : null,
    primaryCategory: primary || categories[0] || null,
    categories,
    // Unversioned canonical link: stays stable when a new version is uploaded.
    url: `https://arxiv.org/abs/${arxivId}`,
    pdfUrl: pdfLink ? toHttps(pdfLink['@_href']) : `https://arxiv.org/pdf/${arxivId}`,
    doi: clean(entry.doi) || null,
    journalRef: clean(entry.journal_ref) || null,
  };
}

/**
 * @param {string} xml raw Atom response
 * @returns {{ papers: object[], totalResults: number, startIndex: number, itemsPerPage: number }}
 */
function parseFeed(xml) {
  let doc;
  try {
    doc = parser.parse(xml);
  } catch (err) {
    throw new ApiError(502, 'The arXiv API returned a response that could not be read.', {
      code: 'UPSTREAM_BAD_RESPONSE',
    });
  }

  const feed = doc && doc.feed;
  if (!feed) {
    throw new ApiError(502, 'The arXiv API returned an unexpected response.', {
      code: 'UPSTREAM_BAD_RESPONSE',
    });
  }

  const entries = feed.entry || [];

  // arXiv reports problems (bad query, bad id list...) as a single entry whose id is /api/errors#...
  const errorEntry = entries.find((e) => /\/api\/errors/.test(clean(e.id)));
  if (errorEntry) {
    throw new ApiError(502, `arXiv API error: ${clean(errorEntry.summary) || 'unknown error'}`, {
      code: 'UPSTREAM_ERROR',
    });
  }

  return {
    papers: entries.map(normalizeEntry).filter(Boolean),
    totalResults: toInt(feed.totalResults),
    startIndex: toInt(feed.startIndex),
    itemsPerPage: toInt(feed.itemsPerPage),
  };
}

module.exports = { parseFeed, normalizeEntry };
