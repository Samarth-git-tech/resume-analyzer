import rateLimit from 'express-rate-limit';
import { Request } from 'express';
import { env } from '../config/env';

const isTest = env.NODE_ENV === 'test';
const byUser = (req: Request): string => req.user?.id ?? 'anonymous';

/**
 * Burst guard for contact requests: 60 attempts per hour per company. The real daily quota
 * (20 requests per 24 hours) is counted in the database by the controller, because this
 * limiter is relaxed in tests and cannot be used to verify the quota.
 */
export const requestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isTest ? 100000 : 60,
  keyGenerator: byUser,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many contact requests. Please try again later.' },
});
