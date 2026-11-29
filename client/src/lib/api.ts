export interface Role { id: string; name: string; skills: string[] }
export interface ResumeSummary {
  _id: string;
  originalName: string;
  skills: string[];
  completeness: number;
  consent: { shareWithCompanies: boolean; grantedAt?: string };
  domains?: { name: string; confidence: number }[];
  primaryDomain?: string;
  primaryConfidence?: number;
  status?: 'ready' | 'needs_review';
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
  const res = await fetch(`/api${path}`, { credentials: 'include', ...init });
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
  roles: () => request<{ roles: Role[] }>('/roles').then((r) => r.roles),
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
  skills: () => request<{ skills: SkillEntry[] }>('/skills').then((r) => r.skills),
  requests: () => request<{ requests: CandidateRequest[] }>('/requests').then((r) => r.requests),
  respondToRequest: (id: string, accept: boolean) =>
    request<{ request: { id: string; status: RequestStatus; respondedAt: string } }>(`/requests/${id}/respond`, json('POST', { accept })).then((r) => r.request),
  claimResume: (token: string) =>
    request<{ resume: ResumeSummary }>('/resumes/claim', json('POST', { token })).then((r) => r.resume),
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_EXT = ['pdf', 'docx', 'txt'];

/* ------------------------------------------------------------------ admin (Phase 5) */

export const DOMAINS = [
  'Frontend', 'Backend', 'Full Stack', 'Data Science and ML', 'Data Analyst', 'DevOps and Cloud',
  'Mobile', 'QA and Testing', 'Cybersecurity', 'UI/UX', 'Other',
] as const;

export const MAX_BATCH_FILES = 300;

export type ItemStatus = 'queued' | 'processing' | 'done' | 'failed';

export interface BatchSummary {
  id: string;
  total: number;
  createdAt: string;
  status: 'processing' | 'completed';
  counts: Record<ItemStatus, number>;
  needsReview: number;
}
export interface BatchItemInfo {
  id: string;
  originalName: string;
  status: ItemStatus;
  error?: string;
  resumeId?: string;
  primaryDomain?: string | null;
  primaryConfidence?: number | null;
  needsReview?: boolean;
}
export interface AdminResume extends ResumeSummary {
  source: 'candidate' | 'admin';
  owner?: string;
  domainSource?: 'nlp' | 'admin';
}
export interface AdminList { resumes: AdminResume[]; total: number; page: number; limit: number }
export interface AdminStats {
  resumes: {
    total: number; candidateUploads: number; adminUploads: number;
    ready: number; needsReview: number; averageCompleteness: number;
  };
  domains: { name: string; count: number }[];
  users: { candidates: number; companies: number; admins: number };
  batches: { total: number; filesInProgress: number };
}

const query = (params: Record<string, string | number | undefined>): string => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
};

export const adminApi = {
  stats: () => request<AdminStats>('/admin/stats'),
  bulkUpload: (files: File[]) => {
    const form = new FormData();
    for (const f of files) form.append('files', f);
    return request<{ batch: BatchSummary }>('/admin/resumes/bulk', { method: 'POST', body: form }).then((r) => r.batch);
  },
  batches: () => request<{ batches: BatchSummary[] }>('/admin/batches').then((r) => r.batches),
  batch: (id: string) => request<{ batch: BatchSummary; items: BatchItemInfo[] }>(`/admin/batches/${id}`),
  review: (page = 1, limit = 20) => request<AdminList>(`/admin/review${query({ page, limit })}`),
  resumes: (p: { page?: number; limit?: number; status?: string; source?: string; domain?: string }) =>
    request<AdminList>(`/admin/resumes${query(p)}`),
  setDomain: (resumeId: string, domain: string) =>
    request<{ resume: AdminResume }>(`/admin/resumes/${resumeId}/domain`, json('PATCH', { domain })).then((r) => r.resume),
  createInvite: (resumeId: string) =>
    request<{ inviteToken: string; expiresAt: string }>(`/admin/resumes/${resumeId}/invite`, { method: 'POST' }),
  audit: (p: { page?: number; limit?: number; action?: string }) =>
    request<AuditPageResponse>(`/admin/audit${query(p)}`),
};

/* ------------------------------------------------------------------ company & shared (Phase 6) */

export interface SkillEntry { name: string; category: string; ambiguous?: boolean }
export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export interface JobProfile {
  _id: string;
  title: string;
  domain: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  description?: string;
  status: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
}

export interface MatchCard {
  code: string;
  score: number;
  domainMatch: 'primary' | 'secondary' | 'none';
  primaryDomain: string | null;
  completeness: number;
  skills: string[];
  required: { matched: string[]; missing: string[] };
  nice: { matched: string[]; missing: string[] };
  requestStatus: RequestStatus | null;
}

export interface CompanyRequest {
  id: string;
  jobId: string;
  jobTitle: string;
  code: string;
  message: string;
  status: RequestStatus;
  createdAt: string;
  respondedAt: string | null;
  contact?: { name: string; email: string };
}

export interface CandidateRequest {
  id: string;
  companyName: string;
  jobTitle: string;
  resumeName: string;
  message: string;
  status: RequestStatus;
  createdAt: string;
  respondedAt: string | null;
}

export interface AuditEntry {
  _id: string;
  actor?: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string;
  metadata: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface AuditPageResponse {
  entries: AuditEntry[];
  total: number;
  page: number;
  pages: number;
  actions: string[];
}

export const companyApi = {
  jobs: () => request<{ jobs: JobProfile[] }>('/jobs').then((r) => r.jobs),
  job: (id: string) => request<{ job: JobProfile }>(`/jobs/${id}`).then((r) => r.job),
  createJob: (body: { title: string; domain: string; requiredSkills: string[]; niceToHaveSkills: string[]; description?: string }) =>
    request<{ job: JobProfile }>('/jobs', json('POST', body)).then((r) => r.job),
  updateJob: (id: string, body: Partial<{ title: string; domain: string; requiredSkills: string[]; niceToHaveSkills: string[]; description?: string }>) =>
    request<{ job: JobProfile }>(`/jobs/${id}`, json('PATCH', body)).then((r) => r.job),
  closeJob: (id: string) => request<{ job: JobProfile }>(`/jobs/${id}/close`, { method: 'POST' }).then((r) => r.job),
  matches: (jobId: string) => request<{ job: JobProfile; matches: MatchCard[] }>(`/jobs/${jobId}/matches`),
  sendRequest: (jobId: string, code: string, message: string) =>
    request<{ request: { id: string; status: RequestStatus; code: string } }>(`/jobs/${jobId}/requests`, json('POST', { code, message })).then((r) => r.request),
  requests: () => request<{ requests: CompanyRequest[] }>('/requests').then((r) => r.requests),
  request: (id: string) => request<{ request: CompanyRequest }>(`/requests/${id}`).then((r) => r.request),
  cancelRequest: (id: string) => request<{ request: { id: string; status: RequestStatus } }>(`/requests/${id}/cancel`, { method: 'POST' }).then((r) => r.request),
};
