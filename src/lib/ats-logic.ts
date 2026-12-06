import { z } from 'zod';
import type {
  AiAnalysisOutput,
  JobRequirementItem,
  RequirementEvaluation,
  Verdict,
} from './types.ts';

export const RequirementTypeSchema = z.enum(['must', 'nice']);
export const ApplicationStatusSchema = z.enum(['new', 'shortlisted', 'rejected']);
export const AnalysisStatusSchema = z.enum(['pending', 'completed', 'failed']);
export const VerdictSchema = z.enum(['met', 'partial', 'not_met']);

export const CreateJobRequirementSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, 'Requirement minimal 2 karakter')
    .max(300, 'Requirement maksimal 300 karakter'),
  type: RequirementTypeSchema,
});

export const CreateJobSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Judul lowongan minimal 2 karakter')
    .max(150, 'Judul lowongan maksimal 150 karakter'),
  description: z
    .string()
    .trim()
    .min(5, 'Deskripsi lowongan minimal 5 karakter')
    .max(5000, 'Deskripsi lowongan maksimal 5000 karakter'),
  requirements: z
    .array(CreateJobRequirementSchema)
    .min(1, 'Minimal harus ada 1 requirement')
    .max(25, 'Maksimal 25 requirement per lowongan'),
});

export const UpdateApplicationStatusSchema = z.object({
  status: ApplicationStatusSchema,
});

export const CandidateApplicationFieldsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter')
    .max(120, 'Nama lengkap maksimal 120 karakter'),
  email: z
    .string()
    .trim()
    .email('Format email tidak valid')
    .max(180, 'Email terlalu panjang'),
});

const numericFromJson = (min: number, max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val)) ? Number(val) : val),
    z.number().min(min).max(max)
  );

export const AiProfileSchema = z.object({
  name: z.string().trim().min(1).max(160),
  years_experience: numericFromJson(0, 60),
  skills: z.array(z.string().trim().min(1).max(80)).max(50),
  education: z.string().trim().min(1).max(240),
});

export const AiRequirementEvalSchema = z.object({
  requirement: z.string().trim().min(1),
  type: RequirementTypeSchema,
  verdict: VerdictSchema,
  evidence: z.string().trim(),
});

export const AiAnalysisOutputSchema = z.object({
  profile: AiProfileSchema,
  requirements: z.array(AiRequirementEvalSchema).min(1),
  summary: z.string().trim().min(10).max(2000),
  score: numericFromJson(0, 100),
});

/**
 * Checks whether a buffer starts with the PDF magic header `%PDF-`
 * within the first 1024 bytes (to tolerate leading BOM or whitespace).
 */
export function isPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 5) {
    return false;
  }
  const headLen = Math.min(bytes.length, 1024);
  const decoder = new TextDecoder('ascii', { fatal: false });
  const header = decoder.decode(bytes.subarray(0, headLen));
  return header.includes('%PDF-');
}

/**
 * Validates extracted PDF text to reject empty, corrupted, or scanned-image PDFs
 * with a clear, actionable message for candidates.
 */
export function validateExtractedPdfText(
  rawText: string
): { ok: true; text: string } | { ok: false; error: string } {
  const cleaned = rawText
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const nonWhitespace = cleaned.replace(/\s+/g, '');
  if (nonWhitespace.length < 50) {
    return {
      ok: false,
      error:
        'File PDF tidak mengandung teks yang dapat dibaca (kemungkinan hasil scan gambar, terenkripsi, atau kosong). Mohon unggah CV PDF berbasis teks.',
    };
  }

  const alphaNumCount = (cleaned.match(/[a-zA-Z0-9]/g) || []).length;
  if (alphaNumCount < 30 || alphaNumCount / nonWhitespace.length < 0.35) {
    return {
      ok: false,
      error:
        'Teks pada file PDF tampak rusak atau tidak terbaca dengan jelas. Pastikan CV diekspor langsung sebagai PDF teks.',
    };
  }

  return { ok: true, text: cleaned };
}

/**
 * Strips markdown fences or leading/trailing commentary if an LLM includes them.
 */
export function extractJsonFromModelText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Parses and validates model output, aligns it to job requirements, and caps scores
 * when required criteria are missing. These guardrails do not verify factual accuracy.
 */
