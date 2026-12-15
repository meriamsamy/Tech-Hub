
const { normalizeDoi } = require('./paperNormalizer');

function getSourceId(paper, sourceName) {
  if (!paper || !Array.isArray(paper.sources)) return null;

  const source = paper.sources.find(
    (item) => item.name === sourceName && item.externalId
  );

  return source ? String(source.externalId).trim() : null;
}

function getDeduplicationKeys(paper) {
  const keys = [];

  const doi = normalizeDoi(paper?.doi);
  if (doi) {
    keys.push(`doi:${doi}`);
  }

  for (const sourceName of ['arxiv', 'openalex']) {
    const externalId = getSourceId(paper, sourceName);

    if (externalId) {
      keys.push(`${sourceName}:${externalId.toLowerCase()}`);
    }
  }

  return keys;
}

function findDuplicate(existingPapers, incomingPaper) {
  if (!Array.isArray(existingPapers)) return null;

  const incomingKeys = new Set(getDeduplicationKeys(incomingPaper));

  if (incomingKeys.size === 0) return null;

  return existingPapers.find((existingPaper) =>
    getDeduplicationKeys(existingPaper).some((key) =>
      incomingKeys.has(key)
    )
  ) || null;
}

module.exports = {
  getSourceId,
  getDeduplicationKeys,
  findDuplicate,
};
