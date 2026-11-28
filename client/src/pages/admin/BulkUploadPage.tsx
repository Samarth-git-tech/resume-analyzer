import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, X } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { adminApi, ApiError, ACCEPTED_EXT, MAX_UPLOAD_BYTES, MAX_BATCH_FILES } from '@/lib/api';

export const BulkUploadPage: React.FC = () => {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const add = (list: FileList | File[]) => {
    const next = [...files];
    const skip: string[] = [];
    const seen = new Set(next.map((f) => `${f.name}:${f.size}`));
    for (const f of Array.from(list)) {
      const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
      if (!ACCEPTED_EXT.includes(ext)) skip.push(`${f.name} (unsupported type)`);
      else if (f.size > MAX_UPLOAD_BYTES) skip.push(`${f.name} (over 5 MB)`);
      else if (seen.has(`${f.name}:${f.size}`)) skip.push(`${f.name} (already added)`);
      else if (next.length >= MAX_BATCH_FILES) skip.push(`${f.name} (batch is full: ${MAX_BATCH_FILES} files max)`);
      else { next.push(f); seen.add(`${f.name}:${f.size}`); }
    }
    setFiles(next);
    setSkipped(skip);
    setError('');
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const batch = await adminApi.bulkUpload(files);
      navigate(`/admin/batches/${batch.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Upload failed. Check your connection and try again.');
      setBusy(false);
    }
  };

  const totalMb = files.reduce((s, f) => s + f.size, 0) / (1024 * 1024);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Bulk upload</h1>
        <p className="text-muted-foreground">
          Add up to {MAX_BATCH_FILES} resumes (PDF, DOCX or TXT, 5 MB each). They are read, sorted by domain and
          stored in the background; low-confidence ones go to the review queue.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>1. Choose files</CardTitle>
          <CardDescription>Only upload resumes you are allowed to process. Nothing is shared with companies automatically.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            role="button" tabIndex={0} aria-label="Choose resume files"
            onDragOver={(e) => { e.preventDefault(); if (!busy) setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) add(e.dataTransfer.files); }}
            onClick={() => !busy && input.current?.click()}
            onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); input.current?.click(); } }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors ${over ? 'border-primary bg-primary/5' : 'border-input hover:bg-accent/50'} ${busy ? 'opacity-50' : ''}`}
          >
            <input
              ref={input} type="file" multiple accept=".pdf,.docx,.txt" className="hidden"
              onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ''; }}
            />
            <UploadCloud className="mb-2 h-8 w-8 text-muted-foreground" />
            <p className="font-medium">Drag and drop resumes here, or click to browse</p>
            <p className="text-sm text-muted-foreground">You can add more files in several rounds</p>
          </div>

          {skipped.length > 0 && (
            <div role="status" className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              <p className="mb-1 font-medium">{skipped.length} file{skipped.length > 1 ? 's' : ''} not added:</p>
              <ul className="list-disc pl-5 text-muted-foreground">
                {skipped.slice(0, 8).map((s) => <li key={s}>{s}</li>)}
                {skipped.length > 8 && <li>and {skipped.length - 8} more</li>}
              </ul>
            </div>
          )}

          {files.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium">{files.length} file{files.length > 1 ? 's' : ''} ready ({totalMb.toFixed(1)} MB)</span>
                <Button variant="ghost" size="sm" onClick={() => { setFiles([]); setSkipped([]); }} disabled={busy}>Clear all</Button>
              </div>
              <ul className="max-h-64 divide-y overflow-y-auto rounded-md border">
                {files.map((f, i) => (
                  <li key={`${f.name}:${f.size}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span className="truncate">{f.name}</span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                      {(f.size / 1024).toFixed(0)} KB
                      <button
                        type="button" aria-label={`Remove ${f.name}`} disabled={busy}
                        onClick={() => setFiles(files.filter((_, j) => j !== i))}
                        className="rounded p-1 hover:bg-accent"
                      ><X className="h-3.5 w-3.5" /></button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <Button size="lg" className="w-full" disabled={files.length === 0 || busy} onClick={submit}>
        {busy ? 'Uploading...' : `Upload ${files.length || ''} file${files.length === 1 ? '' : 's'}`}
      </Button>
    </div>
  );
};
export default BulkUploadPage;
