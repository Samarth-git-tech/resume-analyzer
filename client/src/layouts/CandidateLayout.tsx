import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Sun, Moon, FileText, User, LogOut } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const CandidateLayout: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center space-x-6">
            <Link to="/candidate/dashboard" className="flex items-center space-x-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold shadow-sm">
                <FileText className="h-5 w-5" />
              </div>
              <span className="font-bold text-lg tracking-tight">Resume Analyzer</span>
            </Link>
            <Badge variant="secondary" className="hidden sm:inline-flex">Candidate Portal</Badge>
            <nav className="hidden items-center space-x-1 md:flex" aria-label="Candidate">
              {[
                ['/candidate/dashboard', 'Dashboard'],
                ['/candidate/analyses/new', 'New analysis'],
                ['/candidate/requests', 'Requests'],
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
          Candidate Portal • Resume Analyzer NLP Decision Support
        </div>
      </footer>
    </div>
  );
};

