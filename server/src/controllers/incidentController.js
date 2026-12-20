import mongoose from 'mongoose';
import { AppError } from '../middleware/errorMiddleware.js';
import Incident, { getAllowedNextStatuses } from '../models/Incident.js';
import IncidentUpdate from '../models/IncidentUpdate.js';
import Service from '../models/Service.js';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { listIncidentsQuerySchema } from '../validators/incidentValidators.js';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const INCIDENT_POPULATE = [
  { path: 'service', select: 'name status environment' },
  { path: 'assignedTo', select: 'name role' },
  { path: 'createdBy', select: 'name role' },
];

/**
 * Validates that a string is a properly formatted 24-hex MongoDB ObjectId.
 */
function assertValidObjectId(id, label = 'incident ID') {
  if (typeof id !== 'string' || !OBJECT_ID_REGEX.test(id) || !mongoose.isValidObjectId(id)) {
    throw new AppError(400, `Invalid ${label}`);
  }
}

/**
 * Formats a populated or unpopulated user reference without exposing
 * sensitive fields such as password hashes or emails.
 */
function formatUserSummary(user) {
  if (!user) return null;

  if (typeof user === 'object' && user._id && user.name !== undefined) {
    return {
      id: user._id,
      name: user.name,
      role: user.role,
    };
  }

  return user;
}

/**
 * Formats a populated or unpopulated service reference.
 */
function formatServiceSummary(service) {
  if (!service) return null;

  if (typeof service === 'object' && service._id && service.name !== undefined) {
    return {
      id: service._id,
      name: service.name,
      status: service.status,
      environment: service.environment,
    };
  }

  return service;
}

/**
 * Shapes an Incident document for API responses.
 */
function formatIncidentResponse(incident) {
  return {
    id: incident._id,
    title: incident.title,
    description: incident.description,
    service: formatServiceSummary(incident.service),
    severity: incident.severity,
    status: incident.status,
    assignedTo: formatUserSummary(incident.assignedTo),
    createdBy: formatUserSummary(incident.createdBy),
    resolutionNotes: incident.resolutionNotes,
    resolvedAt: incident.resolvedAt,
    createdAt: incident.createdAt,
    updatedAt: incident.updatedAt,
  };
}

/**
 * Shapes an IncidentUpdate history entry for API responses.
 */
function formatIncidentUpdateResponse(update) {
  return {
    id: update._id,
    incident: update.incident,
    user: formatUserSummary(update.user),
    message: update.message,
    oldStatus: update.oldStatus,
    newStatus: update.newStatus,
    createdAt: update.createdAt,
    updatedAt: update.updatedAt,
  };
}

async function ensureServiceExists(serviceId, session = null) {
  const query = Service.findById(serviceId).select('_id');
  if (session) query.session(session);
  const service = await query;

  if (!service) {
    throw new AppError(404, 'Service not found');
  }
}

async function ensureUserExists(userId, session = null) {
  const query = User.findById(userId).select('_id');
  if (session) query.session(session);
  const user = await query;

  if (!user) {
    throw new AppError(404, 'Assigned user not found');
  }
}

function isTransactionUnsupportedError(error) {
  if (!error || error instanceof AppError) return false;

  return (
    error.code === 20 ||
    error.codeName === 'IllegalOperation' ||
    /replica set|mongos|transactions are not supported/i.test(error.message || '')
  );
}

/**
 * Runs multi-document writes inside a MongoDB transaction when supported
 * (e.g. MongoDB Atlas replica sets), and falls back safely when running
 * against a standalone MongoDB instance.
 */
async function runWithOptionalTransaction(workFn) {
  let session = null;
  let shouldFallback = false;

  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      shouldFallback = true;
    } else {
      throw error;
    }
  } finally {
    if (session) {
      await session.endSession();
    }
  }

  if (shouldFallback) {
    return workFn(null);
  }
}

/**
 * Transitions an incident's status and writes a matching IncidentUpdate entry.
 * Uses compensating rollback if running without a transaction and history write fails.
 */
