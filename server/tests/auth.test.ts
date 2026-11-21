import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { User } from '../src/models/User';

const app = createApp();

describe('Authentication Flow', () => {
  it('registers a candidate successfully with lowercased email and returns httpOnly cookie', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Jane Candidate',
        email: 'Jane.Candidate@Example.COM',
        password: 'Password123!',
        role: 'candidate',
      });

    expect(res.status).toBe(201);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.name).toBe('Jane Candidate');
    expect(res.body.user.email).toBe('jane.candidate@example.com');
    expect(res.body.user.role).toBe('candidate');
    expect(res.body.user.passwordHash).toBeUndefined();

    // Verify cookie was set
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toContain('token=');
    expect(cookies[0]).toContain('HttpOnly');

    // Verify in database
    const savedUser = await User.findOne({ email: 'jane.candidate@example.com' });
    expect(savedUser).not.toBeNull();
    expect(savedUser?.name).toBe('Jane Candidate');
  });

  it('registers a company successfully requiring companyName', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Acme Recruiter',
        email: 'recruiter@acme.com',
        password: 'Password123!',
        role: 'company',
        companyName: 'Acme Corp',
      });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('company');
    expect(res.body.user.companyName).toBe('Acme Corp');
  });

  it('rejects company registration without companyName', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'No Company Recruiter',
        email: 'nocompany@example.com',
        password: 'Password123!',
        role: 'company',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('strictly rejects public registration with role admin', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Hacker Admin',
        email: 'hacker@example.com',
        password: 'Password123!',
        role: 'admin',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('rejects registration with password shorter than 8 characters', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Short Pass',
        email: 'short@example.com',
        password: 'short',
        role: 'candidate',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('rejects duplicate email registration case-insensitively', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'user@example.com',
      password: 'Password123!',
      role: 'candidate',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: 'USER@example.com',
      password: 'Password123!',
      role: 'candidate',
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toContain('already exists');
  });

  it('logs in an existing user and returns user info with cookie', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'Password123!',
      role: 'candidate',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'LOGIN@example.com',
      password: 'Password123!',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('login@example.com');
    expect(loginRes.headers['set-cookie']).toBeDefined();
  });

  it('rejects login with wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'wrongpass@example.com',
      password: 'Password123!',
      role: 'candidate',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'wrongpass@example.com',
      password: 'IncorrectPassword!',
    });

    expect(loginRes.status).toBe(401);
    expect(loginRes.body.error).toBe('Invalid email or password');
  });

  it('fetches current user via GET /api/auth/me with session cookie', async () => {
    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Session User',
      email: 'session@example.com',
      password: 'Password123!',
      role: 'candidate',
    });

    const cookies = registerRes.headers['set-cookie'];

    const meRes = await request(app).get('/api/auth/me').set('Cookie', cookies);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('session@example.com');
    expect(meRes.body.user.name).toBe('Session User');
  });

  it('logs out and clears the token cookie', async () => {
    const logoutRes = await request(app).post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers['set-cookie'][0]).toContain('token=;');
  });
});

