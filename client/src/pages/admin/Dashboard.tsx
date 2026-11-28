import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UploadCloud, AlertTriangle, Layers, Users, ListChecks } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { adminApi, AdminStats, BatchSummary } from '@/lib/api';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([adminApi.stats(), adminApi.batches()])
      .then(([s, b]) => { setStats(s); setBatches(b); })
      .catch(() => setError('Could not load statistics.'));
  }, []);

  const maxDomain = Math.max(1, ...(stats?.domains.map((d) => d.count) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Administration</h1>
          <p className="text-muted-foreground">Logged in as {user?.email}. Ingest resumes in bulk, review classifications and watch the queue.</p>
        </div>
        <Button asChild><Link to="/admin/bulk-upload"><UploadCloud className="mr-2 h-4 w-4" />Bulk upload</Link></Button>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <div className="grid gap-6 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Resumes</CardTitle><Layers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.resumes.total ?? '-'}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats ? `${stats.resumes.adminUploads} bulk, ${stats.resumes.candidateUploads} from candidates` : 'Loading...'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Needs review</CardTitle><AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.resumes.needsReview ?? '-'}</div>
            <Link to="/admin/review" className="mt-1 block text-xs text-primary hover:underline">Open review queue</Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In the queue</CardTitle><ListChecks className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.batches.filesInProgress ?? '-'}</div>
            <p className="mt-1 text-xs text-muted-foreground">{stats ? `${stats.batches.total} batch${stats.batches.total === 1 ? '' : 'es'} so far` : 'Files waiting or processing'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Users</CardTitle><Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats ? stats.users.candidates + stats.users.companies + stats.users.admins : '-'}</div>
            <p className="mt-1 text-xs text-muted-foreground">{stats ? `${stats.users.candidates} candidates, ${stats.users.companies} companies` : ''}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Resumes by domain</CardTitle>
            <CardDescription>
              Average completeness {stats ? `${stats.resumes.averageCompleteness}%` : '-'}.{' '}
              <Link to="/admin/resumes" className="text-primary hover:underline">Browse all</Link>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!stats ? <p className="text-sm text-muted-foreground">Loading...</p>
              : stats.domains.length === 0 ? <p className="text-sm text-muted-foreground">No resumes yet. Start with a bulk upload.</p>
              : (
                <ul className="space-y-2">
                  {stats.domains.map((d) => (
                    <li key={d.name} className="text-sm">
                      <div className="mb-1 flex justify-between"><span>{d.name}</span><span className="text-muted-foreground">{d.count}</span></div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div className="h-full bg-primary" style={{ width: `${(d.count / maxDomain) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent batches</CardTitle><CardDescription>Click one to see per-file progress.</CardDescription></CardHeader>
          <CardContent>
            {batches.length === 0 ? <p className="text-sm text-muted-foreground">No bulk uploads yet.</p> : (
              <ul className="divide-y">
                {batches.slice(0, 8).map((b) => (
                  <li key={b.id}>
                    <Link to={`/admin/batches/${b.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 text-sm hover:bg-accent/50">
                      <span>{new Date(b.createdAt).toLocaleString()} · {b.total} file{b.total === 1 ? '' : 's'}</span>
                      <span className="flex items-center gap-1.5">
                        {b.counts.failed > 0 && <Badge variant="destructive">{b.counts.failed} failed</Badge>}
                        <Badge variant={b.status === 'completed' ? 'secondary' : 'outline'}>{b.status === 'completed' ? 'Finished' : 'Processing'}</Badge>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
export default AdminDashboard;
