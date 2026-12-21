import express, { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import authRoutes from './routes/auth';
import healthRoutes from './routes/health';
import roleRoutes from './routes/roles';
import resumeRoutes from './routes/resumes';
import analysisRoutes from './routes/analyses';
import adminRoutes from './routes/admin';
import jobRoutes from './routes/jobs';
import requestRoutes from './routes/requests';
import skillRoutes from './routes/skills';
import { errorHandler } from './middleware/errorHandler';

export const createApp = (): Express => {
  const app = express();
  app.set('trust proxy', 1);

  // Secure HTTP Headers
  app.use(helmet());

  // Strict CORS configuration
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Body and cookie parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  // Rate Limiting (Relaxed in testing environment)
  const isTest = env.NODE_ENV === 'test';
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 100000 : 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
    // The admin page polls a batch every 2 seconds while files are processing; the route is
    // admin-only and has its own cheap query, so it must not eat the shared request budget.
    skip: (req) => req.path.startsWith('/admin/batches'),
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 100000 : 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts, please try again later' },
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);

  // Mount API Routes
  app.use('/api', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/roles', roleRoutes);
  app.use('/api/resumes', resumeRoutes);
  app.use('/api/analyses', analysisRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/jobs', jobRoutes);
  app.use('/api/requests', requestRoutes);
  app.use('/api/skills', skillRoutes);

  // Global Error Handler
  app.use(errorHandler);
  app.set('trust proxy', 1);

  return app;
};

