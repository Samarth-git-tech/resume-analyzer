import mongoose, { Document, Schema } from 'mongoose';

export const AUDIT_ACTIONS = [
  'auth.login',
  'resume.uploaded',
  'resume.deleted',
  'resume.claimed',
  'resume.domain_corrected',
  'resume.invite_created',
  'consent.granted',
  'consent.revoked',
  'batch.created',
  'job.created',
  'job.updated',
  'job.closed',
  'matches.viewed',
  'contact.requested',
  'contact.accepted',
  'contact.declined',
  'contact.cancelled',
  'contact.revealed',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export type AuditTargetType = 'resume' | 'job' | 'request' | 'batch' | 'user' | 'none';

export interface IAuditLog extends Document {
  actor?: mongoose.Types.ObjectId;
  actorRole: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId?: string;
  metadata: Record<string, string | number | boolean>;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String, required: true },
    action: { type: String, enum: AUDIT_ACTIONS, required: true, index: true },
    targetType: { type: String, enum: ['resume', 'job', 'request', 'batch', 'user', 'none'], default: 'none' },
    targetId: { type: String },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);
AuditLogSchema.index({ createdAt: -1 });

/* Append-only: every way of changing or removing an entry through Mongoose is refused. */
const refuse = () => {
  throw new Error('The audit log is append-only.');
};
AuditLogSchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndReplace', 'findOneAndDelete', 'replaceOne', 'deleteOne', 'deleteMany'],
  refuse
);
AuditLogSchema.pre('deleteOne', { document: true, query: false }, refuse);
AuditLogSchema.pre('save', function () {
  if (!this.isNew) refuse();
});

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
