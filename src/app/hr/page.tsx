import { HrDashboardPage } from '../../views/HrDashboardPage';
import { ssrFetchJobs } from '../../server/ssr-data';

export const dynamic = 'force-dynamic';

export default async function HrPage() {
  const jobs = await ssrFetchJobs();
  return <HrDashboardPage initialJobs={jobs} />;
}
