import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Users, Pencil, XCircle } from 'lucide-react';
import { ApiError, companyApi, JobProfile } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const JobsPage: React.FC = () => {
  const [jobs, setJobs] = useState<JobProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [closingId, setClosingId] = useState<string | null>(null);

  useEffect(() => {
    companyApi.jobs()
      .then(setJobs)
      .catch(() => setError('Could not load job profiles.'))
      .finally(() => setLoading(false));
  }, []);

  const closeJob = async (id: string) => {
    if (!window.confirm('Close this job profile? Pending contact requests for it will be cancelled.')) return;
    setClosingId(id);
    setError('');
    try {
      const updated = await companyApi.closeJob(id);
      setJobs((list) => list.map((j) => (j._id === id ? updated : j)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not close job profile.');
    } finally {
      setClosingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Job Profiles</h1>
          <p className="text-muted-foreground">Create job profiles to view anonymized matching candidates.</p>
        </div>
        <Button asChild>
          <Link to="/company/jobs/new"><Plus className="mr-2 h-4 w-4" />Create Job Profile</Link>
        </Button>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading job profiles...</p>
      ) : jobs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-3">
            <p className="text-sm text-muted-foreground">You have not created any job profiles yet.</p>
            <Button asChild variant="outline"><Link to="/company/jobs/new">Create your first job profile</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {jobs.map((job) => (
            <Card key={job._id}>
              <CardHeader className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-xl">{job.title}</CardTitle>
                    <Badge variant="outline">{job.domain}</Badge>
                    <Badge variant={job.status === 'open' ? 'default' : 'secondary'}>{job.status}</Badge>
                  </div>
                  <CardDescription>Created {new Date(job.createdAt).toLocaleDateString()}</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  {job.status === 'open' && (
                    <>
                      <Button asChild size="sm">
                        <Link to={`/company/jobs/${job._id}/matches`}><Users className="mr-1.5 h-4 w-4" />Matches</Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/company/jobs/${job._id}/edit`}><Pencil className="mr-1.5 h-4 w-4" />Edit</Link>
                      </Button>
                      <Button size="sm" variant="ghost" className="text-destructive" disabled={closingId === job._id} onClick={() => closeJob(job._id)}>
                        <XCircle className="mr-1.5 h-4 w-4" />{closingId === job._id ? 'Closing...' : 'Close'}
                      </Button>
                    </>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {job.requiredSkills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
                  {job.niceToHaveSkills.map((s) => <Badge key={s} variant="outline">{s} (nice)</Badge>)}
                </div>
                {job.description && <p className="text-sm text-muted-foreground">{job.description}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
export default JobsPage;
