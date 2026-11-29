import crypto from 'crypto';
import { env } from '../config/env';

/** Cards below this score are never listed. */
export const MIN_SCORE = 30;

export interface JobLike {
  domain: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
}

export interface ResumeLike {
  skills: string[];
  primaryDomain?: string | null;
  domains?: { name: string }[];
}

export type DomainMatch = 'primary' | 'secondary' | 'none';

export interface MatchResult {
  score: number;
  required: { matched: string[]; missing: string[] };
  nice: { matched: string[]; missing: string[] };
  domainMatch: DomainMatch;
}

const split = (wanted: string[], have: Set<string>) => ({
  matched: wanted.filter((s) => have.has(s)),
  missing: wanted.filter((s) => !have.has(s)),
});

/**
 * Deterministic, explainable score (0 to 100):
 *   with nice-to-have skills:    70% required + 20% nice-to-have + 10% domain
 *   without nice-to-have skills: 85% required + 15% domain
 * domain = 1 if it is the resume's primary domain, 0.5 if it is another detected domain, else 0.
 */
export const scoreMatch = (job: JobLike, resume: ResumeLike): MatchResult => {
  const have = new Set(resume.skills.map((s) => s.toLowerCase()));
  const required = split(job.requiredSkills, have);
  const nice = split(job.niceToHaveSkills, have);

  const domainMatch: DomainMatch =
    resume.primaryDomain === job.domain
      ? 'primary'
      : resume.domains?.some((d) => d.name === job.domain)
        ? 'secondary'
        : 'none';
  const domainValue = domainMatch === 'primary' ? 1 : domainMatch === 'secondary' ? 0.5 : 0;

  const requiredRatio = job.requiredSkills.length ? required.matched.length / job.requiredSkills.length : 0;
  const niceRatio = job.niceToHaveSkills.length ? nice.matched.length / job.niceToHaveSkills.length : 0;

  const raw = job.niceToHaveSkills.length
    ? 0.7 * requiredRatio + 0.2 * niceRatio + 0.1 * domainValue
    : 0.85 * requiredRatio + 0.15 * domainValue;

  return { score: Math.round(raw * 100), required, nice, domainMatch };
};

/**
 * Anonymous code shown to a company instead of any identity, e.g. "A7F3-92BC".
 * Stable for one company and one resume, but different for every company, so two companies
 * cannot tell they are looking at the same person. The key is derived from JWT_SECRET.
 */
export const anonCode = (companyId: string, resumeId: string): string => {
  const key = crypto.createHmac('sha256', env.JWT_SECRET).update('anon-code-v1').digest();
  const hex = crypto.createHmac('sha256', key).update(`anon:${companyId}:${resumeId}`).digest('hex').slice(0, 8).toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4)}`;
};
