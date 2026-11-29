import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { api, ApiError, CandidateRequest } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export const CandidateRequestsPage: React.FC = () => {
  const [requests, setRequests] = useState<CandidateRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmTarget, setConfirmTarget] = useState<{ req: CandidateRequest; accept: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.requests()
      .then(setRequests)
      .catch(() => setError('Could not load your contact requests.'))
      .finally(() => setLoading(false));
  }, []);

  const respond = async () => {
    if (!confirmTarget) return;
    setBusy(true);
    setError('');
    try {
      const updated = await api.respondToRequest(confirmTarget.req.id, confirmTarget.accept);
      setRequests((prev) =>
        prev.map((r) => (r.id === confirmTarget.req.id ? { ...r, status: updated.status, respondedAt: updated.respondedAt } : r))
      );
      setConfirmTarget(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not submit your response.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Contact Requests</h1>
        <p className="text-muted-foreground">
          Accepting a request shares your account name and email with that company only. Declining keeps your identity private.
        </p>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading requests...</p>
      ) : requests.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No contact requests yet. Companies can reach out only when you turn sharing on for a resume.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <Card key={r.id}>
              <CardHeader className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-lg">{r.companyName}</CardTitle>
                    <Badge variant="outline">{r.jobTitle}</Badge>
                    <Badge variant={r.status === 'accepted' ? 'default' : r.status === 'pending' ? 'secondary' : 'outline'}>
                      {r.status}
                    </Badge>
                  </div>
                  <CardDescription>
                    For {r.resumeName} · Received {new Date(r.createdAt).toLocaleString()}
                  </CardDescription>
                </div>
                {r.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => setConfirmTarget({ req: r, accept: true })}>
                      <Check className="mr-1.5 h-4 w-4" />Accept
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setConfirmTarget({ req: r, accept: false })}>
                      <X className="mr-1.5 h-4 w-4" />Decline
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent>
                <p className="text-sm">{r.message}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={confirmTarget !== null} onOpenChange={(open) => !open && setConfirmTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmTarget?.accept ? 'Accept contact request?' : 'Decline contact request?'}
            </DialogTitle>
            <DialogDescription>
              {confirmTarget?.accept
                ? `Accepting will share your name and email address with ${confirmTarget.req.companyName} for "${confirmTarget.req.jobTitle}". Other companies still cannot see your identity.`
                : `Declining keeps your name and email private from ${confirmTarget?.req.companyName}.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setConfirmTarget(null)} disabled={busy}>Cancel</Button>
            <Button
              type="button"
              variant={confirmTarget?.accept ? 'default' : 'destructive'}
              onClick={respond}
              disabled={busy}
            >
              {busy ? 'Saving...' : confirmTarget?.accept ? 'Yes, share my contact' : 'Decline'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
export default CandidateRequestsPage;
