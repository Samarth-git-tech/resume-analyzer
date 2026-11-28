import { env } from '../config/env';
import { HttpError } from '../utils/httpError';

export interface ParseResult {
  cleanedText: string;
  detectedSkills: string[];
  sections: Record<string, string>;
  completenessScore: number;
}

export interface AnalyzeResult {
  matchedSkills: string[];
  missingSkills: string[];
  coveragePercent: number;
  completenessScore: number;
  suggestions: string[];
}

export interface DomainScore {
  name: string;
  confidence: number;
}

export interface ClassifyResult {
  domains: DomainScore[];
  primaryDomain: string;
  primaryConfidence: number;
  needsReview: boolean;
  method: string;
}

const TIMEOUT_MS = 30_000;

/** Map an NLP service error code to a client-safe error. NLP URL/key never leak. */
function mapNlpError(code: string | undefined, detail: string): HttpError {
  switch (code) {
    case 'NO_TEXT_FOUND':
      return new HttpError(422, 'No readable text found. Scanned or image-only resumes are not supported; please upload a text-based file.', code);
    case 'CORRUPT_FILE':
      return new HttpError(422, 'This file looks corrupt or unreadable.', code);
    case 'EMPTY_FILE':
      return new HttpError(422, 'The uploaded file is empty.', code);
    case 'INVALID_FILE_TYPE':
      return new HttpError(415, 'Unsupported or unrecognized file format.', code);
    case 'FILE_TOO_LARGE':
      return new HttpError(413, 'File exceeds the 5 MB limit.', code);
    default:
      return new HttpError(422, detail ? 'The resume could not be processed.' : 'The resume could not be processed.', code ?? 'NLP_ERROR');
  }
}

const unavailable = () => new HttpError(503, 'Resume analysis is temporarily unavailable. Please try again shortly.', 'SERVICE_UNAVAILABLE');

async function callNlp(path: string, init: { body: FormData | string; headers?: Record<string, string> }): Promise<Record<string, any>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${env.NLP_SERVICE_URL}${path}`, {
      method: 'POST',
      headers: { 'X-NLP-Service-Key': env.NLP_SERVICE_KEY, ...(init.headers ?? {}) },
      body: init.body,
      signal: controller.signal,
    });
  } catch (err) {
    console.warn('[nlp] unreachable:', err instanceof Error ? err.message : err);
    throw unavailable();
  } finally {
    clearTimeout(timer);
  }

  let json: Record<string, any> = {};
  try {
    json = (await res.json()) as Record<string, any>;
  } catch {
    if (res.ok) throw unavailable();
  }

  if (!res.ok) {
    // 401/403 from the service means our own key is wrong: that is our fault, not the user's.
    // 404 means we called the wrong service or an NLP build without this route: also not the user's fault.
    if (res.status === 401 || res.status === 403 || res.status === 404 || res.status >= 500) {
      console.warn('[nlp] service error', res.status, JSON.stringify(json).slice(0, 300));
      throw unavailable();
    }
    const code = typeof json.error === 'string' ? json.error : undefined;
    const detail = typeof json.detail === 'string' ? json.detail : '';
    console.warn('[nlp] rejected', res.status, JSON.stringify(json).slice(0, 400));
    throw mapNlpError(code, detail);
  }
  return json;
}

/** POST /parse is multipart: field name "file". */
export async function parseResume(buffer: Buffer, filename: string): Promise<ParseResult> {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)]), filename);
  const j = await callNlp('/parse', { body: form });
  return {
    cleanedText: String(j.cleaned_text ?? ''),
    detectedSkills: Array.isArray(j.detected_skills) ? j.detected_skills : [],
    sections: j.sections ?? {},
    completenessScore: Number(j.completeness?.score_percent ?? 0),
  };
}

/** POST /analyze is JSON. */
export async function analyzeResume(text: string, requiredSkills: string[]): Promise<AnalyzeResult> {
  const j = await callNlp('/analyze', {
    body: JSON.stringify({ text, required_skills: requiredSkills }),
    headers: { 'Content-Type': 'application/json' },
  });
  return {
    matchedSkills: j.matched_skills ?? [],
    missingSkills: j.missing_skills ?? [],
    coveragePercent: Number(j.coverage_percent ?? 0),
    completenessScore: Number(j.completeness_score ?? 0),
    suggestions: j.suggestions ?? [],
  };
}

/** POST /classify is JSON. Contract: see PHASE4_TASK.md section 5. */
export async function classifyResume(text: string, skills: string[]): Promise<ClassifyResult> {
  const j = await callNlp('/classify', {
    body: JSON.stringify({ text, skills }),
    headers: { 'Content-Type': 'application/json' },
  });
  const domains: DomainScore[] = Array.isArray(j.domains)
    ? j.domains.map((d: any) => ({ name: String(d.name), confidence: Number(d.confidence) }))
    : [];
  return {
    domains,
    primaryDomain: typeof j.primary_domain === 'string' ? j.primary_domain : 'Other',
    primaryConfidence: Number(j.primary_confidence ?? 0),
    needsReview: Boolean(j.needs_review),
    method: typeof j.method === 'string' ? j.method : 'unknown',
  };
}
