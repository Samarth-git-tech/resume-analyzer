import mongoose, { Document, Schema } from 'mongoose';

export interface IAnalysis extends Document {
  resume: mongoose.Types.ObjectId;
  owner: mongoose.Types.ObjectId;
  roleId: string;
  targetRole: string;
  coveragePercent: number;
  matchedSkills: string[];
  missingSkills: string[];
  completenessScore: number;
  suggestions: string[];
  createdAt: Date;
}

const AnalysisSchema = new Schema<IAnalysis>(
  {
    resume: { type: Schema.Types.ObjectId, ref: 'Resume', required: true, index: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    roleId: { type: String, required: true },
    targetRole: { type: String, required: true },
    coveragePercent: { type: Number, required: true, min: 0, max: 100 },
    matchedSkills: [{ type: String }],
    missingSkills: [{ type: String }],
    completenessScore: { type: Number, required: true, min: 0, max: 100 },
    suggestions: [{ type: String }],
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Analysis = mongoose.model<IAnalysis>('Analysis', AnalysisSchema);

