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

  return sortedJobs.map((job) => ({
    id: job.id,
    title: job.title,
    description: job.description,
    createdAt: job.createdAt,
    requirements: reqsByJobId.get(job.id) ?? [],
    stats: summarizeApps(appsByJobId.get(job.id) ?? []),
  }));
}

export async function getJobSummaryById(
  database: AtsDatabase,
  jobId: string
): Promise<JobSummary | null> {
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

  return {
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
}

export async function listHrApplicationsForJob(
  database: AtsDatabase,
  jobId: string,
  options?: { statusFilter?: string; search?: string }
): Promise<ApplicationListItem[] | null> {
  const [job] = await database.select({ id: jobs.id }).from(jobs).where(eq(jobs.id, jobId));
  if (!job) {
    return null;
  }

  const rows = await database
    .select()
    .from(applications)
    .where(eq(applications.jobId, jobId));

  const statusFilter = options?.statusFilter;
  const search = (options?.search || '').trim().toLowerCase();

  const items: ApplicationListItem[] = [];
  for (const row of rows) {
    if (statusFilter === 'failed' && row.analysisStatus !== 'failed') {
      continue;
    }
    if (
      (statusFilter === 'new' ||
        statusFilter === 'shortlisted' ||
        statusFilter === 'rejected') &&
      row.status !== statusFilter
    ) {
      continue;
    }

    const profile = safeJsonParse<CandidateProfile>(row.aiProfileJson);
    const reqEvals = safeJsonParse<RequirementEvaluation[]>(row.aiRequirementsJson) ?? [];

    if (search) {
      const matched =
        row.candidateName.toLowerCase().includes(search) ||
        row.candidateEmail.toLowerCase().includes(search) ||
        (profile?.skills.some((s) => s.toLowerCase().includes(search)) ?? false);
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

  return sortApplicationsForHr(items);
}

export async function getHrApplicationDetailById(
  database: AtsDatabase,
  appId: string
): Promise<ApplicationDetail | null> {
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

  return {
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
    requirementsMetCount: reqEvals?.filter((r) => r.verdict === 'met').length ?? 0,
    requirementsTotalCount: reqEvals?.length ?? 0,
    createdAt: row.createdAt,
    analyzedAt: row.analyzedAt,
    analysis,
  };
}