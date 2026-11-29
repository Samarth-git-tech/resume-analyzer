import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  PORT: z.string().default('5000').transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/resume_analyzer'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  ADMIN_EMAIL: z.string().email().default('admin@resumeanalyzer.com'),
  ADMIN_PASSWORD: z.string().min(8).default('AdminPassword123!'),
  NLP_SERVICE_URL: z.string().default('http://127.0.0.1:8001'),
  NLP_SERVICE_KEY: z.string().default('local_nlp_service_internal_secret_key'),
  UPLOAD_DIR: z.string().default('./uploads'),
  // Email. Empty SMTP_HOST = emails are printed to the server console instead of being sent.
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.string().default('1025').transform((val) => parseInt(val, 10)),
  SMTP_SECURE: z.string().default('false').transform((val) => val === 'true'),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default('Resume Analyzer <no-reply@resumeanalyzer.local>'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.format());
  throw new Error('Environment configuration error');
}

export const env = parsed.data;

