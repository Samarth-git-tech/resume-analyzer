import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dropzone } from '@/components/Dropzone';
import { api, ApiError, ResumeSummary, Role } from '@/lib/api';

export const NewAnalysisPage: React.FC = () => {
  const navigate = useNavigate();
  const [roles, setRoles] = useState<Role[]>([]);
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [roleId, setRoleId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [existingId, setExistingId] = useState('');
  const [busy, setBusy] = useState<'idle' | 'uploading' | 'analyzing'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    api.roles().then((r) => { setRoles(r); setRoleId(r[0]?.id ?? ''); }).catch((e) => setError(e.message));
    api.resumes().then(setResumes).catch(() => undefined);
  }, []);

  const role = roles?.find((r) => r.id === roleId);
  const canSubmit = busy === 'idle' && !!roleId && (!!file || !!existingId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      let resumeId = existingId;
      if (file) {
        setBusy('uploading');
        resumeId = (await api.uploadResume(file))._id;
      }
      setBusy('analyzing');
      const analysis = await api.analyze(resumeId, roleId);
      navigate(`/candidate/analyses/${analysis._id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      setBusy('idle');
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">New analysis</h1>
        <p className="text-muted-foreground">Upload a resume and pick the role you are aiming for.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>1. Resume</CardTitle>
          <CardDescription>Text-based PDF, DOCX or TXT. Scanned images are not supported.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Dropzone file={file} onFile={(f) => { setFile(f); if (f) setExistingId(''); setError(''); }} onError={setError} disabled={busy !== 'idle'} />
          {resumes.length > 0 && (
            <div>
              <label htmlFor="existing" className="mb-1 block text-sm font-medium">Or reuse an earlier upload</label>
              <select
                id="existing" value={existingId} disabled={busy !== 'idle'}
                onChange={(e) => { setExistingId(e.target.value); if (e.target.value) setFile(null); }}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select a resume...</option>
                {resumes.map((r) => (
                  <option key={r._id} value={r._id}>{r.originalName} ({new Date(r.createdAt).toLocaleDateString()})</option>
                ))}
              </select>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Target role</CardTitle>
          <CardDescription>Your resume is compared with the skills this role usually asks for.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <select
            aria-label="Target role" value={roleId} disabled={busy !== 'idle'} onChange={(e) => setRoleId(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          {role && <p className="text-sm text-muted-foreground">Skills checked: {role.skills.join(', ')}</p>}
        </CardContent>
      </Card>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <Button type="submit" size="lg" disabled={!canSubmit} className="w-full">
        {busy !== 'idle' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {busy === 'uploading' ? 'Reading your resume...' : busy === 'analyzing' ? 'Analyzing...' : 'Analyze resume'}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Decision-support only. Scores help you improve your resume and do not decide hiring outcomes.
      </p>
    </form>
  );
};
export default NewAnalysisPage;
