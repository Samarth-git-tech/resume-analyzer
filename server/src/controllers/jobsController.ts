import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { JobProfile, IJobProfile } from '../models/JobProfile';
import { Resume } from '../models/Resume';
import { ContactRequest } from '../models/ContactRequest';
import { User } from '../models/User';
import { DOMAINS } from '../data/domains';
import { isKnownSkill, normalizeSkill } from '../data/skillCatalog';
import { scoreMatch, anonCode, MIN_SCORE } from '../services/matching';
import { audit } from '../services/auditLog';
import { sendContactRequestEmail } from '../services/mailer';
import { HttpError } from '../utils/httpError';

export const DAILY_REQUEST_LIMIT = 20;
const MAX_CARDS = 50;
const MAX_CANDIDATES_SCANNED = 5000;

/** Email is a convenience and must never delay or break the response. */
const fireAndForget = (fn: () => unknown): void => {
  try {
    Promise.resolve(fn()).catch(() => undefined);
  } catch {
    /* ignore */
  }
};

const skillList = (min: number, max: number) =>
  z
    .array(z.string())
    .min(min)
    .max(max)
    .transform((arr) => Array.from(new Set(arr.map(normalizeSkill))))
    .refine((arr) => arr.every(isKnownSkill), { message: 'Unknown skill. Pick skills from the list.' });

const baseShape = {
  title: z.string().trim().min(3).max(100),
  domain: z.enum(DOMAINS),
  requiredSkills: skillList(1, 15),
  niceToHaveSkills: skillList(0, 15).default([]),
  description: z.string().trim().max(1000).optional(),
};
const createSchema = z.object(baseShape).refine((v) => !v.niceToHaveSkills.some((s) => v.requiredSkills.includes(s)), {
  message: 'A skill cannot be both required and nice-to-have.',
});
const updateSchema = z.object(baseShape).partial();

const parseBody = <T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, body: unknown): T => {
  const r = schema.safeParse(body);
  if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? 'Invalid input', 'VALIDATION');
  return r.data;
};

/** Another company's job and a malformed id are both a plain 404. */
export const loadOwnedJob = async (req: Request): Promise<IJobProfile> => {
  const id = req.params.id;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Job not found');
  const job = await JobProfile.findOne({ _id: id, company: req.user!.id });
  if (!job) throw new HttpError(404, 'Job not found');
  return job;
};

const assertOpen = (job: IJobProfile): void => {
  if (job.status !== 'open') throw new HttpError(409, 'This job is closed.', 'JOB_CLOSED');
};

export const createJob = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const data = parseBody(createSchema, req.body);
    const job = await JobProfile.create({ ...data, company: req.user!.id });
    await audit(req.user, 'job.created', { type: 'job', id: job._id as mongoose.Types.ObjectId });
    res.status(201).json({ job });
  } catch (err) {
    next(err);
  }
};

export const listJobs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const jobs = await JobProfile.find({ company: req.user!.id }).sort({ createdAt: -1 });
    res.json({ jobs });
  } catch (err) {
    next(err);
  }
};

export const getJob = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    res.json({ job: await loadOwnedJob(req) });
  } catch (err) {
    next(err);
  }
};

export const updateJob = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const data = parseBody(updateSchema, req.body);
    const job = await loadOwnedJob(req);
    assertOpen(job);
    Object.assign(job, data);
    if (job.niceToHaveSkills.some((s) => job.requiredSkills.includes(s))) {
      throw new HttpError(400, 'A skill cannot be both required and nice-to-have.', 'VALIDATION');
    }
    await job.save();
    await audit(req.user, 'job.updated', { type: 'job', id: job._id as mongoose.Types.ObjectId });
    res.json({ job });
  } catch (err) {
    next(err);
  }
};

export const closeJob = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const job = await loadOwnedJob(req);
    if (job.status === 'open') {
      job.status = 'closed';
      await job.save();
      // Nothing is left waiting on a closed job.
      await ContactRequest.updateMany({ job: job._id, status: 'pending' }, { $set: { status: 'cancelled', respondedAt: new Date() } });
      await audit(req.user, 'job.closed', { type: 'job', id: job._id as mongoose.Types.ObjectId });
    }
    res.json({ job });
  } catch (err) {
    next(err);
  }
};

