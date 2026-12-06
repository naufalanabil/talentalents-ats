import { asc, eq } from 'drizzle-orm';
import type { AtsDatabase } from '../db/index.ts';
import { applications, jobRequirements, jobs } from '../db/schema.ts';
import { sortApplicationsForHr } from '../lib/ats-logic.ts';
import type {
  AiAnalysisOutput,
  ApplicationDetail,
  ApplicationListItem,
  CandidateProfile,
  JobRequirementItem,
  JobSummary,
  RequirementEvaluation,
} from '../lib/types.ts';

export type ApplicationStatus = 'new' | 'shortlisted' | 'rejected';

type CacheEntry<T> = {
  expiresAt: number;
  value: T;
};

const QUERY_CACHE = new Map<string, CacheEntry<unknown>>();
const DEFAULT_TTL_MS = 3_000;

function getCached<T>(key: string): T | null {
  const entry = QUERY_CACHE.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    QUERY_CACHE.delete(key);
    return null;
  }
  return entry.value;
}

function setCached<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): T {
  QUERY_CACHE.set(key, {
    expiresAt: Date.now() + ttlMs,
    value,
  });
  return value;
}

export function invalidateQueryCache(prefix?: string): void {
  if (!prefix) {
    QUERY_CACHE.clear();
    return;
  }
  for (const key of QUERY_CACHE.keys()) {
    if (key.startsWith(prefix)) {
      QUERY_CACHE.delete(key);
    }
  }
}

export function invalidateApplicationCaches(jobId: string, appId?: string): void {
  invalidateQueryCache('jobs:summaries');
  invalidateQueryCache(`job:${jobId}`);
  invalidateQueryCache(`hr-apps:${jobId}:`);
  if (appId) {
    invalidateQueryCache(`hr-app-detail:${appId}`);
  }
}

function safeJsonParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function summarizeApps(
  appList: Array<{ status: string; analysisStatus: string }>
): JobSummary['stats'] {
  let newCount = 0;
  let shortlistedCount = 0;
  let rejectedCount = 0;
  let failedAnalysisCount = 0;

  for (const app of appList) {
    if (app.status === 'new') newCount += 1;
    else if (app.status === 'shortlisted') shortlistedCount += 1;
    else if (app.status === 'rejected') rejectedCount += 1;

    if (app.analysisStatus === 'failed') failedAnalysisCount += 1;
  }

  return {
    totalApplications: appList.length,
    newCount,
    shortlistedCount,
    rejectedCount,
    failedAnalysisCount,
  };
}

