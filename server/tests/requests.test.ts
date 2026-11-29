import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import mongoose from 'mongoose';

vi.mock('../src/services/mailer', () => ({
  sendContactRequestEmail: vi.fn().mockResolvedValue(undefined),
  sendRequestAnsweredEmail: vi.fn().mockResolvedValue(undefined),
}));

import { createApp } from '../src/app';
import { ContactRequest } from '../src/models/ContactRequest';
import { Resume } from '../src/models/Resume';
import { registerUser, loginAsAdmin, createClaimedResume, createUnclaimedResumeWithInvite } from './helpers';

const app = createApp();

beforeEach(() => {
  vi.clearAllMocks();
});

async function setupMatchableScenario() {
  const cand = await registerUser(app, 'req_cand@example.com', 'candidate', { name: 'Alice Candidate' });
  const comp = await registerUser(app, 'req_co@example.com', 'company', { companyName: 'Beta Tech' });
  const resume = await createClaimedResume(cand.userId, {
    skills: ['python', 'sql', 'docker'],
    primaryDomain: 'Backend',
    shareWithCompanies: true,
  });
  const jobRes = await request(app)
    .post('/api/jobs')
    .set('Cookie', comp.cookie)
    .send({ title: 'Backend Engineer', domain: 'Backend', requiredSkills: ['python', 'sql'] });
  const jobId = jobRes.body.job._id as string;
  const matchRes = await request(app).get(`/api/jobs/${jobId}/matches`).set('Cookie', comp.cookie);
  const code = matchRes.body.matches[0].code as string;
  return { cand, comp, resume, jobId, code };
}

