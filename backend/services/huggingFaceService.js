const config = require('../config');
const ApiError = require('../utils/ApiError');

const modelsCache = new Map();
const modelDetailsCache = new Map();

// ==========================================
// Validate Sorting
// ==========================================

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

// ==========================================
// Build Hugging Face API URL
// ==========================================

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
    'widgetData',
  ];

  fields.forEach(field => {
    url.searchParams.append('expand[]', field);
  });

  return url.toString();
}

// ==========================================
// Extract Next Cursor
// ==========================================

function extractNextCursor(linkHeader) {
  if (!linkHeader) {
    return null;
  }

  const nextLink = linkHeader.match(
    /<([^>]+)>\s*;\s*rel="?next"?/i
  );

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

// ==========================================
// Fetch Models List
// ==========================================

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
      throw new ApiError(
        503,
        'Hugging Face rate limit reached.',
        {
          code: 'UPSTREAM_RATE_LIMITED',
        }
      );
    }

    if (!response.ok) {
      throw new ApiError(
        502,
        'Hugging Face API request failed.',
        {
          code: 'UPSTREAM_ERROR',
        }
      );
    }

    const models = await response.json();

    if (!Array.isArray(models)) {
      throw new ApiError(
        502,
        'Invalid response from Hugging Face API.',
        {
          code: 'INVALID_UPSTREAM_RESPONSE',
        }
      );
    }

    const result = {
      models,
      nextCursor: extractNextCursor(
        response.headers.get('link')
      ),
    };

    modelsCache.set(url, {
      data: result,
      expiresAt:
        Date.now() + config.huggingFace.cacheTtlMs,
    });

    return result;

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error.name === 'AbortError') {
      throw new ApiError(
        504,
        'Hugging Face API request timed out.',
        {
          code: 'UPSTREAM_TIMEOUT',
        }
      );
    }

    throw new ApiError(
      502,
      'Could not connect to Hugging Face API.',
      {
        code: 'UPSTREAM_UNAVAILABLE',
      }
    );

  } finally {
    clearTimeout(timeout);
  }
}

// ==========================================
// Encode Model ID
// ==========================================

function encodeModelId(modelId) {
  return modelId
    .split('/')
    .map(encodeURIComponent)
    .join('/');
}

// ==========================================
// Fetch Single Model
// ==========================================

async function fetchModelById(modelId) {
  const encodedId = encodeModelId(modelId);

  const url =
    `https://huggingface.co/api/models/${encodedId}`;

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
      throw new ApiError(
        503,
        'Hugging Face rate limit reached.',
        {
          code: 'UPSTREAM_RATE_LIMITED',
        }
      );
    }

    if (!response.ok) {
      throw new ApiError(
        502,
        'Hugging Face API request failed.',
        {
          code: 'UPSTREAM_ERROR',
        }
      );
    }

    return await response.json();

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error.name === 'AbortError') {
      throw new ApiError(
        504,
        'Hugging Face API request timed out.',
        {
          code: 'UPSTREAM_TIMEOUT',
        }
      );
    }

    throw new ApiError(
      502,
      'Could not connect to Hugging Face API.',
      {
        code: 'UPSTREAM_UNAVAILABLE',
      }
    );

  } finally {
    clearTimeout(timeout);
  }
}

// ==========================================
// Extract Images From Model Card
// ==========================================

function extractModelCardImages(readme, modelId, revision) {
  if (!readme) {
    return [];
  }

  const images = new Set();

  const encodedId = encodeModelId(modelId);

  const imageBaseUrl =
    `https://huggingface.co/${encodedId}/resolve/${encodeURIComponent(revision)}/`;

  // Markdown images:
  // ![description](image.png)

  const markdownImageRegex =
    /!\[[^\]]*\]\(\s<?([^)>\s]+)>?(?:\s+[^)]*)?\)/g;

  let match;

  while (
    (match = markdownImageRegex.exec(readme)) !== null
  ) {
    images.add(match[1]);
  }

  // HTML images:
  // <img src="image.png">

  const htmlImageRegex =
    /<img[^>]+src=["']([^"']+)["']/gi;

  while (
    (match = htmlImageRegex.exec(readme)) !== null
  ) {
    images.add(match[1]);
  }

  const normalizedImages = [];

  for (const imagePath of images) {
    try {
      if (
        !imagePath ||
        imagePath.startsWith('data:') ||
        imagePath.startsWith('javascript:')
      ) {
        continue;
      }

      const imageUrl = new URL(
        imagePath,
        imageBaseUrl
      );

      if (
        imageUrl.protocol !== 'https:' &&
        imageUrl.protocol !== 'http:'
      ) {
        continue;
      }

      const normalized = imageUrl.toString();
      const lower = normalized.toLowerCase();

      // Skip common non-content badges/icons that add noise to galleries.
      const isBadge =
        lower.includes('img.shields.io') ||
        lower.includes('shields.io/badge') ||
        lower.includes('/badge.svg') ||
        lower.includes('badgen.net');

      if (isBadge) {
        continue;
      }

      normalizedImages.push(normalized);

    } catch {
      continue;
    }
  }

  return normalizedImages;
}

