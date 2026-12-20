/**
 * Wraps an async Express route handler or middleware so any rejected promise
 * is forwarded to Express error-handling middleware via next(err).
 * Required because Express 4 does not automatically catch async rejections.
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
