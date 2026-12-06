import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import type {
  AnalysisStatus,
  ApplicationStatus,
  RequirementEvaluation,
  RequirementType,
  Verdict,
} from '../lib/types';

export function CandidateStatusLabel({ status }: { status: ApplicationStatus }) {
  if (status === 'shortlisted') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        <span>Shortlisted</span>
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
        <span>Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-800 whitespace-nowrap">
      <CircleDot className="h-3.5 w-3.5 shrink-0 text-violet-600" aria-hidden="true" />
      <span>Baru</span>
    </span>
  );
}

export function AnalysisStatusLabel({ status }: { status: AnalysisStatus }) {
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
        <span>Analisis Gagal</span>
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
        <span>Menunggu Analisis</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800 whitespace-nowrap">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
      <span>Selesai</span>
    </span>
  );
}

export function RequirementTypeLabel({ type }: { type: RequirementType }) {
  if (type === 'must') {
    return (
      <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-800 whitespace-nowrap">
        Wajib
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800 whitespace-nowrap">
      Nilai Tambah
    </span>
  );
}

export function VerdictLabel({ verdict }: { verdict: Verdict }) {
  if (verdict === 'met') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        <span>Terpenuhi</span>
      </span>
    );
  }
  if (verdict === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
        <MinusCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
        <span>Sebagian</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
      <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
      <span>Tidak Terpenuhi</span>
    </span>
  );
}

export function ScoreDisplay({
  score,
  analysisStatus,
  size = 'sm',
  showBar = false,
}: {
  score: number | null;
  analysisStatus: AnalysisStatus;
  size?: 'sm' | 'lg';
  showBar?: boolean;
}) {
  if (analysisStatus === 'failed' || score === null) {
    return (
      <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">
        —
      </span>
    );
  }

  const colorClass =
    score >= 80
      ? 'text-emerald-700'
      : score >= 60
        ? 'text-amber-700'
        : 'text-rose-700';

  const barBgClass =
    score >= 80
      ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500'
      : score >= 60
        ? 'bg-gradient-to-r from-amber-500 to-orange-500'
        : 'bg-gradient-to-r from-rose-500 to-red-600';

  if (size === 'lg') {
    return (
      <div className="flex items-baseline gap-1">
        <span
          className={`font-mono text-4xl font-semibold tracking-tight tabular-nums ${colorClass}`}
        >
          {score}
        </span>
        <span className="font-mono text-sm text-slate-400 tabular-nums">/100</span>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-end gap-1.5">
      <span className={`font-mono text-sm font-bold tabular-nums ${colorClass}`}>
        {score}
        <span className="text-xs font-normal text-slate-400">/100</span>
      </span>
      {showBar && (
        <div
          className="h-1.5 w-16 overflow-hidden rounded-sm bg-slate-100"
          aria-hidden="true"
        >
          <div
            className={`h-full transition-all duration-300 ${barBgClass}`}
            style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function ScoreRadialGauge({
  score,
  requirements,
}: {
  score: number;
  requirements: RequirementEvaluation[];
}) {
  const clamped = Math.min(100, Math.max(0, score));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 80 ? '#059669' : clamped >= 60 ? '#d97706' : '#e11d48';
  const textColor =
    clamped >= 80
      ? 'text-emerald-700'
      : clamped >= 60
        ? 'text-amber-700'
        : 'text-rose-700';

  const mustReqs = requirements.filter((r) => r.type === 'must');
  const niceReqs = requirements.filter((r) => r.type === 'nice');
  const mustMet = mustReqs.filter((r) => r.verdict === 'met').length;
  const niceMet = niceReqs.filter((r) => r.verdict === 'met').length;

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="6"
          />
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`font-mono text-2xl font-bold leading-none tabular-nums ${textColor}`}
          >
            {clamped}
          </span>
          <span className="mt-0.5 font-mono text-[10px] font-medium text-slate-400 tabular-nums">
            / 100
          </span>
        </div>
      </div>

      <div className="min-w-0 space-y-2 text-xs">
        <div className="rounded-md border border-indigo-100 bg-indigo-50/70 px-3 py-1.5">
          <p className="font-semibold text-indigo-800">Syarat Wajib (Must)</p>
          <p className="mt-0.5 font-mono font-bold text-indigo-950 tabular-nums">
            {mustMet}/{mustReqs.length} terpenuhi
          </p>
        </div>
        <div className="rounded-md border border-teal-100 bg-teal-50/70 px-3 py-1.5">
          <p className="font-semibold text-teal-800">Nilai Tambah (Nice)</p>
          <p className="mt-0.5 font-mono font-bold text-teal-950 tabular-nums">
            {niceMet}/{niceReqs.length} terpenuhi
          </p>
        </div>
      </div>
    </div>
  );
}
