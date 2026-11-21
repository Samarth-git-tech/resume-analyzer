import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { UploadCloud, Layers, AlertTriangle } from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Administration</h1>
          <p className="text-muted-foreground">Logged in as {user?.email}. Monitor bulk ingestion queues, review classifications, and inspect system health.</p>
        </div>
        <Button variant="default" className="flex items-center space-x-2">
          <UploadCloud className="h-4 w-4" />
          <span>Bulk Ingestion (Phase 5)</span>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Bulk Intake Queue</CardTitle>
            <UploadCloud className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Ready for Phase 5</div>
            <p className="text-xs text-muted-foreground mt-1">BullMQ + Redis async ingestion pipeline</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Needs Review Queue</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0 Pending</div>
            <p className="text-xs text-muted-foreground mt-1">Low-confidence domain classification queue</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Domain Classifications</CardTitle>
            <Layers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">11 Domains</div>
            <p className="text-xs text-muted-foreground mt-1">Defined in domains.json for Phase 4</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Foundation &amp; Security Status</CardTitle>
          <CardDescription>Authentication, role-based guards, and administrative access controls are operational.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Admin accounts are provisioned exclusively via the backend CLI command <code>npm run create-admin</code> using <code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code>. Public registration for the admin role is strictly blocked.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
export default AdminDashboard;

