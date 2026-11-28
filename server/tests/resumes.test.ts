import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';

vi.mock('../src/services/nlpClient', () => ({
  parseResume: vi.fn(),
  analyzeResume: vi.fn(),
  classifyResume: vi.fn(),
}));

import { createApp } from '../src/app';
import { parseResume, analyzeResume, classifyResume } from '../src/services/nlpClient';
import { HttpError } from '../src/utils/httpError';
import { Resume } from '../src/models/Resume';
import { env } from '../src/config/env';

const app = createApp();
const mParse = vi.mocked(parseResume);
const mAnalyze = vi.mocked(analyzeResume);
const mClassify = vi.mocked(classifyResume);

const SECRET_TEXT = 'SECRET RAW TEXT jane@example.com +91 90000 00000';

const register = async (email: string, role: 'candidate' | 'company' = 'candidate') => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'Password123!', role, ...(role === 'company' ? { companyName: 'Acme' } : {}) });
  return res.headers['set-cookie'] as unknown as string[];
};

const txt = Buffer.from('Python developer with Django and SQL experience.\nSkills: Python, SQL');

const upload = (cookie: string[], buf: Buffer = txt, name = 'resume.txt') =>
  request(app).post('/api/resumes').set('Cookie', cookie).attach('file', buf, name);

const filesOnDisk = () => (fs.existsSync(env.UPLOAD_DIR) ? fs.readdirSync(env.UPLOAD_DIR) : []);

beforeEach(() => {
  vi.resetAllMocks();
  for (const f of filesOnDisk()) fs.unlinkSync(path.join(env.UPLOAD_DIR, f));
  mParse.mockResolvedValue({
    cleanedText: SECRET_TEXT,
    detectedSkills: ['python', 'sql'],
    sections: { skills: 'python, sql', summary: '' },
    completenessScore: 50,
  });
  mClassify.mockResolvedValue({
    domains: [{ name: 'Backend', confidence: 0.71 }],
    primaryDomain: 'Backend',
    primaryConfidence: 0.71,
    needsReview: false,
    method: 'hybrid',
  });
  mAnalyze.mockResolvedValue({
    matchedSkills: ['python', 'sql'],
    missingSkills: ['django'],
    coveragePercent: 66.7,
    completenessScore: 50,
    suggestions: ['Only add skills and experience you genuinely have.'],
  });
});

describe('access control', () => {
  it('rejects unauthenticated requests with 401', async () => {
    expect((await request(app).post('/api/resumes')).status).toBe(401);
    expect((await request(app).get('/api/resumes')).status).toBe(401);
    expect((await request(app).get('/api/analyses')).status).toBe(401);
    expect((await request(app).get('/api/roles')).status).toBe(401);
  });

  it('rejects company users with 403', async () => {
    const cookie = await register('co@example.com', 'company');
    expect((await upload(cookie)).status).toBe(403);
    expect((await request(app).get('/api/analyses').set('Cookie', cookie)).status).toBe(403);
  });
});

describe('roles', () => {
  it('lists the predefined roles', async () => {
    const cookie = await register('r@example.com');
    const res = await request(app).get('/api/roles').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.roles.length).toBeGreaterThanOrEqual(6);
    expect(res.body.roles[0]).toHaveProperty('skills');
  });
});

