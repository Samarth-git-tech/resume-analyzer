import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { AlertCircle, User, Building2 } from 'lucide-react';

function safeNextPath(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  let decoded = raw;
  try { decoded = decodeURIComponent(raw); } catch { return fallback; }
  if (!decoded.startsWith('/') || decoded.startsWith('//') || decoded.includes('\\') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(decoded)) {
    return fallback;
  }
  return decoded;
}

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get('next');

  const [role, setRole] = useState<'candidate' | 'company'>('candidate');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    if (role === 'company' && (!companyName || companyName.trim().length < 2)) {
      setError('Company name is required for company accounts');
      return;
    }

    setLoading(true);

    try {
      await register({
        name,
        email,
        password,
        role,
        companyName: role === 'company' ? companyName : undefined,
      });

      navigate(safeNextPath(rawNext, `/${role}/dashboard`));
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please check your information.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center p-4">
      <Card className="w-full max-w-lg shadow-lg">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-bold">Create an Account</CardTitle>
          <CardDescription>Select your account type to get started</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <div className="flex items-center space-x-2 rounded-md bg-destructive/15 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Role Selection Tabs */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('candidate')}
                className={`flex flex-col items-center justify-center rounded-lg border-2 p-3 transition-colors ${
                  role === 'candidate'
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-muted bg-background hover:bg-muted/50'
                }`}
              >
                <User className="h-6 w-6 mb-1" />
                <span className="text-sm font-semibold">Candidate</span>
                <span className="text-xs text-muted-foreground">Analyze my resume</span>
              </button>

              <button
                type="button"
                onClick={() => setRole('company')}
                className={`flex flex-col items-center justify-center rounded-lg border-2 p-3 transition-colors ${
                  role === 'company'
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-muted bg-background hover:bg-muted/50'
                }`}
              >
                <Building2 className="h-6 w-6 mb-1" />
                <span className="text-sm font-semibold">Company</span>
                <span className="text-xs text-muted-foreground">Recruit talent</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium leading-none" htmlFor="name">
                Full Name
              </label>
              <Input
                id="name"
                type="text"
                placeholder="Jane Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {role === 'company' && (
              <div className="space-y-1.5">
                <label className="text-sm font-medium leading-none" htmlFor="companyName">
                  Company Name
                </label>
                <Input
                  id="companyName"
                  type="text"
                  placeholder="Acme Innovations Inc."
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required={role === 'company'}
                  disabled={loading}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-sm font-medium leading-none" htmlFor="email">
                Email Address
              </label>
              <Input
                id="email"
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium leading-none" htmlFor="password">
                Password (min 8 characters)
              </label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                disabled={loading}
              />
            </div>
          </CardContent>

          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link to={rawNext ? `/login?next=${encodeURIComponent(rawNext)}` : '/login'} className="text-primary underline-offset-4 hover:underline font-medium">
                Sign in
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
};

