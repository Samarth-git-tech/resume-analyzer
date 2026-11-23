import multer from 'multer';
import { Request } from 'express';
import { HttpError } from '../utils/httpError';

export const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export type DetectedType = 'pdf' | 'docx' | 'txt';

/** Detect file type from magic bytes (never trust the extension alone). */
export function detectFileType(buffer: Buffer): DetectedType | null {
  if (buffer.length < 4) return null;
  if (buffer.subarray(0, 4).toString('latin1') === '%PDF') return 'pdf';
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) return 'docx';

  const sample = buffer.subarray(0, Math.min(1024, buffer.length));
  if (sample.includes(0x00)) return null;
  for (const b of sample) {
    if (b < 0x09 || (b > 0x0d && b < 0x20)) return null; // control chars: binary garbage
  }
  return 'txt';
}

function fileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'txt']);

/** Files stay in memory; nothing touches disk until the NLP service accepts the file. */
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_BYTES, files: 1 },
  fileFilter(_req: Request, file, cb) {
    if (!ALLOWED_EXTENSIONS.has(fileExtension(file.originalname))) {
      cb(new HttpError(415, 'Only PDF, DOCX and TXT files are allowed', 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

/** Strip path separators and control characters, limit to 120 chars. */
export function sanitizeFilename(name: string): string {
  // eslint-disable-next-line no-control-regex
  return name.replace(/[/\\]/g, '_').replace(/[\x00-\x1f]/g, '').slice(0, 120) || 'resume';
}

/** True when the extension the user claimed matches what the bytes really are. */
export function extensionMatchesType(filename: string, type: DetectedType): boolean {
  return fileExtension(filename) === type;
}
