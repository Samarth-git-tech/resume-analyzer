import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env';
import { detectFileType, extensionMatchesType } from '../config/multer';
import { parseResume, classifyResume, ClassifyResult } from './nlpClient';
import { Resume } from '../models/Resume';
import { BatchItem } from '../models/Batch';
import { HttpError } from '../utils/httpError';

export interface IngestJobData {
  itemId: string;
  batchId: string;
  adminId: string;
  /** Temporary file written by multer; removed once the item is finished. */
  tmpPath: string;
  originalName: string;
}

const uploadDir = (): string => path.resolve(env.UPLOAD_DIR);

/** Where bulk uploads wait before the worker picks them up. */
export const incomingDir = (): string => path.join(uploadDir(), 'incoming');

const MAX_ERROR_LENGTH = 300;

const unlinkQuiet = (p: string): Promise<void> => fs.unlink(p).catch(() => undefined);

/** Permanent failure: retrying would give the same answer. */
const isPermanent = (err: unknown): boolean => {
  if (err instanceof HttpError) return err.statusCode !== 503;
  return (err as NodeJS.ErrnoException)?.code === 'ENOENT';
};

/** Message safe to show an admin: never a stack trace, URL or key. */
const safeMessage = (err: unknown): string => {
  if (err instanceof HttpError && err.statusCode !== 503) return err.message.slice(0, MAX_ERROR_LENGTH);
  if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return 'The uploaded file is no longer available. Please upload it again.';
  return 'Processing failed after several attempts. Please upload this file again.';
};

export const markItemFailed = async (itemId: string, tmpPath: string, message: string): Promise<void> => {
  await BatchItem.updateOne({ _id: itemId }, { status: 'failed', error: message.slice(0, MAX_ERROR_LENGTH) });
  await unlinkQuiet(tmpPath);
};

/**
 * Process one file of a bulk batch: parse, classify, store, create the Resume.
 *
 * Throws only for transient problems (NLP service down, database hiccup) on a non-final attempt,
 * so BullMQ retries with backoff. Everything else ends the item as `failed` without throwing.
 * Safe to run twice for the same item: a finished item is skipped.
 */
export const processIngestItem = async (data: IngestJobData, opts: { final: boolean }): Promise<void> => {
  const item = await BatchItem.findById(data.itemId);
  if (!item) {
    await unlinkQuiet(data.tmpPath); // batch was deleted or the request was rolled back
    return;
  }
  if (item.status === 'done' || item.status === 'failed') {
    await unlinkQuiet(data.tmpPath);
    return;
  }

  await BatchItem.updateOne({ _id: item._id }, { status: 'processing', $unset: { error: '' } });

  let storedPath: string | null = null;
  try {
    const buffer = await fs.readFile(data.tmpPath);

    const type = detectFileType(buffer);
    if (!type || !extensionMatchesType(data.originalName, type)) {
      throw new HttpError(415, 'File content does not match its extension.', 'INVALID_FILE_TYPE');
    }

    const parsed = await parseResume(buffer, data.originalName);

    // A classifier outage must not lose the resume: it is saved and goes to the review queue.
    let classification: ClassifyResult | null = null;
    try {
      classification = await classifyResume(parsed.cleanedText, parsed.detectedSkills);
    } catch (err) {
      console.warn('[ingest] classify skipped:', err instanceof Error ? err.message : err);
    }

    const storedName = `${crypto.randomUUID()}.${type}`;
    await fs.mkdir(uploadDir(), { recursive: true });
    storedPath = path.join(uploadDir(), storedName);
    await fs.writeFile(storedPath, buffer, { flag: 'wx' });

    const resume = await Resume.create({
      source: 'admin',
      uploadedBy: data.adminId,
      batch: data.batchId,
      originalName: item.originalName,
      storedName,
      rawText: parsed.cleanedText,
      sections: Object.fromEntries(Object.entries(parsed.sections).map(([k, v]) => [k, Boolean(v && v.trim())])),
      skills: parsed.detectedSkills,
      completeness: parsed.completenessScore,
      ...(classification
        ? {
            domains: classification.domains,
            primaryDomain: classification.primaryDomain,
            primaryConfidence: classification.primaryConfidence,
          }
        : {}),
      status: classification && !classification.needsReview ? 'ready' : 'needs_review',
      consent: { shareWithCompanies: false },
    });

    await BatchItem.updateOne({ _id: item._id }, { status: 'done', resume: resume._id });
    await unlinkQuiet(data.tmpPath);
  } catch (err) {
    if (storedPath) await unlinkQuiet(storedPath);

    if (isPermanent(err) || opts.final) {
      await markItemFailed(String(item._id), data.tmpPath, safeMessage(err));
      return;
    }
    // Transient and retries remain: back to the queue, keep the temp file for the next attempt.
    await BatchItem.updateOne({ _id: item._id }, { status: 'queued' });
    throw err;
  }
};
