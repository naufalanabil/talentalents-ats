'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  deleteApplication,
  fetchJob,
  fetchJobApplications,
  reanalyzeApplication,
  updateApplicationStatus,
} from '../lib/api-client';
import type {
  ApplicationListItem,
  ApplicationStatus,
  JobSummary,
} from '../lib/types';
import {
  AnalysisStatusLabel,
  CandidateStatusLabel,
  RequirementTypeLabel,
  ScoreDisplay,
} from '../components/StatusIndicator';
import { EmptyState, ErrorBanner, TableSkeleton } from '../components/States';

type FilterTab = 'all' | ApplicationStatus | 'failed';

export function HrJobCandidatesPage({
  initialJob,
  initialApps,
}: {
  initialJob?: JobSummary;
  initialApps?: ApplicationListItem[];
}) {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : Array.isArray(params?.id) ? params.id[0] : '';

  const [job, setJob] = useState<JobSummary | null>(initialJob ?? null);
  const [allApps, setAllApps] = useState<ApplicationListItem[]>(initialApps ?? []);
  const [loading, setLoading] = useState(initialJob === undefined || initialApps === undefined);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showJobDetails, setShowJobDetails] = useState(false);
  const [busyAppId, setBusyAppId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const hasInitial = Boolean(initialJob && initialJob.id === id && initialApps !== undefined);

    if (initialJob && initialJob.id === id) {
      setJob(initialJob);
    } else {
      setJob(null);
    }
    if (initialApps !== undefined) {
      setAllApps(initialApps);
    } else {
      setAllApps([]);
    }
    setError(null);
    if (!hasInitial) {
      setLoading(true);
    }

    async function loadPageData() {
      if (!id) return;
      try {
        const [jobData, appsData] = await Promise.all([
          fetchJob(id),
          fetchJobApplications(id),
        ]);
        if (active) {
          setJob(jobData);
          setAllApps(appsData);
        }
      } catch (err) {
        if (active && !hasInitial) {
          setError(err instanceof Error ? err.message : 'Gagal memuat daftar kandidat.');
        }
      } finally {
        if (active && !hasInitial) {
          setLoading(false);
        }
      }
    }

    void loadPageData();
    return () => {
      active = false;
    };
  }, [id, initialJob, initialApps]);

  const counts = useMemo(() => {
    return {
      all: allApps.length,
      new: allApps.filter((a) => a.status === 'new').length,
      shortlisted: allApps.filter((a) => a.status === 'shortlisted').length,
      rejected: allApps.filter((a) => a.status === 'rejected').length,
      failed: allApps.filter((a) => a.analysisStatus === 'failed').length,
    };
  }, [allApps]);

  const visibleApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allApps.filter((app) => {
      if (statusFilter === 'failed') {
        if (app.analysisStatus !== 'failed') return false;
      } else if (statusFilter !== 'all') {
        if (app.status !== statusFilter) return false;
      }

      if (!q) return true;
      return (
        app.candidateName.toLowerCase().includes(q) ||
        app.candidateEmail.toLowerCase().includes(q) ||
        (app.profile?.skills.some((s) => s.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [allApps, statusFilter, searchQuery]);

  async function handleStatusChange(appId: string, nextStatus: ApplicationStatus) {
    setActionError(null);
    setBusyAppId(appId);
    try {
      await updateApplicationStatus(appId, nextStatus);
      setAllApps((prev) =>
        prev.map((item) =>
          item.id === appId ? { ...item, status: nextStatus } : item
        )
      );
      router.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengubah status kandidat.');
    } finally {
      setBusyAppId(null);
    }
  }

  async function handleReanalyze(appId: string) {
    if (!id) return;
    setActionError(null);
    setBusyAppId(appId);
    try {
      const res = await reanalyzeApplication(appId);
      if (!res.ok) {
        setActionError(res.error || 'Analisis ulang gagal diproses.');
      }
      const refreshed = await fetchJobApplications(id);
      setAllApps(refreshed);
      router.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menjalankan ulang analisis.');
    } finally {
      setBusyAppId(null);
    }
  }

  async function handleDeleteApplication(app: ApplicationListItem) {
    const confirmed = window.confirm(
      `Hapus kandidat "${app.candidateName}"? Lamaran, CV, dan hasil analisisnya akan dihapus permanen.`
    );
    if (!confirmed) {
      return;
    }

    setActionError(null);
    setBusyAppId(app.id);
    try {
      await deleteApplication(app.id);
      setAllApps((currentApps) => currentApps.filter((item) => item.id !== app.id));
      router.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghapus kandidat.');
    } finally {
      setBusyAppId(null);
    }
  }

  const filterTabs: Array<{
    key: FilterTab;
    label: string;
    count: number;
    activeClass: string;
  }> = [
    {
      key: 'all',
      label: 'Semua',
      count: counts.all,
      activeClass: 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs',
    },
    {
      key: 'new',
      label: 'Baru',
      count: counts.new,
      activeClass: 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-xs',
    },
    {
      key: 'shortlisted',
      label: 'Shortlisted',
      count: counts.shortlisted,
      activeClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs',
    },
    {
      key: 'rejected',
      label: 'Rejected',
      count: counts.rejected,
      activeClass: 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-xs',
    },
    {
      key: 'failed',
      label: 'Analisis Gagal',
      count: counts.failed,
      activeClass: 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-xs',
    },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/hr"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 transition-colors hover:text-indigo-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Dashboard HR</span>
        </Link>

        {job && (
          <Link
            href={`/jobs/${job.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline"
          >
            <span>Lihat Halaman Lamaran Kandidat</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : error || !job ? (
        <ErrorBanner
          message={error || 'Lowongan tidak ditemukan.'}
          onRetry={() => router.refresh()}
        />
      ) : (
        <>
          <section className="overflow-hidden rounded-lg border border-indigo-200/80 bg-gradient-to-r from-white via-indigo-50/45 to-teal-50/45 shadow-xs">
            <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-fuchsia-500 via-sky-500 to-emerald-500" />
            <div className="p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                    Pipeline Kandidat
                  </p>
                  <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-950 text-balance">
                    {job.title}
                  </h1>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono font-semibold text-slate-700 tabular-nums">
                      {allApps.length} kandidat
                    </span>
                    <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono font-semibold text-indigo-700 tabular-nums">
                      {job.requirements.filter((r) => r.type === 'must').length} syarat wajib
                    </span>
                    <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono font-semibold text-teal-700 tabular-nums">
                      {job.requirements.filter((r) => r.type === 'nice').length} nilai tambah
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowJobDetails((v) => !v)}
                  aria-expanded={showJobDetails}
                  className="inline-flex h-9 items-center gap-1.5 self-start rounded-md border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-semibold text-indigo-800 whitespace-nowrap shrink-0 hover:bg-indigo-100"
                >
                  <span>{showJobDetails ? 'Tutup Detail Lowongan' : 'Lihat Detail & Syarat'}</span>
                  {showJobDetails ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {showJobDetails && (
                <div className="mt-5 border-t border-slate-200 pt-5 text-sm">
                  <p className="leading-relaxed text-slate-700">{job.description}</p>
                  <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                    {job.requirements.map((req, idx) => (
                      <li
                        key={req.id ?? idx}
                        className="flex items-center justify-between gap-4 py-2"
                      >
                        <span className="text-slate-800">{req.text}</span>
                        <RequirementTypeLabel type={req.type} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          <section className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Filter status kandidat"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-indigo-100 bg-white p-1 shadow-xs"
            >
              {filterTabs.map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.key)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? tab.activeClass
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-white/90' : 'text-slate-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="w-full lg:w-72 shrink-0">
              <label htmlFor="hr-candidate-search" className="sr-only">
                Cari kandidat
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-400"
                  aria-hidden="true"
                />
                <input
                  id="hr-candidate-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, email, atau skill..."
                  className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                />
              </div>
            </div>
          </section>

          {actionError && (
            <div className="mt-4">
              <ErrorBanner message={actionError} />
            </div>
          )}

          <section className="mt-4" aria-label="Daftar kandidat pelamar">
            {allApps.length === 0 ? (
              <EmptyState
                title="Belum ada kandidat yang melamar"
                description="Bagikan tautan halaman lamaran kandidat agar pelamar dapat mengunggah CV PDF mereka."
                action={
                  <Link
                    href={`/jobs/${job.id}`}
                    className="inline-flex h-10 items-center rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Buka Form Lamaran Kandidat
                  </Link>
                }
              />
            ) : visibleApps.length === 0 ? (
              <EmptyState
                title="Tidak ada kandidat pada filter ini"
                description="Ubah filter status atau kata kunci pencarian untuk melihat kandidat lainnya."
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('all');
                      setSearchQuery('');
                    }}
                    className="inline-flex h-9 items-center rounded-md border border-indigo-200 bg-white px-4 text-xs font-semibold text-indigo-800 hover:bg-indigo-50"
                  >
                    Tampilkan Semua Kandidat
                  </button>
                }
              />
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {visibleApps.map((app) => {
                    const isBusy = busyAppId === app.id;
                    const isFailed = app.analysisStatus === 'failed';
                    return (
                      <article
                        key={app.id}
                        className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              href={`/hr/applications/${app.id}`}
                              className="font-display text-base font-bold text-slate-950 hover:text-indigo-700"
                            >
                              {app.candidateName}
                            </Link>
                            <p className="mt-0.5 text-xs text-slate-500 truncate">
                              {app.candidateEmail}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Skor AI
                            </span>
                            <ScoreDisplay
                              score={app.aiScore}
                              analysisStatus={app.analysisStatus}
                              showBar
                            />
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          <CandidateStatusLabel status={app.status} />
                          {app.analysisStatus === 'completed' && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-mono text-slate-600 tabular-nums">
                                {app.requirementsMetCount}/{app.requirementsTotalCount} syarat
                              </span>
                            </>
                          )}
                        </div>

                        {isFailed ? (
                          <div className="mt-3 space-y-1">
                            <AnalysisStatusLabel status="failed" />
                            <p className="text-xs text-rose-800">
                              {app.analysisError || 'Analisis AI gagal dijalankan.'}
                            </p>
                          </div>
                        ) : (
                          <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                            {app.aiSummary || 'Menunggu ringkasan analisis.'}
                          </p>
                        )}

                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                          {isFailed && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleReanalyze(app.id)}
                              className="inline-flex h-9 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900"
                            >
                              <RefreshCw
                                className={`h-3 w-3 ${isBusy ? 'animate-spin' : ''}`}
                                aria-hidden="true"
                              />
                              <span>Analisis Ulang</span>
                            </button>
                          )}
                          {app.status !== 'shortlisted' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusChange(app.id, 'shortlisted')}
                              className="inline-flex h-9 items-center rounded-md border border-emerald-200 bg-emerald-50/70 px-3 text-xs font-semibold text-emerald-800"
                            >
                              Shortlist
                            </button>
                          )}
                          {app.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusChange(app.id, 'rejected')}
                              className="inline-flex h-9 items-center rounded-md border border-rose-200 bg-rose-50/70 px-3 text-xs font-semibold text-rose-800"
                            >
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteApplication(app)}
                            aria-label={`Hapus kandidat ${app.candidateName}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Hapus
                          </button>
                          <Link
                            href={`/hr/applications/${app.id}`}
                            className="ml-auto inline-flex h-9 items-center rounded-md bg-indigo-700 px-3.5 text-xs font-semibold text-white"
                          >
                            Detail
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div className="hidden overflow-x-auto rounded-lg border border-indigo-200/80 bg-white shadow-xs md:block">
                  <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="bg-gradient-to-r from-indigo-900 via-violet-900 to-teal-800 text-xs font-semibold text-white">
                        <th scope="col" className="px-5 py-3.5">
                          Kandidat
                        </th>
                        <th scope="col" className="px-4 py-3.5">
                          Ringkasan Profil &amp; Analisis
                        </th>
                        <th scope="col" className="px-4 py-3.5 text-right">
                          Syarat
                        </th>
                        <th scope="col" className="px-4 py-3.5 text-right">
                          Skor AI
                        </th>
                        <th scope="col" className="px-4 py-3.5">
                          Status
                        </th>
                        <th scope="col" className="px-5 py-3.5 text-right">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {visibleApps.map((app) => {
                        const isBusy = busyAppId === app.id;
                        const isFailed = app.analysisStatus === 'failed';
                        const rowAccent =
                          app.status === 'shortlisted'
                            ? 'border-l-4 border-l-emerald-500'
                            : app.status === 'rejected'
                              ? 'border-l-4 border-l-rose-400'
                              : 'border-l-4 border-l-violet-400';

                        return (
                          <tr
                            key={app.id}
                            className={`transition-colors duration-150 hover:bg-indigo-50/35 ${rowAccent}`}
                          >
                            <td className="px-5 py-4 align-top">
                              <Link
                                href={`/hr/applications/${app.id}`}
                                className="font-display font-bold text-slate-950 hover:text-indigo-700"
                              >
                                {app.candidateName}
                              </Link>
                              <p className="mt-0.5 text-xs text-slate-500">{app.candidateEmail}</p>
                              {app.profile && app.profile.skills.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1 max-w-[230px]">
                                  {app.profile.skills.slice(0, 3).map((skill) => (
                                    <span
                                      key={skill}
                                      className="rounded border border-indigo-200/80 bg-indigo-50/80 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800"
                                    >
                                      {skill}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>

                            <td className="px-4 py-4 align-top max-w-md">
                              {isFailed ? (
                                <div className="space-y-1">
                                  <AnalysisStatusLabel status="failed" />
                                  <p className="text-xs text-rose-800 line-clamp-2">
                                    {app.analysisError || 'Analisis AI gagal dijalankan.'}
                                  </p>
                                </div>
                              ) : (
                                <>
                                  {app.profile && (
                                    <p className="text-xs font-medium text-slate-700">
                                      <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                                        {app.profile.years_experience} thn
                                      </span>{' '}
                                      <span aria-hidden="true">·</span> {app.profile.education}
                                    </p>
                                  )}
                                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                                    {app.aiSummary || 'Menunggu ringkasan analisis.'}
                                  </p>
                                </>
                              )}
                            </td>

                            <td className="px-4 py-4 text-right align-top font-mono text-xs font-semibold text-slate-700 tabular-nums">
                              {app.analysisStatus === 'completed'
                                ? `${app.requirementsMetCount}/${app.requirementsTotalCount}`
                                : '—'}
                            </td>

                            <td className="px-4 py-4 text-right align-top">
                              <ScoreDisplay
                                score={app.aiScore}
                                analysisStatus={app.analysisStatus}
                                showBar
                              />
                            </td>

                            <td className="px-4 py-4 align-top">
                              <CandidateStatusLabel status={app.status} />
                            </td>

                            <td className="px-5 py-4 text-right align-top">
                              <div className="flex items-center justify-end gap-2">
                                {isFailed && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleReanalyze(app.id)}
                                    aria-label={`Jalankan ulang analisis ${app.candidateName}`}
                                    className="inline-flex h-8 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-900 whitespace-nowrap hover:bg-amber-100 disabled:opacity-50"
                                  >
                                    <RefreshCw
                                      className={`h-3 w-3 ${isBusy ? 'animate-spin' : ''}`}
                                      aria-hidden="true"
                                    />
                                    <span>Analisis Ulang</span>
                                  </button>
                                )}

                                {app.status !== 'shortlisted' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleStatusChange(app.id, 'shortlisted')
                                    }
                                    aria-label={`Shortlist ${app.candidateName}`}
                                    className="inline-flex h-8 items-center rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 text-xs font-semibold text-emerald-800 whitespace-nowrap hover:bg-emerald-100 disabled:opacity-50"
                                  >
                                    Shortlist
                                  </button>
                                )}

                                {app.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleStatusChange(app.id, 'rejected')
                                    }
                                    aria-label={`Reject ${app.candidateName}`}
                                    className="inline-flex h-8 items-center rounded-md border border-rose-200 bg-rose-50/70 px-2.5 text-xs font-semibold text-rose-800 whitespace-nowrap hover:bg-rose-100 disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteApplication(app)}
                                  aria-label={`Hapus kandidat ${app.candidateName}`}
                                  className="inline-flex h-8 items-center justify-center rounded-md border border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-700 whitespace-nowrap hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>

                                <Link
                                  href={`/hr/applications/${app.id}`}
                                  aria-label={`Lihat analisis detail ${app.candidateName}`}
                                  className="inline-flex h-8 items-center rounded-md bg-indigo-700 px-3 text-xs font-semibold text-white whitespace-nowrap hover:bg-indigo-800"
                                >
                                  Detail
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
