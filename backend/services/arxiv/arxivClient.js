/**
 * Member 1: thin HTTP client for the official arXiv API
 * (https://info.arxiv.org/help/api/user-manual.html).
 *
 * Responsibilities: build the request, respect arXiv's "one request every
 * 3 seconds" rule, apply a timeout, retry transient failures, and translate
 * network / HTTP problems into ApiError values.
 *
 * `global.fetch` is looked up at call time so tests can stub it.
 */
const config = require('../../config');
const ApiError = require('../../utils/ApiError');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- politeness: serialise upstream calls, at least minIntervalMs apart ----
let queue = Promise.resolve();
let lastRequestStartedAt = 0;

function schedule(task) {
  const run = queue.then(async () => {
    const wait = lastRequestStartedAt + config.arxiv.minIntervalMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestStartedAt = Date.now();
    return task();
  });
  queue = run.catch(() => {}); // a failed call must not block the queue
  return run;
}

function buildUrl(params) {
  const url = new URL(config.arxiv.baseUrl);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
}

async function attempt(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.arxiv.timeoutMs);

  try {
    const response = await global.fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': config.arxiv.userAgent, Accept: 'application/atom+xml, application/xml' },
    });

    if (response.status === 429) {
      const retryAfter = Number.parseInt(response.headers.get('retry-after'), 10);
      const error = new ApiError(503, 'The arXiv API is rate limiting requests. Please try again shortly.', {
        code: 'UPSTREAM_RATE_LIMITED',
      });
      if (Number.isFinite(retryAfter)) error.retryAfter = retryAfter;
      error.retryable = false;
      throw error;
    }

    if (!response.ok) {
      const error = new ApiError(502, `The arXiv API responded with HTTP ${response.status}.`, {
        code: 'UPSTREAM_ERROR',
      });
      error.retryable = response.status >= 500;
      throw error;
    }

    return await response.text();
  } catch (err) {
    if (err instanceof ApiError) throw err;

    const error =
      err.name === 'AbortError'
        ? new ApiError(504, 'The arXiv API did not respond in time.', { code: 'UPSTREAM_TIMEOUT' })
        : new ApiError(502, 'Could not reach the arXiv API. Check the server\'s internet connection.', {
            code: 'UPSTREAM_UNAVAILABLE',
          });
    error.retryable = true;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {{search_query?: string, id_list?: string, start?: number, max_results?: number, sortBy?: string, sortOrder?: string}} params
 * @returns {Promise<string>} raw Atom XML
 */
async function fetchFeed(params) {
  const url = buildUrl(params);
  const maxAttempts = 1 + Math.max(0, config.arxiv.retries);
  let lastError;

  for (let i = 1; i <= maxAttempts; i += 1) {
    try {
      return await schedule(() => attempt(url));
    } catch (err) {
      lastError = err;
      if (!err.retryable || i === maxAttempts) break;
    }
  }
  throw lastError;
}

module.exports = { fetchFeed, buildUrl };
