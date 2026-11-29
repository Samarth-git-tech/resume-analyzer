import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const { mockSendMail } = vi.hoisted(() => {
  process.env.SMTP_HOST = 'localhost';
  return {
    mockSendMail: vi.fn().mockResolvedValue({ messageId: 'test-id' }),
  };
});

vi.mock('nodemailer', () => ({
  default: {
    createTransport: vi.fn(() => ({
      sendMail: mockSendMail,
    })),
  },
}));

import { escapeHtml, sendContactRequestEmail, sendRequestAnsweredEmail } from '../src/services/mailer';
import * as mailerModule from '../src/services/mailer';
import { createApp } from '../src/app';
import { registerUser, createClaimedResume } from './helpers';

const app = createApp();

beforeEach(() => {
  mockSendMail.mockReset();
  mockSendMail.mockResolvedValue({ messageId: 'test-id' });
});

describe('mailer service & HTML escaping', () => {
  it('escapes HTML special characters including <script> tags', () => {
    const raw = `<script>alert("xss")</script> & 'quoted'`;
    const escaped = escapeHtml(raw);
    expect(escaped).not.toContain('<script>');
    expect(escaped).not.toContain('</script>');
    expect(escaped).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;quoted&#39;');
  });

  it('escapes user input in sendContactRequestEmail HTML and omits candidate PII in sendRequestAnsweredEmail', async () => {
    await sendContactRequestEmail('cand@example.com', {
      companyName: '<script>evil()</script> Corp',
      jobTitle: 'Dev <b>Role</b>',
      message: 'Hi <img src=x onerror=alert(1)>',
    });

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const mail1 = mockSendMail.mock.calls[0][0] as { html: string; text: string; to: string };
    expect(mail1.to).toBe('cand@example.com');
    expect(mail1.html).not.toContain('<script>');
    expect(mail1.html).not.toContain('<img');
    expect(mail1.html).toContain('&lt;script&gt;evil()&lt;/script&gt; Corp');
    expect(mail1.html).toContain('&lt;b&gt;Role&lt;/b&gt;');

    mockSendMail.mockClear();
    await sendRequestAnsweredEmail('hr@company.com', {
      jobTitle: 'Backend Dev',
      accepted: true,
    });

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const mail2 = mockSendMail.mock.calls[0][0] as { html: string; text: string; to: string };
    expect(mail2.to).toBe('hr@company.com');
    expect(mail2.html).not.toContain('cand@example.com');
    expect(mail2.text).not.toContain('cand@example.com');
  });

  it('swallows transport errors in sendContactRequestEmail', async () => {
    mockSendMail.mockRejectedValueOnce(new Error('Connection refused'));
    await expect(
      sendContactRequestEmail('cand@example.com', {
        companyName: 'Acme',
        jobTitle: 'Dev',
        message: 'Hello',
      })
    ).resolves.toBeUndefined();
  });

  it('never fails the API response when email delivery throws', async () => {
    const spy = vi.spyOn(mailerModule, 'sendContactRequestEmail').mockRejectedValue(new Error('SMTP down'));
    const spy2 = vi.spyOn(mailerModule, 'sendRequestAnsweredEmail').mockRejectedValue(new Error('SMTP down'));

    try {
      const cand = await registerUser(app, 'mail_cand@example.com', 'candidate');
      const comp = await registerUser(app, 'mail_comp@example.com', 'company');
      await createClaimedResume(cand.userId, {
        skills: ['python', 'sql'],
        primaryDomain: 'Backend',
        shareWithCompanies: true,
      });

      const jobId = (await request(app).post('/api/jobs').set('Cookie', comp.cookie).send({ title: 'Dev', domain: 'Backend', requiredSkills: ['python'] })).body.job._id;
      const code = (await request(app).get(`/api/jobs/${jobId}/matches`).set('Cookie', comp.cookie)).body.matches[0].code;

      const reqRes = await request(app)
        .post(`/api/jobs/${jobId}/requests`)
        .set('Cookie', comp.cookie)
        .send({ code, message: 'Hello' });
      expect(reqRes.status).toBe(201);

      const ansRes = await request(app)
        .post(`/api/requests/${reqRes.body.request.id}/respond`)
        .set('Cookie', cand.cookie)
        .send({ accept: true });
      expect(ansRes.status).toBe(200);
    } finally {
      spy.mockRestore();
      spy2.mockRestore();
    }
  });
});