describe('contact requests & consent revocation', () => {
  it('hides contact while pending/declined/cancelled, reveals via GET /api/requests/:id only after accept, and never in list', async () => {
    const { cand, comp, jobId, code } = await setupMatchableScenario();
    const otherComp = await registerUser(app, 'other_co@example.com', 'company', { companyName: 'Sneaky Co' });

    const sent = await request(app)
      .post(`/api/jobs/${jobId}/requests`)
      .set('Cookie', comp.cookie)
      .send({ code, message: 'Would love to interview you.' });
    expect(sent.status).toBe(201);
    const reqId = sent.body.request.id as string;

    // Pending: GET /:id has NO contact, GET / has NO contact
    const getPending = await request(app).get(`/api/requests/${reqId}`).set('Cookie', comp.cookie);
    expect(getPending.status).toBe(200);
    expect(getPending.body.request.contact).toBeUndefined();
    expect(JSON.stringify(getPending.body)).not.toContain('req_cand@example.com');
    expect(JSON.stringify(getPending.body)).not.toContain('Alice Candidate');

    const listPending = await request(app).get('/api/requests').set('Cookie', comp.cookie);
    expect(listPending.status).toBe(200);
    expect(listPending.body.requests).toHaveLength(1);
    expect(listPending.body.requests[0].contact).toBeUndefined();

    // Candidate accepts
    const acc = await request(app)
      .post(`/api/requests/${reqId}/respond`)
      .set('Cookie', cand.cookie)
      .send({ accept: true });
    expect(acc.status).toBe(200);
    expect(acc.body.request.status).toBe('accepted');

    // Company GET /:id now reveals contact
    const getAccepted = await request(app).get(`/api/requests/${reqId}`).set('Cookie', comp.cookie);
    expect(getAccepted.status).toBe(200);
    expect(getAccepted.body.request.contact).toEqual({
      name: 'Alice Candidate',
      email: 'req_cand@example.com',
    });

    // Company GET /api/requests list NEVER includes contact even after acceptance
    const listAfter = await request(app).get('/api/requests').set('Cookie', comp.cookie);
    expect(listAfter.body.requests[0].contact).toBeUndefined();
    expect(JSON.stringify(listAfter.body)).not.toContain('req_cand@example.com');

    // Another company cannot read it -> 404
    expect((await request(app).get(`/api/requests/${reqId}`).set('Cookie', otherComp.cookie)).status).toBe(404);
  });

  it('hides contact on declined and cancelled requests', async () => {
    const { cand, comp, jobId, code } = await setupMatchableScenario();
    const sent = await request(app)
      .post(`/api/jobs/${jobId}/requests`)
      .set('Cookie', comp.cookie)
      .send({ code, message: 'Hello!' });
    const reqId = sent.body.request.id as string;

    const dec = await request(app)
      .post(`/api/requests/${reqId}/respond`)
      .set('Cookie', cand.cookie)
      .send({ accept: false });
    expect(dec.status).toBe(200);
    expect(dec.body.request.status).toBe('declined');

    const getDec = await request(app).get(`/api/requests/${reqId}`).set('Cookie', comp.cookie);
    expect(getDec.body.request.contact).toBeUndefined();

    // Also test company cancel on a fresh job
    const job2 = (await request(app).post('/api/jobs').set('Cookie', comp.cookie).send({ title: 'Dev 2', domain: 'Backend', requiredSkills: ['python'] })).body.job._id;
    const code2 = (await request(app).get(`/api/jobs/${job2}/matches`).set('Cookie', comp.cookie)).body.matches[0].code;
    const req2 = (await request(app).post(`/api/jobs/${job2}/requests`).set('Cookie', comp.cookie).send({ code: code2, message: 'Hi 2' })).body.request.id;

    const cancel = await request(app).post(`/api/requests/${req2}/cancel`).set('Cookie', comp.cookie);
    expect(cancel.status).toBe(200);
    expect(cancel.body.request.status).toBe('cancelled');

    const getCan = await request(app).get(`/api/requests/${req2}`).set('Cookie', comp.cookie);
    expect(getCan.body.request.contact).toBeUndefined();
  });

  it('revoking consent removes card from matches and cancels pending requests (accepted stay accepted)', async () => {
    const { cand, comp, resume, jobId, code } = await setupMatchableScenario();
    const job2 = (await request(app).post('/api/jobs').set('Cookie', comp.cookie).send({ title: 'Job Two', domain: 'Backend', requiredSkills: ['python'] })).body.job._id;
    const code2 = (await request(app).get(`/api/jobs/${job2}/matches`).set('Cookie', comp.cookie)).body.matches[0].code;

    const reqPending = (await request(app).post(`/api/jobs/${jobId}/requests`).set('Cookie', comp.cookie).send({ code, message: 'Pending msg' })).body.request.id;
    const reqAccepted = (await request(app).post(`/api/jobs/${job2}/requests`).set('Cookie', comp.cookie).send({ code: code2, message: 'Accepted msg' })).body.request.id;

    await request(app).post(`/api/requests/${reqAccepted}/respond`).set('Cookie', cand.cookie).send({ accept: true });

    // Turn consent OFF
    const off = await request(app)
      .patch(`/api/resumes/${resume._id}/consent`)
      .set('Cookie', cand.cookie)
      .send({ shareWithCompanies: false });
    expect(off.status).toBe(200);

    // Matches list is now empty
    const matchesAfter = await request(app).get(`/api/jobs/${jobId}/matches`).set('Cookie', comp.cookie);
    expect(matchesAfter.body.matches).toHaveLength(0);

    // Pending became cancelled, accepted stayed accepted
    expect((await ContactRequest.findById(reqPending))?.status).toBe('cancelled');
    expect((await ContactRequest.findById(reqAccepted))?.status).toBe('accepted');
  });

  it('rejects duplicate request (409 ALREADY_REQUESTED) and 21st request in 24h (429 REQUEST_LIMIT)', async () => {
    const { comp, resume, jobId, code } = await setupMatchableScenario();

    const first = await request(app)
      .post(`/api/jobs/${jobId}/requests`)
      .set('Cookie', comp.cookie)
      .send({ code, message: 'First' });
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post(`/api/jobs/${jobId}/requests`)
      .set('Cookie', comp.cookie)
      .send({ code, message: 'Duplicate' });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('ALREADY_REQUESTED');

    // Insert 19 more ContactRequest docs directly for this company (total 20 in last 24h)
    const docs = Array.from({ length: 19 }, () => ({
      job: new mongoose.Types.ObjectId(),
      company: new mongoose.Types.ObjectId(comp.userId),
      resume: new mongoose.Types.ObjectId(),
      candidate: new mongoose.Types.ObjectId(),
      message: 'Seeded request',
      status: 'pending',
    }));
    await ContactRequest.insertMany(docs);

    // Create another job to avoid ALREADY_REQUESTED before hitting REQUEST_LIMIT
    const job2 = (await request(app).post('/api/jobs').set('Cookie', comp.cookie).send({ title: 'Another Job', domain: 'Backend', requiredSkills: ['python'] })).body.job._id;
    const code2 = (await request(app).get(`/api/jobs/${job2}/matches`).set('Cookie', comp.cookie)).body.matches[0].code;

    const over = await request(app)
      .post(`/api/jobs/${job2}/requests`)
      .set('Cookie', comp.cookie)
      .send({ code: code2, message: '21st request' });
    expect(over.status).toBe(429);
    expect(over.body.code).toBe('REQUEST_LIMIT');
    expect(resume).toBeDefined();
  });

  it('enforces candidate-only respond, 409 NOT_PENDING on double answer, 404 for other candidate, and role guards (403)', async () => {
    const { cand, comp, jobId, code } = await setupMatchableScenario();
    const otherCand = await registerUser(app, 'other_cand@example.com', 'candidate');
    const admin = await loginAsAdmin(app, 'req_admin@example.com');

    // Candidate/admin cannot send request
    expect((await request(app).post(`/api/jobs/${jobId}/requests`).set('Cookie', cand.cookie).send({ code, message: 'Hi' })).status).toBe(403);
    expect((await request(app).post(`/api/jobs/${jobId}/requests`).set('Cookie', admin.cookie).send({ code, message: 'Hi' })).status).toBe(403);

    const reqId = (await request(app).post(`/api/jobs/${jobId}/requests`).set('Cookie', comp.cookie).send({ code, message: 'Hi' })).body.request.id;

    // Role guards on /api/requests
    expect((await request(app).get('/api/requests').set('Cookie', admin.cookie)).status).toBe(403);
    expect((await request(app).get(`/api/requests/${reqId}`).set('Cookie', cand.cookie)).status).toBe(403);
    expect((await request(app).post(`/api/requests/${reqId}/respond`).set('Cookie', comp.cookie).send({ accept: true })).status).toBe(403);
    expect((await request(app).post(`/api/requests/${reqId}/cancel`).set('Cookie', cand.cookie)).status).toBe(403);

    // Other candidate gets 404
    expect((await request(app).post(`/api/requests/${reqId}/respond`).set('Cookie', otherCand.cookie).send({ accept: true })).status).toBe(404);

    // Addressed candidate answers once -> 200, second time -> 409 NOT_PENDING
    expect((await request(app).post(`/api/requests/${reqId}/respond`).set('Cookie', cand.cookie).send({ accept: true })).status).toBe(200);
    const second = await request(app).post(`/api/requests/${reqId}/respond`).set('Cookie', cand.cookie).send({ accept: false });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('NOT_PENDING');
  });
});

