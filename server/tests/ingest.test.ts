import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

vi.mock('../src/services/nlpClient', () => ({
  parseResume: vi.fn(),
  analyzeResume: vi.fn(),
  classifyResume: vi.fn(),
}));

import { parseResume, classifyResume } from '../src/services/nlpClient';
import { processIngestItem, incomingDir, IngestJobData } from '../src/services/ingestProcessor';
import { HttpError } from '../src/utils/httpError';
import { Resume } from '../src/models/Resume';
import { Batch, BatchItem } from '../src/models/Batch';
import { env } from '../src/config/env';

const mParse = vi.mocked(parseResume);
const mClassify = vi.mocked(classifyResume);

const TEXT = Buffer.from('Python developer with Django and SQL.\nSkills: Python, SQL');

const finalFiles = () =>
  fs.existsSync(env.UPLOAD_DIR) ? fs.readdirSync(env.UPLOAD_DIR).filter((f) => f !== 'incoming') : [];
const tmpFiles = () => (fs.existsSync(incomingDir()) ? fs.readdirSync(incomingDir()) : []);

/** Create a batch item plus the temp file the bulk route would have written. */
const makeJob = async (buf: Buffer = TEXT, originalName = 'resume.txt'): Promise<IngestJobData> => {
  fs.mkdirSync(incomingDir(), { recursive: true });
  const tmpPath = path.join(incomingDir(), `${Math.random().toString(16).slice(2)}`);
  fs.writeFileSync(tmpPath, buf);
  const adminId = new mongoose.Types.ObjectId();
  const batch = await Batch.create({ createdBy: adminId, total: 1 });
  const item = await BatchItem.create({ batch: batch._id, originalName, status: 'queued' });
  return { itemId: String(item._id), batchId: String(batch._id), adminId: String(adminId), tmpPath, originalName };
};

beforeEach(() => {
  vi.resetAllMocks();
  for (const f of finalFiles()) fs.unlinkSync(path.join(env.UPLOAD_DIR, f));
  for (const f of tmpFiles()) fs.unlinkSync(path.join(incomingDir(), f));
  mParse.mockResolvedValue({
    cleanedText: 'SECRET RAW TEXT',
    detectedSkills: ['python', 'sql'],
    sections: { skills: 'python, sql', summary: '' },
    completenessScore: 55,
  });
  mClassify.mockResolvedValue({
    domains: [{ name: 'Backend', confidence: 0.72 }],
    primaryDomain: 'Backend',
    primaryConfidence: 0.72,
    needsReview: false,
    method: 'hybrid',
  });
});

