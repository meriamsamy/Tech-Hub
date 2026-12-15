/**
 * Error with an HTTP status. Throw it anywhere (controllers, services) and the
 * shared error handler turns it into a consistent JSON response:
 *
 *   { "success": false, "error": { "status": 404, "code": "NOT_FOUND", "message": "..." } }
 *
 * Phase 2 spec: 400 for missing data / wrong id, 404 if not found.
 */
class ApiError extends Error {
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code || ApiError.defaultCode(status);
    this.details = details;
  }

  static defaultCode(status) {
    const codes = {
      400: 'BAD_REQUEST',
      404: 'NOT_FOUND',
      429: 'TOO_MANY_REQUESTS',
      500: 'INTERNAL_ERROR',
      501: 'NOT_IMPLEMENTED',
      502: 'BAD_GATEWAY',
      503: 'SERVICE_UNAVAILABLE',
      504: 'GATEWAY_TIMEOUT',
    };
    return codes[status] || 'ERROR';
  }

  static badRequest(message, options) {
    return new ApiError(400, message, options);
  }

  static notFound(message, options) {
    return new ApiError(404, message, options);
  }
}

module.exports = ApiError;
