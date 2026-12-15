
const config = require('../../config');
const ApiError = require('../../utils/ApiError');

let lastRequestTime = 0;
let requestQueue = Promise.resolve();

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Ensure requests respect OpenAlex's minimum interval.
function scheduleRequest() {
  const run = requestQueue.then(async () => {
    const elapsed = Date.now() - lastRequestTime;
    const remaining = config.openalex.minIntervalMs - elapsed;

    if (remaining > 0) {
      await wait(remaining);
    }

    lastRequestTime = Date.now();
  });

  requestQueue = run.catch(() => {});
  return run;
}

function buildUrl(params = {}) {
  const url = new URL('/works', config.openalex.baseUrl);

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  if (config.openalex.apiKey) {
    url.searchParams.set('api_key', config.openalex.apiKey);
  }

  return url.toString();
}

function buildWorkUrl(openalexId) {
  const id = String(openalexId || '').trim();

  if (!/^W\d+$/.test(id)) {
    throw new TypeError('Invalid OpenAlex work ID.');
  }

  const url = new URL(
    `/works/${id}`,
    config.openalex.baseUrl
  );

  if (config.openalex.apiKey) {
    url.searchParams.set('api_key', config.openalex.apiKey);
  }

  return url.toString();
}

async function attempt(url) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    config.openalex.timeoutMs
  );

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Tech-Hub/1.0',
      },
      signal: controller.signal,
    });

    if (response.status === 429) {
      throw new ApiError(503, 'OpenAlex rate limit exceeded.', {
        code: 'UPSTREAM_RATE_LIMITED',
        retryAfter: response.headers.get('retry-after'),
      });
    }

    if (!response.ok) {
      throw new ApiError(502, 'OpenAlex request failed.', {
        code: 'UPSTREAM_ERROR',
        details: {
        upstreamStatus: response.status,
  },
});
    }

    try {
      return await response.json();
    } catch {
      throw new ApiError(502, 'OpenAlex returned invalid JSON.', {
        code: 'UPSTREAM_BAD_RESPONSE',
      });
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new ApiError(504, 'OpenAlex request timed out.', {
        code: 'UPSTREAM_TIMEOUT',
      });
    }

    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError(502, 'Could not connect to OpenAlex.', {
      code: 'UPSTREAM_UNAVAILABLE',
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchWorks(params = {}) {
  const url = buildUrl(params);

  let lastError;

  for (let attemptNumber = 0;
    attemptNumber <= config.openalex.retries;
    attemptNumber++
  ) {
    try {
      await scheduleRequest();
      return await attempt(url);
    } catch (error) {
      lastError = error;

      const retryable =
        error.code === 'UPSTREAM_UNAVAILABLE' ||
        error.code === 'UPSTREAM_TIMEOUT' ||
        (error.code === 'UPSTREAM_ERROR' &&
            error.details?.upstreamStatus >= 500);

      if (!retryable || attemptNumber === config.openalex.retries) {
        throw error;
      }

      await wait(500 * (attemptNumber + 1));
    }
  }

  throw lastError;
}

async function fetchWorkById(openalexId) {
  const url = buildWorkUrl(openalexId);
  let lastError;

  for (
    let attemptNumber = 0;
    attemptNumber <= config.openalex.retries;
    attemptNumber++
  ) {
    try {
      await scheduleRequest();
      return await attempt(url);
    } catch (error) {
      lastError = error;

      const retryable =
        error.code === 'UPSTREAM_UNAVAILABLE' ||
        error.code === 'UPSTREAM_TIMEOUT' ||
        (
          error.code === 'UPSTREAM_ERROR' &&
          error.details?.upstreamStatus >= 500
        );

      if (!retryable || attemptNumber === config.openalex.retries) {
        throw error;
      }

      await wait(500 * (attemptNumber + 1));
    }
  }

  throw lastError;
}

module.exports = {
  fetchWorks,
  fetchWorkById,
  buildUrl,
  buildWorkUrl,
};
