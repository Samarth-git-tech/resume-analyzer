import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';

vi.mock('../src/services/mailer', () => ({
  sendContactRequestEmail: vi.fn().mockResolvedValue(undefined),
  sendRequestAnsweredEmail: vi.fn().mockResolvedValue(undefined),
}));

import { createApp } from '../src/app';
import { ROLES } from '../src/data/roleCatalog';
import { isKnownSkill } from '../src/data/skillCatalog';
import { scoreMatch, anonCode } from '../src/services/matching';
import { Resume } from '../src/models/Resume';
import { registerUser, loginAsAdmin, createClaimedResume } from './helpers';

const app = createApp();

beforeEach(() => {
  vi.clearAllMocks();
});

describe('skills vocabulary', () => {
  it('requires auth for GET /api/skills and returns canonical skills', async () => {
    expect((await request(app).get('/api/skills')).status).toBe(401);
    const cand = await registerUser(app, 'sk@example.com', 'candidate');
    const res = await request(app).get('/api/skills').set('Cookie', cand.cookie);
    expect(res.status).toBe(200);
    expect(res.body.skills.length).toBeGreaterThanOrEqual(300);
    expect(res.body.skills[0]).toHaveProperty('name');
    expect(res.body.skills[0]).toHaveProperty('category');
  });

  it('contains every skill referenced in roles.json', () => {
    const missing: string[] = [];
    for (const role of ROLES) {
      for (const s of role.skills) {
        if (!isKnownSkill(s)) missing.push(`${role.id}:${s}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('job profile validation and access control', () => {
  it('blocks candidate and admin from all company job routes with 403', async () => {
    const cand = await registerUser(app, 'j_cand@example.com', 'candidate');
    const admin = await loginAsAdmin(app, 'j_admin@example.com');
    const comp = await registerUser(app, 'j_comp@example.com', 'company');

    const created = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp.cookie)
      .send({ title: 'Backend Dev', domain: 'Backend', requiredSkills: ['python'] });
    expect(created.status).toBe(201);
    const jobId = created.body.job._id;

    for (const actor of [cand.cookie, admin.cookie]) {
      expect((await request(app).post('/api/jobs').set('Cookie', actor).send({ title: 'X', domain: 'Backend', requiredSkills: ['python'] })).status).toBe(403);
      expect((await request(app).get('/api/jobs').set('Cookie', actor)).status).toBe(403);
      expect((await request(app).get(`/api/jobs/${jobId}`).set('Cookie', actor)).status).toBe(403);
      expect((await request(app).patch(`/api/jobs/${jobId}`).set('Cookie', actor).send({ title: 'New' })).status).toBe(403);
      expect((await request(app).post(`/api/jobs/${jobId}/close`).set('Cookie', actor)).status).toBe(403);
      expect((await request(app).get(`/api/jobs/${jobId}/matches`).set('Cookie', actor)).status).toBe(403);
    }
  });

  it('rejects unknown skills, invalid skill counts, and required/nice overlap with 400', async () => {
    const comp = await registerUser(app, 'j_val@example.com', 'company');

    const unknown = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp.cookie)
      .send({ title: 'Backend Dev', domain: 'Backend', requiredSkills: ['nonexistent_magic_skill'] });
    expect(unknown.status).toBe(400);

    const emptyReq = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp.cookie)
      .send({ title: 'Backend Dev', domain: 'Backend', requiredSkills: [] });
    expect(emptyReq.status).toBe(400);

    const tooManyReq = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp.cookie)
      .send({
        title: 'Backend Dev',
        domain: 'Backend',
        requiredSkills: [
          'python', 'javascript', 'typescript', 'java', 'c++', 'c#', 'sql', 'go',
          'rust', 'ruby', 'php', 'swift', 'kotlin', 'scala', 'dart', 'perl',
        ],
      });
    expect(tooManyReq.status).toBe(400);

    const overlap = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp.cookie)
      .send({
        title: 'Backend Dev',
        domain: 'Backend',
        requiredSkills: ['python', 'sql'],
        niceToHaveSkills: ['sql', 'docker'],
      });
    expect(overlap.status).toBe(400);
  });

  it('returns 404 for another company job or malformed id, and 409 for closed job operations', async () => {
    const comp1 = await registerUser(app, 'c1@example.com', 'company', { companyName: 'Co One' });
    const comp2 = await registerUser(app, 'c2@example.com', 'company', { companyName: 'Co Two' });

    const created = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp1.cookie)
      .send({ title: 'Backend Dev', domain: 'Backend', requiredSkills: ['python', 'sql'] });
    const jobId = created.body.job._id;

    // Another company gets 404 (never 403)
    expect((await request(app).get(`/api/jobs/${jobId}`).set('Cookie', comp2.cookie)).status).toBe(404);
    expect((await request(app).patch(`/api/jobs/${jobId}`).set('Cookie', comp2.cookie).send({ title: 'Hack' })).status).toBe(404);
    expect((await request(app).get(`/api/jobs/${jobId}/matches`).set('Cookie', comp2.cookie)).status).toBe(404);
    expect((await request(app).post(`/api/jobs/${jobId}/close`).set('Cookie', comp2.cookie)).status).toBe(404);
    expect((await request(app).get('/api/jobs/not-an-object-id').set('Cookie', comp1.cookie)).status).toBe(404);

    // Close job -> 409 for matches, updates, requests
    const closed = await request(app).post(`/api/jobs/${jobId}/close`).set('Cookie', comp1.cookie);
    expect(closed.status).toBe(200);
    expect(closed.body.job.status).toBe('closed');

    expect((await request(app).get(`/api/jobs/${jobId}/matches`).set('Cookie', comp1.cookie)).status).toBe(409);
    expect((await request(app).patch(`/api/jobs/${jobId}`).set('Cookie', comp1.cookie).send({ title: 'Reopen?' })).status).toBe(409);
    expect(
      (await request(app).post(`/api/jobs/${jobId}/requests`).set('Cookie', comp1.cookie).send({ code: 'AAAA-BBBB', message: 'Hi' })).status
    ).toBe(409);
  });
});

describe('matching privacy invariants', () => {
  it('excludes resumes without consent and never exposes identity fields in match cards', async () => {
    const cand1 = await registerUser(app, 'secret_cand@example.com', 'candidate', { name: 'Secret Candidate Name' });
    const cand2 = await registerUser(app, 'hidden_cand@example.com', 'candidate', { name: 'Hidden Candidate' });
    const comp = await registerUser(app, 'match_co@example.com', 'company');

    const rVisible = await createClaimedResume(cand1.userId, {
      skills: ['python', 'sql', 'docker'],
      primaryDomain: 'Backend',
      shareWithCompanies: true,
      originalName: 'secret_cv_filename.pdf',
      rawText: 'CONFIDENTIAL_RAW_TEXT_MARKER',
    });
    await createClaimedResume(cand2.userId, {
      skills: ['python', 'sql', 'docker'],
      primaryDomain: 'Backend',
      shareWithCompanies: false,
    });

    const jobRes = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp.cookie)
      .send({ title: 'Python Engineer', domain: 'Backend', requiredSkills: ['python', 'sql'] });
    const jobId = jobRes.body.job._id;

    const matchRes = await request(app).get(`/api/jobs/${jobId}/matches`).set('Cookie', comp.cookie);
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.matches).toHaveLength(1);

    const card = matchRes.body.matches[0];
    const json = JSON.stringify(card);
    expect(json).not.toContain('Secret Candidate Name');
    expect(json).not.toContain('secret_cand@example.com');
    expect(json).not.toContain('secret_cv_filename.pdf');
    expect(json).not.toContain('CONFIDENTIAL_RAW_TEXT_MARKER');
    expect(json).not.toContain(String(rVisible._id));
    expect(json).not.toContain(cand1.userId);
    expect(card._id).toBeUndefined();
    expect(card.owner).toBeUndefined();
    expect(card.originalName).toBeUndefined();
    expect(card.storedName).toBeUndefined();
    expect(card.rawText).toBeUndefined();
    expect(card.code).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);
  });

  it('never matches unclaimed (no owner) resumes even if consent.shareWithCompanies is true', async () => {
    const comp = await registerUser(app, 'uncl_co@example.com', 'company');
    await Resume.create({
      source: 'admin',
      originalName: 'unclaimed.pdf',
      storedName: `${crypto.randomUUID()}.pdf`,
      rawText: 'python sql docker',
      skills: ['python', 'sql', 'docker'],
      completeness: 90,
      domains: [{ name: 'Backend', confidence: 0.9 }],
      primaryDomain: 'Backend',
      status: 'ready',
      consent: { shareWithCompanies: true, grantedAt: new Date() },
    });

    const jobRes = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp.cookie)
      .send({ title: 'Python Engineer', domain: 'Backend', requiredSkills: ['python', 'sql'] });

    const matchRes = await request(app).get(`/api/jobs/${jobRes.body.job._id}/matches`).set('Cookie', comp.cookie);
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.matches).toHaveLength(0);
  });

  it('generates stable codes for one company+resume and distinct codes across two companies', async () => {
    const cand = await registerUser(app, 'code_cand@example.com', 'candidate');
    const comp1 = await registerUser(app, 'code_co1@example.com', 'company', { companyName: 'Co 1' });
    const comp2 = await registerUser(app, 'code_co2@example.com', 'company', { companyName: 'Co 2' });

    const resume = await createClaimedResume(cand.userId, {
      skills: ['python', 'sql'],
      primaryDomain: 'Backend',
      shareWithCompanies: true,
    });

    const j1 = (await request(app).post('/api/jobs').set('Cookie', comp1.cookie).send({ title: 'Dev 1', domain: 'Backend', requiredSkills: ['python'] })).body.job._id;
    const j2 = (await request(app).post('/api/jobs').set('Cookie', comp2.cookie).send({ title: 'Dev 2', domain: 'Backend', requiredSkills: ['python'] })).body.job._id;

    const m1a = (await request(app).get(`/api/jobs/${j1}/matches`).set('Cookie', comp1.cookie)).body.matches[0].code;
    const m1b = (await request(app).get(`/api/jobs/${j1}/matches`).set('Cookie', comp1.cookie)).body.matches[0].code;
    const m2 = (await request(app).get(`/api/jobs/${j2}/matches`).set('Cookie', comp2.cookie)).body.matches[0].code;

    expect(m1a).toBe(m1b);
    expect(m1a).not.toBe(m2);
    expect(m1a).toBe(anonCode(comp1.userId, String(resume._id)));
  });

  it('computes score formula (70/20/10 with nice, 85/15 without), filters < 30, and sorts descending', async () => {
    // Unit-level table check for exact score math
    const cases: Array<{
      name: string;
      job: { domain: string; requiredSkills: string[]; niceToHaveSkills: string[] };
      resume: { skills: string[]; primaryDomain?: string; domains?: { name: string }[] };
      expected: number;
    }> = [
      {
        name: 'all matched + primary domain (with nice)',
        job: { domain: 'Backend', requiredSkills: ['python', 'sql'], niceToHaveSkills: ['redis'] },
        resume: { skills: ['python', 'sql', 'redis'], primaryDomain: 'Backend' },
        expected: 100,
      },
      {
        name: 'none matched + no domain (with nice)',
        job: { domain: 'Backend', requiredSkills: ['python', 'sql'], niceToHaveSkills: ['redis'] },
        resume: { skills: ['react'], primaryDomain: 'Frontend' },
        expected: 0,
      },
      {
        name: 'half required + 0 nice + secondary domain (70*0.5 + 20*0 + 10*0.5 = 40)',
        job: { domain: 'Backend', requiredSkills: ['python', 'sql'], niceToHaveSkills: ['redis'] },
        resume: { skills: ['python'], primaryDomain: 'Full Stack', domains: [{ name: 'Backend' }] },
        expected: 40,
      },
      {
        name: 'without nice: all required + no domain (85*1 + 15*0 = 85)',
        job: { domain: 'Backend', requiredSkills: ['python', 'sql'], niceToHaveSkills: [] },
        resume: { skills: ['python', 'sql'], primaryDomain: 'Frontend' },
        expected: 85,
      },
      {
        name: 'without nice: half required + primary domain (85*0.5 + 15*1 = 57.5 -> 58)',
        job: { domain: 'Backend', requiredSkills: ['python', 'sql'], niceToHaveSkills: [] },
        resume: { skills: ['python'], primaryDomain: 'Backend' },
        expected: 58,
      },
    ];

    for (const c of cases) {
      expect(scoreMatch(c.job, c.resume).score, c.name).toBe(c.expected);
    }

    // End-to-end filtering (<30 excluded) and descending sort
    const cHigh = await registerUser(app, 's_high@example.com', 'candidate');
    const cMid = await registerUser(app, 's_mid@example.com', 'candidate');
    const cLow = await registerUser(app, 's_low@example.com', 'candidate');
    const comp = await registerUser(app, 's_co@example.com', 'company');

    await createClaimedResume(cHigh.userId, { skills: ['python', 'sql', 'redis'], primaryDomain: 'Backend', shareWithCompanies: true });
    await createClaimedResume(cMid.userId, { skills: ['python'], primaryDomain: 'Backend', shareWithCompanies: true });
    // 0/2 required + no domain = 0 (< 30, excluded)
    await createClaimedResume(cLow.userId, { skills: ['react'], primaryDomain: 'Frontend', shareWithCompanies: true });

    const jobRes = await request(app)
      .post('/api/jobs')
      .set('Cookie', comp.cookie)
      .send({ title: 'Backend Dev', domain: 'Backend', requiredSkills: ['python', 'sql'], niceToHaveSkills: ['redis'] });

    const matchRes = await request(app).get(`/api/jobs/${jobRes.body.job._id}/matches`).set('Cookie', comp.cookie);
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.matches).toHaveLength(2);
    expect(matchRes.body.matches[0].score).toBe(100);
    expect(matchRes.body.matches[1].score).toBe(45); // 70*0.5 + 20*0 + 10*1 = 45
  });
});
