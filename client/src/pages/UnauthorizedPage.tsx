import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const UnauthorizedPage: React.FC = () => {
  return (
    <div className="flex min-h-[calc(100vh-10rem)] flex-col items-center justify-center p-4 text-center">
      <div className="h-16 w-16 rounded-full bg-destructive/15 text-destructive flex items-center justify-center mb-6">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <h1 className="text-3xl font-bold tracking-tight mb-2">403 - Access Denied</h1>
      <p className="text-muted-foreground max-w-md mb-8">
        You do not have permission to access this portal or resource with your current account role.
      </p>
      <Button asChild>
        <Link to="/" className="flex items-center space-x-2">
          <ArrowLeft className="h-4 w-4" />
          <span>Return Home</span>
        </Link>
      </Button>
    </div>
  );
};

