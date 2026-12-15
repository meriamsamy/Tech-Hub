
/**
 * Member 1: Research Papers controller (Hybrid Search).
 */
const asyncHandler = require('../utils/asyncHandler');
const {
  validatePapersQuery,
  validateArxivId,
} = require('../validators/papersValidator');

const {
  searchPapers,
} = require('../services/papers/paperSearchService');

const {
  findPaperByArxivId,
} = require('../services/papers/paperRepository');

/**
 * GET /api/papers
 * Query: q, category, page, limit, sortBy, sortOrder
 */
const getPapers = asyncHandler(async (req, res) => {
  const params = validatePapersQuery(req.query);

  const result = await searchPapers({
    ...params,
    categories:
      params.categoryScope === 'all'
        ? []
        : params.categories,
    sortBy:
      params.sortBy === 'submittedDate'
        ? 'publishedDate'
        : params.sortBy,
  });

  const totalPages = Math.ceil(result.total / params.limit);

  const body = {
    success: true,
    source: 'MongoDB',
    cached: false,
    query: {
      q: params.q,
      category:
        params.categoryScope === 'all'
          ? 'all'
          : params.categories.join(','),
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    },
    pagination: {
      page: params.page,
      limit: params.limit,
      totalResults: result.total,
      totalPages,
      hasNextPage: params.page < totalPages,
      hasPrevPage: params.page > 1,
    },
    data: result.papers,
  };

  if (result.papers.length === 0) {
    body.message = 'No papers found for this search.';
  }

  res.json(body);
});

/**
 * GET /api/papers/:arxivId
 */
const getPaperById = asyncHandler(async (req, res) => {
  const arxivId = validateArxivId(req.params[0]);
  const paper = await findPaperByArxivId(arxivId);

  if (!paper) {
    return res.status(404).json({
      success: false,
      message: 'Paper not found.',
    });
  }

  res.json({
    success: true,
    source: 'MongoDB',
    cached: false,
    data: paper,
  });
});

module.exports = {
  getPapers,
  getPaperById,
};
