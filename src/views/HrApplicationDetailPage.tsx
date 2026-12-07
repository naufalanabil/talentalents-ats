'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  RefreshCw,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  deleteApplication,
  fetchApplicationDetail,
  reanalyzeApplication,
  updateApplicationStatus,
} from '../lib/api-client';
import type { ApplicationDetail, ApplicationStatus } from '../lib/types';
import {
  AnalysisStatusLabel,
  CandidateStatusLabel,
  RequirementTypeLabel,
  ScoreRadialGauge,
  VerdictLabel,
} from '../components/StatusIndicator';
import { ErrorBanner, TableSkeleton } from '../components/States';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function HrApplicationDetailPage({ initialApp }: { initialApp?: ApplicationDetail }) {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : Array.isArray(params?.id) ? params.id[0] : '';

  const [app, setApp] = useState<ApplicationDetail | null>(initialApp ?? null);
  const [loading, setLoading] = useState(initialApp === undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showRawCv, setShowRawCv] = useState(false);
  const [copiedCv, setCopiedCv] = useState(false);

  async function loadDetail(silent = false) {
    if (!id) return;
    if (!silent) {
      setLoading(true);
    }
    setLoadError(null);
    try {
      const data = await fetchApplicationDetail(id);
      setApp(data);
    } catch (err) {
      if (!silent) {
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat detail kandidat.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (initialApp && initialApp.id === id) {
      setApp(initialApp);
    }
  }, [id, initialApp]);

  useEffect(() => {
    void loadDetail(Boolean(initialApp && initialApp.id === id));
  }, [id]);

  async function handleStatusUpdate(nextStatus: ApplicationStatus) {
    if (!app) return;
    setActionError(null);
    setUpdatingStatus(true);
    try {
      await updateApplicationStatus(app.id, nextStatus);
      setApp({ ...app, status: nextStatus });
      router.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleReanalyze() {
    if (!app) return;
    setActionError(null);
    setReanalyzing(true);
    try {
      const result = await reanalyzeApplication(app.id);
      if (!result.ok) {
        setActionError(result.error || 'Analisis ulang gagal dijalankan.');
      }
      const updated = await fetchApplicationDetail(app.id);
      setApp(updated);
      router.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menjalankan ulang analisis.');
    } finally {
      setReanalyzing(false);
    }
  }

  async function handleDeleteApplication() {
    if (!app) return;
    const confirmed = window.confirm(
      `Hapus kandidat "${app.candidateName}"? Lamaran, CV, dan hasil analisisnya akan dihapus permanen.`
    );
    if (!confirmed) {
      return;
    }

    setActionError(null);
    setDeleting(true);
    try {
      await deleteApplication(app.id);
      router.push(`/hr/jobs/${app.jobId}`);
      router.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghapus kandidat.');
    } finally {
      setDeleting(false);
    }
  }

  async function handleCopyCv() {
    if (!app) return;
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(app.cvText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = app.cvText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedCv(true);
      setTimeout(() => setCopiedCv(false), 1800);
    } else {
      setActionError('Browser memblokir salin otomatis. Anda dapat menyalin teks langsung dari panel CV di bawah.');
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-5">
        <Link
          href={app ? `/hr/jobs/${app.jobId}` : '/hr'}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 transition-colors hover:text-indigo-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{app ? `Kembali ke Kandidat ${app.jobTitle}` : 'Kembali ke Dashboard HR'}</span>
        </Link>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : loadError || !app ? (
        <ErrorBanner
          message={loadError || 'Lamaran kandidat tidak ditemukan.'}
          onRetry={() => void loadDetail()}
        />
      ) : (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-lg border border-indigo-200/80 bg-gradient-to-r from-white via-indigo-50/45 to-emerald-50/45 shadow-xs">
            <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-500" />
            <div className="p-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                      {app.candidateName}
                    </h1>
                    <CandidateStatusLabel status={app.status} />
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                    <span>{app.candidateEmail}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-indigo-700">Posisi: {app.jobTitle}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {app.cvFilename} ({formatBytes(app.cvFileSize)})
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDeleteApplication()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-800 whitespace-nowrap transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{deleting ? 'Menghapus...' : 'Hapus Kandidat'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={updatingStatus || app.status === 'shortlisted'}
                    onClick={() => void handleStatusUpdate('shortlisted')}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-md px-4 text-xs font-semibold whitespace-nowrap transition-colors ${
                      app.status === 'shortlisted'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    } disabled:cursor-default disabled:opacity-85`}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Shortlist</span>
                  </button>

                  <button
                    type="button"
                    disabled={updatingStatus || app.status === 'rejected'}
                    onClick={() => void handleStatusUpdate('rejected')}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-md px-4 text-xs font-semibold whitespace-nowrap transition-colors ${
                      app.status === 'rejected'
                        ? 'bg-rose-600 text-white'
                        : 'border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                    } disabled:cursor-default disabled:opacity-85`}
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Reject</span>
                  </button>

                  {app.status !== 'new' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusUpdate('new')}
                      className="inline-flex h-10 items-center gap-1.5 rounded-md border border-violet-200 bg-violet-50 px-3 text-xs font-semibold text-violet-800 whitespace-nowrap hover:bg-violet-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kembalikan ke Baru</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={reanalyzing}
                    onClick={() => void handleReanalyze()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-3.5 text-xs font-semibold text-indigo-800 whitespace-nowrap transition-colors hover:bg-indigo-100 disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${reanalyzing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{reanalyzing ? 'Menganalisis...' : 'Jalankan Ulang Analisis'}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {actionError && <ErrorBanner message={actionError} />}

          {app.analysisStatus === 'failed' && (
            <section
              role="alert"
              className="flex flex-col gap-4 rounded-lg border border-rose-200 bg-rose-50 p-6 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-base font-semibold text-rose-950">
                    Analisis AI Belum Berhasil Diselesaikan
                  </h2>
                  <p className="mt-1 text-sm text-rose-900">
                    {app.analysisError ||
                      'Terjadi kendala saat menganalisis CV kandidat ini. Data lamaran tetap tersimpan aman dan dapat dijalankan ulang kapan saja.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={reanalyzing}
                onClick={() => void handleReanalyze()}
                className="inline-flex h-10 items-center gap-2 self-start rounded-md bg-rose-700 px-4 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-rose-800 disabled:opacity-60 sm:self-center"
              >
                <RefreshCw
                  className={`h-4 w-4 ${reanalyzing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{reanalyzing ? 'Menjalankan Ulang...' : 'Jalankan Ulang Analisis'}</span>
              </button>
            </section>
          )}

          {app.analysis && (
            <>
              <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="overflow-hidden rounded-lg border border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/25 to-sky-50/40 shadow-xs lg:col-span-7">
                  <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500" />
                  <div className="p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
                      <ScoreRadialGauge
                        score={app.analysis.score}
                        requirements={app.analysis.requirements}
                      />
                      <div className="self-start text-right">
                        <p className="text-xs font-semibold text-indigo-800">Skor bantuan AI</p>
                        <AnalysisStatusLabel status={app.analysisStatus} />
                        <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                          {app.requirementsMetCount}/{app.requirementsTotalCount} total terpenuhi
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950">
                      Skor dan penilaian dibuat AI sebagai bahan bantu, bukan keputusan otomatis.
                      Verifikasi CV asli dan bukti tiap persyaratan sebelum mengambil keputusan.
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Model: {app.aiModel ?? 'Tidak tercatat untuk analisis sebelumnya'} ·
                      {' '}Dianalisis: {app.analyzedAt
                        ? new Date(app.analyzedAt).toLocaleString('id-ID', {
                            timeZone: 'Asia/Jakarta',
                          })
                        : '—'}
                    </p>

                    <div className="mt-5">
                      <h2 className="font-display text-sm font-semibold text-indigo-950">
                        Ringkasan Evaluasi untuk HR
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-slate-700">
                        {app.analysis.summary}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-lg border border-indigo-200/80 bg-white shadow-xs lg:col-span-5">
                  <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500" />
                  <div className="p-6">
                    <h2 className="font-display text-sm font-bold text-indigo-950">
                      Profil Kandidat (Ekstraksi CV)
                    </h2>

                    <dl className="mt-4 divide-y divide-slate-100 text-sm">
                      <div className="flex justify-between gap-4 py-2.5">
                        <dt className="text-slate-500">Nama Terdeteksi</dt>
                        <dd className="font-semibold text-slate-900 text-right">
                          {app.analysis.profile.name}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-2.5">
                        <dt className="text-slate-500">Pengalaman Relevan</dt>
                        <dd className="font-mono font-bold text-indigo-700 tabular-nums text-right">
                          {app.analysis.profile.years_experience} tahun
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-2.5">
                        <dt className="text-slate-500 shrink-0">Pendidikan</dt>
                        <dd className="text-slate-900 text-right">
                          {app.analysis.profile.education}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <p className="text-xs font-semibold text-violet-700">Keahlian Utama</p>
                      {app.analysis.profile.skills.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {app.analysis.profile.skills.map((skill, idx) => {
                            const tagColor =
                              idx % 3 === 0
                                ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                                : idx % 3 === 1
                                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                                  : 'border-teal-200 bg-teal-50 text-teal-800';
                            return (
                              <span
                                key={skill}
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${tagColor}`}
                              >
                                {skill}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-1.5 text-sm text-slate-600">Tidak tercantum</p>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              <section className="overflow-hidden rounded-lg border border-indigo-200/80 bg-white shadow-xs">
                <div className="bg-gradient-to-r from-indigo-900 via-violet-900 to-teal-800 px-6 py-4 text-white">
                  <h2 className="font-display text-base font-bold">
                    Penilaian Per Requirement &amp; Bukti CV
                  </h2>
                  <p className="mt-0.5 text-xs text-indigo-100">
                    Bukti yang dipilih AI dari teks CV; bukan kutipan terverifikasi otomatis.
                    Periksa kembali pada CV asli.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-indigo-100 bg-indigo-50/80 text-xs font-semibold text-indigo-950">
                        <th scope="col" className="px-6 py-3 w-[32%]">
                          Requirement
                        </th>
                        <th scope="col" className="px-4 py-3 w-[12%]">
                          Kategori
                        </th>
                        <th scope="col" className="px-4 py-3 w-[16%]">
                          Penilaian
                        </th>
                        <th scope="col" className="px-6 py-3 w-[40%]">
                          Bukti dari CV
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {app.analysis.requirements.map((item, idx) => (
                        <tr
                          key={idx}
                          className={`align-top ${
                            item.verdict === 'met'
                              ? 'bg-emerald-50/45 border-l-4 border-l-emerald-500'
                              : item.verdict === 'partial'
                                ? 'bg-amber-50/50 border-l-4 border-l-amber-500'
                                : 'bg-rose-50/45 border-l-4 border-l-rose-500'
                          }`}
                        >
                          <td className="px-6 py-4 font-medium text-slate-900">
                            {item.requirement}
                          </td>
                          <td className="px-4 py-4">
                            <RequirementTypeLabel type={item.type} />
                          </td>
                          <td className="px-4 py-4">
                            <VerdictLabel verdict={item.verdict} />
                          </td>
                          <td className="px-6 py-4 text-sm leading-relaxed text-slate-700">
                            {item.evidence}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between gap-4 px-6 py-4">
              <button
                type="button"
                onClick={() => setShowRawCv((v) => !v)}
                aria-expanded={showRawCv}
                className="flex flex-1 items-center justify-between text-left text-sm font-semibold text-indigo-950 hover:text-indigo-700"
              >
                <span>
                  Teks CV Hasil Ekstraksi PDF{' '}
                  <span className="ml-2 font-mono text-xs font-normal text-slate-400 tabular-nums">
                    ({app.cvText.length} karakter)
                  </span>
                </span>
                {showRawCv ? (
                  <ChevronUp className="h-4 w-4 text-indigo-500" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-indigo-500" aria-hidden="true" />
                )}
              </button>

              {showRawCv && (
                <button
                  type="button"
                  onClick={() => void handleCopyCv()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 text-xs font-semibold text-indigo-800 whitespace-nowrap hover:bg-indigo-100"
                >
                  {copiedCv ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Salin Teks</span>
                    </>
                  )}
                </button>
              )}
            </div>
            {showRawCv && (
              <div className="border-t border-slate-200 bg-slate-50/70 p-6">
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700">
                  {app.cvText}
                </pre>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
