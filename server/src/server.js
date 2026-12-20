import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { validateJwtConfig } from './utils/jwt.js';

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    validateJwtConfig();
    await connectDB();

    app.listen(PORT, () => {
      console.log(`PulseOps server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
