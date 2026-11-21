import { env } from '../config/env';

export interface ParseResult {
  text: string;
  word_count: number;
  char_count: number;
}

export interface AnalyzeResult {
  detected_skills: string[];
  matched_skills: string[];
  missing_skills: string[];
  coverage_percent: number;
  completeness_score: number;
  completeness_details: Record<string, boolean>;
  suggestions: string[];
}

class NlpServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly httpStatus: number
  ) {
    super(message);
    this.name = 'NlpServiceError';
  }
}

function mapNlpError(code: string | undefined, detail: string): NlpServiceError {
  switch (code) {
    case 'NO_TEXT_FOUND':
    case 'CORRUPT_FILE':
      return new NlpServiceError(detail || 'File has no extractable text or is corrupt', code, 422);
    case 'INVALID_FILE_TYPE':
      return new NlpServiceError(detail || 'Invalid file type', code, 415);
    case 'FILE_TOO_LARGE':
      return new NlpServiceError(detail || 'File exceeds size limit', code, 413);
    default:
      return new NlpServiceError(detail || 'NLP service error', code ?? 'NLP_ERROR', 422);
  }
}

async function fetchNlp(path: string, body: unknown): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);

  let res: Response;
  try {
    res = await fetch(`${env.NLP_SERVICE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-NLP-Service-Key': env.NLP_SERVICE_KEY,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err: unknown) {
    clearTimeout(timer);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const isConnect = err instanceof Error && ('code' in err ? (err as NodeJS.ErrnoException).code === 'ECONNREFUSED' : false);
    if (isAbort || isConnect) {
      throw new NlpServiceError('NLP service is unavailable', 'SERVICE_UNAVAILABLE', 503);
    }
    throw new NlpServiceError('Failed to reach NLP service', 'SERVICE_UNAVAILABLE', 503);
  } finally {
    clearTimeout(timer);
  }

  const json = (await res.json()) as Record<string, unknown>;

  if (!res.ok) {
    const code = typeof json['error_code'] === 'string' ? json['error_code'] : undefined;
    const detail = typeof json['detail'] === 'string' ? json['detail'] : String(res.status);
    throw mapNlpError(code, detail);
  }

  return json;
}

export async function parseResume(buffer: Buffer, filename: string): Promise<ParseResult> {
  const base64 = buffer.toString('base64');
  const result = await fetchNlp('/parse', { file_b64: base64, filename }) as Record<string, unknown>;
  return {
    text: result['text'] as string,
    word_count: result['word_count'] as number,
    char_count: result['char_count'] as number,
  };
}

export async function analyzeResume(text: string, requiredSkills: string[]): Promise<AnalyzeResult> {
  const result = await fetchNlp('/analyze', { text, required_skills: requiredSkills }) as Record<string, unknown>;
  return {
    detected_skills: result['detected_skills'] as string[],
    matched_skills: result['matched_skills'] as string[],
    missing_skills: result['missing_skills'] as string[],
    coverage_percent: result['coverage_percent'] as number,
    completeness_score: result['completeness_score'] as number,
    completeness_details: result['completeness_details'] as Record<string, boolean>,
    suggestions: result['suggestions'] as string[],
  };
}

export { NlpServiceError };

