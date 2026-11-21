import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileUp, Award, Clock } from 'lucide-react';

export const CandidateDashboard: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome, {user?.name}</h1>
          <p className="text-muted-foreground">Review your resume analyses, track skill readiness, and manage profile sharing.</p>
        </div>
        <Button className="flex items-center space-x-2">
          <FileUp className="h-4 w-4" />
          <span>New Analysis</span>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Latest Match Score</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Ready for Phase 3</div>
            <p className="text-xs text-muted-foreground mt-1">Upload and role analysis activates in Phase 3</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sharing Consent</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-muted-foreground">Opted Out (Default)</div>
            <p className="text-xs text-muted-foreground mt-1">Sharing with companies is strictly candidate-controlled</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Analysis History</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0 Analyses</div>
            <p className="text-xs text-muted-foreground mt-1">Uploaded reports will appear here</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Foundation Initialized</CardTitle>
          <CardDescription>Phase 1 Foundation complete. Candidate authentication, session tokens, and route guards active.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            In Phase 3, you will be able to drag-and-drop your resume (PDF, DOCX, or TXT), pick from target role profiles (e.g., Python Developer Intern, Frontend Developer, Backend Developer), receive instant skill coverage gauges, and download a branded PDF report.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
export default CandidateDashboard;