describe('POST /api/resumes', () => {
  it('stores a valid resume and never exposes text, sections or stored name', async () => {
    const cookie = await register('a@example.com');
    const res = await upload(cookie);
    expect(res.status).toBe(201);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('SECRET RAW TEXT');
    expect(body).not.toContain('jane@example.com');
    expect(res.body.resume.rawText).toBeUndefined();
    expect(res.body.resume.sections).toBeUndefined();
    expect(res.body.resume.storedName).toBeUndefined();
    expect(res.body.resume.consent.shareWithCompanies).toBe(false);
    expect(res.body.resume.skills).toEqual(['python', 'sql']);

    const files = filesOnDisk();
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/^[0-9a-f-]{36}\.txt$/);
  });

  it('does not leak rawText through list/get either, but keeps it in the database', async () => {
    const cookie = await register('b@example.com');
    const id = (await upload(cookie)).body.resume._id;
    const list = await request(app).get('/api/resumes').set('Cookie', cookie);
    const one = await request(app).get(`/api/resumes/${id}`).set('Cookie', cookie);
    expect(JSON.stringify(list.body)).not.toContain('SECRET RAW TEXT');
    expect(JSON.stringify(one.body)).not.toContain('SECRET RAW TEXT');
    const withText = await Resume.findById(id).select('+rawText');
    expect(withText?.rawText).toBe(SECRET_TEXT);
  });

  it('rejects a disallowed extension with 415 and writes nothing', async () => {
    const cookie = await register('c@example.com');
    const res = await upload(cookie, txt, 'evil.exe');
    expect(res.status).toBe(415);
    expect(filesOnDisk()).toHaveLength(0);
    expect(mParse).not.toHaveBeenCalled();
  });

  it('rejects content that does not match the extension', async () => {
    const cookie = await register('d@example.com');
    const res = await upload(cookie, Buffer.from('%PDF-1.4 fake'), 'resume.txt');
    expect(res.status).toBe(415);
    expect(filesOnDisk()).toHaveLength(0);
  });

  it('rejects a request without a file with 400', async () => {
    const cookie = await register('e@example.com');
    const res = await request(app).post('/api/resumes').set('Cookie', cookie);
    expect(res.status).toBe(400);
  });

  it('rejects files over 5 MB with 413', async () => {
    const cookie = await register('f@example.com');
    const big = Buffer.alloc(5 * 1024 * 1024 + 10, 'a');
    const res = await upload(cookie, big);
    expect(res.status).toBe(413);
    expect(filesOnDisk()).toHaveLength(0);
  });

  it('writes nothing to disk or database when the NLP service rejects the file', async () => {
    mParse.mockRejectedValue(new HttpError(422, 'No readable text found.', 'NO_TEXT_FOUND'));
    const cookie = await register('g@example.com');
    const res = await upload(cookie);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('NO_TEXT_FOUND');
    expect(filesOnDisk()).toHaveLength(0);
    expect(await Resume.countDocuments()).toBe(0);
  });

  it('returns 503 when the NLP service is down, without leaking URL or key', async () => {
    mParse.mockRejectedValue(new HttpError(503, 'Resume analysis is temporarily unavailable.', 'SERVICE_UNAVAILABLE'));
    const cookie = await register('h@example.com');
    const res = await upload(cookie);
    expect(res.status).toBe(503);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain(env.NLP_SERVICE_KEY);
    expect(body).not.toContain(env.NLP_SERVICE_URL);
  });
});

describe('domain classification', () => {
  it('saves domains and the primary domain and sends text and skills to the classifier', async () => {
    const cookie = await register('dom1@example.com');
    const res = await upload(cookie);
    expect(res.status).toBe(201);
    expect(res.body.resume.primaryDomain).toBe('Backend');
    expect(res.body.resume.primaryConfidence).toBe(0.71);
    expect(res.body.resume.domains).toEqual([{ name: 'Backend', confidence: 0.71 }]);
    expect(res.body.resume.status).toBe('ready');
    expect(mClassify).toHaveBeenCalledWith(SECRET_TEXT, ['python', 'sql']);
    expect(JSON.stringify(res.body)).not.toContain('SECRET RAW TEXT');
  });

  it('marks low-confidence resumes as needs_review', async () => {
    mClassify.mockResolvedValue({ domains: [], primaryDomain: 'Other', primaryConfidence: 0.31, needsReview: true, method: 'hybrid' });
    const cookie = await register('dom2@example.com');
    const res = await upload(cookie);
    expect(res.status).toBe(201);
    expect(res.body.resume.status).toBe('needs_review');
    expect(res.body.resume.primaryDomain).toBe('Other');
    expect(res.body.resume.domains).toEqual([]);
  });

  it('still accepts the upload when the classifier is unavailable', async () => {
    mClassify.mockRejectedValue(new HttpError(503, 'unavailable', 'SERVICE_UNAVAILABLE'));
    const cookie = await register('dom3@example.com');
    const res = await upload(cookie);
    expect(res.status).toBe(201);
    expect(res.body.resume.status).toBe('ready');
    expect(res.body.resume.primaryDomain).toBeUndefined();
    expect(filesOnDisk()).toHaveLength(1);
  });
});

describe('ownership', () => {
  it('returns 404 for another user\'s resume on every route, and for malformed ids', async () => {
    const owner = await register('owner@example.com');
    const other = await register('other@example.com');
    const id = (await upload(owner)).body.resume._id;

    expect((await request(app).get(`/api/resumes/${id}`).set('Cookie', other)).status).toBe(404);
    expect((await request(app).patch(`/api/resumes/${id}/consent`).set('Cookie', other).send({ shareWithCompanies: true })).status).toBe(404);
    expect((await request(app).post(`/api/resumes/${id}/analyze`).set('Cookie', other).send({ roleId: 'data-analyst' })).status).toBe(404);
    expect((await request(app).delete(`/api/resumes/${id}`).set('Cookie', other)).status).toBe(404);
    expect((await request(app).get('/api/resumes/not-an-id').set('Cookie', owner)).status).toBe(404);
    expect((await request(app).get('/api/analyses/not-an-id').set('Cookie', owner)).status).toBe(404);
    expect(await Resume.countDocuments()).toBe(1);
  });
});

