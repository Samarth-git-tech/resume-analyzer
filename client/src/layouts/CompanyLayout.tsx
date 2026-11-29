import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Sun, Moon, Building2, User, LogOut, AlertCircle } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const CompanyLayout: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Mandatory Decision Support Notice */}
      <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 text-center text-xs sm:text-sm text-amber-700 dark:text-amber-300 flex items-center justify-center space-x-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>
          <strong>Decision Support Notice:</strong> Resume scores and domain matches are decision-support recommendations. Final hiring decisions must always be made by a human reviewer.
        </span>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center space-x-6">
            <Link to="/company/dashboard" className="flex items-center space-x-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold shadow-sm">
                <Building2 className="h-5 w-5" />
              </div>
              <span className="font-bold text-lg tracking-tight">Resume Analyzer</span>
            </Link>
            <Badge variant="secondary" className="hidden sm:inline-flex">
              Company: {user?.companyName || 'Employer'}
            </Badge>
            <nav className="hidden items-center space-x-1 md:flex" aria-label="Company">
              {[
                ['/company/dashboard', 'Dashboard'],
                ['/company/jobs', 'Jobs'],
                ['/company/requests', 'Requests'],
              ].map(([to, label]) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent ${isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground'}`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center space-x-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>

            <div className="hidden md:flex items-center space-x-2 text-sm text-muted-foreground mr-2">
              <User className="h-4 w-4" />
              <span>{user?.name}</span>
            </div>

            <Button variant="outline" size="sm" onClick={handleLogout} className="flex items-center space-x-1.5">
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 container py-8">
        <Outlet />
      </main>

      <footer className="border-t py-4 text-center text-xs text-muted-foreground">
        <div className="container">
          Company Portal • Resume Analyzer NLP Decision Support
        </div>
      </footer>
    </div>
  );
};

