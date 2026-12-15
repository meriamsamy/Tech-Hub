
const arxivService = require('../arxiv');
const openAlexService = require('../openalex');

const {
  normalizeArxivPaper,
  normalizeOpenAlexPaper,
} = require('./paperNormalizer');

const {
  upsertManySafely,
  searchLocalPapers,
} = require('./paperRepository');

function createPaperSearchService({
  arxivService: arxiv = arxivService,
  openAlexService: openAlex = openAlexService,
  repository = { upsertManySafely, searchLocalPapers },
  normalizers = { normalizeArxivPaper, normalizeOpenAlexPaper },
} = {}) {
  async function searchPapers(params) {
    const hasQuery = Boolean(params.q?.trim());

    // Empty query: search MongoDB only.
    if (!hasQuery) {
      return repository.searchLocalPapers(params);
    }

    const externalLimit = Math.min(params.limit * 3, 100);

    // Search both external sources independently.
    const [arxivResult, openAlexResult] = await Promise.allSettled([
      arxiv.searchPapers({
        terms: params.terms || [],
        categories: params.categories || [],
        start: 0,
        page: 1,
        limit: externalLimit,
        sortBy: params.sortBy === 'lastUpdatedDate'
          ? 'submittedDate'
          : params.sortBy,
        sortOrder: params.sortOrder,
      }),

      openAlex.searchPapers({
        q: params.q,
        perPage: externalLimit,
      }),
    ]);

    const papersToSave = [];

    if (arxivResult.status === 'fulfilled') {
      const papers = arxivResult.value?.papers || [];
      papersToSave.push(
        ...papers.map(normalizers.normalizeArxivPaper)
      );
    }

    if (openAlexResult.status === 'fulfilled') {
      const papers = openAlexResult.value?.papers || [];
      papersToSave.push(
        ...papers.map(normalizers.normalizeOpenAlexPaper)
      );
    }

    // Save any successfully fetched papers.
    if (papersToSave.length > 0) {
      await repository.upsertManySafely(papersToSave);
    }

    // Always return results from MongoDB.
    return repository.searchLocalPapers(params);
  }

  return { searchPapers };
}

module.exports = {
  createPaperSearchService,
  searchPapers: createPaperSearchService().searchPapers,
};
