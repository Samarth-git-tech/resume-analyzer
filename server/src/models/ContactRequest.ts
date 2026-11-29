import mongoose, { Document, Schema } from 'mongoose';

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export interface IContactRequest extends Document {
  job: mongoose.Types.ObjectId;
  company: mongoose.Types.ObjectId;
  resume: mongoose.Types.ObjectId;
  /** Owner of the resume. Contact details are read from this user only after acceptance; never copied here. */
  candidate: mongoose.Types.ObjectId;
  message: string;
  status: RequestStatus;
  respondedAt?: Date;
  createdAt: Date;
}

const ContactRequestSchema = new Schema<IContactRequest>(
  {
    job: { type: Schema.Types.ObjectId, ref: 'JobProfile', required: true },
    company: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resume: { type: Schema.Types.ObjectId, ref: 'Resume', required: true, index: true },
    candidate: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    message: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
    status: { type: String, enum: ['pending', 'accepted', 'declined', 'cancelled'], default: 'pending', index: true },
    respondedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);
// One request per job and candidate resume.
ContactRequestSchema.index({ job: 1, resume: 1 }, { unique: true });

export const ContactRequest = mongoose.model<IContactRequest>('ContactRequest', ContactRequestSchema);
