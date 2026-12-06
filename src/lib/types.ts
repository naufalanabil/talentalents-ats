export type RequirementType = 'must' | 'nice';
export type ApplicationStatus = 'new' | 'shortlisted' | 'rejected';
export type AnalysisStatus = 'pending' | 'completed' | 'failed';
export type Verdict = 'met' | 'partial' | 'not_met';

export interface JobRequirementItem {
  id?: string;
  text: string;
  type: RequirementType;
  sortOrder?: number;
}

export interface JobSummary {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  requirements: JobRequirementItem[];
  stats: {
    totalApplications: number;
    newCount: number;
    shortlistedCount: number;
    rejectedCount: number;
    failedAnalysisCount: number;
  };
}

export interface CandidateProfile {
  name: string;
  years_experience: number;
  skills: string[];
  education: string;
}

export interface RequirementEvaluation {
  requirement: string;
  type: RequirementType;
  verdict: Verdict;
  evidence: string;
}

export interface AiAnalysisOutput {
  profile: CandidateProfile;
  requirements: RequirementEvaluation[];
  summary: string;
  score: number;
  model?: string;
}

export interface ApplicationListItem {
  id: string;
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  cvFilename: string;
  status: ApplicationStatus;
  analysisStatus: AnalysisStatus;
  analysisError: string | null;
  aiModel: string | null;
  aiScore: number | null;
  aiSummary: string | null;
  profile: CandidateProfile | null;
  requirementsMetCount: number;
  requirementsTotalCount: number;
  createdAt: string;
  analyzedAt: string | null;
}

export interface ApplicationDetail extends ApplicationListItem {
  jobTitle: string;
  cvFileSize: number;
  cvText: string;
  analysis: AiAnalysisOutput | null;
}

export interface CandidateApplyResponse {
  id: string;
  jobId: string;
  jobTitle: string;
  candidateName: string;
  candidateEmail: string;
  cvFilename: string;
  status: 'received';
  createdAt: string;
}
