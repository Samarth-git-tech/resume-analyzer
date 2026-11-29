import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PublicLayout } from '@/layouts/PublicLayout';
import { CandidateLayout } from '@/layouts/CandidateLayout';
import { CompanyLayout } from '@/layouts/CompanyLayout';
import { AdminLayout } from '@/layouts/AdminLayout';
import { ProtectedRoute } from '@/components/ProtectedRoute';

import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { CandidateDashboard } from '@/pages/candidate/Dashboard';
import { NewAnalysisPage } from '@/pages/candidate/NewAnalysisPage';
import { ReportPage } from '@/pages/candidate/ReportPage';
import { CandidateRequestsPage } from '@/pages/candidate/RequestsPage';
import { ClaimPage } from '@/pages/candidate/ClaimPage';
import { CompanyDashboard } from '@/pages/company/Dashboard';
import { JobsPage } from '@/pages/company/JobsPage';
import { NewJobPage } from '@/pages/company/NewJobPage';
import { EditJobPage } from '@/pages/company/EditJobPage';
import { MatchesPage } from '@/pages/company/MatchesPage';
import { CompanyRequestsPage } from '@/pages/company/RequestsPage';
import { AdminDashboard } from '@/pages/admin/Dashboard';
import { BulkUploadPage } from '@/pages/admin/BulkUploadPage';
import { BatchPage } from '@/pages/admin/BatchPage';
import { ReviewPage } from '@/pages/admin/ReviewPage';
import { ResumesPage } from '@/pages/admin/ResumesPage';
import { AuditPage } from '@/pages/admin/AuditPage';
import { UnauthorizedPage } from '@/pages/UnauthorizedPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/claim" element={<ClaimPage />} />
          <Route path="/claim/:token" element={<ClaimPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
        </Route>

        {/* Candidate Protected Portal */}
        <Route element={<ProtectedRoute allowedRoles={['candidate']} />}>
          <Route element={<CandidateLayout />}>
            <Route path="/candidate/dashboard" element={<CandidateDashboard />} />
            <Route path="/candidate/analyses/new" element={<NewAnalysisPage />} />
            <Route path="/candidate/analyses/:id" element={<ReportPage />} />
            <Route path="/candidate/requests" element={<CandidateRequestsPage />} />
            <Route path="/candidate" element={<Navigate to="/candidate/dashboard" replace />} />
          </Route>
        </Route>

        {/* Company Protected Portal */}
        <Route element={<ProtectedRoute allowedRoles={['company']} />}>
          <Route element={<CompanyLayout />}>
            <Route path="/company/dashboard" element={<CompanyDashboard />} />
            <Route path="/company/jobs" element={<JobsPage />} />
            <Route path="/company/jobs/new" element={<NewJobPage />} />
            <Route path="/company/jobs/:id/edit" element={<EditJobPage />} />
            <Route path="/company/jobs/:id/matches" element={<MatchesPage />} />
            <Route path="/company/requests" element={<CompanyRequestsPage />} />
            <Route path="/company" element={<Navigate to="/company/dashboard" replace />} />
          </Route>
        </Route>

        {/* Admin Protected Portal */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/bulk-upload" element={<BulkUploadPage />} />
            <Route path="/admin/batches/:id" element={<BatchPage />} />
            <Route path="/admin/review" element={<ReviewPage />} />
            <Route path="/admin/resumes" element={<ResumesPage />} />
            <Route path="/admin/audit" element={<AuditPage />} />
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          </Route>
        </Route>

        {/* 404 Fallback */}
        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};
export default App;
