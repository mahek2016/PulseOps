import { Router } from 'express';

const router = Router();

/**
 * GET /api/health
 * Basic health-check endpoint confirming the API server is running.
 */
router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'PulseOps API',
    timestamp: new Date().toISOString(),
  });
});

export default router;
