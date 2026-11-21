import React from 'react';
import { Link } from 'react-router-dom';
import { FileQuestion, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="flex min-h-[calc(100vh-10rem)] flex-col items-center justify-center p-4 text-center">
      <div className="h-16 w-16 rounded-full bg-muted text-muted-foreground flex items-center justify-center mb-6">
        <FileQuestion className="h-8 w-8" />
      </div>
      <h1 className="text-3xl font-bold tracking-tight mb-2">404 - Page Not Found</h1>
      <p className="text-muted-foreground max-w-md mb-8">
        The page you are looking for does not exist or has been moved.
      </p>
      <Button asChild>
        <Link to="/" className="flex items-center space-x-2">
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Safety</span>
        </Link>
      </Button>
    </div>
  );
};

