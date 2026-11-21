import mongoose, { Document, Schema } from 'mongoose';

export interface IResume extends Document {
  owner: mongoose.Types.ObjectId;
  originalName: string;
  storedName: string;
  rawText?: string;
  skills: string[];
  sections?: Record<string, boolean>;
  completeness: number;
  status: 'ready';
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
    status: { type: String, enum: ['ready'], default: 'ready' },
    consent: {
      shareWithCompanies: { type: Boolean, default: false },
      grantedAt: { type: Date },
    },
  },
  { timestamps: true }
);

export const Resume = mongoose.model<IResume>('Resume', ResumeSchema);

