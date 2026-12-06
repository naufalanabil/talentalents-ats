import { HrJobCandidatesPage } from '../../../../views/HrJobCandidatesPage';
import { ssrFetchJob, ssrFetchJobApplications } from '../../../../server/ssr-data';

export const dynamic = 'force-dynamic';

export default async function HrJobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [job, apps] = await Promise.all([
    ssrFetchJob(id),
    ssrFetchJobApplications(id),
  ]);
  return <HrJobCandidatesPage key={id} initialJob={job} initialApps={apps} />;
}
