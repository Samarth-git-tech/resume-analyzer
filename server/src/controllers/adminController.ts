import { Request, Response, NextFunction } from 'express';
import fs from 'fs/promises';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Resume } from '../models/Resume';
import { Batch, BatchItem, BatchItemStatus } from '../models/Batch';
import { User } from '../models/User';
import { sanitizeFilename } from '../config/multer';
import { DOMAINS, isDomain } from '../data/domains';
import { assertQueueAvailable, enqueueIngest } from '../services/ingestQueue';
import { IngestJobData } from '../services/ingestProcessor';
import { HttpError } from '../utils/httpError';
import { audit } from '../services/auditLog';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'txt']);
const INVITE_DAYS = 30;

const unlinkQuiet = (p: string): Promise<void> => fs.unlink(p).catch(() => undefined);

const extensionOf = (name: string): string => {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
};

const loadObjectId = (id: string, what: string): string => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, `${what} not found`);
  return id;
};

type Counts = Record<BatchItemStatus, number>;
const emptyCounts = (): Counts => ({ queued: 0, processing: 0, done: 0, failed: 0 });

/** Item counts per batch in one query. */
const countsFor = async (batchIds: mongoose.Types.ObjectId[]): Promise<Map<string, Counts>> => {
  const rows = await BatchItem.aggregate<{ _id: { batch: mongoose.Types.ObjectId; status: BatchItemStatus }; n: number }>([
    { $match: { batch: { $in: batchIds } } },
    { $group: { _id: { batch: '$batch', status: '$status' }, n: { $sum: 1 } } },
  ]);
  const map = new Map<string, Counts>();
  for (const id of batchIds) map.set(String(id), emptyCounts());
  for (const r of rows) map.get(String(r._id.batch))![r._id.status] = r.n;
  return map;
};

const summarize = (
  batch: { _id: unknown; total: number; createdAt: Date },
  counts: Counts,
  needsReview: number
) => ({
  id: String(batch._id),
  total: batch.total,
  createdAt: batch.createdAt,
  counts,
  needsReview,
  // "processing" until every file is either done or failed
  status: counts.queued + counts.processing > 0 ? 'processing' : 'completed',
});

const needsReviewCount = (batchId: unknown): Promise<number> =>
  Resume.countDocuments({ batch: batchId, status: 'needs_review' });

/* ------------------------------------------------------------------ bulk upload */

export const bulkUpload = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  const cleanup = () => Promise.all(files.map((f) => unlinkQuiet(f.path)));
  let batchId: mongoose.Types.ObjectId | null = null;

  try {
    if (files.length === 0) {
      throw new HttpError(400, 'No files uploaded. Send the files in the "files" field.', 'NO_FILE');
    }

    const valid = files.filter((f) => ALLOWED_EXTENSIONS.has(extensionOf(f.originalname)));
    const invalid = files.filter((f) => !ALLOWED_EXTENSIONS.has(extensionOf(f.originalname)));

    if (valid.length > 0) await assertQueueAvailable();

    const batch = await Batch.create({ createdBy: req.user!.id, total: files.length });
    batchId = batch._id as mongoose.Types.ObjectId;

    const items = await BatchItem.insertMany([
      ...valid.map((f) => ({ batch: batch._id, originalName: sanitizeFilename(f.originalname), status: 'queued' as const })),
      ...invalid.map((f) => ({
        batch: batch._id,
        originalName: sanitizeFilename(f.originalname),
        status: 'failed' as const,
        error: 'Only PDF, DOCX and TXT files are supported.',
      })),
    ]);

    // Rejected files are never processed, so their temp files can go right away.
    await Promise.all(invalid.map((f) => unlinkQuiet(f.path)));

    if (valid.length > 0) {
      const jobs: IngestJobData[] = valid.map((f, i) => ({
        itemId: String(items[i]._id),
        batchId: String(batch._id),
        adminId: req.user!.id,
        tmpPath: f.path,
        originalName: sanitizeFilename(f.originalname),
      }));
      try {
        await enqueueIngest(jobs);
      } catch {
        await BatchItem.deleteMany({ batch: batch._id });
        await Batch.deleteOne({ _id: batch._id });
        batchId = null;
        throw new HttpError(503, 'Bulk processing is temporarily unavailable. Please try again shortly.', 'QUEUE_UNAVAILABLE');
      }
    }

    await audit(req.user, 'batch.created', { type: 'batch', id: batch._id as mongoose.Types.ObjectId }, { files: files.length });
    const counts = (await countsFor([batch._id as mongoose.Types.ObjectId])).get(String(batch._id))!;
    res.status(202).json({ batch: summarize(batch, counts, 0) });
  } catch (err) {
    // Nothing was handed to the queue, so no temp file will ever be picked up: remove them all.
    if (!batchId) await cleanup();
    next(err);
  }
};

