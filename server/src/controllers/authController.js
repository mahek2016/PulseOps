import User from '../models/User.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signToken } from '../utils/jwt.js';

/**
 * Shapes user documents for API responses, ensuring sensitive fields
 * like password hashes are never returned.
 */
function formatUserResponse(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * POST /api/auth/register
 * Registers a new user with the default 'responder' role.
 * Never accepts or assigns a client-supplied role.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError(409, 'An account with this email already exists');
  }

  // Explicitly pass only allowed fields; role always defaults to 'responder'
  const user = await User.create({
    name,
    email,
    password,
  });

  const token = signToken(user);

  return res.status(201).json({
    status: 'ok',
    message: 'Account registered successfully',
    token,
    user: formatUserResponse(user),
  });
});

/**
 * POST /api/auth/login
 * Authenticates a user by email and password and returns a signed JWT.
 * Uses a generic error message to avoid leaking whether an email exists.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    throw new AppError(401, 'Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(password);

  if (!isPasswordValid) {
    throw new AppError(401, 'Invalid email or password');
  }

  const token = signToken(user);

  return res.status(200).json({
    status: 'ok',
    message: 'Login successful',
    token,
    user: formatUserResponse(user),
  });
});

/**
 * GET /api/auth/me
 * Returns the currently authenticated user attached by requireAuth middleware.
 */
export const getMe = asyncHandler(async (req, res) => {
  return res.status(200).json({
    status: 'ok',
    user: formatUserResponse(req.user),
  });
});
