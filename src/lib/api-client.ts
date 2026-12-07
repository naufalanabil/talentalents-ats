import type {
  AiAnalysisOutput,
  ApplicationDetail,
  ApplicationListItem,
  ApplicationStatus,
  CandidateApplyResponse,
  JobSummary,
  RequirementType,
} from './types';

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (HTTP ${res.status})`);
  }
  return data;
}

export async function fetchJobs(): Promise<JobSummary[]> {
  const res = await fetch('/api/jobs', { cache: 'no-store' });
  const data = await parseJsonOrThrow<{ jobs: JobSummary[] }>(res);
  return data.jobs;
}

export async function fetchJob(jobId: string): Promise<JobSummary> {
  const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, { cache: 'no-store' });
  const data = await parseJsonOrThrow<{ job: JobSummary }>(res);
  return data.job;
}

export async function createJob(payload: {
  title: string;
  description: string;
  requirements: Array<{ text: string; type: RequirementType }>;
}): Promise<JobSummary> {
  const res = await fetch('/api/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ job: JobSummary }>(res);
  return data.job;
}

export async function deleteJob(jobId: string): Promise<{ ok: boolean; id: string }> {
  const res = await fetch(`/api/hr/jobs/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
  });
  return parseJsonOrThrow(res);
}

export async function submitApplication(
  jobId: string,
  payload: { name: string; email: string; cv: File }
): Promise<CandidateApplyResponse> {
  const formData = new FormData();
  formData.append('name', payload.name);
  formData.append('email', payload.email);
  formData.append('cv', payload.cv);

  const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/apply`, {
    method: 'POST',
    body: formData,
  });
  const data = await parseJsonOrThrow<{ application: CandidateApplyResponse }>(res);
  return data.application;
}

export async function fetchJobApplications(
  jobId: string,
  filters?: { status?: string; search?: string }
): Promise<ApplicationListItem[]> {
  const params = new URLSearchParams();
  if (filters?.status && filters.status !== 'all') {
    params.set('status', filters.status);
  }
  if (filters?.search?.trim()) {
    params.set('search', filters.search.trim());
  }
  const qs = params.toString();
  const url = `/api/hr/jobs/${encodeURIComponent(jobId)}/applications${qs ? `?${qs}` : ''}`;
  const res = await fetch(url, { cache: 'no-store' });
  const data = await parseJsonOrThrow<{ applications: ApplicationListItem[] }>(res);
  return data.applications;
}

export async function fetchApplicationDetail(appId: string): Promise<ApplicationDetail> {
  const res = await fetch(`/api/hr/applications/${encodeURIComponent(appId)}`, {
    cache: 'no-store',
  });
  const data = await parseJsonOrThrow<{ application: ApplicationDetail }>(res);
  return data.application;
}

export async function deleteApplication(
  appId: string
): Promise<{ ok: boolean; id: string }> {
  const res = await fetch(`/api/hr/applications/${encodeURIComponent(appId)}`, {
    method: 'DELETE',
  });
  return parseJsonOrThrow(res);
}

export async function updateApplicationStatus(
  appId: string,
  status: ApplicationStatus
): Promise<{ ok: boolean; id: string; status: ApplicationStatus }> {
  const res = await fetch(`/api/hr/applications/${encodeURIComponent(appId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  return parseJsonOrThrow(res);
}

export async function reanalyzeApplication(appId: string): Promise<{
  ok: boolean;
  analysisStatus: 'completed' | 'failed';
  analysis?: AiAnalysisOutput;
  error?: string;
  analyzedAt: string;
}> {
  const res = await fetch(`/api/hr/applications/${encodeURIComponent(appId)}/reanalyze`, {
    method: 'POST',
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    analysisStatus?: 'completed' | 'failed';
    analysis?: AiAnalysisOutput;
    error?: string;
    analyzedAt?: string;
  };
  if (!res.ok && data.analysisStatus !== 'failed') {
    throw new Error(data.error || `Gagal menjalankan ulang analisis (HTTP ${res.status})`);
  }
  return {
    ok: Boolean(data.ok),
    analysisStatus: data.analysisStatus ?? 'failed',
    analysis: data.analysis,
    error: data.error,
    analyzedAt: data.analyzedAt ?? new Date().toISOString(),
  };
}