interface Candidate {
  _id: mongoose.Types.ObjectId;
  skills: string[];
  primaryDomain?: string;
  domains: { name: string }[];
  completeness: number;
}

/** Only claimed resumes whose owner currently consents to sharing are ever considered. */
const consentingResumes = (): Promise<Candidate[]> =>
  Resume.find({ 'consent.shareWithCompanies': true, owner: { $exists: true } })
    .select('skills primaryDomain domains completeness')
    .limit(MAX_CANDIDATES_SCANNED)
    .lean<Candidate[]>();

const rank = (job: IJobProfile, companyId: string, candidates: Candidate[]) =>
  candidates
    .map((c) => ({ c, code: anonCode(companyId, String(c._id)), m: scoreMatch(job, c) }))
    .filter((x) => x.m.score >= MIN_SCORE)
    .sort((a, b) => b.m.score - a.m.score || a.code.localeCompare(b.code));

/** Anonymous cards: a code, skills, domain and the score breakdown. No name, email, file name or resume id. */
export const getMatches = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const job = await loadOwnedJob(req);
    assertOpen(job);
    const companyId = req.user!.id;
    const ranked = rank(job, companyId, await consentingResumes()).slice(0, MAX_CARDS);

    const existing = await ContactRequest.find({ job: job._id, resume: { $in: ranked.map((x) => x.c._id) } })
      .select('resume status')
      .lean();
    const statusByResume = new Map(existing.map((r) => [String(r.resume), r.status]));

    const cards = ranked.map(({ c, code, m }) => ({
      code,
      score: m.score,
      domainMatch: m.domainMatch,
      primaryDomain: c.primaryDomain ?? null,
      completeness: c.completeness,
      skills: c.skills,
      required: m.required,
      nice: m.nice,
      requestStatus: statusByResume.get(String(c._id)) ?? null,
    }));

    await audit(req.user, 'matches.viewed', { type: 'job', id: job._id as mongoose.Types.ObjectId }, { count: cards.length });
    res.json({ job, matches: cards });
  } catch (err) {
    next(err);
  }
};

const requestSchema = z.object({
  code: z.string().trim().regex(/^[0-9A-F]{4}-[0-9A-F]{4}$/i),
  message: z.string().trim().min(1).max(500),
});

export const createContactRequest = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const body = requestSchema.safeParse(req.body);
    if (!body.success) throw new HttpError(400, 'A candidate code and a message of 1 to 500 characters are required.', 'VALIDATION');
    const job = await loadOwnedJob(req);
    assertOpen(job);
    const companyId = req.user!.id;

    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const sent = await ContactRequest.countDocuments({ company: companyId, createdAt: { $gte: since } });
    if (sent >= DAILY_REQUEST_LIMIT) {
      throw new HttpError(429, `Daily limit reached (${DAILY_REQUEST_LIMIT} contact requests per 24 hours).`, 'REQUEST_LIMIT');
    }

    // The code is resolved against this job's current, consenting matches only.
    const wanted = body.data.code.toUpperCase();
    const hit = rank(job, companyId, await consentingResumes()).find((x) => x.code === wanted);
    if (!hit) throw new HttpError(404, 'This candidate is no longer available.', 'CANDIDATE_UNAVAILABLE');

    const resume = await Resume.findById(hit.c._id).select('owner');
    if (!resume?.owner) throw new HttpError(404, 'This candidate is no longer available.', 'CANDIDATE_UNAVAILABLE');

    let request;
    try {
      request = await ContactRequest.create({
        job: job._id,
        company: companyId,
        resume: resume._id,
        candidate: resume.owner,
        message: body.data.message,
      });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        throw new HttpError(409, 'You already sent a request to this candidate for this job.', 'ALREADY_REQUESTED');
      }
      throw err;
    }

    await audit(req.user, 'contact.requested', { type: 'request', id: request._id as mongoose.Types.ObjectId }, { job: String(job._id) });

    fireAndForget(async () => {
      const [candidate, company] = await Promise.all([User.findById(resume.owner).select('email'), User.findById(companyId).select('companyName name')]);
      if (candidate) {
        await sendContactRequestEmail(candidate.email, {
          companyName: company?.companyName ?? company?.name ?? 'A company',
          jobTitle: job.title,
          message: body.data.message,
        });
      }
    });

    res.status(201).json({ request: { id: request._id, status: request.status, code: wanted } });
  } catch (err) {
    next(err);
  }
};
