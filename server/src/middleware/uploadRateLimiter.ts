import rateLimit from 'express-rate-limit';
import { Request } from 'express';
import { env } from '../config/env';

const isTest = env.NODE_ENV === 'test';
const byUser = (req: Request): string => req.user?.id ?? 'anonymous';

/** 20 uploads per hour per user. Must run after authenticate. */
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isTest ? 100000 : 20,
  keyGenerator: byUser,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Upload limit reached (20 per hour). Please try again later.' },
});

/** 60 analyses per hour per user. */
export const analysisLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isTest ? 100000 : 60,
  keyGenerator: byUser,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Analysis limit reached (60 per hour). Please try again later.' },
});
