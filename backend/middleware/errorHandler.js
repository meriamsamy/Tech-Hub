/**
 * Shared 404 + error middleware. Registered once, at the end of server.js.
 * All members get the same error format for free by throwing ApiError.
 */
const ApiError = require('../utils/ApiError');

function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let code = err.code;
  let message = err.message;
  let details = err.details;

  if (err.type === 'entity.parse.failed') {
    // express.json() received malformed JSON
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON.';
  } else if (err.name === 'CastError') {
    // Mongoose: e.g. an invalid ObjectId in /:id  (spec: 400 for a wrong id)
    status = 400;
    code = 'INVALID_ID';
    message = `Invalid value for "${err.path}".`;
  } else if (err.name === 'ValidationError' && err.errors) {
    // Mongoose schema validation (spec: 400 for missing data)
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed.';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  if (status >= 500 && !(err instanceof ApiError)) {
    console.error('[error]', err);
    message = 'Internal server error.';
  }

  if (err.retryAfter) res.set('Retry-After', String(err.retryAfter));

  const error = { status, code: code || ApiError.defaultCode(status), message };
  if (details) error.details = details;
  res.status(status).json({ success: false, error });
}

module.exports = { notFoundHandler, errorHandler };