describe('processIngestItem', () => {
  it('creates an unowned admin resume, marks the item done and removes the temp file', async () => {
    const job = await makeJob();
    await processIngestItem(job, { final: false });

    const item = await BatchItem.findById(job.itemId);
    expect(item?.status).toBe('done');
    const resume = await Resume.findById(item!.resume).select('+rawText');
    expect(resume?.source).toBe('admin');
    expect(resume?.owner).toBeUndefined();
    expect(String(resume?.uploadedBy)).toBe(job.adminId);
    expect(String(resume?.batch)).toBe(job.batchId);
    expect(resume?.primaryDomain).toBe('Backend');
    expect(resume?.status).toBe('ready');
    expect(resume?.consent.shareWithCompanies).toBe(false);
    expect(resume?.rawText).toBe('SECRET RAW TEXT');

    expect(tmpFiles()).toHaveLength(0);
    const files = finalFiles();
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/^[0-9a-f-]{36}\.txt$/);
  });

  it('sends low-confidence resumes to the review queue', async () => {
    mClassify.mockResolvedValue({
      domains: [{ name: 'Backend', confidence: 0.44 }],
      primaryDomain: 'Backend',
      primaryConfidence: 0.44,
      needsReview: true,
      method: 'hybrid',
    });
    const job = await makeJob();
    await processIngestItem(job, { final: false });
    const resume = await Resume.findOne({ batch: job.batchId });
    expect(resume?.status).toBe('needs_review');
  });

  it('keeps the resume and flags it for review when the classifier is down', async () => {
    mClassify.mockRejectedValue(new HttpError(503, 'down'));
    const job = await makeJob();
    await processIngestItem(job, { final: false });
    expect((await BatchItem.findById(job.itemId))?.status).toBe('done');
    const resume = await Resume.findOne({ batch: job.batchId });
    expect(resume?.status).toBe('needs_review');
    expect(resume?.primaryDomain).toBeUndefined();
  });

  it('fails permanently on unreadable files without retrying', async () => {
    mParse.mockRejectedValue(new HttpError(422, 'No readable text found.', 'NO_TEXT_FOUND'));
    const job = await makeJob();
    await expect(processIngestItem(job, { final: false })).resolves.toBeUndefined();
    const item = await BatchItem.findById(job.itemId);
    expect(item?.status).toBe('failed');
    expect(item?.error).toMatch(/No readable text/);
    expect(tmpFiles()).toHaveLength(0);
    expect(finalFiles()).toHaveLength(0);
    expect(await Resume.countDocuments()).toBe(0);
  });

  it('fails when the content does not match the extension', async () => {
    const job = await makeJob(Buffer.from('%PDF-1.4 pretending'), 'resume.txt');
    await processIngestItem(job, { final: false });
    expect((await BatchItem.findById(job.itemId))?.status).toBe('failed');
    expect(mParse).not.toHaveBeenCalled();
  });

  it('rethrows transient errors so the queue retries, and keeps the temp file', async () => {
    mParse.mockRejectedValue(new HttpError(503, 'Resume analysis is temporarily unavailable.', 'SERVICE_UNAVAILABLE'));
    const job = await makeJob();
    await expect(processIngestItem(job, { final: false })).rejects.toThrow();
    expect((await BatchItem.findById(job.itemId))?.status).toBe('queued');
    expect(tmpFiles()).toHaveLength(1);
    expect(finalFiles()).toHaveLength(0);
  });

  it('gives up on the final attempt with a safe message', async () => {
    mParse.mockRejectedValue(new Error('connect ECONNREFUSED http://127.0.0.1:8001 key=SECRET'));
    const job = await makeJob();
    await expect(processIngestItem(job, { final: true })).resolves.toBeUndefined();
    const item = await BatchItem.findById(job.itemId);
    expect(item?.status).toBe('failed');
    expect(item?.error).not.toContain('127.0.0.1');
    expect(item?.error).not.toContain('SECRET');
    expect(tmpFiles()).toHaveLength(0);
  });

  it('removes the stored file again when saving the resume fails', async () => {
    const spy = vi.spyOn(Resume, 'create').mockRejectedValueOnce(new Error('db down') as never);
    const job = await makeJob();
    await expect(processIngestItem(job, { final: false })).rejects.toThrow('db down');
    spy.mockRestore();
    expect(finalFiles()).toHaveLength(0);
    expect(tmpFiles()).toHaveLength(1); // still there for the retry
    expect((await BatchItem.findById(job.itemId))?.status).toBe('queued');
  });

  it('is idempotent: a finished item is skipped and creates no second resume', async () => {
    const job = await makeJob();
    await processIngestItem(job, { final: false });
    fs.writeFileSync(job.tmpPath, TEXT); // a duplicate job arrives with its file again
    await processIngestItem(job, { final: false });
    expect(await Resume.countDocuments()).toBe(1);
    expect(mParse).toHaveBeenCalledTimes(1);
    expect(tmpFiles()).toHaveLength(0);
  });

  it('cleans up when the batch item no longer exists', async () => {
    const job = await makeJob();
    await BatchItem.deleteMany({});
    await processIngestItem(job, { final: false });
    expect(tmpFiles()).toHaveLength(0);
    expect(mParse).not.toHaveBeenCalled();
  });

  it('fails with a clear message when the temp file has disappeared', async () => {
    const job = await makeJob();
    fs.unlinkSync(job.tmpPath);
    await processIngestItem(job, { final: false });
    const item = await BatchItem.findById(job.itemId);
    expect(item?.status).toBe('failed');
    expect(item?.error).toMatch(/no longer available/);
  });
});
