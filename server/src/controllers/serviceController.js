import mongoose from 'mongoose';
import { AppError } from '../middleware/errorMiddleware.js';
import Service from '../models/Service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Formats a populated or unpopulated createdBy reference without
 * exposing sensitive user information (no password, no email).
 */
function formatCreator(createdBy) {
  if (!createdBy) return null;

  if (typeof createdBy === 'object' && createdBy._id && createdBy.name !== undefined) {
    return {
      id: createdBy._id,
      name: createdBy.name,
      role: createdBy.role,
    };
  }

  return createdBy;
}

/**
 * Shapes a Service document for API responses.
 */
function formatServiceResponse(service) {
  return {
    id: service._id,
    name: service.name,
    description: service.description,
    status: service.status,
    owner: service.owner,
    environment: service.environment,
    createdBy: formatCreator(service.createdBy),
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
  };
}

/**
 * Validates that a route parameter is a valid MongoDB ObjectId.
 * In Mongoose 9, isValidObjectId() also returns false for numbers.
 */
function assertValidServiceId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Invalid service ID');
  }
}

/**
 * Prevents deletion of a service when incidents reference it.
 * Uses mongoose.models.Incident so this works seamlessly once the
 * Incident model (Phase 4) is registered with a `service` ObjectId ref.
 */
async function ensureNoDependentIncidents(serviceId) {
  const Incident = mongoose.models.Incident;
  if (!Incident) return;

  const incidentCount = await Incident.countDocuments({ service: serviceId });
  if (incidentCount > 0) {
    throw new AppError(
      409,
      'Cannot delete service while incidents reference it',
    );
  }
}

/**
 * GET /api/services
 * Lists all services for any authenticated user.
 */
export const getServices = asyncHandler(async (_req, res) => {
  const services = await Service.find()
    .populate('createdBy', 'name role')
    .sort({ createdAt: -1 });

  return res.status(200).json({
    status: 'ok',
    count: services.length,
    services: services.map(formatServiceResponse),
  });
});

/**
 * GET /api/services/:id
 * Returns a single service by ID for any authenticated user.
 */
export const getServiceById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidServiceId(id);

  const service = await Service.findById(id).populate('createdBy', 'name role');

  if (!service) {
    throw new AppError(404, 'Service not found');
  }

  return res.status(200).json({
    status: 'ok',
    service: formatServiceResponse(service),
  });
});

/**
 * POST /api/services
 * Creates a new service (admin only).
 * Assigns createdBy strictly from the authenticated user on req.user.
 */
export const createService = asyncHandler(async (req, res) => {
  const { name, description, status, owner, environment } = req.body;

  const existingService = await Service.findOne({ name });
  if (existingService) {
    throw new AppError(409, 'A service with this name already exists');
  }

  const serviceData = {
    name,
    createdBy: req.user._id,
  };

  if (description !== undefined) serviceData.description = description;
  if (status !== undefined) serviceData.status = status;
  if (owner !== undefined) serviceData.owner = owner;
  if (environment !== undefined) serviceData.environment = environment;

  const service = await Service.create(serviceData);
  await service.populate('createdBy', 'name role');

  return res.status(201).json({
    status: 'ok',
    message: 'Service created successfully',
    service: formatServiceResponse(service),
  });
});

/**
 * PATCH /api/services/:id
 * Updates an existing service using explicit allow-listed fields (admin only).
 */
export const updateService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidServiceId(id);

  const { name, description, status, owner, environment } = req.body;
  const updates = {};

  if (name !== undefined) updates.name = name;
  if (description !== undefined) updates.description = description;
  if (status !== undefined) updates.status = status;
  if (owner !== undefined) updates.owner = owner;
  if (environment !== undefined) updates.environment = environment;

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, 'At least one field must be provided for update');
  }

  if (updates.name !== undefined) {
    const duplicate = await Service.findOne({
      name: updates.name,
      _id: { $ne: id },
    });
    if (duplicate) {
      throw new AppError(409, 'A service with this name already exists');
    }
  }

  // Mongoose 9: use returnDocument: 'after' instead of deprecated new: true
  const service = await Service.findByIdAndUpdate(
    id,
    { $set: updates },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).populate('createdBy', 'name role');

  if (!service) {
    throw new AppError(404, 'Service not found');
  }

  return res.status(200).json({
    status: 'ok',
    message: 'Service updated successfully',
    service: formatServiceResponse(service),
  });
});

/**
 * DELETE /api/services/:id
 * Deletes a service if no incidents reference it (admin only).
 */
export const deleteService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidServiceId(id);

  const service = await Service.findById(id);
  if (!service) {
    throw new AppError(404, 'Service not found');
  }

  await ensureNoDependentIncidents(service._id);

  const deletedService = await Service.findByIdAndDelete(service._id);
  if (!deletedService) {
    throw new AppError(404, 'Service not found');
  }

  return res.status(200).json({
    status: 'ok',
    message: 'Service deleted successfully',
  });
});
