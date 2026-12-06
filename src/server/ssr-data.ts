import type { ApplicationDetail, ApplicationListItem, JobSummary } from '../lib/types.ts';

function getBackendBaseUrl(): string | null {
  const configured = process.env.BACKEND_URL?.replace(/\/+$/, '');
  return configured || null;
}

export async function ssrFetchJobs(): Promise<JobSummary[]> {
  try {
    const backendUrl = getBackendBaseUrl();
    if (backendUrl) {
      const res = await fetch(`${backendUrl}/api/jobs`, { cache: 'no-store' });
      if (!res.ok) return [];
      const data = (await res.json()) as { jobs?: JobSummary[] };
      return data.jobs ?? [];
    }
    const [{ db }, { ensureDatabaseSeeded }, { listJobSummaries }] = await Promise.all([
      import('../db/index.ts'),
      import('../db/seed.ts'),
      import('./queries.ts'),
    ]);
    await ensureDatabaseSeeded(db);
    return await listJobSummaries(db);
  } catch {
    return [];
  }
}

export async function ssrFetchJob(jobId: string): Promise<JobSummary | undefined> {
  try {
    const backendUrl = getBackendBaseUrl();
    if (backendUrl) {
      const res = await fetch(`${backendUrl}/api/jobs/${encodeURIComponent(jobId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return undefined;
      const data = (await res.json()) as { job?: JobSummary };
      return data.job;
    }
    const [{ db }, { ensureDatabaseSeeded }, { getJobSummaryById }] = await Promise.all([
      import('../db/index.ts'),
      import('../db/seed.ts'),
      import('./queries.ts'),
    ]);
    await ensureDatabaseSeeded(db);
    const job = await getJobSummaryById(db, jobId);
    return job ?? undefined;
  } catch {
    return undefined;
  }
}

export async function ssrFetchJobApplications(
  jobId: string
): Promise<ApplicationListItem[] | undefined> {
  try {
    const backendUrl = getBackendBaseUrl();
    if (backendUrl) {
      const res = await fetch(
        `${backendUrl}/api/hr/jobs/${encodeURIComponent(jobId)}/applications`,
        { cache: 'no-store' }
      );
      if (!res.ok) return undefined;
      const data = (await res.json()) as { applications?: ApplicationListItem[] };
      return data.applications;
    }
    const [{ db }, { ensureDatabaseSeeded }, { listHrApplicationsForJob }] = await Promise.all([
      import('../db/index.ts'),
      import('../db/seed.ts'),
      import('./queries.ts'),
    ]);
    await ensureDatabaseSeeded(db);
    const apps = await listHrApplicationsForJob(db, jobId);
    return apps ?? undefined;
  } catch {
    return undefined;
  }
}

export async function ssrFetchApplicationDetail(
  appId: string
): Promise<ApplicationDetail | undefined> {
  try {
    const backendUrl = getBackendBaseUrl();
    if (backendUrl) {
      const res = await fetch(
        `${backendUrl}/api/hr/applications/${encodeURIComponent(appId)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return undefined;
      const data = (await res.json()) as { application?: ApplicationDetail };
      return data.application;
    }
    const [{ db }, { ensureDatabaseSeeded }, { getHrApplicationDetailById }] = await Promise.all([
      import('../db/index.ts'),
      import('../db/seed.ts'),
      import('./queries.ts'),
    ]);
    await ensureDatabaseSeeded(db);
    const detail = await getHrApplicationDetailById(db, appId);
    return detail ?? undefined;
  } catch {
    return undefined;
  }
}