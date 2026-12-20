import { Router } from 'express';
import {
  addIncidentUpdate,
  createIncident,
  getIncidentById,
  getIncidents,
  resolveIncident,
  updateIncident,
  updateIncidentStatus,
} from '../controllers/incidentController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  addIncidentUpdateSchema,
  createIncidentSchema,
  resolveIncidentSchema,
  updateIncidentSchema,
  updateIncidentStatusSchema,
} from '../validators/incidentValidators.js';

const router = Router();

// All /api/incidents endpoints require a valid JWT
router.use(requireAuth);

// Read routes: allowed for all authenticated roles (admin, responder, viewer)
router.get('/', getIncidents);
router.get('/:id', getIncidentById);

// Write routes: allowed for admin and responder roles
router.post(
  '/',
  requireRole('admin', 'responder'),
  validate(createIncidentSchema),
  createIncident,
);
router.patch(
  '/:id',
  requireRole('admin', 'responder'),
  validate(updateIncidentSchema),
  updateIncident,
);
router.patch(
  '/:id/status',
  requireRole('admin', 'responder'),
  validate(updateIncidentStatusSchema),
  updateIncidentStatus,
);
router.post(
  '/:id/updates',
  requireRole('admin', 'responder'),
  validate(addIncidentUpdateSchema),
  addIncidentUpdate,
);
router.patch(
  '/:id/resolve',
  requireRole('admin', 'responder'),
  validate(resolveIncidentSchema),
  resolveIncident,
);

export default router;
