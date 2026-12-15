/**
 * Wraps an async Express handler so rejected promises reach the error
 * middleware (Express 4 does not do this on its own).
 */
module.exports = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