describe('claim invite flow', () => {
  it('claims once, clears invite hash, keeps consent OFF, and returns 404 INVALID_INVITE for bad/expired/reused tokens', async () => {
    const cand1 = await registerUser(app, 'cl1@example.com', 'candidate');
    const cand2 = await registerUser(app, 'cl2@example.com', 'candidate');
    const comp = await registerUser(app, 'cl_co@example.com', 'company');

    // Company cannot claim
    expect((await request(app).post('/api/resumes/claim').set('Cookie', comp.cookie).send({ token: 'a'.repeat(64) })).status).toBe(403);

    const { resume, token } = await createUnclaimedResumeWithInvite();

    // Malformed, wrong, expired -> identical 404 INVALID_INVITE
    const malformed = await request(app).post('/api/resumes/claim').set('Cookie', cand1.cookie).send({ token: 'short' });
    const wrong = await request(app).post('/api/resumes/claim').set('Cookie', cand1.cookie).send({ token: crypto.randomBytes(32).toString('hex') });
    const { token: expiredTok } = await createUnclaimedResumeWithInvite({ expiresInMs: -1000 });
    const expired = await request(app).post('/api/resumes/claim').set('Cookie', cand1.cookie).send({ token: expiredTok });

    for (const bad of [malformed, wrong, expired]) {
      expect(bad.status).toBe(404);
      expect(bad.body.code).toBe('INVALID_INVITE');
      expect(bad.body.error).toBe(malformed.body.error);
    }

    // Valid claim succeeds and keeps consent OFF
    const ok = await request(app).post('/api/resumes/claim').set('Cookie', cand1.cookie).send({ token });
    expect(ok.status).toBe(200);
    expect(ok.body.resume.owner).toBe(cand1.userId);
    expect(ok.body.resume.consent.shareWithCompanies).toBe(false);

    // Invite hash and expiry are removed in DB
    const dbResume = await Resume.findById(resume._id).select('+inviteTokenHash +inviteExpiresAt');
    expect(dbResume?.inviteTokenHash).toBeUndefined();
    expect(dbResume?.inviteExpiresAt).toBeUndefined();

    // Reuse fails with identical 404 INVALID_INVITE
    const reuse = await request(app).post('/api/resumes/claim').set('Cookie', cand2.cookie).send({ token });
    expect(reuse.status).toBe(404);
    expect(reuse.body.code).toBe('INVALID_INVITE');
  });

  it('allows only one winner when two candidates claim the same token concurrently', async () => {
    const cand1 = await registerUser(app, 'race1@example.com', 'candidate');
    const cand2 = await registerUser(app, 'race2@example.com', 'candidate');
    const { token } = await createUnclaimedResumeWithInvite();

    const [r1, r2] = await Promise.all([
      request(app).post('/api/resumes/claim').set('Cookie', cand1.cookie).send({ token }),
      request(app).post('/api/resumes/claim').set('Cookie', cand2.cookie).send({ token }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 404]);
  });
});
