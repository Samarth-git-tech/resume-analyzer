import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, companyApi, JobProfile } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { JobForm, JobFormValues } from './JobForm';

export const EditJobPage: React.FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState<JobProfile | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    companyApi.job(id)
      .then(setJob)
      .catch((e) => setError(e instanceof ApiError && e.status === 404 ? 'Job profile not found.' : 'Could not load job profile.'));
  }, [id]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        <p role="alert" className="text-destructive">{error}</p>
        <Button asChild variant="outline"><Link to="/company/jobs">Back to jobs</Link></Button>
      </div>
    );
  }
  if (!job) return <p className="text-sm text-muted-foreground">Loading job profile...</p>;

  const handleSubmit = async (values: JobFormValues) => {
    await companyApi.updateJob(id, values);
    navigate('/company/jobs');
  };

  return (
    <JobForm
      heading={`Edit: ${job.title}`}
      submitLabel="Save changes"
      initial={{
        title: job.title,
        domain: job.domain,
        requiredSkills: job.requiredSkills,
        niceToHaveSkills: job.niceToHaveSkills,
        description: job.description ?? '',
      }}
      onSubmit={handleSubmit}
      onCancel={() => navigate('/company/jobs')}
    />
  );
};
export default EditJobPage;
