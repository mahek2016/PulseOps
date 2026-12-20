import cors from 'cors';
import express from 'express';
import { AppError, errorMiddleware } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import incidentRoutes from './routes/incidentRoutes.js';
import serviceRoutes from './routes/serviceRoutes.js';

const app = express();

// Enable CORS for the frontend client
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  }),
);

// Parse incoming JSON request bodies with a reasonable size limit
app.use(express.json({ limit: '10kb' }));

// Mount API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/incidents', incidentRoutes);

// Fallback for unmatched routes
app.use((req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
});

// Centralized JSON error handler
app.use(errorMiddleware);

export default app;