async function transitionIncidentStatus({
  incidentId,
  nextStatus,
  userId,
  message,
  resolutionNotes,
  alreadyResolvedMessage,
  session,
}) {
  const query = Incident.findById(incidentId);
  if (session) query.session(session);
  const incident = await query;

  if (!incident) {
    throw new AppError(404, 'Incident not found');
  }

  const oldStatus = incident.status;

  if (oldStatus === nextStatus) {
    throw new AppError(
      400,
      alreadyResolvedMessage || `Incident is already in ${nextStatus} status`,
    );
  }

  const allowedNextStatuses = getAllowedNextStatuses(oldStatus);
  if (!allowedNextStatuses.includes(nextStatus)) {
    const allowedHint =
      allowedNextStatuses.length > 0
        ? ` Allowed next status: ${allowedNextStatuses.join(', ')}`
        : '';
    throw new AppError(
      400,
      `Invalid status transition from "${oldStatus}" to "${nextStatus}".${allowedHint}`,
    );
  }

  const saveOptions = session ? { session } : undefined;
  const previousSnapshot = {
    status: incident.status,
    resolvedAt: incident.resolvedAt,
    resolutionNotes: incident.resolutionNotes,
  };

  incident.status = nextStatus;

  if (nextStatus === 'Resolved') {
    incident.resolvedAt = new Date();
    if (resolutionNotes !== undefined) {
      incident.resolutionNotes = resolutionNotes;
    }
  } else if (oldStatus === 'Resolved' && nextStatus === 'Investigating') {
    // Explicit reopen: clear active resolution metadata; prior resolution remains in IncidentUpdate history.
    incident.resolvedAt = null;
    incident.resolutionNotes = '';
  }

  await incident.save(saveOptions);

  const defaultMessage =
    oldStatus === 'Resolved' && nextStatus === 'Investigating'
      ? 'Incident reopened: status changed from Resolved to Investigating'
      : `Status changed from ${oldStatus} to ${nextStatus}`;

  const update = new IncidentUpdate({
    incident: incident._id,
    user: userId,
    message: message || defaultMessage,
    oldStatus,
    newStatus: nextStatus,
  });

  try {
    await update.save(saveOptions);
  } catch (error) {
    if (!session) {
      await Incident.findByIdAndUpdate(incident._id, {
        $set: previousSnapshot,
      }).catch(() => {});
    }
    throw error;
  }

  return { incident, update };
}

/**
 * GET /api/incidents
 * Lists incidents with pagination and optional status, severity, and service filters.
 */
export const getIncidents = asyncHandler(async (req, res) => {
  const parsedQuery = listIncidentsQuerySchema.safeParse(req.query);

  if (!parsedQuery.success) {
    const errors = parsedQuery.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'query',
      message: issue.message,
    }));
    throw new AppError(400, 'Validation failed', errors);
  }

  const { page, limit, status, severity, service } = parsedQuery.data;

  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (service) filter.service = service;

  const skip = (page - 1) * limit;

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .populate(INCIDENT_POPULATE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Incident.countDocuments(filter),
  ]);

  return res.status(200).json({
    status: 'ok',
    count: incidents.length,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
    incidents: incidents.map(formatIncidentResponse),
  });
});

/**
 * GET /api/incidents/:id
 * Returns a single incident with populated service, assignedTo, createdBy,
 * and its chronological IncidentUpdate history.
 */
export const getIncidentById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, 'incident ID');

  const [incident, updates] = await Promise.all([
    Incident.findById(id).populate(INCIDENT_POPULATE),
    IncidentUpdate.find({ incident: id })
      .populate('user', 'name role')
      .sort({ createdAt: 1 }),
  ]);

  if (!incident) {
    throw new AppError(404, 'Incident not found');
  }

  return res.status(200).json({
    status: 'ok',
    incident: formatIncidentResponse(incident),
    updates: updates.map(formatIncidentUpdateResponse),
  });
});

/**
 * POST /api/incidents
 * Creates a new incident (admin or responder) and records an initial history entry.
 * Assigns createdBy strictly from req.user.
 */
export const createIncident = asyncHandler(async (req, res) => {
  const { title, description, service, severity, status, assignedTo } = req.body;

  const incident = await runWithOptionalTransaction(async (session) => {
    await ensureServiceExists(service, session);

    if (assignedTo !== undefined && assignedTo !== null) {
      await ensureUserExists(assignedTo, session);
    }

    const incidentData = {
      title,
      description,
      service,
      createdBy: req.user._id,
    };

    if (severity !== undefined) incidentData.severity = severity;
    if (status !== undefined) {
      incidentData.status = status;
      if (status === 'Resolved') {
        incidentData.resolvedAt = new Date();
      }
    }
    if (assignedTo !== undefined) incidentData.assignedTo = assignedTo;

    const saveOptions = session ? { session } : undefined;
    const createdIncident = new Incident(incidentData);
    await createdIncident.save(saveOptions);

    const initialUpdate = new IncidentUpdate({
      incident: createdIncident._id,
      user: req.user._id,
      message: 'Incident created',
      oldStatus: null,
      newStatus: createdIncident.status,
    });

    try {
      await initialUpdate.save(saveOptions);
    } catch (error) {
      if (!session) {
        await Incident.findByIdAndDelete(createdIncident._id).catch(() => {});
      }
      throw error;
    }

    return createdIncident;
  });

  await incident.populate(INCIDENT_POPULATE);

  return res.status(201).json({
    status: 'ok',
    message: 'Incident created successfully',
    incident: formatIncidentResponse(incident),
  });
});

