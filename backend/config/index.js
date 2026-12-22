/**
 * Central configuration. Every environment variable the backend reads is
 * listed here so nobody has to hunt through the code for `process.env`.
 * Copy `.env.example` to `.env` and adjust.
 */
require('dotenv').config({ quiet: true });

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toList = (value, fallback) =>
  (value || fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: toInt(process.env.PORT, 5000),

  // ---- Shared (all members) ----
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/techhub',
  // Development convenience: lets the server start without MongoDB so that
  // database-free endpoints (e.g. /api/papers) can be worked on in isolation.
  skipDb: process.env.SKIP_DB === 'true',
  // Comma-separated list of allowed frontend origins (e.g. Cloudflare Pages URL).
  // Localhost is allowed in development for convenience.
  corsOrigins: toList(process.env.CORS_ORIGIN, ''),

  // ---- Member 1: arXiv Research Papers ----
  arxiv: {
    baseUrl: process.env.ARXIV_API_URL || 'https://export.arxiv.org/api/query',
    timeoutMs: toInt(process.env.ARXIV_TIMEOUT_MS, 10000),
    // Extra attempts after the first one (network errors / 5xx only).
    retries: toInt(process.env.ARXIV_RETRIES, 1),
    // arXiv asks clients to send at most one request every 3 seconds.
    minIntervalMs: toInt(process.env.ARXIV_MIN_INTERVAL_MS, 3000),
    cacheTtlMs: toInt(process.env.ARXIV_CACHE_TTL_MS, 10 * 60 * 1000),
    cacheMaxEntries: toInt(process.env.ARXIV_CACHE_MAX_ENTRIES, 200),
    // Used when the request does not specify ?category=
    defaultCategories: toList(
      process.env.ARXIV_DEFAULT_CATEGORIES,
      'cs.AI,cs.LG,cs.CL,cs.CV,cs.NE,stat.ML'
    ),
    userAgent: 'TechHub/1.0 (university project; arXiv API client)',
  },
    // ---- Member 1: OpenAlex Research Papers ----
  openalex: {
    baseUrl: process.env.OPENALEX_API_URL || 'https://api.openalex.org',
    apiKey: process.env.OPENALEX_API_KEY || '',
    timeoutMs: toInt(process.env.OPENALEX_TIMEOUT_MS, 10000),
    retries: toInt(process.env.OPENALEX_RETRIES, 1),
    minIntervalMs: toInt(process.env.OPENALEX_MIN_INTERVAL_MS, 1000),
  },
    // ---- Member 1: Periodic Research Papers Sync ----
  paperSync: {
    enabled: process.env.PAPER_SYNC_ENABLED !== 'false',
    intervalMs: toInt(
      process.env.PAPER_SYNC_INTERVAL_MS,
      6 * 60 * 60 * 1000
    ),
    limit: toInt(process.env.PAPER_SYNC_LIMIT, 5),
  },
  // ---- Member 2: Hugging Face AI Models ----
  huggingFace: {
    baseUrl: process.env.HUGGINGFACE_API_URL || 'https://huggingface.co/api/models',
    timeoutMs: toInt(process.env.HUGGINGFACE_TIMEOUT_MS, 10000),
    cacheTtlMs: toInt(process.env.HUGGINGFACE_CACHE_TTL_MS, 300000),
    defaultLimit: toInt(process.env.HUGGINGFACE_DEFAULT_LIMIT, 20),
    maxLimit: toInt(process.env.HUGGINGFACE_MAX_LIMIT, 50),
  },

};
