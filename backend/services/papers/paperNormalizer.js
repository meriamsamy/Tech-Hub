
const ApiError = require('../../utils/ApiError');

function normalizeDate(value) {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeDoi(value) {
  if (!value) return null;

  return String(value)
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .toLowerCase() || null;
}

function normalizeAuthors(authors) {
  if (!Array.isArray(authors)) return [];

  return [
    ...new Set(
      authors
        .map((author) => String(author || '').trim())
        .filter(Boolean)
    ),
  ];
}

function normalizeCategories(categories) {
  if (!Array.isArray(categories)) return [];

  return [
    ...new Set(
      categories
        .map((category) => String(category || '').trim())
        .filter(Boolean)
    ),
  ];
}

function normalizeSource(paper, source) {
  if (!paper || typeof paper !== 'object') {
    throw new ApiError(400, 'Invalid paper data.', {
      code: 'INVALID_PAPER',
    });
  }

  let externalId;
  let publishedDate;
  let url;
  let pdfUrl;

  if (source === 'arxiv') {
    externalId = paper.arxivId;
    publishedDate = paper.published;
    url = paper.url;
    pdfUrl = paper.pdfUrl;
  } else if (source === 'openalex') {
    externalId = paper.openalexId;
    publishedDate = paper.publishedDate;
    url = paper.url;
    pdfUrl = paper.pdfUrl;
  } else {
    throw new ApiError(400, 'Unsupported paper source.', {
      code: 'INVALID_PAPER_SOURCE',
    });
  }

  if (!externalId || !paper.title) {
    throw new ApiError(400, 'Paper is missing its source ID or title.', {
      code: 'INVALID_PAPER',
    });
  }
  const normalizedExternalId = String(externalId).trim();
  const date = normalizeDate(publishedDate);

  return {
    title: String(paper.title).trim(),
    authors: normalizeAuthors(paper.authors),
    abstract: String(paper.abstract || '').trim(),
    publishedDate: date,
    year: Number(paper.year) || (date ? date.getUTCFullYear() : null),
    primaryCategory: paper.primaryCategory || null,
    primaryFieldId: paper.primaryFieldId
  ? String(paper.primaryFieldId).trim()
  : null,
    categories: normalizeCategories(paper.categories),
    arxivId: source === 'arxiv' ? normalizedExternalId : null,
    openalexId: source === 'openalex' ? normalizedExternalId : null,
    sources: [
      {
        name: source,
        externalId: normalizedExternalId,
      },
    ],
    doi: normalizeDoi(paper.doi),
    url: url || null,
    pdfUrl: pdfUrl || null,
    journalRef: paper.journalRef || null,
    lastSyncedAt: new Date(),
  };
}

function normalizeArxivPaper(paper) {
  return normalizeSource(paper, 'arxiv');
}

function normalizeOpenAlexPaper(paper) {
  return normalizeSource(paper, 'openalex');
}

module.exports = {
  normalizeArxivPaper,
  normalizeOpenAlexPaper,
  normalizeSource,
  normalizeDoi,
  normalizeAuthors,
  normalizeCategories,
};
