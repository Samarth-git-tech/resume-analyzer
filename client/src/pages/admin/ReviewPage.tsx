import React, { useCallback, useEffect, useState } from 'react';
import { adminApi, AdminResume } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ResumeDomainRow } from '@/components/admin/ResumeDomainRow';

const PAGE_SIZE = 20;

export const ReviewPage: React.FC = () => {
  const [resumes, setResumes] = useState<AdminResume[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (p: number) => {
    setLoading(true);
    setError('');
    try {
      const r = await adminApi.review(p, PAGE_SIZE);
      // The last item of a page may have been confirmed: fall back one page instead of showing nothing.
      if (r.resumes.length === 0 && p > 1) { setPage(p - 1); return; }
      setResumes(r.resumes);
      setTotal(r.total);
    } catch {
      setError('Could not load the review queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(page); }, [load, page]);

  const onSaved = (updated: AdminResume) => {
    setResumes((list) => list.filter((r) => r._id !== updated._id));
    setTotal((t) => Math.max(0, t - 1));
  };

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Review queue</h1>
        <p className="text-muted-foreground">
          Resumes the classifier was not sure about. Pick the right domain and confirm; the resume then leaves this list.
        </p>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <Card>
        <CardHeader>
          <CardTitle>{total} waiting</CardTitle>
          <CardDescription>Decision support only: nothing is rejected automatically.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">Loading...</p>
            : resumes.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nothing to review. 🎉</p>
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
export default ReviewPage;
