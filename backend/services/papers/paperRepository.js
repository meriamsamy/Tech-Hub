
const Paper = require('../../models/Paper');
const { normalizeDoi } = require('./paperNormalizer');

function buildSourceQuery(sources = []) {
  return sources
    .filter((source) => source?.name && source?.externalId)
    .map((source) => ({
      sources: {
        $elemMatch: {
          name: source.name,
          externalId: String(source.externalId).trim(),
        },
      },
    }));
}

function buildIdentifierQuery(paper) {
  const conditions = [];
  const doi = normalizeDoi(paper?.doi);

  if (doi) conditions.push({ doi });

  if (paper?.arxivId) {
    conditions.push({ arxivId: String(paper.arxivId).trim() });
  }

  if (paper?.openalexId) {
    conditions.push({ openalexId: String(paper.openalexId).trim() });
  }

  conditions.push(...buildSourceQuery(paper?.sources));

  if (conditions.length === 0) return null;

  return conditions.length === 1
    ? conditions[0]
    : { $or: conditions };
}

function buildPaperSearchQuery({
  q,
  categories,
  fromYear,
  toYear,
} = {}) {
  const conditions = [];

  // Keep all arXiv papers, but only Computer Science papers from OpenAlex.
  conditions.push({
    $or: [
      {
        sources: {
          $elemMatch: { name: 'arxiv' },
        },
      },
      {
        $and: [
          {
            sources: {
              $elemMatch: { name: 'openalex' },
            },
          },
          { primaryFieldId: '17' },
        ],
      },
    ],
  });

  if (q && q.trim()) {
    conditions.push({ $text: { $search: q.trim() } });
  }

  if (Array.isArray(categories) && categories.length > 0) {
    conditions.push({ categories: { $in: categories } });
  }

  if (fromYear || toYear) {
    const yearFilter = {};
    if (fromYear) yearFilter.$gte = Number(fromYear);
    if (toYear) yearFilter.$lte = Number(toYear);
    conditions.push({ year: yearFilter });
  }

  return { $and: conditions };
}

function mergePaperData(existing, incoming) {
  const fields = [
    'title',
    'abstract',
    'publishedDate',
    'year',
    'primaryCategory',
    'doi',
    'arxivId',
    'openalexId',
    'url',
    'pdfUrl',
    'journalRef',
    'primaryFieldId',
  ];

  for (const field of fields) {
    const value = incoming[field];

    if (value !== undefined && value !== null && value !== '') {
      existing[field] = value;
    }
  }

  existing.authors = [
    ...new Set([
      ...(existing.authors || []),
      ...(incoming.authors || []),
    ]),
  ];

  existing.categories = [
    ...new Set([
      ...(existing.categories || []),
      ...(incoming.categories || []),
    ]),
  ];

  for (const source of incoming.sources || []) {
    const alreadyExists = existing.sources.some(
      (item) =>
        item.name === source.name &&
        item.externalId === source.externalId
    );

    if (!alreadyExists) {
      existing.sources.push(source);
    }
  }

  existing.lastSyncedAt = new Date();

  return existing;
}

async function searchLocalPapers({
  q,
  categories,
  fromYear,
  toYear,
  sortBy = 'relevance',
  sortOrder = 'descending',
  limit = 10,
  start = 0,
} = {}) {
  const query = buildPaperSearchQuery({
    q,
    categories,
    fromYear,
    toYear,
  });

  const direction = sortOrder === 'ascending' ? 1 : -1;

  let sort;
  let projection = {};

  if (sortBy === 'relevance' && q?.trim()) {
    projection = {
      score: { $meta: 'textScore' },
    };

    sort = {
      score: { $meta: 'textScore' },
      publishedDate: -1,
    };
  } else if (sortBy === 'lastUpdatedDate') {
    sort = { lastSyncedAt: direction };
  } else {
    sort = { publishedDate: direction };
  }

  const [papers, total] = await Promise.all([
    Paper.find(query, projection)
      .sort(sort)
      .skip(start)
      .limit(limit)
      .lean(),

    Paper.countDocuments(query),
  ]);

  return { papers, total };
}

// Find one paper directly by its arXiv ID.
async function findPaperByArxivId(arxivId) {
  const normalizedId = String(arxivId).trim();

  return Paper.findOne({
    $or: [
      { arxivId: normalizedId },
      {
        sources: {
          $elemMatch: {
            name: 'arxiv',
            externalId: normalizedId,
          },
        },
      },
    ],
  }).lean();
}

// Find existing papers that have an OpenAlex ID.
async function findPapersWithOpenAlexId() {
  return Paper.find({
    openalexId: {
      $exists: true,
      $nin: [null, ''],
    },
  }).lean();
}
async function upsertPaper(incomingPaper) {
  const query = buildIdentifierQuery(incomingPaper);

  if (!query) {
    throw new Error('Paper must have a DOI or at least one source ID.');
  }

  const matches = await Paper.find(query);

  if (matches.length > 1) {
    throw new Error(
      'Conflicting paper identifiers match multiple existing papers.'
    );
  }

  const existing = matches[0] || null;

  if (existing) {
    mergePaperData(existing, incomingPaper);
    return existing.save();
  }

  try {
    return await Paper.create(incomingPaper);
  } catch (error) {
    if (error.code !== 11000) throw error;

    const duplicate = await Paper.findOne(query);

    if (!duplicate) throw error;

    mergePaperData(duplicate, incomingPaper);
    return duplicate.save();
  }
}


async function upsertMany(papers = []) {
  if (!Array.isArray(papers)) {
    throw new TypeError('Papers must be an array.');
  }

  const results = [];

  for (const paper of papers) {
    results.push(await upsertPaper(paper));
  }

  return results;
}

async function upsertManySafely(papers = []) {
  if (!Array.isArray(papers)) {
    throw new TypeError('Papers must be an array.');
  }

  const results = [];
  const errors = [];

  for (let index = 0; index < papers.length; index++) {
    try {
      const savedPaper = await upsertPaper(papers[index]);
      results.push(savedPaper);
    } catch (error) {
      errors.push({
        index,
        identifier:
          papers[index]?.arxivId ||
          papers[index]?.openalexId ||
          papers[index]?.doi ||
          null,
        message: error.message,
      });
    }
  }

  return {
    saved: results,
    failed: errors,
    fetched: papers.length,
    savedCount: results.length,
    failedCount: errors.length,
  };
}

module.exports = {
  buildSourceQuery,
  buildIdentifierQuery,
  buildPaperSearchQuery,
  mergePaperData,
  searchLocalPapers,
  findPaperByArxivId,
  findPapersWithOpenAlexId,
  upsertPaper,
  upsertMany,
  upsertManySafely,
};
