import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, ApiError, ResumeSummary } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const ClaimPage: React.FC = () => {
  const { user, loading: authLoading, logout } = useAuth();
  const [searchParams] = useSearchParams();
  const { token: paramToken } = useParams();
  const navigate = useNavigate();

  const token = (searchParams.get('token') ?? paramToken ?? '').trim();

  const attemptedTokenRef = useRef<string | null>(null);
  const succeededRef = useRef(false);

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
      if (!succeededRef.current) setError('This invite is invalid or has expired.');
      return;
    }
    // Guard against React StrictMode double-invocation consuming the one-time token twice.
    if (attemptedTokenRef.current === token) return;
    attemptedTokenRef.current = token;

    setClaiming(true);
    setError('');
    api.claimResume(token)
      .then((r) => {
        succeededRef.current = true;
        setClaimed(r);
        setError('');
      })
      .catch((e) => {
        if (!succeededRef.current) {
          setError(e instanceof ApiError ? e.message : 'This invite is invalid or has expired.');
        }
      })
      .finally(() => setClaiming(false));
  }, [authLoading, user, token, navigate]);

  const handleSignOut = async () => {
    await logout();
    const next = token ? `/claim?token=${encodeURIComponent(token)}` : '/claim';
    navigate(`/login?next=${encodeURIComponent(next)}`);
  };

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
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline"><Link to={`/${user.role}/dashboard`}>Go to dashboard</Link></Button>
              <Button type="button" onClick={handleSignOut}>
                <LogOut className="mr-1.5 h-4 w-4" />Sign out
              </Button>
            </div>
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

          {error && !claimed && (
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
                  Resume <strong>{claimed.originalName}</strong> was added to your account.
                  Sharing with companies is <strong>OFF</strong> by default — you can turn it on from your resume report when ready.
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild><Link to="/candidate/analyses/new">Go to resume &amp; analysis</Link></Button>
                <Button asChild variant="outline"><Link to="/candidate/dashboard">Dashboard</Link></Button>
              </div>
            </div>
          )}

          {error && !claimed && (
            <Button asChild variant="outline"><Link to="/candidate/dashboard">Back to dashboard</Link></Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
export default ClaimPage;
