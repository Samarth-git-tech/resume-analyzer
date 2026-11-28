import { Request, Response, NextFunction } from 'express';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Resume } from '../models/Resume';
import { Analysis } from '../models/Analysis';
import { env } from '../config/env';
import { detectFileType, extensionMatchesType, sanitizeFilename } from '../config/multer';
import { parseResume, analyzeResume, classifyResume, ClassifyResult } from '../services/nlpClient';
import { findRole } from '../data/roleCatalog';
import { HttpError } from '../utils/httpError';

const uploadDir = (): string => path.resolve(env.UPLOAD_DIR);

/** Malformed ids and other people's resources are both a plain 404. */
export const loadOwnedResume = async (req: Request, withText = false) => {
  const id = req.params.id;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Resume not found');
  const q = Resume.findOne({ _id: id, owner: req.user!.id });
  if (withText) q.select('+rawText');
  const resume = await q;
  if (!resume) throw new HttpError(404, 'Resume not found');
  return resume;
};

export const uploadResume = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  let storedPath: string | null = null;
  try {
    const file = req.file;
    if (!file) throw new HttpError(400, 'No file uploaded. Send a single file in the "file" field.', 'NO_FILE');

    const type = detectFileType(file.buffer);
    if (!type || !extensionMatchesType(file.originalname, type)) {
      throw new HttpError(415, 'File content does not match its extension.', 'INVALID_FILE_TYPE');
    }

    const originalName = sanitizeFilename(file.originalname);

    // 1) NLP first: nothing is written to disk if the file is rejected.
    const parsed = await parseResume(file.buffer, originalName);

    // 1b) Domain classification. A classifier outage must never block the upload itself:
    //     the resume is saved without a domain and can be classified later.
    let classification: ClassifyResult | null = null;
    try {
      classification = await classifyResume(parsed.cleanedText, parsed.detectedSkills);
    } catch (err) {
      console.warn('[classify] skipped:', err instanceof Error ? err.message : err);
    }

    // 2) Disk write with a server-generated name and a validated extension.
    const storedName = `${crypto.randomUUID()}.${type}`;
    await fs.mkdir(uploadDir(), { recursive: true });
    storedPath = path.join(uploadDir(), storedName);
    await fs.writeFile(storedPath, file.buffer, { flag: 'wx' });

    // 3) DB record; on failure the file is removed again (catch below).
    const resume = await Resume.create({
      owner: req.user!.id,
      originalName,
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
      status: classification?.needsReview ? 'needs_review' : 'ready',
      consent: { shareWithCompanies: false },
    });

    res.status(201).json({ resume });
  } catch (err) {
    if (storedPath) await fs.unlink(storedPath).catch(() => undefined);
    next(err);
  }
};

export const listResumes = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const resumes = await Resume.find({ owner: req.user!.id }).sort({ createdAt: -1 });
    res.json({ resumes });
  } catch (err) {
    next(err);
  }
};

export const getResume = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    res.json({ resume: await loadOwnedResume(req) });
  } catch (err) {
    next(err);
  }
};

const consentSchema = z.object({ shareWithCompanies: z.boolean() });

export const updateConsent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { shareWithCompanies } = consentSchema.parse(req.body);
    const resume = await loadOwnedResume(req);
    resume.consent = { shareWithCompanies, grantedAt: shareWithCompanies ? new Date() : undefined };
    await resume.save();
    res.json({ resume });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new HttpError(400, 'shareWithCompanies must be true or false'));
      return;
    }
    next(err);
  }
};

export const deleteResume = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const resume = await loadOwnedResume(req);
    await fs.unlink(path.join(uploadDir(), resume.storedName)).catch(() => undefined);
    await Analysis.deleteMany({ resume: resume._id, owner: req.user!.id });
    await resume.deleteOne();
    res.json({ message: 'Resume and its analyses were deleted.' });
  } catch (err) {
    next(err);
  }
};

const analyzeSchema = z.object({ roleId: z.string().min(1) });

export const analyzeResumeForRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsedBody = analyzeSchema.safeParse(req.body);
    if (!parsedBody.success) throw new HttpError(400, 'roleId is required');
    const role = findRole(parsedBody.data.roleId);
    if (!role) throw new HttpError(400, 'Unknown role');

    const resume = await loadOwnedResume(req, true);
    if (!resume.rawText) throw new HttpError(422, 'This resume has no stored text to analyze.');

    const result = await analyzeResume(resume.rawText, role.skills);

    const analysis = await Analysis.create({
      resume: resume._id,
      owner: req.user!.id,
      roleId: role.id,
      targetRole: role.name,
      coveragePercent: result.coveragePercent,
      matchedSkills: result.matchedSkills,
      missingSkills: result.missingSkills,
      completenessScore: result.completenessScore,
      suggestions: result.suggestions,
    });
    res.status(201).json({ analysis });
  } catch (err) {
    next(err);
  }
};
