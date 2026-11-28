import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

vi.mock('../src/services/ingestQueue', () => ({
  assertQueueAvailable: vi.fn(),
  enqueueIngest: vi.fn(),
  startIngestWorker: vi.fn(),
  closeIngest: vi.fn(),
}));

import { createApp } from '../src/app';
import { assertQueueAvailable, enqueueIngest } from '../src/services/ingestQueue';
import { HttpError } from '../src/utils/httpError';
import { User } from '../src/models/User';
import { Resume } from '../src/models/Resume';
import { Batch, BatchItem } from '../src/models/Batch';
import { env } from '../src/config/env';

const app = createApp();
const mAvailable = vi.mocked(assertQueueAvailable);
const mEnqueue = vi.mocked(enqueueIngest);

const incoming = () => path.join(env.UPLOAD_DIR, 'incoming');
const incomingFiles = () => (fs.existsSync(incoming()) ? fs.readdirSync(incoming()) : []);

const adminCookie = async (): Promise<string[]> => {
  await User.create({
    name: 'Admin',
    email: 'admin@example.com',
    passwordHash: await bcrypt.hash('Password123!', 4),
    role: 'admin',
  });
  const res = await request(app).post('/api/auth/login').send({ email: 'admin@example.com', password: 'Password123!' });
  return res.headers['set-cookie'] as unknown as string[];
};

const candidateCookie = async (email = 'cand@example.com'): Promise<string[]> => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Cand Idate', email, password: 'Password123!', role: 'candidate' });
  return res.headers['set-cookie'] as unknown as string[];
};

const txt = (n: number) => Buffer.from(`Resume number ${n}\nSkills: Python, SQL`);

const bulk = (cookie: string[], files: { buf: Buffer; name: string }[]) => {
  const r = request(app).post('/api/admin/resumes/bulk').set('Cookie', cookie);
  for (const f of files) r.attach('files', f.buf, f.name);
  return r;
};

const makeResume = (over: Record<string, unknown> = {}) =>
  Resume.create({
    source: 'admin',
    originalName: 'r.txt',
    storedName: 'x.txt',
    completeness: 60,
    skills: ['python'],
    domains: [{ name: 'Backend', confidence: 0.45 }],
    primaryDomain: 'Backend',
    primaryConfidence: 0.45,
    status: 'needs_review',
    ...over,
  });

beforeEach(() => {
  vi.resetAllMocks();
  mAvailable.mockResolvedValue(undefined);
  mEnqueue.mockResolvedValue(undefined);
  for (const f of incomingFiles()) fs.unlinkSync(path.join(incoming(), f));
});

describe('admin access control', () => {
  const routes: [string, string][] = [
    ['get', '/api/admin/stats'],
    ['get', '/api/admin/review'],
    ['get', '/api/admin/resumes'],
    ['get', '/api/admin/batches'],
    ['post', '/api/admin/resumes/bulk'],
  ];

  it('rejects anonymous requests with 401', async () => {
    for (const [method, url] of routes) {
      const res = await (request(app) as any)[method](url);
      expect(res.status, url).toBe(401);
    }
  });

  it('rejects candidates and companies with 403', async () => {
    const cand = await candidateCookie();
    const co = (
      await request(app)
        .post('/api/auth/register')
        .send({ name: 'Co User', email: 'co@example.com', password: 'Password123!', role: 'company', companyName: 'Acme' })
    ).headers['set-cookie'] as unknown as string[];
    for (const cookie of [cand, co]) {
      for (const [method, url] of routes) {
        const res = await (request(app) as any)[method](url).set('Cookie', cookie);
        expect(res.status, url).toBe(403);
      }
    }
  });
});

