import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Download, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScoreGauge } from '@/components/ScoreGauge';
import { SkillGapChart } from '@/components/SkillGapChart';
import { ConsentToggle } from '@/components/ConsentToggle';
import { api, ApiError, Analysis, ResumeSummary } from '@/lib/api';

export const ReportPage: React.FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [resume, setResume] = useState<ResumeSummary | null>(null);
  const [error, setError] = useState('');
  const [savingConsent, setSavingConsent] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const a = await api.analysis(id);
        const resumeId = typeof a.resume === 'string' ? a.resume : a.resume._id;
        const all = await api.resumes();
        if (!alive) return;
        setAnalysis(a);
        setResume(all.find((r) => r._id === resumeId) ?? null);
      } catch (e) {
        if (alive) setError(e instanceof ApiError && e.status === 404 ? 'This report was not found.' : 'Could not load the report.');
      }
    })();
    return () => { alive = false; };
  }, [id]);

  const toggleConsent = async (next: boolean) => {
    if (!resume) return;
    setSavingConsent(true);
    try { setResume(await api.setConsent(resume._id, next)); }
    catch { setError('Could not update sharing preference.'); }
    finally { setSavingConsent(false); }
  };

  const removeResume = async () => {
    if (!resume || !window.confirm('Delete this resume and all of its reports? This cannot be undone.')) return;
    try { await api.deleteResume(resume._id); navigate('/candidate/dashboard'); }
    catch { setError('Could not delete the resume.'); }
  };

  if (error && !analysis) {
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        <p role="alert">{error}</p>
        <Button asChild variant="outline"><Link to="/candidate/dashboard">Back to dashboard</Link></Button>
      </div>
    );
  }
  if (!analysis) return <p className="text-muted-foreground">Loading report...</p>;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{analysis.targetRole}</h1>
          <p className="text-muted-foreground">Analyzed {new Date(analysis.createdAt).toLocaleString()}</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><a href={api.pdfUrl(analysis._id)}><Download className="mr-2 h-4 w-4" />Download PDF</a></Button>
          <Button asChild><Link to="/candidate/analyses/new">New analysis</Link></Button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <div className="grid gap-6 md:grid-cols-3">
        <Card><CardContent className="flex justify-center pt-6"><ScoreGauge value={analysis.coveragePercent} label="Role skill coverage" /></CardContent></Card>
        <Card><CardContent className="flex justify-center pt-6"><ScoreGauge value={analysis.completenessScore} label="Resume completeness" /></CardContent></Card>
        <Card>
          <CardHeader className="pb-0"><CardTitle className="text-sm font-medium">Skills matched vs missing</CardTitle></CardHeader>
          <CardContent><SkillGapChart matched={analysis.matchedSkills} missing={analysis.missingSkills} /></CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Matched skills</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {analysis.matchedSkills.length ? analysis.matchedSkills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>) : <span className="text-sm text-muted-foreground">None detected</span>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Missing skills</CardTitle><CardDescription>Only add skills you genuinely have.</CardDescription></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {analysis.missingSkills.length ? analysis.missingSkills.map((s) => <Badge key={s} variant="outline">{s}</Badge>) : <span className="text-sm text-muted-foreground">None. Full coverage.</span>}
          </CardContent>
        </Card>
      </div>

      {resume?.primaryDomain && (
        <Card>
          <CardHeader>
            <CardTitle>Detected domain</CardTitle>
            <CardDescription>The area your resume best fits, based on its skills and wording.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            {resume.status === 'needs_review' ? (
              <span className="text-sm text-muted-foreground">
                Not enough clear signal to pick one domain. Adding a skills section and project details usually helps.
              </span>
            ) : (
              <>
                <Badge>{resume.primaryDomain}</Badge>
                {typeof resume.primaryConfidence === 'number' && (
                  <span className="text-sm text-muted-foreground">{Math.round(resume.primaryConfidence * 100)}% confidence</span>
                )}
                {resume.domains?.filter((d) => d.name !== resume.primaryDomain).map((d) => (
                  <Badge key={d.name} variant="outline">{d.name}</Badge>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {analysis.suggestions.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Suggestions</CardTitle></CardHeader>
          <CardContent><ul className="list-disc space-y-2 pl-5 text-sm">{analysis.suggestions.map((s, i) => <li key={i}>{s}</li>)}</ul></CardContent>
        </Card>
      )}

      {resume && (
        <div className="space-y-3">
          <ConsentToggle checked={resume.consent.shareWithCompanies} disabled={savingConsent} onChange={toggleConsent} />
          <Button variant="ghost" size="sm" onClick={removeResume} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" />Delete this resume and its reports</Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        This report provides decision-support analysis to assist candidate self-evaluation. Scores do not constitute hiring decisions.
      </p>
    </motion.div>
  );
};
export default ReportPage;
