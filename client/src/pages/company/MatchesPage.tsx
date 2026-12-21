import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Send, ArrowLeft } from 'lucide-react';
import { ApiError, companyApi, JobProfile, MatchCard } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScoreGauge } from '@/components/ScoreGauge';

export const MatchesPage: React.FC = () => {
  const { id = '' } = useParams();
  const [job, setJob] = useState<JobProfile | null>(null);
  const [matches, setMatches] = useState<MatchCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    companyApi.matches(id)
      .then((res) => { setJob(res.job); setMatches(res.matches); })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load matches.'))
      .finally(() => setLoading(false));
  }, [id]);

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCode || !message.trim()) return;
    setSending(true);
    setSendError('');
    try {
      const req = await companyApi.sendRequest(id, selectedCode, message.trim());
      setMatches((prev) => prev.map((m) => (m.code === selectedCode ? { ...m, requestStatus: req.status } : m)));
      setSelectedCode(null);
      setMessage('');
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : 'Could not send contact request.');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading anonymized matches...</p>;
  if (error) {
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        <p role="alert" className="text-destructive">{error}</p>
        <Button asChild variant="outline"><Link to="/company/jobs">Back to jobs</Link></Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link to="/company/jobs"><ArrowLeft className="mr-1.5 h-4 w-4" />All jobs</Link>
          </Button>
          <h1 className="text-3xl font-bold tracking-tight">Matches for {job?.title}</h1>
          <p className="text-muted-foreground">
            Candidates are shown only as anonymous codes until they accept a contact request.
          </p>
          {job && (
            <p className="text-xs text-muted-foreground mt-1">
              Score formula:{' '}
              {job.niceToHaveSkills.length > 0
                ? '70% required skills + 20% nice-to-have skills + 10% domain'
                : '85% required skills + 15% domain (no nice-to-have skills set)'}
            </p>
          )}
        </div>
      </div>

      {matches.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">No matching candidates yet</p>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Candidates appear here only when they turn sharing on for their resume and score at least 30% for this profile.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {matches.map((m) => (
            <Card key={m.code} data-testid={`match-card-${m.code}`}>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="font-mono text-lg">{m.code}</CardTitle>
                  <CardDescription>
                    {m.primaryDomain ? `${m.primaryDomain} (${m.domainMatch} match)` : 'Unclassified (no domain bonus)'} · Completeness {m.completeness}%
                  </CardDescription>
                </div>
                <div
                  title={
                    job && job.niceToHaveSkills.length > 0
                      ? '70% required skills + 20% nice-to-have skills + 10% domain'
                      : '85% required skills + 15% domain'
                  }
                >
                  <ScoreGauge value={m.score} label="Match" />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Required skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {m.required.matched.map((s) => <Badge key={s} variant="default">{s}</Badge>)}
                    {m.required.missing.map((s) => <Badge key={s} variant="outline" className="border-dashed text-muted-foreground opacity-60">missing: {s}</Badge>)}
                  </div>
                </div>

                {(m.nice.matched.length > 0 || m.nice.missing.length > 0) && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1.5">Nice-to-have skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {m.nice.matched.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
                      {m.nice.missing.map((s) => <Badge key={s} variant="outline" className="border-dashed text-muted-foreground opacity-60">missing: {s}</Badge>)}
                    </div>
                  </div>
                )}

                <div className="pt-2">
                  {m.requestStatus ? (
                    <Badge variant={m.requestStatus === 'accepted' ? 'default' : 'secondary'}>
                      Request {m.requestStatus}
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => { setSelectedCode(m.code); setMessage(''); setSendError(''); }}
                    >
                      <Send className="mr-1.5 h-4 w-4" />Send request
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={selectedCode !== null} onOpenChange={(open) => !open && setSelectedCode(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request introduction ({selectedCode})</DialogTitle>
            <DialogDescription>
              The candidate will see your company name, job title, and this message. Their name and email are shared only if they accept.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitRequest} className="space-y-4">
            {sendError && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{sendError}</div>}
            <div className="space-y-1.5">
              <label htmlFor="req-message" className="text-sm font-medium">Message</label>
              <textarea
                id="req-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={500}
                rows={4}
                required
                disabled={sending}
                placeholder="Introduce your team and why this role might be a good fit..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p className="text-xs text-muted-foreground text-right">{message.length}/500</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSelectedCode(null)} disabled={sending}>Cancel</Button>
              <Button type="submit" disabled={sending || !message.trim()}>{sending ? 'Sending...' : 'Send request'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
export default MatchesPage;
