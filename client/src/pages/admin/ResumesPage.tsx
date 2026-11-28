import React, { useCallback, useEffect, useState } from 'react';
import { adminApi, AdminResume, DOMAINS } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ResumeDomainRow } from '@/components/admin/ResumeDomainRow';

const PAGE_SIZE = 20;
const selectCls = 'h-9 rounded-md border border-input bg-background px-2 text-sm';

export const ResumesPage: React.FC = () => {
  const [resumes, setResumes] = useState<AdminResume[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [domain, setDomain] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await adminApi.resumes({ page, limit: PAGE_SIZE, domain, status, source });
      setResumes(r.resumes);
      setTotal(r.total);
    } catch {
      setError('Could not load resumes.');
    } finally {
      setLoading(false);
    }
  }, [page, domain, status, source]);

  useEffect(() => { void load(); }, [load]);

  const filter = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { set(e.target.value); setPage(1); };
  const onSaved = (updated: AdminResume) => setResumes((list) => list.map((r) => (r._id === updated._id ? { ...r, ...updated } : r)));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">All resumes</h1>
        <p className="text-muted-foreground">Browse by domain and correct a domain if the classifier got it wrong.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <select aria-label="Filter by domain" value={domain} onChange={filter(setDomain)} className={selectCls}>
          <option value="">All domains</option>
          {DOMAINS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select aria-label="Filter by status" value={status} onChange={filter(setStatus)} className={selectCls}>
          <option value="">Any status</option>
          <option value="ready">Ready</option>
          <option value="needs_review">Needs review</option>
        </select>
        <select aria-label="Filter by source" value={source} onChange={filter(setSource)} className={selectCls}>
          <option value="">Any source</option>
          <option value="admin">Bulk upload</option>
          <option value="candidate">Candidate upload</option>
        </select>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <Card>
        <CardHeader>
          <CardTitle>{total} resume{total === 1 ? '' : 's'}</CardTitle>
          <CardDescription>Candidate names and contact details are never shown here.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">Loading...</p>
            : resumes.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No resumes match these filters.</p>
            : <ul className="divide-y">{resumes.map((r) => <ResumeDomainRow key={r._id} resume={r} onSaved={onSaved} />)}</ul>}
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
export default ResumesPage;
