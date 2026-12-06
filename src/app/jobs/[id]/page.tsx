import { CandidateJobDetailPage } from '../../../views/CandidateJobDetailPage';
import { ssrFetchJob } from '../../../server/ssr-data';

export const dynamic = 'force-dynamic';

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = await ssrFetchJob(id);
  return <CandidateJobDetailPage initialJob={job} />;
}
