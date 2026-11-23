export interface Role { id: string; name: string; skills: string[] }
export interface ResumeSummary {
  _id: string;
  originalName: string;
  skills: string[];
  completeness: number;
  consent: { shareWithCompanies: boolean; grantedAt?: string };
  createdAt: string;
}
export interface Analysis {
  _id: string;
  resume: string | { _id: string; originalName: string };
  roleId: string;
  targetRole: string;
  coveragePercent: number;
  matchedSkills: string[];
  missingSkills: string[];
  completenessScore: number;
  suggestions: string[];
  createdAt: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, { credentials: 'include', cache: 'no-store', ...init });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code: string | undefined;
    try {
      const j = await res.json();
      if (typeof j.error === 'string') message = j.error;
      if (typeof j.code === 'string') code = j.code;
    } catch { /* non-JSON error body */ }
    throw new ApiError(res.status, message, code);
  }
  return (await res.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
    roles: () =>
    request<{ roles: Role[] }>('/roles').then((r) => {
      if (!r || !Array.isArray(r.roles)) throw new ApiError(500, 'Unexpected response from /api/roles. Is the server restarted with the latest code?');
      return r.roles;
    }),
  resumes: () => request<{ resumes: ResumeSummary[] }>('/resumes').then((r) => r.resumes),
  uploadResume: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ resume: ResumeSummary }>('/resumes', { method: 'POST', body: form }).then((r) => r.resume);
  },
  analyze: (resumeId: string, roleId: string) =>
    request<{ analysis: Analysis }>(`/resumes/${resumeId}/analyze`, json('POST', { roleId })).then((r) => r.analysis),
  setConsent: (resumeId: string, shareWithCompanies: boolean) =>
    request<{ resume: ResumeSummary }>(`/resumes/${resumeId}/consent`, json('PATCH', { shareWithCompanies })).then((r) => r.resume),
  deleteResume: (resumeId: string) => request<{ message: string }>(`/resumes/${resumeId}`, { method: 'DELETE' }),
  analyses: () => request<{ analyses: Analysis[] }>('/analyses').then((r) => r.analyses),
  analysis: (id: string) => request<{ analysis: Analysis }>(`/analyses/${id}`).then((r) => r.analysis),
  pdfUrl: (id: string) => `/api/analyses/${id}/pdf`,
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_EXT = ['pdf', 'docx', 'txt'];
