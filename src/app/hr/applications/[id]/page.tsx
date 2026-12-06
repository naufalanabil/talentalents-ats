import { HrApplicationDetailPage } from '../../../../views/HrApplicationDetailPage';
import { ssrFetchApplicationDetail } from '../../../../server/ssr-data';

export const dynamic = 'force-dynamic';

export default async function HrApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const app = await ssrFetchApplicationDetail(id);
  return <HrApplicationDetailPage initialApp={app} />;
}
