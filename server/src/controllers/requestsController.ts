import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { ContactRequest, IContactRequest } from '../models/ContactRequest';
import { JobProfile } from '../models/JobProfile';
import { Resume } from '../models/Resume';
import { User } from '../models/User';
import { anonCode } from '../services/matching';
import { audit } from '../services/auditLog';
import { sendRequestAnsweredEmail } from '../services/mailer';
import { HttpError } from '../utils/httpError';

const fireAndForget = (fn: () => unknown): void => {
  try {
    Promise.resolve(fn()).catch(() => undefined);
  } catch {
    /* ignore */
  }
};

const loadId = (id: string): string => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Request not found');
  return id;
};

const jobTitles = async (ids: mongoose.Types.ObjectId[]): Promise<Map<string, string>> => {
  const jobs = await JobProfile.find({ _id: { $in: ids } }).select('title').lean();
  return new Map(jobs.map((j) => [String(j._id), j.title]));
};

/** Company: own requests, anonymous (code only). Candidate: requests addressed to them. */
export const listRequests = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const me = req.user!;
    if (me.role === 'company') {
      const requests = await ContactRequest.find({ company: me.id }).sort({ createdAt: -1 }).limit(200).lean();
      const titles = await jobTitles(requests.map((r) => r.job));
      res.json({
        requests: requests.map((r) => ({
          id: r._id,
          jobId: r.job,
          jobTitle: titles.get(String(r.job)) ?? 'Closed job',
          code: anonCode(me.id, String(r.resume)),
          message: r.message,
          status: r.status,
          createdAt: r.createdAt,
          respondedAt: r.respondedAt ?? null,
        })),
      });
      return;
    }

    const requests = await ContactRequest.find({ candidate: me.id }).sort({ createdAt: -1 }).limit(200).lean();
    const [titles, companies, resumes] = await Promise.all([
      jobTitles(requests.map((r) => r.job)),
      User.find({ _id: { $in: requests.map((r) => r.company) } }).select('companyName name').lean(),
      Resume.find({ _id: { $in: requests.map((r) => r.resume) } }).select('originalName').lean(),
    ]);
    const companyName = new Map(companies.map((c) => [String(c._id), c.companyName ?? c.name]));
    const resumeName = new Map(resumes.map((r) => [String(r._id), r.originalName]));
    res.json({
      requests: requests.map((r) => ({
        id: r._id,
        companyName: companyName.get(String(r.company)) ?? 'A company',
        jobTitle: titles.get(String(r.job)) ?? 'Closed job',
        resumeName: resumeName.get(String(r.resume)) ?? 'Deleted resume',
        message: r.message,
        status: r.status,
        createdAt: r.createdAt,
        respondedAt: r.respondedAt ?? null,
      })),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Company: one request. Contact details are included ONLY when the candidate accepted,
 * and are read live from the user account (never copied onto the request).
 */
export const getRequest = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const request = await ContactRequest.findOne({ _id: loadId(req.params.id), company: req.user!.id });
    if (!request) throw new HttpError(404, 'Request not found');
    const job = await JobProfile.findById(request.job).select('title');

    const out: Record<string, unknown> = {
      id: request._id,
      jobId: request.job,
      jobTitle: job?.title ?? 'Closed job',
      code: anonCode(req.user!.id, String(request.resume)),
      message: request.message,
      status: request.status,
      createdAt: request.createdAt,
      respondedAt: request.respondedAt ?? null,
    };

    if (request.status === 'accepted') {
      const candidate = await User.findById(request.candidate).select('name email');
      if (candidate) {
        out.contact = { name: candidate.name, email: candidate.email };
        await audit(req.user, 'contact.revealed', { type: 'request', id: request._id as mongoose.Types.ObjectId });
      }
    }
    res.json({ request: out });
  } catch (err) {
    next(err);
  }
};

const respondSchema = z.object({ accept: z.boolean() });

export const respondToRequest = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const body = respondSchema.safeParse(req.body);
    if (!body.success) throw new HttpError(400, 'accept must be true or false', 'VALIDATION');
    const id = loadId(req.params.id);
    const status = body.data.accept ? 'accepted' : 'declined';

    // Atomic: only a pending request addressed to this candidate can be answered, once.
    const request = await ContactRequest.findOneAndUpdate(
      { _id: id, candidate: req.user!.id, status: 'pending' },
      { $set: { status, respondedAt: new Date() } },
      { new: true }
    );
    if (!request) {
      const exists = await ContactRequest.exists({ _id: id, candidate: req.user!.id });
      if (!exists) throw new HttpError(404, 'Request not found');
      throw new HttpError(409, 'This request was already answered or is no longer open.', 'NOT_PENDING');
    }

    await audit(req.user, body.data.accept ? 'contact.accepted' : 'contact.declined', {
      type: 'request',
      id: request._id as mongoose.Types.ObjectId,
    });

    fireAndForget(async () => {
      const [company, job] = await Promise.all([User.findById(request.company).select('email'), JobProfile.findById(request.job).select('title')]);
      if (company) await sendRequestAnsweredEmail(company.email, { jobTitle: job?.title ?? 'your job', accepted: body.data.accept });
    });

    res.json({ request: { id: request._id, status: request.status, respondedAt: request.respondedAt } });
  } catch (err) {
    next(err);
  }
};

export const cancelRequest = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = loadId(req.params.id);
    const request: IContactRequest | null = await ContactRequest.findOneAndUpdate(
      { _id: id, company: req.user!.id, status: 'pending' },
      { $set: { status: 'cancelled', respondedAt: new Date() } },
      { new: true }
    );
    if (!request) {
      const exists = await ContactRequest.exists({ _id: id, company: req.user!.id });
      if (!exists) throw new HttpError(404, 'Request not found');
      throw new HttpError(409, 'Only pending requests can be cancelled.', 'NOT_PENDING');
    }
    await audit(req.user, 'contact.cancelled', { type: 'request', id: request._id as mongoose.Types.ObjectId });
    res.json({ request: { id: request._id, status: request.status } });
  } catch (err) {
    next(err);
  }
};
