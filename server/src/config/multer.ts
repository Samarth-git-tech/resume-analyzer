import multer from 'multer';
import { Request } from 'express';

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/** Detect file type from magic bytes */
export function detectFileType(buffer: Buffer): 'pdf' | 'docx' | 'txt' | null {
  if (buffer.length < 4) return null;

  // PDF: %PDF
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return 'pdf';
  }

  // DOCX: PK\x03\x04 (zip-based)
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return 'docx';
  }

  // TXT: attempt UTF-8 decode; if it succeeds and has printable content, treat as txt
  try {
    const sample = buffer.slice(0, Math.min(512, buffer.length)).toString('utf-8');
    if (/[\x00-\x08\x0e-\x1f]/.test(sample)) return null; // binary garbage
    return 'txt';
  } catch {
    return null;
  }
}

/** Extract the file extension (lowercase, no dot) from a filename */
function fileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

const ALLOWED_EXTENSIONS: Record<string, string> = {
  pdf: 'pdf',
  docx: 'docx',
  txt: 'txt',
};

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_BYTES },
  fileFilter(_req: Request, file, cb) {
    const ext = fileExtension(file.originalname);
    if (!ALLOWED_EXTENSIONS[ext]) {
      cb(new Error('INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

/** Sanitize original filename: strip path separators, limit to 120 chars */
export function sanitizeFilename(name: string): string {
  return name.replace(/[/\\]/g, '_').slice(0, 120);
}

