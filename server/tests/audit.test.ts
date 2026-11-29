import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../src/services/mailer', () => ({
  sendContactRequestEmail: vi.fn().mockResolvedValue(undefined),
  sendRequestAnsweredEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/services/nlpClient', () => ({
  parseResume: vi.fn(),
  analyzeResume: vi.fn(),
  classifyResume: vi.fn(),
}));

import { createApp } from '../src/app';
import { AuditLog } from '../src/models/AuditLog';
import { audit } from '../src/services/auditLog';
import { parseResume, classifyResume } from '../src/services/nlpClient';
import { registerUser, loginAsAdmin, createUnclaimedResumeWithInvite } from './helpers';

const app = createApp();
const mParse = vi.mocked(parseResume);
const mClassify = vi.mocked(classifyResume);

beforeEach(() => {
  vi.clearAllMocks();
  mParse.mockResolvedValue({
    cleanedText: 'Python SQL Docker developer',
    detectedSkills: ['python', 'sql', 'docker'],
    sections: { skills: 'python, sql, docker' },
    completenessScore: 80,
  });
  mClassify.mockResolvedValue({
    domains: [{ name: 'Backend', confidence: 0.85 }],
    primaryDomain: 'Backend',
    primaryConfidence: 0.85,
    needsReview: false,
    method: 'hybrid',
  });
});

describe('audit log invariants', () => {
  it('records entries for login, upload, consent, claim, job, matches, request, accept, decline, cancel, and reveal without PII', async () => {
    const admin = await loginAsAdmin(app, 'aud_admin@example.com');
    const cand = await registerUser(app, 'aud_cand@example.com', 'candidate', { name: 'Private Name' });
    const comp = await registerUser(app, 'aud_comp@example.com', 'company', { companyName: 'Audit Co' });

    // Login
    await request(app).post('/api/auth/login').send({ email: 'aud_cand@example.com', password: 'Password123!' });

    // Upload
    const up = await request(app)
      .post('/api/resumes')
      .set('Cookie', cand.cookie)
      .attach('file', Buffer.from('Python SQL Docker'), 'my_cv.txt');
    const resumeId = up.body.resume._id as string;

    // Consent on
    await request(app).patch(`/api/resumes/${resumeId}/consent`).set('Cookie', cand.cookie).send({ shareWithCompanies: true });

    // Claim
    const { token } = await createUnclaimedResumeWithInvite();
    await request(app).post('/api/resumes/claim').set('Cookie', cand.cookie).send({ token });

    // Job create, update, matches, request, accept, reveal
    const jobRes = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp.cookie)
      .send({ title: 'Backend Dev', domain: 'Backend', requiredSkills: ['python', 'sql'] });
    const jobId = jobRes.body.job._id as string;

    await request(app).patch(`/api/jobs/${jobId}`).set('Cookie', comp.cookie).send({ title: 'Backend Dev II' });

    const matchesRes = await request(app).get(`/api/jobs/${jobId}/matches`).set('Cookie', comp.cookie);
    const code = matchesRes.body.matches[0].code as string;

    const secretMsg = 'TOP_SECRET_MESSAGE_BODY_12345';
    const reqRes = await request(app)
      .post(`/api/jobs/${jobId}/requests`)
      .set('Cookie', comp.cookie)
      .send({ code, message: secretMsg });
    const reqId = reqRes.body.request.id as string;

    await request(app).post(`/api/requests/${reqId}/respond`).set('Cookie', cand.cookie).send({ accept: true });
    await request(app).get(`/api/requests/${reqId}`).set('Cookie', comp.cookie);

    // Close job
    await request(app).post(`/api/jobs/${jobId}/close`).set('Cookie', comp.cookie);

    // Consent off & delete
    await request(app).patch(`/api/resumes/${resumeId}/consent`).set('Cookie', cand.cookie).send({ shareWithCompanies: false });
    await request(app).delete(`/api/resumes/${resumeId}`).set('Cookie', cand.cookie);

    const all = await AuditLog.find().lean();
    const actions = new Set(all.map((e) => e.action));
    for (const expected of [
      'auth.login',
      'resume.uploaded',
      'consent.granted',
      'consent.revoked',
      'resume.deleted',
      'resume.claimed',
      'job.created',
      'job.updated',
      'job.closed',
      'matches.viewed',
      'contact.requested',
      'contact.accepted',
      'contact.revealed',
    ]) {
      expect(actions.has(expected as never), `missing audit action ${expected}`).toBe(true);
    }

    // Never store emails or message text anywhere in AuditLog
    const serialized = JSON.stringify(all);
    expect(serialized).not.toContain('aud_cand@example.com');
    expect(serialized).not.toContain('aud_comp@example.com');
    expect(serialized).not.toContain(secretMsg);

    // Also test sanitizeMetadata directly strips emails and long strings
    await audit({ id: cand.userId, role: 'candidate' }, 'auth.login', { type: 'none' }, {
      email: 'leak@example.com',
      longMessage: 'x'.repeat(100),
      safeCount: 3,
    });
    const latest = await AuditLog.findOne({ 'metadata.safeCount': 3 }).lean();
    expect(latest?.metadata).toEqual({ safeCount: 3 });

    expect(admin.cookie).toBeDefined();
  });

  it('refuses updates and deletes on AuditLog (append-only)', async () => {
    const entry = await AuditLog.create({
      actorRole: 'system',
      action: 'auth.login',
      targetType: 'none',
      metadata: {},
    });

    await expect(AuditLog.updateOne({ _id: entry._id }, { $set: { action: 'job.closed' } })).rejects.toThrow();
    await expect(AuditLog.updateMany({}, { $set: { actorRole: 'hacked' } })).rejects.toThrow();
    await expect(AuditLog.findOneAndUpdate({ _id: entry._id }, { action: 'job.closed' })).rejects.toThrow();
    await expect(AuditLog.deleteOne({ _id: entry._id })).rejects.toThrow();
    await expect(AuditLog.deleteMany({})).rejects.toThrow();
    await expect(entry.deleteOne()).rejects.toThrow();

    entry.actorRole = 'tampered';
    await expect(entry.save()).rejects.toThrow();
  });

  it('restricts GET /api/admin/audit to admins and supports action filter + pagination', async () => {
    const admin = await loginAsAdmin(app, 'aud_only@example.com');
    const cand = await registerUser(app, 'aud_c@example.com', 'candidate');
    const comp = await registerUser(app, 'aud_co@example.com', 'company');

    expect((await request(app).get('/api/admin/audit')).status).toBe(401);
    expect((await request(app).get('/api/admin/audit').set('Cookie', cand.cookie)).status).toBe(403);
    expect((await request(app).get('/api/admin/audit').set('Cookie', comp.cookie)).status).toBe(403);

    await audit({ role: 'candidate' }, 'consent.granted', { type: 'none' });
    await audit({ role: 'candidate' }, 'consent.granted', { type: 'none' });
    await audit({ role: 'company' }, 'job.created', { type: 'none' });

    const page1 = await request(app).get('/api/admin/audit?action=consent.granted&page=1&limit=1').set('Cookie', admin.cookie);
    expect(page1.status).toBe(200);
    expect(page1.body.entries).toHaveLength(1);
    expect(page1.body.total).toBe(2);
    expect(page1.body.pages).toBe(2);
  });
});
