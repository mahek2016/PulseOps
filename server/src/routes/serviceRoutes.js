import { Router } from 'express';
import {
  createService,
  deleteService,
  getServiceById,
  getServices,
  updateService,
} from '../controllers/serviceController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  createServiceSchema,
  updateServiceSchema,
} from '../validators/serviceValidators.js';

const router = Router();

// All /api/services endpoints require a valid JWT
router.use(requireAuth);

// Read routes: allowed for all authenticated roles (admin, responder, viewer)
router.get('/', getServices);
router.get('/:id', getServiceById);

// Write routes: restricted to admin role only
router.post('/', requireRole('admin'), validate(createServiceSchema), createService);
router.patch('/:id', requireRole('admin'), validate(updateServiceSchema), updateService);
router.delete('/:id', requireRole('admin'), deleteService);

export default router;
