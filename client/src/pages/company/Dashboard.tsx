import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Users, Inbox } from 'lucide-react';

export const CompanyDashboard: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{user?.companyName} Dashboard</h1>
          <p className="text-muted-foreground">Manage job search profiles, review anonymized candidate matches, and request introductions.</p>
        </div>
        <Button className="flex items-center space-x-2">
          <Plus className="h-4 w-4" />
          <span>Create Job Profile</span>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Job Profiles</CardTitle>
            <Inbox className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0 Profiles</div>
            <p className="text-xs text-muted-foreground mt-1">Saved searches configured in Phase 6</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Incoming Candidate Matches</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0 Matches</div>
            <p className="text-xs text-muted-foreground mt-1">Anonymized profiles with sharing consent</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Contact Requests</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0 Requests</div>
            <p className="text-xs text-muted-foreground mt-1">Candidate contact reveal workflow</p>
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
            Candidate cards delivered to company inboxes remain anonymized (displaying domain, top matching skills, experience level, and match scores) until a candidate accepts an explicit contact request. All views and contact reveals are recorded in the audit log.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
export default CompanyDashboard;

