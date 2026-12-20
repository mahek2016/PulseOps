import mongoose from 'mongoose';
import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../models/Incident.js';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

function createObjectIdSchema(label) {
  return z
    .string({ error: `${label} must be a valid ID string` })
    .trim()
    .refine(
      (value) => OBJECT_ID_REGEX.test(value) && mongoose.isValidObjectId(value),
      { error: `Invalid ${label}` },
    );
}

const titleSchema = z
  .string({ error: 'Incident title is required' })
  .trim()
  .min(1, 'Incident title is required')
  .max(150, 'Incident title must be at most 150 characters long');

const descriptionSchema = z
  .string({ error: 'Incident description is required' })
  .trim()
  .min(1, 'Incident description is required')
  .max(5000, 'Incident description must be at most 5000 characters long');

const serviceIdSchema = createObjectIdSchema('service ID');
const assignedToIdSchema = createObjectIdSchema('assigned user ID');

const severitySchema = z.enum(INCIDENT_SEVERITIES, {
  error: `Severity must be one of: ${INCIDENT_SEVERITIES.join(', ')}`,
});

const statusSchema = z.enum(INCIDENT_STATUSES, {
  error: `Status must be one of: ${INCIDENT_STATUSES.join(', ')}`,
});

const resolutionNotesSchema = z
  .string({ error: 'Resolution notes must be a string' })
  .trim()
  .max(2000, 'Resolution notes must be at most 2000 characters long');

const messageSchema = z
  .string({ error: 'Update message must be a string' })
  .trim()
  .min(1, 'Update message cannot be empty')
  .max(1000, 'Update message must be at most 1000 characters long');

/**
 * Validation schema for creating an incident.
 * Unknown fields (including createdBy and resolvedAt) are stripped by default.
 */
export const createIncidentSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  service: serviceIdSchema,
  severity: severitySchema.optional(),
  status: statusSchema.optional(),
  assignedTo: assignedToIdSchema.nullable().optional(),
});

/**
 * Validation schema for updating allowed incident fields.
 * Unknown fields (including createdBy, status, resolvedAt) are stripped,
 * and empty update payloads are rejected.
 */
export const updateIncidentSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    service: serviceIdSchema.optional(),
    severity: severitySchema.optional(),
    assignedTo: assignedToIdSchema.nullable().optional(),
    resolutionNotes: resolutionNotesSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    error: 'At least one field must be provided for update',
  });

/**
 * Validation schema for updating an incident's status and recording history.
 */
export const updateIncidentStatusSchema = z.object({
  status: statusSchema,
  message: messageSchema.optional(),
  resolutionNotes: resolutionNotesSchema.optional(),
});

/**
 * Validation schema for adding a timeline update message.
 */
export const addIncidentUpdateSchema = z.object({
  message: z
    .string({ error: 'Update message is required' })
    .trim()
    .min(1, 'Update message is required')
    .max(1000, 'Update message must be at most 1000 characters long'),
});

/**
 * Validation schema for resolving an incident.
 * Accepts an empty body while still validating resolutionNotes/message when supplied.
 */
export const resolveIncidentSchema = z.preprocess(
  (value) => value ?? {},
  z.object({
    resolutionNotes: resolutionNotesSchema
      .min(1, 'Resolution notes cannot be empty')
      .optional(),
    message: messageSchema.optional(),
  }),
);

/**
 * Validation schema for GET /api/incidents query filters and pagination.
 */
export const listIncidentsQuerySchema = z.object({
  page: z.coerce
    .number({ error: 'Page must be a positive integer' })
    .int('Page must be a positive integer')
    .min(1, 'Page must be at least 1')
    .default(1),
  limit: z.coerce
    .number({ error: 'Limit must be an integer between 1 and 100' })
    .int('Limit must be an integer between 1 and 100')
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit must be at most 100')
    .default(20),
  status: statusSchema.optional(),
  severity: severitySchema.optional(),
  service: serviceIdSchema.optional(),
});