export function parseAndValidateAnalysisOutput(
  rawText: string,
  jobRequirements: JobRequirementItem[]
): AiAnalysisOutput {
  if (jobRequirements.length === 0) {
    throw new Error('Lowongan tidak memiliki requirement untuk dievaluasi.');
  }

  const jsonString = extractJsonFromModelText(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('Output AI bukan format JSON yang valid.');
  }

  const validated = AiAnalysisOutputSchema.safeParse(parsed);
  if (!validated.success) {
    const issueSummary = validated.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join('; ');
    throw new Error(`Struktur output AI tidak sesuai skema: ${issueSummary}`);
  }

  const aiData = validated.data;

  // Align returned requirement evaluations strictly to the job's canonical requirement list & types.
  const alignedRequirements: RequirementEvaluation[] = jobRequirements.map((jobReq, index) => {
    const normTarget = normalizeText(jobReq.text);
    const exactMatch = aiData.requirements.find(
      (r) => normalizeText(r.requirement) === normTarget
    );
    const fuzzyMatch =
      exactMatch ??
      aiData.requirements.find((r) => {
        const normR = normalizeText(r.requirement);
        if (normR.length < 8 || normTarget.length < 8) {
          return false;
        }
        return normR.includes(normTarget.slice(0, 24)) || normTarget.includes(normR.slice(0, 24));
      }) ??
      aiData.requirements[index];

    const verdict: Verdict = fuzzyMatch ? fuzzyMatch.verdict : 'not_met';
    const rawEvidence = fuzzyMatch?.evidence?.trim() || '';
    const evidence =
      rawEvidence.length > 0
        ? rawEvidence
        : verdict === 'not_met'
          ? 'Tidak ditemukan bukti pendukung pada CV.'
          : 'Disebutkan secara implisit pada CV.';

    return {
      requirement: jobReq.text,
      type: jobReq.type,
      verdict,
      evidence,
    };
  });

  // Calibrated scoring guardrail to protect HR from inflated or prompt-injected scores
  const mustReqs = alignedRequirements.filter((r) => r.type === 'must');
  const mustMet = mustReqs.filter((r) => r.verdict === 'met').length;
  const mustPartial = mustReqs.filter((r) => r.verdict === 'partial').length;
  const mustNotMet = mustReqs.filter((r) => r.verdict === 'not_met').length;
  const mustAllNotMet = mustReqs.length > 0 && mustNotMet === mustReqs.length;
  const allReqsNotMet = alignedRequirements.every((r) => r.verdict === 'not_met');

  let calibratedScore = Math.round(Math.min(100, Math.max(0, aiData.score)));

  if (allReqsNotMet) {
    calibratedScore = Math.min(calibratedScore, 20);
  } else if (mustAllNotMet) {
    calibratedScore = Math.min(calibratedScore, 35);
  } else if (mustNotMet >= 2) {
    calibratedScore = Math.min(calibratedScore, 55);
  } else if (mustNotMet === 1) {
    calibratedScore = Math.min(calibratedScore, 75);
  } else if (mustReqs.length > 0 && mustMet === 0) {
    calibratedScore = Math.min(calibratedScore, 65);
  } else if (mustPartial > 0) {
    calibratedScore = Math.min(calibratedScore, 88);
  }

  return {
    profile: {
      name: aiData.profile.name,
      years_experience: Math.round(aiData.profile.years_experience * 10) / 10,
      skills: Array.from(new Set(aiData.profile.skills)),
      education: aiData.profile.education,
    },
    requirements: alignedRequirements,
    summary: aiData.summary,
    score: calibratedScore,
  };
}

/**
 * Sorts candidates for the HR dashboard: highest AI score first,
 * completed analyses ahead of pending/failed, newest submission on tie.
 */
export function sortApplicationsForHr<
  T extends { aiScore: number | null; analysisStatus: string; createdAt: string },
>(apps: T[]): T[] {
  return [...apps].sort((a, b) => {
    const aHasScore = a.analysisStatus === 'completed' && a.aiScore !== null;
    const bHasScore = b.analysisStatus === 'completed' && b.aiScore !== null;

    if (aHasScore && bHasScore) {
      if ((b.aiScore ?? 0) !== (a.aiScore ?? 0)) {
        return (b.aiScore ?? 0) - (a.aiScore ?? 0);
      }
    } else if (aHasScore !== bHasScore) {
      return aHasScore ? -1 : 1;
    }

    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function sanitizeCvTextForPrompt(text: string, maxChars = 24000): string {
  const sanitized = text.replace(/\u0000/g, '').trim();
  if (sanitized.length <= maxChars) {
    return sanitized;
  }
  return `${sanitized.slice(0, maxChars)}\n\n[CV dipotong karena melebihi batas karakter]`;
}

export function slugifyJobId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'job'}-${suffix}`;
}
