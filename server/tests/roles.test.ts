import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authenticate } from '../src/middleware/auth';
import { authorizeRoles } from '../src/middleware/roles';
import { env } from '../src/config/env';
import { User, UserRole } from '../src/models/User';

const createRoleTestApp = (): Express => {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());

  app.get('/test/public', (_req, res) => {
    res.json({ message: 'Public content' });
  });

  app.get('/test/candidate-only', authenticate, authorizeRoles('candidate'), (_req, res) => {
    res.json({ message: 'Candidate content' });
  });

  app.get('/test/company-only', authenticate, authorizeRoles('company'), (_req, res) => {
    res.json({ message: 'Company content' });
  });

  app.get('/test/admin-only', authenticate, authorizeRoles('admin'), (_req, res) => {
    res.json({ message: 'Admin content' });
  });

  return app;
};

const app = createRoleTestApp();

const createTokenForUser = async (role: UserRole, email: string): Promise<string> => {
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('Password123!', salt);
  const user = await User.create({
    name: `${role} User`,
    email,
    passwordHash,
    role,
    companyName: role === 'company' ? 'Test Corp' : undefined,
  });

  return jwt.sign(
    { id: user._id.toString(), email: user.email, role: user.role, name: user.name },
    env.JWT_SECRET,
    { expiresIn: '1h' }
  );
};

describe('Role-Based Route Guards', () => {
  it('allows public route without authentication', async () => {
    const res = await request(app).get('/test/public');
    expect(res.status).toBe(200);
  });

  it('rejects unauthenticated requests to protected endpoints with 401', async () => {
    const candidateRes = await request(app).get('/test/candidate-only');
    expect(candidateRes.status).toBe(401);

    const companyRes = await request(app).get('/test/company-only');
    expect(companyRes.status).toBe(401);

    const adminRes = await request(app).get('/test/admin-only');
    expect(adminRes.status).toBe(401);
  });

  it('allows candidate access to candidate endpoint, but blocks from company and admin', async () => {
    const token = await createTokenForUser('candidate', 'candidate.user@example.com');
    const cookie = `token=${token}`;

    const candidateRes = await request(app).get('/test/candidate-only').set('Cookie', cookie);
    expect(candidateRes.status).toBe(200);

    const companyRes = await request(app).get('/test/company-only').set('Cookie', cookie);
    expect(companyRes.status).toBe(403);
    expect(companyRes.body.error).toContain('Forbidden');

    const adminRes = await request(app).get('/test/admin-only').set('Cookie', cookie);
    expect(adminRes.status).toBe(403);
  });

  it('allows company access to company endpoint, but blocks from candidate and admin', async () => {
    const token = await createTokenForUser('company', 'company.user@example.com');
    const cookie = `token=${token}`;

    const companyRes = await request(app).get('/test/company-only').set('Cookie', cookie);
    expect(companyRes.status).toBe(200);

    const candidateRes = await request(app).get('/test/candidate-only').set('Cookie', cookie);
    expect(candidateRes.status).toBe(403);

    const adminRes = await request(app).get('/test/admin-only').set('Cookie', cookie);
    expect(adminRes.status).toBe(403);
  });

  it('allows admin access to admin endpoint, but blocks from candidate and company', async () => {
    const token = await createTokenForUser('admin', 'admin.user@example.com');
    const cookie = `token=${token}`;

    const adminRes = await request(app).get('/test/admin-only').set('Cookie', cookie);
    expect(adminRes.status).toBe(200);

    const candidateRes = await request(app).get('/test/candidate-only').set('Cookie', cookie);
    expect(candidateRes.status).toBe(403);

    const companyRes = await request(app).get('/test/company-only').set('Cookie', cookie);
    expect(companyRes.status).toBe(403);
  });
});

