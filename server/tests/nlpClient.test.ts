import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseResume, analyzeResume, classifyResume } from '../src/services/nlpClient';
import { env } from '../src/config/env';

const jsonRes = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('nlpClient', () => {
  it('sends /parse as multipart with the service key and maps the response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonRes(200, {
        cleaned_text: 'hello',
        detected_skills: ['python'],
        sections: { skills: 'python' },
        completeness: { score_percent: 66.7 },
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const out = await parseResume(Buffer.from('hi'), 'r.txt');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${env.NLP_SERVICE_URL}/parse`);
    expect(init.headers['X-NLP-Service-Key']).toBe(env.NLP_SERVICE_KEY);
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('file')).toBeTruthy();
    expect(out).toEqual({ cleanedText: 'hello', detectedSkills: ['python'], sections: { skills: 'python' }, completenessScore: 66.7 });
  });

  it('sends /analyze as JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonRes(200, { matched_skills: ['python'], missing_skills: ['sql'], coverage_percent: 50, completeness_score: 80, suggestions: ['x'] })
    );
    vi.stubGlobal('fetch', fetchMock);
    const out = await analyzeResume('text', ['python', 'sql']);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ text: 'text', required_skills: ['python', 'sql'] });
    expect(out.coveragePercent).toBe(50);
    expect(out.missingSkills).toEqual(['sql']);
  });

  it.each([
    ['NO_TEXT_FOUND', 422],
    ['CORRUPT_FILE', 422],
    ['INVALID_FILE_TYPE', 415],
    ['FILE_TOO_LARGE', 413],
  ])('maps %s to HTTP %i', async (code, status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonRes(422, { error: code, detail: 'internal detail' })));
    await expect(parseResume(Buffer.from('x'), 'r.pdf')).rejects.toMatchObject({ statusCode: status, code });
  });

  it('maps connection failure to 503 without leaking URL or key', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error(`connect ECONNREFUSED ${env.NLP_SERVICE_URL}`)));
    const err = await parseResume(Buffer.from('x'), 'r.pdf').catch((e) => e);
    expect(err.statusCode).toBe(503);
    expect(err.message).not.toContain(env.NLP_SERVICE_URL);
    expect(err.message).not.toContain(env.NLP_SERVICE_KEY);
  });

  it('treats a 401 from the service (wrong key) as 503, not as a user error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonRes(401, { detail: 'Invalid key' })));
    const err = await analyzeResume('t', []).catch((e) => e);
    expect(err.statusCode).toBe(503);
  });

  it('sends /classify as JSON and maps the response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonRes(200, {
        domains: [{ name: 'Backend', confidence: 0.71, rule_score: 0.8, embedding_score: 0.62 }],
        primary_domain: 'Backend',
        primary_confidence: 0.71,
        needs_review: false,
        method: 'hybrid',
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const out = await classifyResume('some text', ['python']);
    expect(fetchMock.mock.calls[0][0]).toBe(`${env.NLP_SERVICE_URL}/classify`);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ text: 'some text', skills: ['python'] });
    expect(out).toEqual({
      domains: [{ name: 'Backend', confidence: 0.71 }],
      primaryDomain: 'Backend',
      primaryConfidence: 0.71,
      needsReview: false,
      method: 'hybrid',
    });
  });

  it('treats a 404 from the NLP service (no /classify yet) as unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonRes(404, { detail: 'Not Found' })));
    const err = await classifyResume('t', []).catch((e) => e);
    expect(err.statusCode).toBe(503);
  });
});
