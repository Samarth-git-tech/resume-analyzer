import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { api, ApiError, DOMAINS, SkillEntry } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export interface JobFormValues {
  title: string;
  domain: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  description: string;
}

interface Props {
  heading: string;
  submitLabel: string;
  initial?: Partial<JobFormValues>;
  onSubmit: (values: JobFormValues) => Promise<void>;
  onCancel: () => void;
}

const selectCls = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export const JobForm: React.FC<Props> = ({ heading, submitLabel, initial, onSubmit, onCancel }) => {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [domain, setDomain] = useState(initial?.domain ?? DOMAINS[0]);
  const [requiredSkills, setRequiredSkills] = useState<string[]>(initial?.requiredSkills ?? []);
  const [niceToHaveSkills, setNiceToHaveSkills] = useState<string[]>(initial?.niceToHaveSkills ?? []);
  const [description, setDescription] = useState(initial?.description ?? '');

  const [allSkills, setAllSkills] = useState<SkillEntry[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [targetList, setTargetList] = useState<'required' | 'nice'>('required');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.skills()
      .then(setAllSkills)
      .catch(() => setError('Could not load the skills list.'))
      .finally(() => setSkillsLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const chosen = new Set([...requiredSkills, ...niceToHaveSkills]);
    return allSkills
      .filter((s) => !chosen.has(s.name) && (!q || s.name.includes(q) || s.category.includes(q)))
      .slice(0, 24);
  }, [allSkills, search, requiredSkills, niceToHaveSkills]);

  const addSkill = (name: string) => {
    setError('');
    if (targetList === 'required') {
      if (requiredSkills.length >= 15) { setError('Required skills are limited to 15.'); return; }
      setRequiredSkills((prev) => [...prev, name]);
    } else {
      if (niceToHaveSkills.length >= 15) { setError('Nice-to-have skills are limited to 15.'); return; }
      setNiceToHaveSkills((prev) => [...prev, name]);
    }
    setSearch('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (title.trim().length < 3) { setError('Title must be at least 3 characters.'); return; }
    if (requiredSkills.length < 1) { setError('Pick at least 1 required skill.'); return; }
    setBusy(true);
    try {
      await onSubmit({
        title: title.trim(),
        domain,
        requiredSkills,
        niceToHaveSkills,
        description: description.trim(),
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save job profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <CardTitle>{heading}</CardTitle>
        <CardDescription>Pick skills from the standardized vocabulary so matching scores remain transparent.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

          <div className="space-y-1.5">
            <label htmlFor="job-title" className="text-sm font-medium">Job title</label>
            <Input id="job-title" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={100} required disabled={busy} placeholder="e.g. Junior Backend Developer" />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="job-domain" className="text-sm font-medium">Primary domain</label>
            <select id="job-domain" value={domain} onChange={(e) => setDomain(e.target.value)} disabled={busy} className={selectCls}>
              {DOMAINS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="job-desc" className="text-sm font-medium">Description (optional)</label>
            <textarea
              id="job-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={3}
              disabled={busy}
              placeholder="Briefly describe the role and team..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {/* Skill picker */}
          <div className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="skill-search" className="text-sm font-medium">Add skills</label>
              <div className="flex gap-2" role="group" aria-label="Target skill list">
                <Button type="button" size="sm" variant={targetList === 'required' ? 'default' : 'outline'} onClick={() => setTargetList('required')}>
                  Required ({requiredSkills.length}/15)
                </Button>
                <Button type="button" size="sm" variant={targetList === 'nice' ? 'default' : 'outline'} onClick={() => setTargetList('nice')}>
                  Nice to have ({niceToHaveSkills.length}/15)
                </Button>
              </div>
            </div>

            <Input
              id="skill-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={skillsLoading ? 'Loading skills...' : 'Search skills (e.g. python, react, docker)...'}
              disabled={skillsLoading || busy}
            />

            {!skillsLoading && filtered.length > 0 && (
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pt-1">
                {filtered.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => addSkill(s.name)}
                    className="rounded-md border px-2 py-1 text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    + {s.name}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-2">
              <p className="text-xs font-medium text-muted-foreground">Required skills (1–15)</p>
              <div className="flex flex-wrap gap-1.5">
                {requiredSkills.length === 0 && <span className="text-xs text-muted-foreground">None selected yet.</span>}
                {requiredSkills.map((s) => (
                  <Badge key={s} variant="default" className="gap-1">
                    {s}
                    <button type="button" aria-label={`Remove required skill ${s}`} onClick={() => setRequiredSkills((p) => p.filter((x) => x !== s))}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Nice-to-have skills (0–15)</p>
              <div className="flex flex-wrap gap-1.5">
                {niceToHaveSkills.length === 0 && <span className="text-xs text-muted-foreground">None selected.</span>}
                {niceToHaveSkills.map((s) => (
                  <Badge key={s} variant="secondary" className="gap-1">
                    {s}
                    <button type="button" aria-label={`Remove nice-to-have skill ${s}`} onClick={() => setNiceToHaveSkills((p) => p.filter((x) => x !== s))}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving...' : submitLabel}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};
