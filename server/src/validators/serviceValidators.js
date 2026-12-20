import { z } from 'zod';
import { SERVICE_ENVIRONMENTS, SERVICE_STATUSES } from '../models/Service.js';

const nameSchema = z
  .string({ error: 'Service name is required' })
  .trim()
  .min(1, 'Service name is required')
  .max(100, 'Service name must be at most 100 characters long');

const descriptionSchema = z
  .string({ error: 'Description must be a string' })
  .trim()
  .max(500, 'Description must be at most 500 characters long');

const ownerSchema = z
  .string({ error: 'Owner must be a string' })
  .trim()
  .max(100, 'Owner must be at most 100 characters long');

const statusSchema = z.enum(SERVICE_STATUSES, {
  error: `Status must be one of: ${SERVICE_STATUSES.join(', ')}`,
});

const environmentSchema = z.enum(SERVICE_ENVIRONMENTS, {
  error: `Environment must be one of: ${SERVICE_ENVIRONMENTS.join(', ')}`,
});

/**
 * Validation schema for creating a service.
 * Unknown fields (including createdBy) are stripped by default.
 */
export const createServiceSchema = z.object({
  name: nameSchema,
  description: descriptionSchema.optional(),
  status: statusSchema.optional(),
  owner: ownerSchema.optional(),
  environment: environmentSchema.optional(),
});

/**
 * Validation schema for partially updating a service.
 * Unknown fields (including createdBy) are stripped by default,
 * and empty update payloads are rejected.
 */
export const updateServiceSchema = z
  .object({
    name: nameSchema.optional(),
    description: descriptionSchema.optional(),
    status: statusSchema.optional(),
    owner: ownerSchema.optional(),
    environment: environmentSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    error: 'At least one field must be provided for update',
  });
