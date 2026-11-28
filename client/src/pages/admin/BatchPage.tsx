import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi, ApiError, BatchItemInfo, BatchSummary, ItemStatus } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const POLL_MS = 2000;
const MAX_POLL_ERRORS = 5;

const LABEL: Record<ItemStatus, string> = { queued: 'Waiting', processing: 'Processing', done: 'Done', failed: 'Failed' };

export const BatchPage: React.FC = () => {
  const { id = '' } = useParams();
  const [batch, setBatch] = useState<BatchSummary | null>(null);
  const [items, setItems] = useState<BatchItemInfo[]>([]);
  const [error, setError] = useState('');
  const [paused, setPaused] = useState(false);
  const errors = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      try {
        const r = await adminApi.batch(id);
        if (cancelled) return;
        errors.current = 0;
        setError('');
        setPaused(false);
        setBatch(r.batch);
        setItems(r.items);
        if (r.batch.status === 'processing') timer = setTimeout(tick, POLL_MS);
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) { setError('Batch not found.'); return; }
        errors.current += 1;
        if (errors.current >= MAX_POLL_ERRORS) {
          setPaused(true);
          setError('Lost contact with the server. Progress is still being processed; refresh the page to check again.');
          return;
        }
        timer = setTimeout(tick, POLL_MS * 2);
      }
    };

    void tick();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [id]);

  const finished = batch ? batch.counts.done + batch.counts.failed : 0;
  const pct = batch && batch.total > 0 ? Math.round((finished / batch.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Batch progress</h1>
          <p className="text-muted-foreground">
            {batch ? `Started ${new Date(batch.createdAt).toLocaleString()}` : 'Loading...'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><Link to="/admin/bulk-upload">Upload more</Link></Button>
          {batch && batch.needsReview > 0 && (
            <Button asChild><Link to="/admin/review">Review {batch.needsReview} resume{batch.needsReview > 1 ? 's' : ''}</Link></Button>
          )}
        </div>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      {batch && (
        <Card>
          <CardHeader>
            <CardTitle>{batch.status === 'completed' ? 'Finished' : paused ? 'Paused' : 'Processing...'}</CardTitle>
            <CardDescription>{finished} of {batch.total} files finished</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              className="h-3 w-full overflow-hidden rounded-full bg-secondary"
              role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Batch progress"
            >
              <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <Badge variant="outline">{batch.counts.queued} waiting</Badge>
              <Badge variant="outline">{batch.counts.processing} processing</Badge>
              <Badge variant="secondary">{batch.counts.done} done</Badge>
              {batch.counts.failed > 0 && <Badge variant="destructive">{batch.counts.failed} failed</Badge>}
              {batch.needsReview > 0 && <Badge variant="outline">{batch.needsReview} need review</Badge>}
            </div>
          </CardContent>
        </Card>
      )}

      {items.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Files</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y">
              {items.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span className="min-w-0 truncate font-medium">{i.originalName}</span>
                  <span className="flex flex-wrap items-center gap-2">
                    {i.status === 'done' && i.primaryDomain && (
                      <Badge variant={i.needsReview ? 'outline' : 'default'}>
                        {i.primaryDomain}{typeof i.primaryConfidence === 'number' ? ` ${Math.round(i.primaryConfidence * 100)}%` : ''}
                      </Badge>
                    )}
                    {i.status === 'done' && i.needsReview && <span className="text-xs text-muted-foreground">needs review</span>}
                    {i.status === 'failed' && <span className="max-w-xs text-xs text-destructive">{i.error}</span>}
                    <Badge variant={i.status === 'failed' ? 'destructive' : i.status === 'done' ? 'secondary' : 'outline'}>
                      {LABEL[i.status]}
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
export default BatchPage;