export async function listJobSummaries(database: AtsDatabase): Promise<JobSummary[]> {
  const cacheKey = 'jobs:summaries';
  const cached = getCached<JobSummary[]>(cacheKey);
  if (cached) {
    return cached;
  }

  const [allJobs, allReqs, allApps] = await Promise.all([
    database.select().from(jobs),
    database.select().from(jobRequirements).orderBy(asc(jobRequirements.sortOrder)),
    database
      .select({
        jobId: applications.jobId,
        status: applications.status,
        analysisStatus: applications.analysisStatus,
      })
      .from(applications),
  ]);

  const reqsByJobId = new Map<string, JobRequirementItem[]>();
  for (const r of allReqs) {
    const list = reqsByJobId.get(r.jobId) ?? [];
    list.push({
      id: r.id,
      text: r.text,
      type: r.type,
      sortOrder: r.sortOrder,
    });
    reqsByJobId.set(r.jobId, list);
  }

  const appsByJobId = new Map<
    string,
    Array<{ status: string; analysisStatus: string }>
  >();
  for (const a of allApps) {
    const list = appsByJobId.get(a.jobId) ?? [];
    list.push({ status: a.status, analysisStatus: a.analysisStatus });
    appsByJobId.set(a.jobId, list);
  }

  const sortedJobs = [...allJobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const summaries: JobSummary[] = sortedJobs.map((job) => ({
    id: job.id,
    title: job.title,
    description: job.description,
    createdAt: job.createdAt,
    requirements: reqsByJobId.get(job.id) ?? [],
    stats: summarizeApps(appsByJobId.get(job.id) ?? []),
  }));

  return setCached(cacheKey, summaries);
}

export async function getJobSummaryById(
  database: AtsDatabase,
  jobId: string
): Promise<JobSummary | null> {
  const cacheKey = `job:${jobId}`;
  const cached = getCached<JobSummary | null>(cacheKey);
  if (cached !== null) {
    return cached;
  }

  const [job] = await database.select().from(jobs).where(eq(jobs.id, jobId));
  if (!job) {
    return null;
  }

  const [reqs, jobApps] = await Promise.all([
    database
      .select()
      .from(jobRequirements)
      .where(eq(jobRequirements.jobId, jobId))
      .orderBy(asc(jobRequirements.sortOrder)),
    database
      .select({
        status: applications.status,
        analysisStatus: applications.analysisStatus,
      })
      .from(applications)
      .where(eq(applications.jobId, jobId)),
  ]);

  const summary: JobSummary = {
    id: job.id,
    title: job.title,
    description: job.description,
    createdAt: job.createdAt,
    requirements: reqs.map((r) => ({
      id: r.id,
      text: r.text,
      type: r.type,
      sortOrder: r.sortOrder,
    })),
    stats: summarizeApps(jobApps),
  };

  return setCached(cacheKey, summary);
}

export async function listHrApplicationsForJob(
  database: AtsDatabase,
  jobId: string,
  options?: { statusFilter?: string; search?: string }
): Promise<ApplicationListItem[] | null> {
  const normalizedSearch = (options?.search || '').trim().toLowerCase();
  const statusKey = options?.statusFilter ?? '';
  const cacheKey = `hr-apps:${jobId}:${statusKey}:${normalizedSearch}`;

  const cached = getCached<ApplicationListItem[] | null>(cacheKey);
  if (cached !== null) {
    return cached;
  }

  const [job] = await database.select({ id: jobs.id }).from(jobs).where(eq(jobs.id, jobId));
  if (!job) {
    return null;
  }

  const rows = await database
    .select()
    .from(applications)
    .where(eq(applications.jobId, jobId));

  const items: ApplicationListItem[] = [];
  for (const row of rows) {
    if (statusKey === 'failed' && row.analysisStatus !== 'failed') {
      continue;
    }
    if (
      (statusKey === 'new' ||
        statusKey === 'shortlisted' ||
        statusKey === 'rejected') &&
      row.status !== statusKey
    ) {
      continue;
    }

    const profile = safeJsonParse<CandidateProfile>(row.aiProfileJson);
    const reqEvals = safeJsonParse<RequirementEvaluation[]>(row.aiRequirementsJson) ?? [];

    if (normalizedSearch) {
      const matched =
        row.candidateName.toLowerCase().includes(normalizedSearch) ||
        row.candidateEmail.toLowerCase().includes(normalizedSearch) ||
        (profile?.skills.some((s) => s.toLowerCase().includes(normalizedSearch)) ?? false);
      if (!matched) {
        continue;
      }
    }

    let metCount = 0;
    for (const r of reqEvals) {
      if (r.verdict === 'met') metCount += 1;
    }

    items.push({
      id: row.id,
      jobId: row.jobId,
      candidateName: row.candidateName,
      candidateEmail: row.candidateEmail,
      cvFilename: row.cvFilename,
      status: row.status,
      analysisStatus: row.analysisStatus,
      analysisError: row.analysisError,
      aiScore: row.aiScore,
      aiSummary: row.aiSummary,
      profile,
      requirementsMetCount: metCount,
      requirementsTotalCount: reqEvals.length,
      createdAt: row.createdAt,
      analyzedAt: row.analyzedAt,
    });
  }

  const sorted = sortApplicationsForHr(items);
  return setCached(cacheKey, sorted);
}

export async function getHrApplicationDetailById(
  database: AtsDatabase,
  appId: string
): Promise<ApplicationDetail | null> {
  const cacheKey = `hr-app-detail:${appId}`;
  const cached = getCached<ApplicationDetail | null>(cacheKey);
  if (cached !== null) {
    return cached;
  }

  const [row] = await database
    .select()
    .from(applications)
    .where(eq(applications.id, appId));

  if (!row) {
    return null;
  }

  const [job] = await database.select().from(jobs).where(eq(jobs.id, row.jobId));
  const profile = safeJsonParse<CandidateProfile>(row.aiProfileJson);
  const reqEvals = safeJsonParse<RequirementEvaluation[]>(row.aiRequirementsJson);

  let metCount = 0;
  if (reqEvals) {
    for (const r of reqEvals) {
      if (r.verdict === 'met') metCount += 1;
    }
  }

  const analysis: AiAnalysisOutput | null =
    row.analysisStatus === 'completed' &&
    profile &&
    reqEvals &&
    row.aiSummary !== null &&
    row.aiScore !== null
      ? {
          profile,
          requirements: reqEvals,
          summary: row.aiSummary,
          score: row.aiScore,
        }
      : null;

  const detail: ApplicationDetail = {
    id: row.id,
    jobId: row.jobId,
    jobTitle: job?.title ?? 'Lowongan',
    candidateName: row.candidateName,
    candidateEmail: row.candidateEmail,
    cvFilename: row.cvFilename,
    cvFileSize: row.cvFileSize,
    cvText: row.cvText,
    status: row.status,
    analysisStatus: row.analysisStatus,
    analysisError: row.analysisError,
    aiScore: row.aiScore,
    aiSummary: row.aiSummary,
    profile,
    requirementsMetCount: metCount,
    requirementsTotalCount: reqEvals?.length ?? 0,
    createdAt: row.createdAt,
    analyzedAt: row.analyzedAt,
    analysis,
  };

  return setCached(cacheKey, detail);
}

export async function updateApplicationStatus(
  database: AtsDatabase,
  appId: string,
  nextStatus: ApplicationStatus
): Promise<ApplicationDetail | null> {
  const [updated] = await database
    .update(applications)
    .set({ status: nextStatus })
    .where(eq(applications.id, appId))
    .returning();

  if (!updated) {
    return null;
  }

  invalidateApplicationCaches(updated.jobId, updated.id);
  return getHrApplicationDetailById(database, updated.id);
}