describe('POST /api/admin/resumes/bulk', () => {
  it('creates a batch, queues one job per valid file and answers 202', async () => {
    const cookie = await adminCookie();
    const res = await bulk(cookie, [
      { buf: txt(1), name: 'a.txt' },
      { buf: txt(2), name: 'b.txt' },
      { buf: txt(3), name: 'c.pdf' },
    ]);
    expect(res.status).toBe(202);
    expect(res.body.batch.total).toBe(3);
    expect(res.body.batch.counts).toEqual({ queued: 3, processing: 0, done: 0, failed: 0 });
    expect(res.body.batch.status).toBe('processing');

    expect(mEnqueue).toHaveBeenCalledTimes(1);
    const jobs = mEnqueue.mock.calls[0][0];
    expect(jobs).toHaveLength(3);
    expect(jobs.map((j) => j.originalName)).toEqual(['a.txt', 'b.txt', 'c.pdf']);
    expect(new Set(jobs.map((j) => j.itemId)).size).toBe(3);
    // temp files wait for the worker
    expect(incomingFiles()).toHaveLength(3);
    expect(await BatchItem.countDocuments({ status: 'queued' })).toBe(3);
  });

  it('marks unsupported extensions as failed without blocking the rest', async () => {
    const cookie = await adminCookie();
    const res = await bulk(cookie, [
      { buf: txt(1), name: 'ok.txt' },
      { buf: txt(2), name: 'virus.exe' },
    ]);
    expect(res.status).toBe(202);
    expect(res.body.batch.counts).toEqual({ queued: 1, processing: 0, done: 0, failed: 1 });
    expect(mEnqueue.mock.calls[0][0]).toHaveLength(1);
    expect(incomingFiles()).toHaveLength(1); // the .exe temp file is already gone

    const detail = await request(app).get(`/api/admin/batches/${res.body.batch.id}`).set('Cookie', cookie);
    const bad = detail.body.items.find((i: any) => i.originalName === 'virus.exe');
    expect(bad.status).toBe('failed');
    expect(bad.error).toMatch(/PDF, DOCX and TXT/);
  });

  it('is completed straight away when every file is rejected', async () => {
    const cookie = await adminCookie();
    const res = await bulk(cookie, [{ buf: txt(1), name: 'x.exe' }]);
    expect(res.status).toBe(202);
    expect(res.body.batch.status).toBe('completed');
    expect(mEnqueue).not.toHaveBeenCalled();
    expect(mAvailable).not.toHaveBeenCalled();
  });

  it('returns 400 without files', async () => {
    const cookie = await adminCookie();
    const res = await request(app).post('/api/admin/resumes/bulk').set('Cookie', cookie);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('NO_FILE');
  });

  it('returns 503 and leaves nothing behind when Redis is down', async () => {
    const cookie = await adminCookie();
    mAvailable.mockRejectedValue(new HttpError(503, 'Bulk processing is temporarily unavailable.', 'QUEUE_UNAVAILABLE'));
    const res = await bulk(cookie, [{ buf: txt(1), name: 'a.txt' }]);
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('QUEUE_UNAVAILABLE');
    expect(await Batch.countDocuments()).toBe(0);
    expect(await BatchItem.countDocuments()).toBe(0);
    expect(incomingFiles()).toHaveLength(0);
  });

  it('rolls the batch back when adding the jobs fails', async () => {
    const cookie = await adminCookie();
    mEnqueue.mockRejectedValue(new Error('redis went away'));
    const res = await bulk(cookie, [{ buf: txt(1), name: 'a.txt' }]);
    expect(res.status).toBe(503);
    expect(await Batch.countDocuments()).toBe(0);
    expect(await BatchItem.countDocuments()).toBe(0);
    expect(incomingFiles()).toHaveLength(0);
  });

  it('rejects a file over 5 MB with 413 and cleans up', async () => {
    const cookie = await adminCookie();
    const res = await bulk(cookie, [{ buf: Buffer.alloc(5 * 1024 * 1024 + 10, 'a'), name: 'big.txt' }]);
    expect(res.status).toBe(413);
    expect(await Batch.countDocuments()).toBe(0);
    expect(incomingFiles()).toHaveLength(0);
  });
});

