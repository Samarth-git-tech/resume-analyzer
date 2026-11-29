import request from 'supertest';
import { Express } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { User } from '../src/models/User';
import { Resume, IResume } from '../src/models/Resume';

export interface AuthSession {
  cookie: string[];
  userId: string;
  email: string;
  name: string;
}

export const registerUser = async (
  app: Express,
  email: string,
  role: 'candidate' | 'company' = 'candidate',
  overrides: { name?: string; companyName?: string } = {}
): Promise<AuthSession> => {
  const name = overrides.name ?? (role === 'company' ? 'Hiring Manager' : 'Jane Candidate');
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name,
      email,
      password: 'Password123!',
      role,
      ...(role === 'company' ? { companyName: overrides.companyName ?? 'Acme Corp' } : {}),
    });
  if (res.status !== 201) {
    throw new Error(`Failed to register ${email} (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return {
    cookie: res.headers['set-cookie'] as unknown as string[],
    userId: String(res.body.user.id),
    email,
    name,
  };
};

export const loginAsAdmin = async (app: Express, email = 'admin@example.com'): Promise<AuthSession> => {
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name: 'Admin User',
      email,
      passwordHash: await bcrypt.hash('Password123!', 4),
      role: 'admin',
    });
  }
  const res = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
  if (res.status !== 200) {
    throw new Error(`Failed to login admin (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return {
    cookie: res.headers['set-cookie'] as unknown as string[],
    userId: String(user._id),
    email,
    name: user.name,
  };
};

export interface CreateResumeOpts {
  skills?: string[];
  primaryDomain?: string;
  domains?: { name: string; confidence: number }[];
  completeness?: number;
  shareWithCompanies?: boolean;
  source?: 'candidate' | 'admin';
  originalName?: string;
  rawText?: string;
}

export const createClaimedResume = async (
  ownerId: string,
  opts: CreateResumeOpts = {}
): Promise<IResume> => {
  const primaryDomain = opts.primaryDomain ?? 'Backend';
  const domains = opts.domains ?? [{ name: primaryDomain, confidence: 0.85 }];
  return Resume.create({
    owner: new mongoose.Types.ObjectId(ownerId),
    source: opts.source ?? 'candidate',
    originalName: opts.originalName ?? 'jane_doe_cv.pdf',
    storedName: `${crypto.randomUUID()}.pdf`,
    rawText: opts.rawText ?? 'SECRET RAW RESUME TEXT Jane Doe +91 9876543210 jane@example.com',
    skills: opts.skills ?? ['python', 'sql', 'docker', 'redis'],
    completeness: opts.completeness ?? 85,
    domains,
    primaryDomain,
    primaryConfidence: domains[0]?.confidence ?? 0.85,
    status: 'ready',
    consent: {
      shareWithCompanies: opts.shareWithCompanies ?? false,
      ...(opts.shareWithCompanies ? { grantedAt: new Date() } : {}),
    },
  });
};

export const createUnclaimedResumeWithInvite = async (
  opts: CreateResumeOpts & { expiresInMs?: number } = {}
): Promise<{ resume: IResume; token: string }> => {
  const token = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const primaryDomain = opts.primaryDomain ?? 'Backend';
  const resume = await Resume.create({
    source: 'admin',
    originalName: opts.originalName ?? 'bulk_candidate.pdf',
    storedName: `${crypto.randomUUID()}.pdf`,
    rawText: opts.rawText ?? 'BULK RAW TEXT secret@example.com',
    skills: opts.skills ?? ['python', 'sql', 'docker'],
    completeness: opts.completeness ?? 80,
    domains: opts.domains ?? [{ name: primaryDomain, confidence: 0.8 }],
    primaryDomain,
    primaryConfidence: 0.8,
    status: 'ready',
    inviteTokenHash: hash,
    inviteExpiresAt: new Date(Date.now() + (opts.expiresInMs ?? 30 * 24 * 3600 * 1000)),
    consent: {
      shareWithCompanies: opts.shareWithCompanies ?? false,
    },
  });
  return { resume, token };
};
