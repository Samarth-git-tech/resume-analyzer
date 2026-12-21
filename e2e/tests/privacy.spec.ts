import { test, expect } from '@playwright/test';
import { execSync } from 'child_process';
import path from 'path';
import { loginAs, json } from './helpers';

/**
 * The privacy path from the project: consent, anonymous matches, request, accept, reveal.
 * Uses the demo data from `npm run seed` (reset before the suite).
 */
test.describe.configure({ mode: 'serial' });

test.beforeAll(() => {
  const server = path.resolve(__dirname, '../../server');
  execSync('npm run seed', { cwd: server, stdio: 'ignore', shell: process.platform === 'win32' ? 'cmd.exe' : '/bin/sh' });
});

test('company sees anonymous cards only, and only for candidates who consented', async ({ browser, baseURL }) => {
  const acme = await loginAs(browser, 'acme@demo.local', baseURL!);
  const jobs = await json(acme.request.get('/api/jobs'));
  const front = jobs.body.jobs.find((j: { title: string }) => j.title === 'Frontend Developer');
  expect(front).toBeTruthy();

  const res = await acme.request.get(`/api/jobs/${front._id}/matches`);
  const text = await res.text();
  const { matches } = JSON.parse(text);

  expect(matches).toHaveLength(1); // Aarav only: Diya is a backend profile, Kabir has not consented
  expect(matches[0].code).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);
  for (const secret of ['Aarav', 'aarav', '@demo.local', 'aarav_frontend', 'originalName', 'email', 'owner']) {
    expect(text, `matches response leaks "${secret}"`).not.toContain(secret);
  }
  await acme.close();
});

test('the same candidate gets a different code for each company', async ({ browser, baseURL }) => {
  const acme = await loginAs(browser, 'acme@demo.local', baseURL!);
  const globex = await loginAs(browser, 'globex@demo.local', baseURL!);

  // Globex looks for frontend people too: create a job with the same skills.
  const created = await json(
    globex.request.post('/api/jobs', {
      data: { title: 'Frontend Engineer', domain: 'Frontend', requiredSkills: ['react', 'typescript', 'javascript'], niceToHaveSkills: ['git'] },
    })
  );
  expect(created.status).toBe(201);

  const acmeJobs = await json(acme.request.get('/api/jobs'));
  const acmeFront = acmeJobs.body.jobs.find((j: { title: string }) => j.title === 'Frontend Developer');
  const a = await json(acme.request.get(`/api/jobs/${acmeFront._id}/matches`));
  const g = await json(globex.request.get(`/api/jobs/${created.body.job._id}/matches`));

  expect(a.body.matches[0].code).not.toBe(g.body.matches[0].code);
  await acme.close();
  await globex.close();
});

test('contact details stay hidden until the candidate accepts', async ({ browser, baseURL }) => {
  const globex = await loginAs(browser, 'globex@demo.local', baseURL!);
  const diya = await loginAs(browser, 'diya@demo.local', baseURL!);

  // Globex has a pending request to Diya (from the seed).
  const list = await json(globex.request.get('/api/requests'));
  const pending = list.body.requests.find((r: { status: string; jobTitle: string }) => r.status === 'pending' && r.jobTitle === 'Backend Developer');
  expect(pending).toBeTruthy();
  expect(JSON.stringify(list.body)).not.toContain('diya@demo.local');

  const before = await json(globex.request.get(`/api/requests/${pending.id}`));
  expect(before.body.request.contact).toBeUndefined();
  expect(JSON.stringify(before.body)).not.toContain('diya@demo.local');

  // A company cannot answer on the candidate's behalf, and a candidate cannot read the company view.
  expect((await globex.request.post(`/api/requests/${pending.id}/respond`, { data: { accept: true } })).status()).toBe(403);
  expect((await diya.request.get(`/api/requests/${pending.id}`)).status()).toBe(403);

  // Candidate accepts.
  const answer = await json(diya.request.post(`/api/requests/${pending.id}/respond`, { data: { accept: true } }));
  expect(answer.status).toBe(200);
  expect(answer.body.request.status).toBe('accepted');

  // Answering twice is refused.
  expect((await diya.request.post(`/api/requests/${pending.id}/respond`, { data: { accept: false } })).status()).toBe(409);

  // Now, and only now, the company sees the contact details.
  const after = await json(globex.request.get(`/api/requests/${pending.id}`));
  expect(after.body.request.contact).toEqual({ name: 'Diya Nair', email: 'diya@demo.local' });

  await globex.close();
  await diya.close();
});

test('withdrawing consent removes a candidate from company matches', async ({ browser, baseURL }) => {
  const acme = await loginAs(browser, 'acme@demo.local', baseURL!);
  const aarav = await loginAs(browser, 'aarav@demo.local', baseURL!);

  const acmeJobs = await json(acme.request.get('/api/jobs'));
  const front = acmeJobs.body.jobs.find((j: { title: string }) => j.title === 'Frontend Developer');
  expect((await json(acme.request.get(`/api/jobs/${front._id}/matches`))).body.matches).toHaveLength(1);

  const resumes = await json(aarav.request.get('/api/resumes'));
  const resumeId = resumes.body.resumes[0]._id;
  const off = await aarav.request.patch(`/api/resumes/${resumeId}/consent`, { data: { shareWithCompanies: false } });
  expect(off.ok()).toBeTruthy();

  expect((await json(acme.request.get(`/api/jobs/${front._id}/matches`))).body.matches).toHaveLength(0);
  await acme.close();
  await aarav.close();
});
