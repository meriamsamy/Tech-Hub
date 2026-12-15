/**
 * Member 1: public interface of the arXiv integration.
 * Controllers only talk to this file.
 */
const config = require('../../config');
const ApiError = require('../../utils/ApiError');
const { fetchFeed } = require('./arxivClient');
const { parseFeed } = require('./arxivParser');
const { MAX_RESULT_WINDOW } = require('../../validators/papersValidator');

// ---- tiny in-memory TTL cache (keeps us under arXiv's rate limit) ----------
const cache = new Map();

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (hit.expires < Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return hit.value;
}

function cacheSet(key, value) {
  if (config.arxiv.cacheTtlMs <= 0) return;
  if (cache.size >= config.arxiv.cacheMaxEntries) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expires: Date.now() + config.arxiv.cacheTtlMs });
}

function clearCache() {
  cache.clear();
}

/** Builds arXiv's search_query string from validated parameters. */
function buildSearchQuery({ terms = [], categories = [] }) {
  const parts = [];
  if (terms.length) parts.push(`(${terms.map((t) => `all:${t}`).join(' AND ')})`);
  if (categories.length) parts.push(`(${categories.map((c) => `cat:${c}`).join(' OR ')})`);
  return parts.join(' AND ');
}

async function cachedFetch(upstreamParams) {
  const key = JSON.stringify(upstreamParams);
  const hit = cacheGet(key);
  if (hit) return { ...hit, cached: true };

  const feed = parseFeed(await fetchFeed(upstreamParams));
  cacheSet(key, feed);
  return { ...feed, cached: false };
}

/**
 * @param {object} params output of validatePapersQuery()
 */
async function searchPapers(params) {
  const searchQuery = buildSearchQuery(params);
  const feed = await cachedFetch({
    search_query: searchQuery,
    start: params.start,
    max_results: params.limit,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });

  const totalPagesAvailable = Math.ceil(feed.totalResults / params.limit);
  const totalPages = Math.min(totalPagesAvailable, Math.floor(MAX_RESULT_WINDOW / params.limit));

  return {
    papers: feed.papers,
    cached: feed.cached,
    searchQuery,
    pagination: {
      page: params.page,
      limit: params.limit,
      totalResults: feed.totalResults,
      totalPages,
      hasNextPage: params.page < totalPages,
      hasPrevPage: params.page > 1,
    },
  };
}

async function getPaperById(arxivId) {
  const feed = await cachedFetch({ id_list: arxivId, max_results: 1 });
  if (feed.papers.length === 0) {
    throw ApiError.notFound(`No arXiv paper found with id "${arxivId}".`, { code: 'PAPER_NOT_FOUND' });
  }
  return { paper: feed.papers[0], cached: feed.cached };
}

module.exports = { searchPapers, getPaperById, buildSearchQuery, clearCache };
