import mongoose, { Document, Schema } from 'mongoose';
import { DOMAINS } from '../data/domains';

export interface IJobProfile extends Document {
  company: mongoose.Types.ObjectId;
  title: string;
  domain: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  description?: string;
  status: 'open' | 'closed';
  createdAt: Date;
  updatedAt: Date;
}

const JobProfileSchema = new Schema<IJobProfile>(
  {
    company: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    domain: { type: String, enum: DOMAINS, required: true },
    requiredSkills: { type: [String], validate: [(v: string[]) => v.length >= 1 && v.length <= 15, '1 to 15 required skills'] },
    niceToHaveSkills: { type: [String], default: [], validate: [(v: string[]) => v.length <= 15, 'at most 15 nice-to-have skills'] },
    description: { type: String, maxlength: 1000 },
    status: { type: String, enum: ['open', 'closed'], default: 'open', index: true },
  },
  { timestamps: true, versionKey: false }
);

export const JobProfile = mongoose.model<IJobProfile>('JobProfile', JobProfileSchema);
