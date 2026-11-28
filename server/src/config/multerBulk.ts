import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import { MAX_SIZE_BYTES } from './multer';
import { incomingDir } from '../services/ingestProcessor';

export const MAX_BATCH_FILES = 300;

/**
 * Bulk uploads go to disk, not memory: 300 files of 5 MB would be 1.5 GB of RAM.
 * Files get a random name without extension; the worker validates the real type later.
 * Extension filtering happens in the controller so one bad file does not reject the whole batch.
 */
export const bulkUpload = multer({
  storage: multer.diskStorage({
    destination(_req, _file, cb) {
      try {
        fs.mkdirSync(incomingDir(), { recursive: true });
        cb(null, incomingDir());
      } catch (err) {
        cb(err as Error, incomingDir());
      }
    },
    filename(_req, _file, cb) {
      cb(null, crypto.randomUUID());
    },
  }),
  limits: { fileSize: MAX_SIZE_BYTES, files: MAX_BATCH_FILES },
});
