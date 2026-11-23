import React, { useRef, useState } from 'react';
import { UploadCloud, FileText } from 'lucide-react';
import { ACCEPTED_EXT, MAX_UPLOAD_BYTES } from '@/lib/api';

interface Props { file: File | null; onFile: (f: File | null) => void; onError: (msg: string) => void; disabled?: boolean }

export const Dropzone: React.FC<Props> = ({ file, onFile, onError, disabled }) => {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const accept = (f: File | undefined) => {
    if (!f) return;
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ACCEPTED_EXT.includes(ext)) return onError('Only PDF, DOCX and TXT files are supported.');
    if (f.size > MAX_UPLOAD_BYTES) return onError('File is larger than 5 MB.');
    onFile(f);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); if (!disabled) setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (!disabled) accept(e.dataTransfer.files[0]); }}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !disabled) { e.preventDefault(); input.current?.click(); } }}
      role="button"
      tabIndex={0}
      aria-label="Upload resume"
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors ${over ? 'border-primary bg-primary/5' : 'border-input hover:bg-accent/50'} ${disabled ? 'opacity-50' : ''}`}
    >
      <input ref={input} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={(e) => { accept(e.target.files?.[0]); e.target.value = ''; }} />
      {file ? (
        <>
          <FileText className="mb-2 h-8 w-8 text-primary" />
          <p className="font-medium">{file.name}</p>
          <p className="text-sm text-muted-foreground">{(file.size / 1024).toFixed(0)} KB. Click to choose a different file.</p>
        </>
      ) : (
        <>
          <UploadCloud className="mb-2 h-8 w-8 text-muted-foreground" />
          <p className="font-medium">Drag and drop your resume here, or click to browse</p>
          <p className="text-sm text-muted-foreground">PDF, DOCX or TXT, up to 5 MB</p>
        </>
      )}
    </div>
  );
};
