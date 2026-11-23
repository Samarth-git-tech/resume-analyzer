import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Analysis } from '../models/Analysis';
import { generateAnalysisPdf } from '../services/pdfService';
import { HttpError } from '../utils/httpError';

const loadOwnedAnalysis = async (req: Request) => {
  const id = req.params.id;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Analysis not found');
  const analysis = await Analysis.findOne({ _id: id, owner: req.user!.id });
  if (!analysis) throw new HttpError(404, 'Analysis not found');
  return analysis;
};

export const listAnalyses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const analyses = await Analysis.find({ owner: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('resume', 'originalName');
    res.json({ analyses });
  } catch (err) {
    next(err);
  }
};

export const getAnalysis = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    res.json({ analysis: await loadOwnedAnalysis(req) });
  } catch (err) {
    next(err);
  }
};

export const downloadAnalysisPdf = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const analysis = await loadOwnedAnalysis(req);
    const pdf = await generateAnalysisPdf(analysis, analysis.targetRole);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="resume-analysis-${analysis.id}.pdf"`);
    res.send(pdf);
  } catch (err) {
    next(err);
  }
};
