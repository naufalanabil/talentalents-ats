import { CandidateJobsPage } from '../../views/CandidateJobsPage';
import { ssrFetchJobs } from '../../server/ssr-data';

export const dynamic = 'force-dynamic';

export default async function JobsPage() {
  const jobs = await ssrFetchJobs();
  return <CandidateJobsPage initialJobs={jobs} />;
}