describe('batches', () => {
  it('reports progress per file and for the batch', async () => {
    const cookie = await adminCookie();
    const admin = await User.findOne({ email: 'admin@example.com' });
    const batch = await Batch.create({ createdBy: admin!._id, total: 3 });
    const resume = await makeResume({ batch: batch._id, primaryDomain: 'Backend', status: 'ready' });
    await BatchItem.create({ batch: batch._id, originalName: 'done.txt', status: 'done', resume: resume._id });
    await BatchItem.create({ batch: batch._id, originalName: 'busy.txt', status: 'processing' });
    await BatchItem.create({ batch: batch._id, originalName: 'bad.txt', status: 'failed', error: 'Unreadable' });

    const res = await request(app).get(`/api/admin/batches/${batch._id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.batch.counts).toEqual({ queued: 0, processing: 1, done: 1, failed: 1 });
    expect(res.body.batch.status).toBe('processing');
    expect(res.body.items).toHaveLength(3);
    const done = res.body.items.find((i: any) => i.originalName === 'done.txt');
    expect(done.primaryDomain).toBe('Backend');
    expect(done.needsReview).toBe(false);

    await BatchItem.updateOne({ originalName: 'busy.txt' }, { status: 'done' });
    const after = await request(app).get(`/api/admin/batches/${batch._id}`).set('Cookie', cookie);
    expect(after.body.batch.status).toBe('completed');
  });

  it('answers 404 for unknown or malformed ids', async () => {
    const cookie = await adminCookie();
    expect((await request(app).get('/api/admin/batches/not-an-id').set('Cookie', cookie)).status).toBe(404);
    expect((await request(app).get('/api/admin/batches/64b0f0f0f0f0f0f0f0f0f0f0').set('Cookie', cookie)).status).toBe(404);
  });

  it('lists recent batches with their counts', async () => {
    const cookie = await adminCookie();
    const admin = await User.findOne({ email: 'admin@example.com' });
    const batch = await Batch.create({ createdBy: admin!._id, total: 1 });
    await BatchItem.create({ batch: batch._id, originalName: 'q.txt', status: 'queued' });
    const res = await request(app).get('/api/admin/batches').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.batches).toHaveLength(1);
    expect(res.body.batches[0].counts.queued).toBe(1);
  });
});

describe('review queue and domain correction', () => {
  it('lists only resumes that need review and hides private fields', async () => {
    const cookie = await adminCookie();
    await makeResume({ rawText: 'SECRET RAW TEXT', originalName: 'review.txt' });
    await makeResume({ status: 'ready', originalName: 'fine.txt' });
    const res = await request(app).get('/api/admin/review').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.resumes[0].originalName).toBe('review.txt');
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('SECRET RAW TEXT');
    expect(res.body.resumes[0].storedName).toBeUndefined();
    expect(res.body.resumes[0].rawText).toBeUndefined();
  });

  it('paginates', async () => {
    const cookie = await adminCookie();
    for (let i = 0; i < 3; i++) await makeResume({ originalName: `r${i}.txt` });
    const res = await request(app).get('/api/admin/review?page=2&limit=2').set('Cookie', cookie);
    expect(res.body.total).toBe(3);
    expect(res.body.resumes).toHaveLength(1);
    expect(res.body.page).toBe(2);
  });

  it('filters the full list by domain and source and rejects unknown domains', async () => {
    const cookie = await adminCookie();
    await makeResume({ primaryDomain: 'Mobile', status: 'ready' });
    await makeResume({ primaryDomain: 'Backend', status: 'ready' });
    const res = await request(app).get('/api/admin/resumes?domain=Mobile&source=admin').set('Cookie', cookie);
    expect(res.body.total).toBe(1);
    expect(res.body.resumes[0].primaryDomain).toBe('Mobile');
    expect((await request(app).get('/api/admin/resumes?domain=Plumbing').set('Cookie', cookie)).status).toBe(400);
    expect((await request(app).get('/api/admin/resumes?limit=9999').set('Cookie', cookie)).status).toBe(400);
  });

  it('lets an admin correct the domain, which clears the review flag', async () => {
    const cookie = await adminCookie();
    const r = await makeResume();
    const res = await request(app)
      .patch(`/api/admin/resumes/${r._id}/domain`)
      .set('Cookie', cookie)
      .send({ domain: 'Data Science and ML' });
    expect(res.status).toBe(200);
    expect(res.body.resume.primaryDomain).toBe('Data Science and ML');
    expect(res.body.resume.status).toBe('ready');
    expect(res.body.resume.domainSource).toBe('admin');
    const stored = await Resume.findById(r._id);
    expect(stored?.domainReviewedBy).toBeTruthy();
    expect(stored?.domainReviewedAt).toBeTruthy();
    expect((await request(app).get('/api/admin/review').set('Cookie', cookie)).body.total).toBe(0);
  });

  it('rejects domains that are not in the list and unknown resumes', async () => {
    const cookie = await adminCookie();
    const r = await makeResume();
    const bad = await request(app).patch(`/api/admin/resumes/${r._id}/domain`).set('Cookie', cookie).send({ domain: 'Wizard' });
    expect(bad.status).toBe(400);
    expect((await request(app).patch(`/api/admin/resumes/${r._id}/domain`).set('Cookie', cookie).send({})).status).toBe(400);
    expect((await request(app).patch('/api/admin/resumes/nope/domain').set('Cookie', cookie).send({ domain: 'Other' })).status).toBe(404);
    expect((await Resume.findById(r._id))?.primaryDomain).toBe('Backend');
  });

  it('forbids a candidate from correcting a domain', async () => {
    const r = await makeResume();
    const cand = await candidateCookie();
    const res = await request(app).patch(`/api/admin/resumes/${r._id}/domain`).set('Cookie', cand).send({ domain: 'Other' });
    expect(res.status).toBe(403);
    expect((await Resume.findById(r._id))?.primaryDomain).toBe('Backend');
  });
});

describe('invite tokens', () => {
  it('returns the token once and stores only its hash', async () => {
    const cookie = await adminCookie();
    const r = await makeResume();
    const res = await request(app).post(`/api/admin/resumes/${r._id}/invite`).set('Cookie', cookie);
    expect(res.status).toBe(201);
    expect(res.body.inviteToken).toMatch(/^[0-9a-f]{64}$/);

    const stored = await Resume.findById(r._id).select('+inviteTokenHash +inviteExpiresAt');
    expect(stored?.inviteTokenHash).toBe(crypto.createHash('sha256').update(res.body.inviteToken).digest('hex'));
    expect(stored?.inviteTokenHash).not.toBe(res.body.inviteToken);
    expect(stored?.inviteExpiresAt!.getTime()).toBeGreaterThan(Date.now());

    // never leaks through other responses
    const list = await request(app).get('/api/admin/resumes').set('Cookie', cookie);
    expect(JSON.stringify(list.body)).not.toContain(res.body.inviteToken);
    expect(JSON.stringify(list.body)).not.toContain('inviteTokenHash');
  });

  it('refuses candidate-owned resumes', async () => {
    const cookie = await adminCookie();
    const cand = await User.create({ name: 'C', email: 'c2@example.com', passwordHash: 'x', role: 'candidate' });
    const r = await makeResume({ source: 'candidate', owner: cand._id });
    const res = await request(app).post(`/api/admin/resumes/${r._id}/invite`).set('Cookie', cookie);
    expect(res.status).toBe(409);
  });
});

describe('admin-uploaded resumes stay out of candidate views', () => {
  it('does not show an unowned resume to any candidate', async () => {
    await makeResume();
    const cand = await candidateCookie();
    const res = await request(app).get('/api/resumes').set('Cookie', cand);
    expect(res.body.resumes).toHaveLength(0);
  });
});

describe('stats', () => {
  it('summarises resumes, domains, users and queue', async () => {
    const cookie = await adminCookie();
    await candidateCookie();
    await makeResume({ primaryDomain: 'Backend', status: 'ready', completeness: 80 });
    await makeResume({ primaryDomain: 'Backend', status: 'needs_review', completeness: 40 });
    await makeResume({ primaryDomain: undefined, domains: [], primaryConfidence: undefined, completeness: 60 });
    const admin = await User.findOne({ email: 'admin@example.com' });
    const batch = await Batch.create({ createdBy: admin!._id, total: 2 });
    await BatchItem.create({ batch: batch._id, originalName: 'a.txt', status: 'queued' });
    await BatchItem.create({ batch: batch._id, originalName: 'b.txt', status: 'done' });

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.resumes.total).toBe(3);
    expect(res.body.resumes.adminUploads).toBe(3);
    expect(res.body.resumes.needsReview).toBe(2);
    expect(res.body.resumes.averageCompleteness).toBe(60);
    expect(res.body.domains[0]).toEqual({ name: 'Backend', count: 2 });
    expect(res.body.domains.find((d: any) => d.name === 'Unclassified').count).toBe(1);
    expect(res.body.users).toEqual({ candidates: 1, companies: 0, admins: 1 });
    expect(res.body.batches).toEqual({ total: 1, filesInProgress: 1 });
  });

  it('works on an empty database', async () => {
    const cookie = await adminCookie();
    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.resumes.total).toBe(0);
    expect(res.body.domains).toEqual([]);
  });
});
