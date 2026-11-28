import mongoose, { Document, Schema } from 'mongoose';

export type ResumeSource = 'candidate' | 'admin';

export interface IResume extends Document {
  /** Candidate who owns the resume. Absent for admin bulk uploads until a candidate claims it. */
  owner?: mongoose.Types.ObjectId;
  source: ResumeSource;
  /** Admin who ingested the resume (bulk uploads only). */
  uploadedBy?: mongoose.Types.ObjectId;
  batch?: mongoose.Types.ObjectId;
  originalName: string;
  storedName: string;
  rawText?: string;
  skills: string[];
  sections?: Record<string, boolean>;
  completeness: number;
  domains: { name: string; confidence: number }[];
  primaryDomain?: string;
  primaryConfidence?: number;
  /** 'nlp' = chosen by the classifier, 'admin' = corrected by a reviewer. */
  domainSource: 'nlp' | 'admin';
  domainReviewedBy?: mongoose.Types.ObjectId;
  domainReviewedAt?: Date;
  status: 'ready' | 'needs_review';
  /** SHA-256 of the invite token; the token itself is shown once and never stored. */
  inviteTokenHash?: string;
  inviteExpiresAt?: Date;
  consent: {
    shareWithCompanies: boolean;
    grantedAt?: Date;
  };
  createdAt: Date;
}

const ResumeSchema = new Schema<IResume>(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
      required: function (this: IResume) {
        return this.source === 'candidate';
      },
    },
    source: { type: String, enum: ['candidate', 'admin'], default: 'candidate', index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    batch: { type: Schema.Types.ObjectId, ref: 'Batch', index: true },
    originalName: { type: String, required: true, maxlength: 120 },
    storedName: { type: String, required: true },
    rawText: { type: String, select: false },
    skills: [{ type: String }],
    sections: { type: Schema.Types.Mixed, select: false },
    completeness: { type: Number, required: true, min: 0, max: 100 },
    domains: [{ _id: false, name: { type: String, required: true }, confidence: { type: Number, required: true } }],
    primaryDomain: { type: String, index: true },
    primaryConfidence: { type: Number, min: 0, max: 1 },
    domainSource: { type: String, enum: ['nlp', 'admin'], default: 'nlp' },
    domainReviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    domainReviewedAt: { type: Date },
    status: { type: String, enum: ['ready', 'needs_review'], default: 'ready', index: true },
    inviteTokenHash: { type: String, select: false, index: true, sparse: true },
    inviteExpiresAt: { type: Date, select: false },
    consent: {
      shareWithCompanies: { type: Boolean, default: false },
      grantedAt: { type: Date },
    },
  },
  {
    timestamps: true,
    toJSON: {
      // Defence in depth: raw text, sections, the on-disk name and invite data never leave the API.
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.rawText;
        delete ret.sections;
        delete ret.storedName;
        delete ret.inviteTokenHash;
        delete ret.inviteExpiresAt;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Resume = mongoose.model<IResume>('Resume', ResumeSchema);
