import React from 'react';
import { useNavigate } from 'react-router-dom';
import { companyApi } from '@/lib/api';
import { JobForm, JobFormValues } from './JobForm';

export const NewJobPage: React.FC = () => {
  const navigate = useNavigate();

  const handleSubmit = async (values: JobFormValues) => {
    const job = await companyApi.createJob(values);
    navigate(`/company/jobs/${job._id}/matches`);
  };

  return (
    <JobForm
      heading="Create Job Profile"
      submitLabel="Create Job Profile"
      onSubmit={handleSubmit}
      onCancel={() => navigate('/company/jobs')}
    />
  );
};
export default NewJobPage;
