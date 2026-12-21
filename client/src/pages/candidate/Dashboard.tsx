import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileUp, Award, Clock, ShieldCheck, Inbox } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { api, Analysis, ResumeSummary } from '@/lib/api';

export const CandidateDashboard: React.FC = () => {
  const { user } = useAuth();
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.analyses(), api.resumes(), api.requests().catch(() => [])])
      .then(([a, r, reqs]) => {
        setAnalyses(a);
        setResumes(r);
        setPendingRequests(reqs.filter((x) => x.status === 'pending').length);
      })
      .catch(() => setError('Could not load your history.'))
      .finally(() => setLoading(false));
  }, []);

  const latest = analyses[0];
  const sharing = resumes.filter((r) => r.consent.shareWithCompanies).length;

  const toggle = async (r: ResumeSummary) => {
    try {
      const updated = await api.setConsent(r._id, !r.consent.shareWithCompanies);
      setResumes((list) => list.map((x) => (x._id === r._id ? { ...x, consent: updated.consent } : x)));
    } catch {
      setError('Could not update sharing.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome, {user?.name}</h1>
          <p className="text-muted-foreground">Review your resume analyses and manage profile sharing.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/candidate/requests">
              <Inbox className="mr-2 h-4 w-4" />
              Requests
              {pendingRequests > 0 && <Badge className="ml-2">{pendingRequests}</Badge>}
            </Link>
          </Button>
          <Button asChild><Link to="/candidate/analyses/new"><FileUp className="mr-2 h-4 w-4" />New analysis</Link></Button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Latest coverage</CardTitle><Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{latest ? `${Math.round(latest.coveragePercent)}%` : '-'}</div>
            <p className="mt-1 text-xs text-muted-foreground">{latest ? latest.targetRole : 'Run your first analysis'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sharing with companies</CardTitle><ShieldCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{sharing > 0 ? `On for ${sharing} resume${sharing > 1 ? 's' : ''}` : 'Off'}</div>
            <p className="mt-1 text-xs text-muted-foreground">Off by default. You control it per resume below or on each report.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Analyses</CardTitle><Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyses.length}</div>
            <p className="mt-1 text-xs text-muted-foreground">{resumes.length} resume{resumes.length === 1 ? '' : 's'} uploaded</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your resumes</CardTitle>
          <CardDescription>Uploaded and claimed resumes. Sharing with companies is off until you turn it on.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : resumes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No resumes yet.</p>
          ) : (
            <ul className="divide-y">
              {resumes.map((r) => (
                <li key={r._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.originalName}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.primaryDomain ?? 'Domain unknown'} · {r.skills.length} skills · sharing {r.consent.shareWithCompanies ? 'ON' : 'OFF'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => toggle(r)}>
                      {r.consent.shareWithCompanies ? 'Stop sharing' : 'Share with companies'}
                    </Button>
                    <Button size="sm" asChild><Link to="/candidate/analyses/new">Analyze</Link></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>History</CardTitle><CardDescription>Your most recent reports.</CardDescription></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">Loading...</p>
            : analyses.length === 0 ? (
              <div className="py-6 text-center">
                <p className="mb-3 text-sm text-muted-foreground">No analyses yet.</p>
                <Button asChild variant="outline"><Link to="/candidate/analyses/new">Analyze your first resume</Link></Button>
              </div>
            ) : (
              <ul className="divide-y">
                {analyses.map((a) => (
                  <li key={a._id}>
                    <Link to={`/candidate/analyses/${a._id}`} className="flex items-center justify-between gap-4 py-3 hover:bg-accent/50 -mx-2 px-2 rounded-md">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{a.targetRole}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {typeof a.resume === 'object' ? a.resume.originalName : 'Resume'} · {new Date(a.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold">{Math.round(a.coveragePercent)}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
        </CardContent>
      </Card>
    </div>
  );
};
export default CandidateDashboard;