/* ------------------------------------------------------------------ batches */

export const listBatches = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const batches = await Batch.find().sort({ createdAt: -1 }).limit(20);
    const counts = await countsFor(batches.map((b) => b._id as mongoose.Types.ObjectId));
    const reviewRows = await Resume.aggregate<{ _id: mongoose.Types.ObjectId; n: number }>([
      { $match: { batch: { $in: batches.map((b) => b._id) }, status: 'needs_review' } },
      { $group: { _id: '$batch', n: { $sum: 1 } } },
    ]);
    const review = new Map(reviewRows.map((r) => [String(r._id), r.n]));
    res.json({
      batches: batches.map((b) => summarize(b, counts.get(String(b._id))!, review.get(String(b._id)) ?? 0)),
    });
  } catch (err) {
    next(err);
  }
};

export const getBatch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = loadObjectId(req.params.id, 'Batch');
    const batch = await Batch.findById(id);
    if (!batch) throw new HttpError(404, 'Batch not found');

    const items = await BatchItem.find({ batch: batch._id }).sort({ _id: 1 });
    const resumeIds = items.filter((i) => i.resume).map((i) => i.resume);
    const resumes = await Resume.find({ _id: { $in: resumeIds } }).select('primaryDomain primaryConfidence status');
    const byId = new Map(resumes.map((r) => [String(r._id), r]));

    const counts = (await countsFor([batch._id as mongoose.Types.ObjectId])).get(String(batch._id))!;
    res.json({
      batch: summarize(batch, counts, await needsReviewCount(batch._id)),
      items: items.map((i) => {
        const r = i.resume ? byId.get(String(i.resume)) : undefined;
        return {
          id: String(i._id),
          originalName: i.originalName,
          status: i.status,
          ...(i.error ? { error: i.error } : {}),
          ...(r
            ? {
                resumeId: String(r._id),
                primaryDomain: r.primaryDomain ?? null,
                primaryConfidence: r.primaryConfidence ?? null,
                needsReview: r.status === 'needs_review',
              }
            : {}),
        };
      }),
    });
  } catch (err) {
    next(err);
  }
};

/* ------------------------------------------------------------------ resumes / review */

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['ready', 'needs_review']).optional(),
  source: z.enum(['candidate', 'admin']).optional(),
  domain: z.string().optional(),
});

const runList = async (
  req: Request,
  res: Response,
  next: NextFunction,
  forced: Partial<{ status: 'ready' | 'needs_review' }> = {}
): Promise<void> => {
  try {
    const parsed = listQuery.safeParse(req.query);
    if (!parsed.success) throw new HttpError(400, 'Invalid query parameters');
    const { page, limit, source, domain } = parsed.data;
    const status = forced.status ?? parsed.data.status;
    if (domain !== undefined && !isDomain(domain)) throw new HttpError(400, 'Unknown domain');

    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (source) filter.source = source;
    if (domain) filter.primaryDomain = domain;

    const [resumes, total] = await Promise.all([
      Resume.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Resume.countDocuments(filter),
    ]);
    res.json({ resumes, total, page, limit });
  } catch (err) {
    next(err);
  }
};