// ==========================================
// Extract Description From README
// ==========================================

function extractDescriptionFromReadme(readme) {
  if (!readme) {
    return '';
  }

  let description = readme;

  // Remove YAML front matter

  description = description.replace(
    /^---\s*[\s\S]*?---\s*/,
    ''
  );

  // Remove Markdown images

  description = description.replace(
    /!\[[^\]]*\]\([^)]+\)/g,
    ''
  );

  // Remove HTML tags

  description = description.replace(
    /<[^>]*>/g,
    ' '
  );

  // Remove Markdown links but keep their text

  description = description.replace(
    /\[([^\]]+)\]\([^)]+\)/g,
    '$1'
  );

  // Remove Markdown formatting

  description = description.replace(
    /[#*_`~>]/g,
    ''
  );

  // Normalize whitespace

  description = description
    .replace(/\s+/g, ' ')
    .trim();

  // Keep a reasonable description length

  return description.slice(0, 1200);
}

// ==========================================
// Fetch Model README
// ==========================================

async function fetchModelCard(modelId, revision = 'main') {
  const encodedId = encodeModelId(modelId);
  const encodedRevision = encodeURIComponent(revision);

  // Some repos use README.md, others README.mdx/case variants.
  const candidates = [
    `https://huggingface.co/${encodedId}/raw/${encodedRevision}/README.md`,
    `https://huggingface.co/${encodedId}/raw/${encodedRevision}/README.mdx`,
  ];

  for (const url of candidates) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.huggingFace.timeoutMs);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'text/plain, text/markdown, */*',
        },
      });

      // Missing README is normal; try next candidate.
      if (response.status === 404) {
        continue;
      }

      // For other non-ok responses (rate limit/upstream), do not fail the whole
      // model details request; README is optional enrichment.
      if (!response.ok) {
        return null;
      }

      const readme = await response.text();
      if (!readme || !readme.trim()) {
        continue;
      }

      return {
        readme,
        images: extractModelCardImages(readme, modelId, revision),
        description: extractDescriptionFromReadme(readme),
      };
    } catch {
      // README is optional. Keep model details available if README fetch fails.
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  return null;
}

// ==========================================
// Normalize Model Data
// ==========================================

function normalizeModel(model, modelCard = null) {
  const cardData = model.cardData || {};

  const cardImages = Array.isArray(modelCard?.images) ? modelCard.images : [];

  const thumbnail =
    typeof cardData.thumbnail === 'string' ? cardData.thumbnail.trim() : '';

  // Prefer explicit thumbnail, then first image extracted from README.
  const image =
    thumbnail ||
    cardImages[0] ||
    '';

  // Build a de-duplicated image list. Keep thumbnail first when available.
  const images = [];
  const seen = new Set();
  const addImage = (value) => {
    if (typeof value !== 'string') return;
    const v = value.trim();
    if (!v || seen.has(v)) return;
    seen.add(v);
    images.push(v);
  };

  addImage(thumbnail);
  cardImages.forEach(addImage);

  const cardDescription =
    typeof cardData.description === 'string' ? cardData.description.trim() : '';

  const readmeDescription =
    typeof modelCard?.description === 'string' ? modelCard.description.trim() : '';

  // Use real HF data only (card metadata or README-derived text). No fake fallback.
  const description = cardDescription || readmeDescription || '';

  return {
    id: model.id,

    name:
      model.id?.split('/').pop() ||
      'Unknown Model',

    author:
      model.author ||
      model.id?.split('/')[0] ||
      'Unknown',

    downloads:
      model.downloads || 0,

    likes:
      model.likes || 0,

    task:
      model.pipeline_tag ||
      'Unknown',

    tags:
      model.tags || [],

    lastModified:
      model.lastModified || null,

    description,

    image,

    images,

    modelCardUrl:
      `https://huggingface.co/${model.id}`,
  };
}

// ==========================================
// Search Models
// ==========================================

async function searchModels(params = {}) {
  const result = await fetchModels(params);

  return {
    models: result.models.map(model =>
      normalizeModel(model)
    ),

    nextCursor: result.nextCursor,
  };
}

// ==========================================
// Get Complete Model Details
// ==========================================

async function getModelById(modelId) {
  const cached = modelDetailsCache.get(modelId);

  if (cached) {
    if (Date.now() < cached.expiresAt) {
      return cached.data;
    }

    modelDetailsCache.delete(modelId);
  }

  // Get model information
  const model = await fetchModelById(modelId);

  // Get README using model commit SHA when available (more stable than "main")
  const revision = model.sha || 'main';
  const modelCard = await fetchModelCard(modelId, revision);

  // Normalize all model data (includes thumbnail/image de-duplication)
  const normalizedModel = normalizeModel(model, modelCard);

  modelDetailsCache.set(modelId, {
    data: normalizedModel,
    expiresAt: Date.now() + config.huggingFace.cacheTtlMs,
  });

  return normalizedModel;
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  buildUrl,
  fetchModels,
  normalizeModel,
  searchModels,
  fetchModelById,
  getModelById,
  fetchModelCard,
  extractModelCardImages,
  extractDescriptionFromReadme,
};