import mongoose from 'mongoose';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyToken } from '../utils/jwt.js';
import { AppError } from './errorMiddleware.js';

/**
 * Protects routes using JWT Bearer authentication.
 * Attaches the authenticated User document (without password) to req.user.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'Authentication token is required');
  }

  const token = authHeader.slice('Bearer '.length).trim();

  if (!token) {
    throw new AppError(401, 'Authentication token is required');
  }

  const decoded = verifyToken(token);

  if (!decoded?.sub || !mongoose.isValidObjectId(decoded.sub)) {
    throw new AppError(401, 'Invalid authentication token');
  }

  const user = await User.findById(decoded.sub);

  if (!user) {
    throw new AppError(401, 'User account no longer exists');
  }

  req.user = user;
  next();
});

/**
 * Restricts route access to users whose current role is in allowedRoles.
 * Must be used after requireAuth so req.user is populated from the database.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, 'You do not have permission to perform this action'),
      );
    }

    return next();
  };
}
