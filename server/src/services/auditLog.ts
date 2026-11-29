import mongoose from 'mongoose';
import { AuditLog, AuditAction, AuditTargetType } from '../models/AuditLog';

export interface AuditActor {
  id?: string | mongoose.Types.ObjectId;
  role?: string;
}

export interface AuditTarget {
  type: AuditTargetType;
  id?: string | mongoose.Types.ObjectId;
}

type Meta = Record<string, unknown>;

const MAX_VALUE_LENGTH = 60;

/**
 * Metadata may hold ids, counts, flags and short labels (statuses, domain names) only.
 * Anything that could be personal is dropped: objects, long text (messages, resume text)
 * and anything containing "@" (email addresses). This is a safety net; callers should not pass such values.
 */
export const sanitizeMetadata = (meta: Meta = {}): Record<string, string | number | boolean> => {
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (typeof value === 'number' || typeof value === 'boolean') clean[key] = value;
    else if (typeof value === 'string' && value.length <= MAX_VALUE_LENGTH && !value.includes('@')) clean[key] = value;
    else if (value instanceof mongoose.Types.ObjectId) clean[key] = value.toString();
  }
  return clean;
};

/**
 * Append one audit entry. Never throws: a logging problem must not break the user's request,
 * but it is reported on the server console (without the entry's content).
 */
export const audit = async (
  actor: AuditActor | undefined,
  action: AuditAction,
  target: AuditTarget = { type: 'none' },
  metadata: Meta = {}
): Promise<void> => {
  try {
    await AuditLog.create({
      actor: actor?.id ? new mongoose.Types.ObjectId(String(actor.id)) : undefined,
      actorRole: actor?.role ?? 'system',
      action,
      targetType: target.type,
      targetId: target.id ? String(target.id) : undefined,
      metadata: sanitizeMetadata(metadata),
    });
  } catch (err) {
    console.warn(`[audit] could not record "${action}":`, err instanceof Error ? err.message : 'unknown error');
  }
};
