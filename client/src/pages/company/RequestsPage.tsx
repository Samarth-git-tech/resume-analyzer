import React, { useEffect, useState } from 'react';
import { Mail, XCircle } from 'lucide-react';
import { ApiError, companyApi, CompanyRequest } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const CompanyRequestsPage: React.FC = () => {
  const [requests, setRequests] = useState<CompanyRequest[]>([]);
  const [contacts, setContacts] = useState<Record<string, { name: string; email: string }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const list = await companyApi.requests();
        setRequests(list);
        // Contact details are never in the list endpoint; fetch GET /api/requests/:id for accepted ones.
        const accepted = list.filter((r) => r.status === 'accepted');
        const details = await Promise.all(accepted.map((r) => companyApi.request(r.id)));
        const map: Record<string, { name: string; email: string }> = {};
        for (const d of details) {
          if (d.contact) map[d.id] = d.contact;
        }
        setContacts(map);
      } catch {
        setError('Could not load sent requests.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const cancel = async (id: string) => {
    setCancellingId(id);
    setError('');
    try {
      const updated = await companyApi.cancelRequest(id);
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: updated.status } : r)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not cancel request.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Contact Requests</h1>
        <p className="text-muted-foreground">Candidate contact details appear here only after they accept your request.</p>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading requests...</p>
      ) : requests.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No contact requests sent yet. Open a job profile's matches to send one.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {requests.map((r) => {
            const contact = contacts[r.id];
            return (
              <Card key={r.id}>
                <CardHeader className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{r.jobTitle}</CardTitle>
                      <Badge variant="outline" className="font-mono">{r.code}</Badge>
                      <Badge variant={r.status === 'accepted' ? 'default' : r.status === 'pending' ? 'secondary' : 'outline'}>
                        {r.status}
                      </Badge>
                    </div>
                    <CardDescription>Sent {new Date(r.createdAt).toLocaleString()}</CardDescription>
                  </div>
                  {r.status === 'pending' && (
                    <Button size="sm" variant="outline" disabled={cancellingId === r.id} onClick={() => cancel(r.id)}>
                      <XCircle className="mr-1.5 h-4 w-4" />{cancellingId === r.id ? 'Cancelling...' : 'Cancel'}
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm">{r.message}</p>
                  {r.status === 'accepted' && contact && (
                    <div className="rounded-md border bg-muted/40 p-3 text-sm flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-medium">{contact.name}</span> · <span>{contact.email}</span>
                      </div>
                      <Button asChild size="sm" variant="outline">
                        <a href={`mailto:${contact.email}`}><Mail className="mr-1.5 h-4 w-4" />Email candidate</a>
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
export default CompanyRequestsPage;
