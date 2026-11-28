import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { adminApi, AdminResume, DOMAINS, ApiError } from '@/lib/api';

interface Props {
  resume: AdminResume;
  /** Called with the updated resume after the admin saved a new domain. */
  onSaved: (updated: AdminResume) => void;
}

/** One resume with its suggested domains and a control to set the right one. */
export const ResumeDomainRow: React.FC<Props> = ({ resume, onSaved }) => {
  const [domain, setDomain] = useState<string>(resume.primaryDomain ?? 'Other');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      onSaved(await adminApi.setDomain(resume._id, domain));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const changed = domain !== resume.primaryDomain || resume.status === 'needs_review';

  return (
    <li className="space-y-3 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{resume.originalName}</p>
          <p className="text-xs text-muted-foreground">
            {resume.source === 'admin' ? 'Bulk upload' : 'Candidate upload'} · {new Date(resume.createdAt).toLocaleDateString()} · completeness {Math.round(resume.completeness)}%
            {resume.domainSource === 'admin' && ' · domain set by admin'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label={`Domain for ${resume.originalName}`}
            value={domain}
            disabled={busy}
            onChange={(e) => setDomain(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            {DOMAINS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <Button size="sm" onClick={save} disabled={busy || !changed}>
            <Check className="mr-1 h-4 w-4" />{busy ? 'Saving...' : 'Confirm'}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground">Classifier:</span>
        {resume.domains && resume.domains.length > 0 ? (
          resume.domains.map((d) => (
            <Badge key={d.name} variant="outline">{d.name} {Math.round(d.confidence * 100)}%</Badge>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">no domain reached the confidence threshold</span>
        )}
      </div>

      {resume.skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {resume.skills.slice(0, 12).map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
          {resume.skills.length > 12 && <span className="text-xs text-muted-foreground">+{resume.skills.length - 12} more</span>}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </li>
  );
};
