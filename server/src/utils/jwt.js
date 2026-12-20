import jwt from 'jsonwebtoken';

const DEFAULT_EXPIRES_IN = '1d';

/**
 * Validates required JWT environment configuration on server startup.
 * Fails fast if JWT_SECRET is missing or blank.
 */
export function validateJwtConfig() {
  const secret = process.env.JWT_SECRET;

  if (!secret || !secret.trim()) {
    throw new Error('JWT_SECRET environment variable is not defined');
  }

  if (secret.trim().length < 32) {
    console.warn(
      'Warning: JWT_SECRET is shorter than 32 characters. Use a stronger random secret in production.',
    );
  }

  const expiresIn = process.env.JWT_EXPIRES_IN;
  if (expiresIn !== undefined && !expiresIn.trim()) {
    throw new Error('JWT_EXPIRES_IN environment variable cannot be empty');
  }
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || !secret.trim()) {
    throw new Error('JWT_SECRET environment variable is not defined');
  }
  return secret;
}

/**
 * Signs a JWT containing minimal non-sensitive user claims.
 */
export function signToken(user) {
  const expiresIn = process.env.JWT_EXPIRES_IN?.trim() || DEFAULT_EXPIRES_IN;

  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn },
  );
}

/**
 * Verifies a JWT and returns its decoded payload.
 * Throws jsonwebtoken errors on invalid, malformed, or expired tokens.
 */
export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}