export const listResumes = (req: Request, res: Response, next: NextFunction): Promise<void> => runList(req, res, next);
export const listReview = (req: Request, res: Response, next: NextFunction): Promise<void> =>
  runList(req, res, next, { status: 'needs_review' });

const domainSchema = z.object({ domain: z.string() });

export const correctDomain = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const body = domainSchema.safeParse(req.body);
    if (!body.success || !isDomain(body.data.domain)) {
      throw new HttpError(400, `domain must be one of: ${DOMAINS.join(', ')}`);
    }
    const id = loadObjectId(req.params.id, 'Resume');
    const resume = await Resume.findById(id);
    if (!resume) throw new HttpError(404, 'Resume not found');

    resume.primaryDomain = body.data.domain;
    resume.domainSource = 'admin';
    resume.domainReviewedBy = new mongoose.Types.ObjectId(req.user!.id);
    resume.domainReviewedAt = new Date();
    resume.status = 'ready';
    await resume.save();
    await audit(req.user, 'resume.domain_corrected', { type: 'resume', id: resume._id as mongoose.Types.ObjectId }, { domain: body.data.domain });
    res.json({ resume });
  } catch (err) {
    next(err);
  }
};

/** Create a one-time invite token for an unclaimed admin-uploaded resume. Shown once, stored hashed. */
export const createInvite = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = loadObjectId(req.params.id, 'Resume');
    const resume = await Resume.findById(id);
    if (!resume) throw new HttpError(404, 'Resume not found');
    if (resume.source !== 'admin' || resume.owner) {
      throw new HttpError(409, 'Only unclaimed admin-uploaded resumes can be given an invite.');
    }

    const token = crypto.randomBytes(32).toString('hex');
    resume.inviteTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    resume.inviteExpiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 3600 * 1000);
    await resume.save();
    await audit(req.user, 'resume.invite_created', { type: 'resume', id: resume._id as mongoose.Types.ObjectId });

    res.status(201).json({ inviteToken: token, expiresAt: resume.inviteExpiresAt });
  } catch (err) {
    next(err);
  }
};

/* ------------------------------------------------------------------ stats */

export const getStats = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const [bySource, byStatus, byDomain, avg, users, batches, pendingItems] = await Promise.all([
      Resume.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$source', n: { $sum: 1 } } }]),
      Resume.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Resume.aggregate<{ _id: string | null; n: number }>([
        { $group: { _id: '$primaryDomain', n: { $sum: 1 } } },
        { $sort: { n: -1 } },
      ]),
      Resume.aggregate<{ _id: null; avg: number }>([{ $group: { _id: null, avg: { $avg: '$completeness' } } }]),
      User.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
      Batch.countDocuments(),
      BatchItem.countDocuments({ status: { $in: ['queued', 'processing'] } }),
    ]);

    const pick = (rows: { _id: string; n: number }[], key: string): number => rows.find((r) => r._id === key)?.n ?? 0;
    const total = bySource.reduce((s, r) => s + r.n, 0);

    res.json({
      resumes: {
        total,
        candidateUploads: pick(bySource, 'candidate'),
        adminUploads: pick(bySource, 'admin'),
        ready: pick(byStatus, 'ready'),
        needsReview: pick(byStatus, 'needs_review'),
        averageCompleteness: avg[0] ? Math.round(avg[0].avg) : 0,
      },
      domains: byDomain.map((r) => ({ name: r._id ?? 'Unclassified', count: r.n })),
      users: {
        candidates: pick(users, 'candidate'),
        companies: pick(users, 'company'),
        admins: pick(users, 'admin'),
      },
      batches: { total: batches, filesInProgress: pendingItems },
    });
  } catch (err) {
    next(err);
  }
};
