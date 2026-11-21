import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, Building2, ShieldCheck, CheckCircle2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';

export const LandingPage: React.FC = () => {
  return (
    <div className="flex flex-col items-center">
      {/* Hero Section */}
      <section className="w-full py-20 md:py-28 bg-gradient-to-b from-primary/5 via-background to-background text-center">
        <div className="container max-w-4xl px-4">
          <div className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold text-primary mb-6 bg-primary/10">
            NLP-Based Decision Support Platform
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl mb-6">
            Intelligent Resume Analysis &amp; Precision Role Matching
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Candidates receive actionable skill-gap reports and targeted role guidance. Companies discover verified candidates through transparent, privacy-first decision support.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" asChild className="w-full sm:w-auto">
              <Link to="/register">
                Get Started Free <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="w-full sm:w-auto">
              <Link to="/login">Sign In</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Role Workflows */}
      <section className="container max-w-6xl py-16 px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold tracking-tight mb-3">Tailored for Every Stakeholder</h2>
          <p className="text-muted-foreground">Three dedicated workflows operating on a unified platform.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-4">
                <FileText className="h-6 w-6" />
              </div>
              <CardTitle>Candidates</CardTitle>
              <CardDescription>Upload your resume and select target roles to uncover skill gaps and download formatted PDF reports.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center"><CheckCircle2 className="h-4 w-4 text-primary mr-2" /> Match coverage percentage</li>
                <li className="flex items-center"><CheckCircle2 className="h-4 w-4 text-primary mr-2" /> Missing skill suggestions</li>
                <li className="flex items-center"><CheckCircle2 className="h-4 w-4 text-primary mr-2" /> Complete privacy consent control</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="h-10 w-10 rounded-lg bg-secondary text-secondary-foreground flex items-center justify-center mb-4">
                <Building2 className="h-6 w-6" />
              </div>
              <CardTitle>Companies</CardTitle>
              <CardDescription>Define target job profiles and receive incoming candidate matches with transparent scoring.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center"><CheckCircle2 className="h-4 w-4 text-primary mr-2" /> Anonymized candidate cards</li>
                <li className="flex items-center"><CheckCircle2 className="h-4 w-4 text-primary mr-2" /> Must-have &amp; semantic match</li>
                <li className="flex items-center"><CheckCircle2 className="h-4 w-4 text-primary mr-2" /> Direct contact request workflow</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="h-10 w-10 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center mb-4">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <CardTitle>Administrators</CardTitle>
              <CardDescription>Bulk-ingest up to 300 resumes per batch with queue monitoring and classification review.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center"><CheckCircle2 className="h-4 w-4 text-primary mr-2" /> Async Redis &amp; BullMQ worker</li>
                <li className="flex items-center"><CheckCircle2 className="h-4 w-4 text-primary mr-2" /> Low-confidence human review</li>
                <li className="flex items-center"><CheckCircle2 className="h-4 w-4 text-primary mr-2" /> Audit trail compliance</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Privacy Promise Banner */}
      <section className="w-full bg-muted/40 py-12 border-t">
        <div className="container max-w-4xl text-center px-4">
          <h3 className="text-xl font-semibold mb-2">Our Decision Support &amp; Privacy Commitment</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Algorithms should empower humans, never replace them. Scores and recommendations serve as decision support tools. No candidate is ever automatically rejected, and candidate contact details are strictly kept private until explicit consent is given.
          </p>
        </div>
      </section>
    </div>
  );
};

