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

export async function listJobSummaries(database: AtsDatabase): Promise<JobSummary[]> {
  const allJobs = await database.select().from(jobs);
  const allReqs = await database
    .select()
    .from(jobRequirements)
    .orderBy(asc(jobRequirements.sortOrder));
  const allApps = await database
    .select({
      jobId: applications.jobId,
      status: applications.status,
      analysisStatus: applications.analysisStatus,
    })
    .from(applications);

  const sortedJobs = [...allJobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return sortedJobs.map((job) => {
    const reqs: JobRequirementItem[] = allReqs
      .filter((r) => r.jobId === job.id)
      .map((r) => ({
        id: r.id,
        text: r.text,
        type: r.type,
        sortOrder: r.sortOrder,
      }));

    const jobApps = allApps.filter((a) => a.jobId === job.id);
    return {
      id: job.id,
      title: job.title,
      description: job.description,
      createdAt: job.createdAt,
      requirements: reqs,
      stats: {
        totalApplications: jobApps.length,
        newCount: jobApps.filter((a) => a.status === 'new').length,
        shortlistedCount: jobApps.filter((a) => a.status === 'shortlisted').length,
        rejectedCount: jobApps.filter((a) => a.status === 'rejected').length,
        failedAnalysisCount: jobApps.filter((a) => a.analysisStatus === 'failed').length,
      },
    };
  });
}

export async function getJobSummaryById(
  database: AtsDatabase,
  jobId: string
): Promise<JobSummary | null> {
  const [job] = await database.select().from(jobs).where(eq(jobs.id, jobId));
  if (!job) {
    return null;
  }

  const reqs = await database
    .select()
    .from(jobRequirements)
    .where(eq(jobRequirements.jobId, jobId))
    .orderBy(asc(jobRequirements.sortOrder));

  const jobApps = await database
    .select({
      status: applications.status,
      analysisStatus: applications.analysisStatus,
    })
    .from(applications)
    .where(eq(applications.jobId, jobId));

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
    stats: {
      totalApplications: jobApps.length,
      newCount: jobApps.filter((a) => a.status === 'new').length,
      shortlistedCount: jobApps.filter((a) => a.status === 'shortlisted').length,
      rejectedCount: jobApps.filter((a) => a.status === 'rejected').length,
      failedAnalysisCount: jobApps.filter((a) => a.analysisStatus === 'failed').length,
    },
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

  let items: ApplicationListItem[] = rows.map((row) => {
    const profile = safeJsonParse<CandidateProfile>(row.aiProfileJson);
    const reqEvals = safeJsonParse<RequirementEvaluation[]>(row.aiRequirementsJson) ?? [];
    const metCount = reqEvals.filter((r) => r.verdict === 'met').length;

    return {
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
    };
  });

  const statusFilter = options?.statusFilter;
  if (statusFilter === 'failed') {
    items = items.filter((i) => i.analysisStatus === 'failed');
  } else if (
    statusFilter === 'new' ||
    statusFilter === 'shortlisted' ||
    statusFilter === 'rejected'
  ) {
    items = items.filter((i) => i.status === statusFilter);
  }

  const search = (options?.search || '').trim().toLowerCase();
  if (search) {
    items = items.filter(
      (i) =>
        i.candidateName.toLowerCase().includes(search) ||
        i.candidateEmail.toLowerCase().includes(search) ||
        (i.profile?.skills.some((s) => s.toLowerCase().includes(search)) ?? false)
    );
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