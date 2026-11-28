import mongoose, { Document, Schema } from 'mongoose';

export interface IResume extends Document {
  owner: mongoose.Types.ObjectId;
  originalName: string;
  storedName: string;
  rawText?: string;
  skills: string[];
  sections?: Record<string, boolean>;
  completeness: number;
  domains: { name: string; confidence: number }[];
  primaryDomain?: string;
  primaryConfidence?: number;
  status: 'ready' | 'needs_review';
  consent: {
    shareWithCompanies: boolean;
    grantedAt?: Date;
  };
  createdAt: Date;
}

const ResumeSchema = new Schema<IResume>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    originalName: { type: String, required: true, maxlength: 120 },
    storedName: { type: String, required: true },
    rawText: { type: String, select: false },
    skills: [{ type: String }],
    sections: { type: Schema.Types.Mixed, select: false },
    completeness: { type: Number, required: true, min: 0, max: 100 },
    domains: [{ _id: false, name: { type: String, required: true }, confidence: { type: Number, required: true } }],
    primaryDomain: { type: String },
    primaryConfidence: { type: Number, min: 0, max: 1 },
    status: { type: String, enum: ['ready', 'needs_review'], default: 'ready', index: true },
    consent: {
      shareWithCompanies: { type: Boolean, default: false },
      grantedAt: { type: Date },
    },
  },
  {
    timestamps: true,
    toJSON: {
      // Defence in depth: raw text, sections and the on-disk name never leave the API.
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.rawText;
        delete ret.sections;
        delete ret.storedName;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Resume = mongoose.model<IResume>('Resume', ResumeSchema);

