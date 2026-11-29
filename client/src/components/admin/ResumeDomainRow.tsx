import React, { useState } from 'react';
import { Check, Link2, Copy } from 'lucide-react';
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
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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

  const createInvite = async () => {
    setInviteBusy(true);
    setError('');
    try {
      const { inviteToken } = await adminApi.createInvite(resume._id);
      setInviteUrl(`${window.location.origin}/claim?token=${inviteToken}`);
      setCopied(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not create invite link.');
    } finally {
      setInviteBusy(false);
    }
  };

  const copyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
  };

  const changed = domain !== resume.primaryDomain || resume.status === 'needs_review';
  const canInvite = resume.source === 'admin' && !resume.owner;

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
          {canInvite && (
            <Button size="sm" variant="outline" onClick={createInvite} disabled={inviteBusy}>
              <Link2 className="mr-1 h-4 w-4" />{inviteBusy ? 'Creating...' : 'Create invite link'}
            </Button>
          )}
        </div>
      </div>

      {inviteUrl && (
        <div className="rounded-md border bg-muted/50 p-3 space-y-1.5">
          <p className="text-xs font-medium">One-time claim link (shown once — copy it now):</p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              aria-label="Invite claim link"
              value={inviteUrl}
              className="flex-1 rounded border bg-background px-2 py-1 font-mono text-xs"
            />
            <Button size="sm" variant="secondary" onClick={copyInvite}>
              <Copy className="mr-1 h-3.5 w-3.5" />{copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      )}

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
