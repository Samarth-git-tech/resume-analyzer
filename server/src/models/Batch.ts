import mongoose, { Document, Schema } from 'mongoose';

/** One bulk upload by an admin. Per-file progress lives in BatchItem. */
export interface IBatch extends Document {
  createdBy: mongoose.Types.ObjectId;
  total: number;
  createdAt: Date;
}

const BatchSchema = new Schema<IBatch>(
  {
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    total: { type: Number, required: true, min: 1 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Batch = mongoose.model<IBatch>('Batch', BatchSchema);

export type BatchItemStatus = 'queued' | 'processing' | 'done' | 'failed';

export interface IBatchItem extends Document {
  batch: mongoose.Types.ObjectId;
  originalName: string;
  status: BatchItemStatus;
  error?: string;
  resume?: mongoose.Types.ObjectId;
  createdAt: Date;
}

/**
 * Separate collection (not an embedded array) so four workers can update different files of the
 * same batch at the same time without overwriting each other.
 */
const BatchItemSchema = new Schema<IBatchItem>(
  {
    batch: { type: Schema.Types.ObjectId, ref: 'Batch', required: true, index: true },
    originalName: { type: String, required: true, maxlength: 120 },
    status: { type: String, enum: ['queued', 'processing', 'done', 'failed'], default: 'queued', index: true },
    error: { type: String, maxlength: 300 },
    resume: { type: Schema.Types.ObjectId, ref: 'Resume' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const BatchItem = mongoose.model<IBatchItem>('BatchItem', BatchItemSchema);
