
const config = require('../config');
const ApiError = require('../utils/ApiError');
const modelsCache = new Map();

function validateSorting(sort, direction) {
  const allowedSorts = ['downloads', 'likes', 'lastModified'];
  const allowedDirections = ['asc', 'desc'];

  if (sort && !allowedSorts.includes(sort)) {
    throw ApiError.badRequest(
      'Invalid sort value. Allowed values: downloads, likes, lastModified.'
    );
  }

  if (direction && !allowedDirections.includes(direction)) {
    throw ApiError.badRequest(
      'Invalid direction value. Allowed values: asc, desc.'
    );
  }
}

function buildUrl({
  search,
  limit,
  sort,
  direction,
  author,
  pipeline_tag,
  cursor,
} = {}) {
  validateSorting(sort, direction);

  const url = new URL(config.huggingFace.baseUrl);

  if (search) {
    url.searchParams.set('search', search);
  }

  if (author) {
    url.searchParams.set('author', author);
  }

  if (pipeline_tag) {
    url.searchParams.set('pipeline_tag', pipeline_tag);
  }

  const requestedLimit = Number(limit);

  const safeLimit =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, config.huggingFace.maxLimit)
      : config.huggingFace.defaultLimit;

  url.searchParams.set('limit', String(safeLimit));

  if (sort) {
    url.searchParams.set('sort', sort);
  }

  if (direction !== undefined) {
    url.searchParams.set('direction', String(direction));
  }

  if (cursor) {
    url.searchParams.set('cursor', cursor);
  }

  const fields = [
    'author',
    'downloads',
    'likes',
    'pipeline_tag',
    'tags',
    'lastModified',
    'cardData',
  ];

  fields.forEach(field => {
    url.searchParams.append('expand[]', field);
  });

  return url.toString();
}

function extractNextCursor(linkHeader) {
  if (!linkHeader) {
    return null;
  }

  const nextLink = linkHeader.match(/<([^>]+)>\s*;\s*rel="?next"?/i);

  if (!nextLink) {
    return null;
  }

  try {
    const nextUrl = new URL(nextLink[1]);
    return nextUrl.searchParams.get('cursor');
  } catch {
    return null;
  }
}

async function fetchModels(params = {}) {
  const url = buildUrl(params);
  const cached = modelsCache.get(url);

  if (cached) {
    if (Date.now() < cached.expiresAt) {
      return cached.data;
    }

    modelsCache.delete(url);
  }

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    config.huggingFace.timeoutMs
  );

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (response.status === 429) {
      throw new ApiError(503, 'Hugging Face rate limit reached.', {
        code: 'UPSTREAM_RATE_LIMITED',
      });
    }

    if (!response.ok) {
      throw new ApiError(502, 'Hugging Face API request failed.', {
        code: 'UPSTREAM_ERROR',
      });
    }

    const models = await response.json();

    if (!Array.isArray(models)) {
      throw new ApiError(502, 'Invalid response from Hugging Face API.', {
        code: 'INVALID_UPSTREAM_RESPONSE',
      });
    }

    const result = {
      models,
      nextCursor: extractNextCursor(response.headers.get('link')),
    };

    modelsCache.set(url, {
      data: result,
      expiresAt: Date.now() + config.huggingFace.cacheTtlMs,
    });

    return result;

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error.name === 'AbortError') {
      throw new ApiError(504, 'Hugging Face API request timed out.', {
        code: 'UPSTREAM_TIMEOUT',
      });
    }

    throw new ApiError(502, 'Could not connect to Hugging Face API.', {
      code: 'UPSTREAM_UNAVAILABLE',
    });

  } finally {
    clearTimeout(timeout);
  }
}

async function fetchModelById(modelId) {
  const encodedId = modelId
    .split('/')
    .map(encodeURIComponent)
    .join('/');

  const url = `https://huggingface.co/api/models/${encodedId}`;
  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    config.huggingFace.timeoutMs
  );

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (response.status === 404) {
      throw ApiError.notFound('Model not found.');
    }

    if (response.status === 429) {
      throw new ApiError(503, 'Hugging Face rate limit reached.', {
        code: 'UPSTREAM_RATE_LIMITED',
      });
    }

    if (!response.ok) {
      throw new ApiError(502, 'Hugging Face API request failed.', {
        code: 'UPSTREAM_ERROR',
      });
    }

    return await response.json();

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error.name === 'AbortError') {
      throw new ApiError(504, 'Hugging Face API request timed out.', {
        code: 'UPSTREAM_TIMEOUT',
      });
    }

    throw new ApiError(502, 'Could not connect to Hugging Face API.', {
      code: 'UPSTREAM_UNAVAILABLE',
    });

  } finally {
    clearTimeout(timeout);
  }
}

function normalizeModel(model) {
  return {
    id: model.id,
    name: model.id?.split('/').pop() || 'Unknown Model',
    author: model.author || model.id?.split('/')[0] || 'Unknown',
    downloads: model.downloads || 0,
    likes: model.likes || 0,
    task: model.pipeline_tag || 'Unknown',
    tags: model.tags || [],
    lastModified: model.lastModified || null,
    description: model.cardData?.description || '',
  };
}

async function searchModels(params = {}) {
  const result = await fetchModels(params);

  return {
    models: result.models.map(normalizeModel),
    nextCursor: result.nextCursor,
  };
}

async function getModelById(modelId) {
  const model = await fetchModelById(modelId);
  return normalizeModel(model);
}

module.exports = {
  buildUrl,
  fetchModels,
  normalizeModel,
  searchModels,
  fetchModelById,
  getModelById,
};
