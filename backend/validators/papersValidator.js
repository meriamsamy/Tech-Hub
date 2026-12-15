/**
 * Member 1: validation + normalisation of GET /api/papers query parameters.
 * Throws ApiError(400) listing every problem found.
 */
const ApiError = require('../utils/ApiError');
const config = require('../config');

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const MAX_QUERY_LENGTH = 200;
const MAX_TERMS = 10;
const MAX_CATEGORIES = 10;
// arXiv cannot page past this many results for a single query.
const MAX_RESULT_WINDOW = 30000;

const SORT_BY = {
  relevance: 'relevance',
  submitteddate: 'submittedDate',
  lastupdateddate: 'lastUpdatedDate',
};
const SORT_ORDER = {
  ascending: 'ascending',
  asc: 'ascending',
  descending: 'descending',
  desc: 'descending',
};

// e.g. cs.LG  stat.ML  math.ST  astro-ph.CO  cond-mat.mes-hall  cs (whole archive)
const CATEGORY_PATTERN = /^[A-Za-z]+(?:-[A-Za-z]+)*(?:\.[A-Za-z]+(?:-[A-Za-z]+)*)?$/;
// Boolean operators must never be injectable through user keywords.
const RESERVED_WORDS = new Set(['and', 'or', 'andnot']);

function single(value) {
  return Array.isArray(value) ? undefined : value;
}

function parsePositiveInt(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) return null;
  return Number.parseInt(raw.trim(), 10);
}

/**
 * Splits free text into safe search terms. Anything that could be interpreted
 * as arXiv query syntax (quotes, parentheses, field prefixes, wildcards) is
 * removed, leaving letters, digits and - _ . '
 */
function extractTerms(text) {
  return text
    .replace(/[^\p{L}\p{N}\s\-_.']/gu, ' ')
    .split(/\s+/)
    .map((term) => term.replace(/^[-_.']+|[-_.']+$/g, ''))
    .filter((term) => term && !RESERVED_WORDS.has(term.toLowerCase()));
}

function validatePapersQuery(query = {}) {
  const errors = [];
  const out = {};

  // ---- q (keywords) ------------------------------------------------------
  if (query.q !== undefined) {
    const raw = single(query.q);
    if (typeof raw !== 'string') {
      errors.push({ field: 'q', message: 'q must be a single text value.' });
    } else if (raw.trim().length > MAX_QUERY_LENGTH) {
      errors.push({ field: 'q', message: `q must be at most ${MAX_QUERY_LENGTH} characters.` });
    } else if (raw.trim() !== '') {
      const terms = extractTerms(raw.trim());
      if (terms.length === 0) {
        errors.push({ field: 'q', message: 'q contains no searchable words.' });
      } else if (terms.length > MAX_TERMS) {
        errors.push({ field: 'q', message: `q may contain at most ${MAX_TERMS} words.` });
      } else {
        out.terms = terms;
      }
    }
  }
  out.q = out.terms ? out.terms.join(' ') : '';

  // ---- category ----------------------------------------------------------
  const rawCategory = single(query.category);
  if (query.category !== undefined && typeof rawCategory !== 'string') {
    errors.push({ field: 'category', message: 'category must be a single text value.' });
  } else if (rawCategory === undefined || rawCategory.trim() === '') {
    out.categories = [...config.arxiv.defaultCategories];
    out.categoryScope = 'default';
  } else if (rawCategory.trim().toLowerCase() === 'all') {
    out.categories = [];
    out.categoryScope = 'all';
  } else {
    const list = rawCategory.split(',').map((c) => c.trim()).filter(Boolean);
    const bad = list.filter((c) => !CATEGORY_PATTERN.test(c));
    if (list.length === 0 || bad.length > 0) {
      errors.push({
        field: 'category',
        message: `Invalid arXiv category${bad.length ? `: ${bad.join(', ')}` : ''}. Use e.g. cs.LG, cs.CL or "all".`,
      });
    } else if (list.length > MAX_CATEGORIES) {
      errors.push({ field: 'category', message: `At most ${MAX_CATEGORIES} categories are allowed.` });
    } else {
      out.categories = list;
      out.categoryScope = 'custom';
    }
  }

  // ---- limit / page ------------------------------------------------------
  if (query.limit === undefined || single(query.limit) === '') {
    out.limit = DEFAULT_LIMIT;
  } else {
    const limit = parsePositiveInt(single(query.limit));
    if (limit === null || limit < 1 || limit > MAX_LIMIT) {
      errors.push({ field: 'limit', message: `limit must be an integer between 1 and ${MAX_LIMIT}.` });
    } else {
      out.limit = limit;
    }
  }

  if (query.page === undefined || single(query.page) === '') {
    out.page = 1;
  } else {
    const page = parsePositiveInt(single(query.page));
    if (page === null || page < 1) {
      errors.push({ field: 'page', message: 'page must be an integer of 1 or more.' });
    } else {
      out.page = page;
    }
  }

  if (out.page && out.limit && out.page * out.limit > MAX_RESULT_WINDOW) {
    errors.push({
      field: 'page',
      message: `arXiv cannot return results beyond position ${MAX_RESULT_WINDOW}. Use a smaller page or narrow the search.`,
    });
  }

  // ---- sorting -----------------------------------------------------------
  const rawSortBy = single(query.sortBy);
  if (rawSortBy === undefined || rawSortBy === '') {
    out.sortBy = out.terms ? 'relevance' : 'submittedDate';
  } else if (typeof rawSortBy === 'string' && SORT_BY[rawSortBy.toLowerCase()]) {
    out.sortBy = SORT_BY[rawSortBy.toLowerCase()];
  } else {
    errors.push({ field: 'sortBy', message: 'sortBy must be one of: relevance, submittedDate, lastUpdatedDate.' });
  }

  const rawSortOrder = single(query.sortOrder);
  if (rawSortOrder === undefined || rawSortOrder === '') {
    out.sortOrder = 'descending';
  } else if (typeof rawSortOrder === 'string' && SORT_ORDER[rawSortOrder.toLowerCase()]) {
    out.sortOrder = SORT_ORDER[rawSortOrder.toLowerCase()];
  } else {
    errors.push({ field: 'sortOrder', message: 'sortOrder must be ascending or descending.' });
  }

  if (errors.length > 0) {
    throw ApiError.badRequest('Invalid query parameters.', { code: 'INVALID_PARAMETERS', details: errors });
  }

  out.start = (out.page - 1) * out.limit;
  return out;
}

// New-style (2401.12345, 2401.12345v2) and old-style (hep-th/9901001, cs.AI/0301001v1) ids.
const ARXIV_ID_PATTERN =
  /^(?:\d{4}\.\d{4,5}|[a-z]+(?:-[a-z]+)*(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?$/;

function validateArxivId(id) {
  if (typeof id !== 'string' || !ARXIV_ID_PATTERN.test(id)) {
    throw ApiError.badRequest(`"${String(id).slice(0, 60)}" is not a valid arXiv id (e.g. 1706.03762).`, {
      code: 'INVALID_ARXIV_ID',
    });
  }
  return id;
}

module.exports = {
  validatePapersQuery,
  validateArxivId,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  MAX_RESULT_WINDOW,
};
