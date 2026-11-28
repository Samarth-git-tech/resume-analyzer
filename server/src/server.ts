import { createApp } from './app';
import { connectDB } from './config/db';
import { env } from './config/env';
import { startIngestWorker, closeIngest } from './services/ingestQueue';

const startServer = async () => {
  try {
    await connectDB();
    console.log('Connected to MongoDB successfully');

    const app = createApp();

    app.listen(env.PORT, () => {
      console.log(`Server is running on http://localhost:${env.PORT} in ${env.NODE_ENV} mode`);
    });

    // Background worker for admin bulk uploads. If Redis is down the API keeps working;
    // only bulk upload is unavailable until Redis is back.
    startIngestWorker();
    console.log('Bulk ingest worker started (concurrency 4)');
    const shutdown = () => { void closeIngest().finally(() => process.exit(0)); };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

