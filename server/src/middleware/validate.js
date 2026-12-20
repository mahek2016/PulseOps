/**
 * Validates req.body against a Zod schema.
 * Replaces req.body with the parsed (trimmed, normalized, stripped) data on success.
 */
export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));

      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors,
      });
    }

    req.body = result.data;
    return next();
  };
}
