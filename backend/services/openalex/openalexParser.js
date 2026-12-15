
const ApiError = require('../../utils/ApiError');

/**
 * OpenAlex returns abstracts as an inverted index:
 * { word: [position1, position2], ... }
 * This function reconstructs the original text.
 */
function reconstructAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';

  const words = [];

  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;

    for (const position of positions) {
      if (Number.isInteger(position) && position >= 0) {
        words[position] = word;
      }
    }
  }

  return words.map((word) => word || '').join(' ').trim();
}

function normalizeWork(work) {
  if (!work || typeof work !== 'object' || !work.id || !work.title) {
    throw new ApiError(502, 'OpenAlex returned an invalid paper record.', {
      code: 'UPSTREAM_BAD_RESPONSE',
    });
  }

  const authors = (work.authorships || [])
    .map((item) => item?.author?.display_name)
    .filter(Boolean);

  const topics = Array.isArray(work.topics) ? work.topics : [];

  const categories = [
    ...new Set(
      topics
        .map((topic) => topic?.subfield?.display_name)
        .filter(Boolean)
    ),
  ];

  const doi = work.doi
    ? work.doi.replace(/^https?:\/\/doi\.org\//i, '').toLowerCase()
    : null;

  return {
    openalexId: work.id.split('/').pop(),
    title: work.title.trim(),
    authors,
    abstract: reconstructAbstract(work.abstract_inverted_index),
    publishedDate: work.publication_date || null,
    year: work.publication_year || null,
    primaryCategory: work.primary_topic?.subfield?.display_name || categories[0] || null,
    primaryFieldId: work.primary_topic?.field?.id
    ? String(work.primary_topic.field.id).split('/').pop()
    : null,
    categories,
    doi,
    url: work.primary_location?.landing_page_url || work.doi || work.id,
    pdfUrl: work.best_oa_location?.pdf_url || null,
    journalRef: work.primary_location?.source?.display_name || null,
  };
}

/**
 * Normalize an OpenAlex API response.
 * @param {object} response
 * @returns {{papers: object[], meta: object}}
 */
function parseResponse(response) {
  if (!response || typeof response !== 'object' || !Array.isArray(response.results)) {
    throw new ApiError(502, 'OpenAlex returned an invalid response.', {
      code: 'UPSTREAM_BAD_RESPONSE',
    });
  }

  return {
    papers: response.results.map(normalizeWork),
    meta: response.meta || {},
  };
}

module.exports = {
  reconstructAbstract,
  normalizeWork,
  parseResponse,
};