/**
 * PATCH /api/incidents/:id
 * Updates allowed incident fields (admin or responder).
 * Validates referenced service and assignedTo user if supplied.
 */
export const updateIncident = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, 'incident ID');

  const { title, description, service, severity, assignedTo, resolutionNotes } =
    req.body;

  const updates = {};
  if (title !== undefined) updates.title = title;
  if (description !== undefined) updates.description = description;
  if (service !== undefined) updates.service = service;
  if (severity !== undefined) updates.severity = severity;
  if (assignedTo !== undefined) updates.assignedTo = assignedTo;
  if (resolutionNotes !== undefined) updates.resolutionNotes = resolutionNotes;

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, 'At least one field must be provided for update');
  }

  if (updates.service !== undefined) {
    await ensureServiceExists(updates.service);
  }

  if (updates.assignedTo !== undefined && updates.assignedTo !== null) {
    await ensureUserExists(updates.assignedTo);
  }

  const incident = await Incident.findByIdAndUpdate(
    id,
    { $set: updates },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).populate(INCIDENT_POPULATE);

  if (!incident) {
    throw new AppError(404, 'Incident not found');
  }

  return res.status(200).json({
    status: 'ok',
    message: 'Incident updated successfully',
    incident: formatIncidentResponse(incident),
  });
});

/**
 * PATCH /api/incidents/:id/status
 * Updates incident status and records an IncidentUpdate history entry.
 */
export const updateIncidentStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, 'incident ID');

  const { status, message, resolutionNotes } = req.body;

  const { incident, update } = await runWithOptionalTransaction((session) =>
    transitionIncidentStatus({
      incidentId: id,
      nextStatus: status,
      userId: req.user._id,
      message,
      resolutionNotes,
      session,
    }),
  );

  await Promise.all([
    incident.populate(INCIDENT_POPULATE),
    update.populate('user', 'name role'),
  ]);

  return res.status(200).json({
    status: 'ok',
    message: 'Incident status updated successfully',
    incident: formatIncidentResponse(incident),
    update: formatIncidentUpdateResponse(update),
  });
});

/**
 * POST /api/incidents/:id/updates
 * Appends a timeline update message to an existing incident.
 */
export const addIncidentUpdate = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, 'incident ID');

  const incidentExists = await Incident.exists({ _id: id });
  if (!incidentExists) {
    throw new AppError(404, 'Incident not found');
  }

  const update = await IncidentUpdate.create({
    incident: id,
    user: req.user._id,
    message: req.body.message,
    oldStatus: null,
    newStatus: null,
  });

  await update.populate('user', 'name role');

  return res.status(201).json({
    status: 'ok',
    message: 'Incident update added successfully',
    update: formatIncidentUpdateResponse(update),
  });
});

/**
 * PATCH /api/incidents/:id/resolve
 * Marks an incident as Resolved, sets resolvedAt and resolutionNotes,
 * and records an IncidentUpdate history entry.
 */
export const resolveIncident = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, 'incident ID');

  const { resolutionNotes, message } = req.body;

  const { incident, update } = await runWithOptionalTransaction((session) =>
    transitionIncidentStatus({
      incidentId: id,
      nextStatus: 'Resolved',
      userId: req.user._id,
      message:
        message ||
        (resolutionNotes
          ? `Incident resolved: ${resolutionNotes}`
          : 'Incident resolved'),
      resolutionNotes,
      alreadyResolvedMessage: 'Incident is already resolved',
      session,
    }),
  );

  await Promise.all([
    incident.populate(INCIDENT_POPULATE),
    update.populate('user', 'name role'),
  ]);

  return res.status(200).json({
    status: 'ok',
    message: 'Incident resolved successfully',
    incident: formatIncidentResponse(incident),
    update: formatIncidentUpdateResponse(update),
  });
});
