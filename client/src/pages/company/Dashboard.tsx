import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Briefcase, Inbox, CheckCircle2 } from 'lucide-react';
import { companyApi, CompanyRequest, JobProfile } from '@/lib/api';

export const CompanyDashboard: React.FC = () => {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<JobProfile[]>([]);
  const [requests, setRequests] = useState<CompanyRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([companyApi.jobs(), companyApi.requests()])
      .then(([j, r]) => { setJobs(j); setRequests(r); })
      .catch(() => setError('Could not load your dashboard summary.'))
      .finally(() => setLoading(false));
  }, []);

  const openJobs = jobs.filter((j) => j.status === 'open').length;
  const pendingRequests = requests.filter((r) => r.status === 'pending').length;
  const acceptedContacts = requests.filter((r) => r.status === 'accepted').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{user?.companyName} Dashboard</h1>
          <p className="text-muted-foreground">Manage job profiles, review anonymized candidate matches, and request introductions.</p>
        </div>
        <Button asChild>
          <Link to="/company/jobs/new" className="flex items-center space-x-2">
            <Plus className="h-4 w-4" />
            <span>Create Job Profile</span>
          </Link>
        </Button>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Job Profiles</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? '—' : openJobs}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <Link to="/company/jobs" className="underline underline-offset-4 hover:text-foreground">View all job profiles ({jobs.length})</Link>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Contact Requests</CardTitle>
            <Inbox className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? '—' : pendingRequests}</div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting candidate decision</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Accepted Contacts</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? '—' : acceptedContacts}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <Link to="/company/requests" className="underline underline-offset-4 hover:text-foreground">Open requests inbox</Link>
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Decision Support &amp; Anonymization Architecture</CardTitle>
          <CardDescription>Privacy safeguards enforced by backend database models and API filters.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Candidate cards delivered to companies remain anonymized (displaying an unlinkable code, domain, matching skills, and completeness) until a candidate accepts an explicit contact request. Only candidates who turned sharing on appear in matches, and all views and contact reveals are recorded in the audit log.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
export default CompanyDashboard;
