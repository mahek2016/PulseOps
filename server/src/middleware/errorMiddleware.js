/**
 * Custom application error carrying an explicit HTTP status code.
 */
export class AppError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    if (errors) {
      this.errors = errors;
    }
  }
}

/**
 * Centralized JSON error-handling middleware for Express.
 * Must be registered after all routes and the 404 fallback.
 */
// eslint-disable-next-line no-unused-vars
export function errorMiddleware(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.isOperational ? err.message : 'Internal server error';
  let errors = err.isOperational ? err.errors : undefined;

  // Malformed JSON request body from express.json()
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload';
    errors = undefined;
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body is too large';
    errors = undefined;
  } else if (err.name === 'ZodError' && Array.isArray(err.issues)) {
    statusCode = 400;
    message = 'Validation failed';
    errors = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
  } else if (err.name === 'ValidationError' && err.errors) {
    // Mongoose schema validation error
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((fieldError) => ({
      field: fieldError.path,
      message: fieldError.message,
    }));
  } else if (err.code === 11000) {
    // MongoDB duplicate key error (e.g., unique email constraint)
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0];
    message =
      duplicateField === 'email'
        ? 'An account with this email already exists'
        : duplicateField
          ? `A record with this ${duplicateField} already exists`
          : 'Duplicate record error';
    errors = undefined;
  } else if (err.name === 'CastError') {
    // Invalid MongoDB ObjectId or cast failure
    statusCode = 400;
    message = `Invalid ${err.path || 'resource ID'}`;
    errors = undefined;
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
    errors = undefined;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    statusCode = 401;
    message = 'Invalid authentication token';
    errors = undefined;
  }

  // Log unexpected server errors without exposing internal details to clients
  if (statusCode >= 500) {
    console.error('Unhandled server error:', err);
  }

  const response = {
    status: 'error',
    message,
  };

  if (errors) {
    response.errors = errors;
  }

  return res.status(statusCode).json(response);
}
