import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, ApiError, ResumeSummary } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const ClaimPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const { token: paramToken } = useParams();
  const navigate = useNavigate();

  const token = (searchParams.get('token') ?? paramToken ?? '').trim();

  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState<ResumeSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      const next = token ? `/claim?token=${encodeURIComponent(token)}` : '/claim';
      navigate(`/login?next=${encodeURIComponent(next)}`, { replace: true });
      return;
    }
    if (user.role !== 'candidate') {
      return;
    }
    if (!token) {
      setError('This invite is invalid or has expired.');
      return;
    }
    let alive = true;
    setClaiming(true);
    setError('');
    api.claimResume(token)
      .then((r) => { if (alive) setClaimed(r); })
      .catch((e) => {
        if (alive) setError(e instanceof ApiError ? e.message : 'This invite is invalid or has expired.');
      })
      .finally(() => { if (alive) setClaiming(false); });
    return () => { alive = false; };
  }, [authLoading, user, token, navigate]);

  if (authLoading || (!user && !error)) {
    return (
      <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center p-4">
        <p className="text-sm text-muted-foreground">Checking your session...</p>
      </div>
    );
  }

  if (user && user.role !== 'candidate') {
    return (
      <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Candidate account required</CardTitle>
            <CardDescription>Only candidates can claim a resume.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              You are currently signed in as {user.role}. Sign out and sign in with a candidate account to claim this resume.
            </p>
            <Button asChild variant="outline"><Link to={`/${user.role}/dashboard`}>Go to dashboard</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Claim Resume</CardTitle>
          <CardDescription>Link an uploaded resume to your candidate account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {claiming && <p className="text-sm text-muted-foreground">Claiming your resume...</p>}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {claimed && (
            <div className="space-y-3">
              <div className="flex items-start gap-2 rounded-md border border-green-500/40 bg-green-500/10 p-3 text-sm text-green-700 dark:text-green-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Resume <strong>{claimed.originalName}</strong> is now linked to your account.
                  Sharing with companies is <strong>off by default</strong> — you can turn it on after reviewing your analysis.
                </span>
              </div>
              <div className="flex gap-2">
                <Button asChild><Link to="/candidate/analyses/new">Analyze for a role</Link></Button>
                <Button asChild variant="outline"><Link to="/candidate/dashboard">Dashboard</Link></Button>
              </div>
            </div>
          )}

          {error && (
            <Button asChild variant="outline"><Link to="/candidate/dashboard">Back to dashboard</Link></Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
export default ClaimPage;