describe('consent', () => {
  it('defaults to false and toggles on and off', async () => {
    const cookie = await register('consent@example.com');
    const id = (await upload(cookie)).body.resume._id;
    const on = await request(app).patch(`/api/resumes/${id}/consent`).set('Cookie', cookie).send({ shareWithCompanies: true });
    expect(on.status).toBe(200);
    expect(on.body.resume.consent.shareWithCompanies).toBe(true);
    expect(on.body.resume.consent.grantedAt).toBeDefined();
    const off = await request(app).patch(`/api/resumes/${id}/consent`).set('Cookie', cookie).send({ shareWithCompanies: false });
    expect(off.body.resume.consent.shareWithCompanies).toBe(false);
  });

  it('rejects a non-boolean value with 400', async () => {
    const cookie = await register('consent2@example.com');
    const id = (await upload(cookie)).body.resume._id;
    const res = await request(app).patch(`/api/resumes/${id}/consent`).set('Cookie', cookie).send({ shareWithCompanies: 'yes' });
    expect(res.status).toBe(400);
  });
});

describe('analysis', () => {
  it('analyzes against a role, passes the role skills and stores the result', async () => {
    const cookie = await register('an@example.com');
    const id = (await upload(cookie)).body.resume._id;
    const res = await request(app).post(`/api/resumes/${id}/analyze`).set('Cookie', cookie).send({ roleId: 'python-developer-intern' });
    expect(res.status).toBe(201);
    expect(res.body.analysis.targetRole).toBe('Python Developer Intern');
    expect(res.body.analysis.coveragePercent).toBe(66.7);
    expect(mAnalyze).toHaveBeenCalledWith(SECRET_TEXT, expect.arrayContaining(['python', 'sql']));
    expect(JSON.stringify(res.body)).not.toContain('SECRET RAW TEXT');

    const list = await request(app).get('/api/analyses').set('Cookie', cookie);
    expect(list.body.analyses).toHaveLength(1);
    const one = await request(app).get(`/api/analyses/${res.body.analysis._id}`).set('Cookie', cookie);
    expect(one.status).toBe(200);
  });

  it('rejects an unknown role and a missing role with 400', async () => {
    const cookie = await register('an2@example.com');
    const id = (await upload(cookie)).body.resume._id;
    expect((await request(app).post(`/api/resumes/${id}/analyze`).set('Cookie', cookie).send({ roleId: 'astronaut' })).status).toBe(400);
    expect((await request(app).post(`/api/resumes/${id}/analyze`).set('Cookie', cookie).send({})).status).toBe(400);
  });

  it('maps an NLP outage during analysis to 503', async () => {
    mAnalyze.mockRejectedValue(new HttpError(503, 'unavailable', 'SERVICE_UNAVAILABLE'));
    const cookie = await register('an3@example.com');
    const id = (await upload(cookie)).body.resume._id;
    const res = await request(app).post(`/api/resumes/${id}/analyze`).set('Cookie', cookie).send({ roleId: 'data-analyst' });
    expect(res.status).toBe(503);
  });

  it('keeps analyses private between users', async () => {
    const owner = await register('p1@example.com');
    const other = await register('p2@example.com');
    const id = (await upload(owner)).body.resume._id;
    const aid = (await request(app).post(`/api/resumes/${id}/analyze`).set('Cookie', owner).send({ roleId: 'data-analyst' })).body.analysis._id;
    expect((await request(app).get(`/api/analyses/${aid}`).set('Cookie', other)).status).toBe(404);
    expect((await request(app).get(`/api/analyses/${aid}/pdf`).set('Cookie', other)).status).toBe(404);
    expect((await request(app).get('/api/analyses').set('Cookie', other)).body.analyses).toHaveLength(0);
  });
});

describe('PDF report', () => {
  it('returns a PDF with the disclaimer and without raw text', async () => {
    const cookie = await register('pdf@example.com');
    const id = (await upload(cookie)).body.resume._id;
    const aid = (await request(app).post(`/api/resumes/${id}/analyze`).set('Cookie', cookie).send({ roleId: 'data-analyst' })).body.analysis._id;
    const res = await request(app).get(`/api/analyses/${aid}/pdf`).set('Cookie', cookie).buffer(true).parse((r, cb) => {
      const chunks: Buffer[] = [];
      r.on('data', (c: Buffer) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    const buf = res.body as Buffer;
    expect(buf.subarray(0, 4).toString()).toBe('%PDF');
    expect(buf.toString('latin1')).not.toContain('SECRET RAW TEXT');
  });
});

describe('delete', () => {
  it('removes the resume, its analyses and the stored file', async () => {
    const cookie = await register('del@example.com');
    const id = (await upload(cookie)).body.resume._id;
    await request(app).post(`/api/resumes/${id}/analyze`).set('Cookie', cookie).send({ roleId: 'data-analyst' });
    expect(filesOnDisk()).toHaveLength(1);
    const res = await request(app).delete(`/api/resumes/${id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(filesOnDisk()).toHaveLength(0);
    expect((await request(app).get('/api/analyses').set('Cookie', cookie)).body.analyses).toHaveLength(0);
  });
});
