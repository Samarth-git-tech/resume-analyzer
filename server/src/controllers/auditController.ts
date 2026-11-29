import { Request, Response, NextFunction } from 'express';
import { AuditLog, AUDIT_ACTIONS } from '../models/AuditLog';
import { HttpError } from '../utils/httpError';

export const listAudit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? '50'), 10) || 50));
    const filter: Record<string, unknown> = {};
    if (req.query.action !== undefined) {
      const action = String(req.query.action);
      if (!(AUDIT_ACTIONS as readonly string[]).includes(action)) throw new HttpError(400, 'Unknown action');
      filter.action = action;
    }
    const [entries, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AuditLog.countDocuments(filter),
    ]);
    res.json({ entries, total, page, pages: Math.max(1, Math.ceil(total / limit)), actions: AUDIT_ACTIONS });
  } catch (err) {
    next(err);
  }
};
