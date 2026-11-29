import React, { useCallback, useEffect, useState } from 'react';
import { adminApi, AuditEntry } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const PAGE_SIZE = 25;
const selectCls = 'h-9 rounded-md border border-input bg-background px-2 text-sm';

const ACTION_LABELS: Record<string, string> = {
  'auth.login': 'User login',
  'resume.uploaded': 'Resume uploaded',
  'resume.deleted': 'Resume deleted',
  'resume.claimed': 'Resume claimed',
  'resume.domain_corrected': 'Domain corrected',
  'resume.invite_created': 'Invite created',
  'consent.granted': 'Consent granted',
  'consent.revoked': 'Consent revoked',
  'batch.created': 'Bulk batch created',
  'job.created': 'Job created',
  'job.updated': 'Job updated',
  'job.closed': 'Job closed',
  'matches.viewed': 'Matches viewed',
  'contact.requested': 'Contact requested',
  'contact.accepted': 'Contact accepted',
  'contact.declined': 'Contact declined',
  'contact.cancelled': 'Contact cancelled',
  'contact.revealed': 'Contact revealed',
};

export const AuditPage: React.FC = () => {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await adminApi.audit({ page, limit: PAGE_SIZE, action: action || undefined });
      setEntries(r.entries);
      setTotal(r.total);
      setPages(r.pages);
      if (r.actions.length > 0) setActions(r.actions);
    } catch {
      setError('Could not load audit log.');
    } finally {
      setLoading(false);
    }
  }, [page, action]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Audit log</h1>
        <p className="text-muted-foreground">
          Append-only record of sensitive actions. Personal names, emails, message text, and resume content are never stored here.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Filter by action"
          value={action}
          onChange={(e) => { setAction(e.target.value); setPage(1); }}
          className={selectCls}
        >
          <option value="">All actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>{ACTION_LABELS[a] ?? a}</option>
          ))}
        </select>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <Card>
        <CardHeader>
          <CardTitle>{total} entr{total === 1 ? 'y' : 'ies'}</CardTitle>
          <CardDescription>Newest first. Read-only.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No audit entries match this filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">When</th>
                    <th className="py-2 pr-4 font-medium">Action</th>
                    <th className="py-2 pr-4 font-medium">Actor role</th>
                    <th className="py-2 pr-4 font-medium">Target</th>
                    <th className="py-2 font-medium">Metadata</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {entries.map((e) => (
                    <tr key={e._id}>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-xs text-muted-foreground">
                        {new Date(e.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge variant="outline">{ACTION_LABELS[e.action] ?? e.action}</Badge>
                      </td>
                      <td className="py-2.5 pr-4">{e.actorRole}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-muted-foreground">
                        {e.targetType}{e.targetId ? `:${String(e.targetId).slice(-6)}` : ''}
                      </td>
                      <td className="py-2.5 font-mono text-xs text-muted-foreground">
                        {Object.keys(e.metadata ?? {}).length > 0 ? JSON.stringify(e.metadata) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-between">
          <Button variant="outline" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
          <Button variant="outline" disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
};
export default AuditPage;
