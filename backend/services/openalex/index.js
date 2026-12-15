
const config = require('../../config');
const ApiError = require('../../utils/ApiError');
const {
  fetchWorks,
  fetchWorkById: fetchWorkByIdFromClient,
} = require('./openalexClient');
const { parseResponse } = require('./openalexParser');

const DEFAULT_PER_PAGE = 25;
const MAX_PER_PAGE = 100;
const COMPUTER_SCIENCE_FIELD_ID = '17';

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Build OpenAlex API filters.
 */
function buildFilters({
  fromYear,
  toYear,
  categories,
  fieldId,
  toDate,
} = {}) {
  const filters = [];

  if (fromYear) {
    filters.push(`from_publication_date:${fromYear}-01-01`);
  }

  if (toYear) {
    filters.push(`to_publication_date:${toYear}-12-31`);
  }

  if (toDate) {
    filters.push(`to_publication_date:${toDate}`);
  }

  if (fieldId) {
    filters.push(`primary_topic.field.id:${fieldId}`);
  }

  if (Array.isArray(categories) && categories.length > 0) {
    const topics = categories
      .map((category) => String(category).trim())
      .filter(Boolean);

    if (topics.length > 0) {
      filters.push(
        `topics.subfield.display_name:${topics.join('|')}`
      );
    }
  }

  return filters.join(',');
}

/**
 * Search OpenAlex works using cursor pagination.
 */
async function searchPapers(params = {}) {
  const search = String(params.q || params.search || '').trim();

  const requestedPerPage = Number(params.perPage || params.per_page);

  const perPage = Number.isInteger(requestedPerPage)
    ? Math.min(Math.max(requestedPerPage, 1), MAX_PER_PAGE)
    : DEFAULT_PER_PAGE;

  const cursor = params.cursor || '*';

  const filter = buildFilters({
    ...params,
    fieldId: params.fieldId || COMPUTER_SCIENCE_FIELD_ID,
    toDate: params.toDate || getTodayDate(),
  });

  const apiParams = {
    search: search || undefined,
    filter: filter || undefined,
    per_page: perPage,
    cursor,
    sort: params.sort || (search ? 'relevance_score:desc' : 'publication_date:desc'),
  };

  const response = await fetchWorks(apiParams);
  const parsed = parseResponse(response);

  return {
    papers: parsed.papers,
    pagination: {
      count: parsed.meta.count ?? parsed.papers.length,
      perPage,
      nextCursor: parsed.meta.next_cursor || null,
    },
  };
}

/**
 * Fetch one OpenAlex work by its ID.
 */
async function fetchWorkById(openalexId) {
  const work = await fetchWorkByIdFromClient(openalexId);

  const parsed = parseResponse({
    results: [work],
  });

  return parsed.papers[0] || null;
}

/**
 * Fetch multiple pages until the requested maximum is reached.
 */
async function fetchAllPapers(params = {}) {
  const maxResults = Math.max(
    1,
    Math.min(Number(params.maxResults) || 100, 1000)
  );

  const perPage = Math.min(
    Number(params.perPage) || DEFAULT_PER_PAGE,
    MAX_PER_PAGE
  );

  const papers = [];
  let cursor = '*';
  let count = 0;

  while (papers.length < maxResults && cursor) {
    const remaining = maxResults - papers.length;

    const result = await searchPapers({
      ...params,
      cursor,
      perPage: Math.min(perPage, remaining),
    });

    papers.push(...result.papers);
    count = result.pagination.count;
    cursor = result.pagination.nextCursor;

    if (result.papers.length === 0) break;
  }

  return {
    papers,
    pagination: {
      count,
      fetched: papers.length,
      nextCursor: cursor,
    },
  };
}

module.exports = {
  buildFilters,
  searchPapers,
  fetchWorkById,
  fetchAllPapers,
};
