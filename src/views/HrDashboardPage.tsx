'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Briefcase, CheckCircle2, Clock, Plus, Trash2, Users } from 'lucide-react';
import { deleteJob, fetchJobs } from '../lib/api-client';
import type { JobSummary } from '../lib/types';
import { EmptyState, ErrorBanner, TableSkeleton } from '../components/States';

export function HrDashboardPage({ initialJobs }: { initialJobs?: JobSummary[] }) {
  const [jobs, setJobs] = useState<JobSummary[]>(initialJobs ?? []);
  const [loading, setLoading] = useState(initialJobs === undefined);
  const [error, setError] = useState<string | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);

  async function loadDashboard(silent = false) {
    if (!silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await fetchJobs();
      setJobs(data);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Gagal memuat data dashboard HR.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (initialJobs !== undefined) {
      setJobs(initialJobs);
    }
  }, [initialJobs]);

  async function handleDeleteJob(job: JobSummary) {
    const confirmed = window.confirm(
      `Hapus lowongan "${job.title}"? Semua persyaratan dan lamaran kandidat pada lowongan ini juga akan dihapus permanen.`
    );
    if (!confirmed) return;

    setDeletingJobId(job.id);
    setError(null);
    try {
      await deleteJob(job.id);
      setJobs((currentJobs) => currentJobs.filter((item) => item.id !== job.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus lowongan.');
    } finally {
      setDeletingJobId(null);
    }
  }

  useEffect(() => {
    void loadDashboard(initialJobs !== undefined);
  }, []);

  const totals = useMemo(() => {
    return jobs.reduce(
      (acc, job) => {
        acc.totalJobs += 1;
        acc.totalApps += job.stats.totalApplications;
        acc.newApps += job.stats.newCount;
        acc.shortlisted += job.stats.shortlistedCount;
        acc.rejected += job.stats.rejectedCount;
        acc.failed += job.stats.failedAnalysisCount;
        return acc;
      },
      {
        totalJobs: 0,
        totalApps: 0,
        newApps: 0,
        shortlisted: 0,
        rejected: 0,
        failed: 0,
      }
    );
  }, [jobs]);

  const pctNew =
    totals.totalApps > 0 ? Math.round((totals.newApps / totals.totalApps) * 100) : 0;
  const pctShortlisted =
    totals.totalApps > 0
      ? Math.round((totals.shortlisted / totals.totalApps) * 100)
      : 0;
  const pctRejected =
    totals.totalApps > 0 ? Math.max(0, 100 - pctNew - pctShortlisted) : 0;

  return (
    <main>
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 via-50% to-teal-900 text-white">
        <div className="bg-architectural-grid-dark">
          <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="inline-flex items-center rounded-md border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 text-xs font-semibold text-sky-200">
                  Workspace Tim HR
                </p>
                <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white text-balance sm:text-3xl">
                  Dashboard Rekrutmen HR
                </h1>
                <p className="mt-1.5 text-sm text-indigo-100">
                  Kelola lowongan aktif, tinjau skor kecocokan CV berbasis bukti, dan tetapkan keputusan kandidat.
                </p>
              </div>

              <Link
                href="/hr/jobs/new"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 px-4 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-all duration-150 hover:from-emerald-600 hover:to-cyan-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Buat Lowongan Baru</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <section
          aria-label="Ringkasan rekrutmen"
          className="overflow-hidden rounded-lg border border-indigo-200/80 bg-white shadow-xs"
        >
          <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="relative bg-gradient-to-br from-indigo-100/70 via-indigo-50/40 to-white p-5">
              <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-600 to-blue-500" />
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-indigo-800">Lowongan Aktif</p>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-2xs">
                  <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-indigo-950 tabular-nums">
                {loading ? '—' : totals.totalJobs}
              </p>
            </div>
            <div className="relative bg-gradient-to-br from-sky-100/70 via-cyan-50/40 to-white p-5">
              <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-sky-500 to-cyan-500" />
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-sky-800">Total Kandidat</p>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-sky-500 to-cyan-600 text-white shadow-2xs">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-sky-950 tabular-nums">
                {loading ? '—' : totals.totalApps}
              </p>
            </div>
            <div className="relative bg-gradient-to-br from-violet-100/70 via-fuchsia-50/40 to-white p-5">
              <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-violet-600 to-fuchsia-500" />
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-violet-800">Perlu Ditinjau (Baru)</p>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-2xs">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-violet-900 tabular-nums">
                {loading ? '—' : totals.newApps}
              </p>
            </div>
            <div className="relative bg-gradient-to-br from-emerald-100/70 via-teal-50/40 to-white p-5">
              <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-emerald-500 to-teal-500" />
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-emerald-800">Shortlisted</p>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-2xs">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-900 tabular-nums">
                {loading ? '—' : totals.shortlisted}
              </p>
            </div>
          </div>

          {!loading && totals.totalApps > 0 && (
            <div className="border-t border-slate-200 bg-slate-50/80 px-5 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Distribusi Pipeline Kandidat</span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] font-semibold tabular-nums">
                  <span className="text-violet-700">Baru {pctNew}%</span>
                  <span className="text-emerald-700">Shortlisted {pctShortlisted}%</span>
                  <span className="text-rose-700">Rejected {pctRejected}%</span>
                </div>
              </div>
              <div
                className="mt-2 flex h-2.5 w-full overflow-hidden rounded-sm bg-slate-200"
                aria-hidden="true"
              >
                {totals.shortlisted > 0 && (
                  <div
                    className="bg-emerald-500 transition-all duration-300"
                    style={{ width: `${(totals.shortlisted / totals.totalApps) * 100}%` }}
                  />
                )}
                {totals.newApps > 0 && (
                  <div
                    className="bg-violet-500 transition-all duration-300"
                    style={{ width: `${(totals.newApps / totals.totalApps) * 100}%` }}
                  />
                )}
                {totals.rejected > 0 && (
                  <div
                    className="bg-rose-400 transition-all duration-300"
                    style={{ width: `${(totals.rejected / totals.totalApps) * 100}%` }}
                  />
                )}
              </div>
            </div>
          )}
        </section>

        {totals.failed > 0 && !loading && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Terdapat{' '}
              <span className="font-mono font-semibold tabular-nums">{totals.failed}</span>{' '}
              lamaran dengan analisis AI gagal yang perlu dijalankan ulang dari daftar kandidat lowongan terkait.
            </span>
          </div>
        )}

        <section className="mt-8" aria-label="Daftar lowongan HR">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-indigo-950">
              Daftar Lowongan
            </h2>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {jobs.length} posisi
            </span>
          </div>

          {loading ? (
            <TableSkeleton rows={3} />
          ) : error ? (
            <ErrorBanner message={error} onRetry={() => void loadDashboard()} />
          ) : jobs.length === 0 ? (
            <EmptyState
              title="Belum ada lowongan dibuat"
              description="Buat lowongan pertama Anda lengkap dengan kriteria wajib dan nilai tambah untuk mulai menerima lamaran kandidat."
              action={
                <Link
                  href="/hr/jobs/new"
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Buat Lowongan Pertama</span>
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-indigo-200/80 bg-white shadow-xs">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-gradient-to-r from-indigo-900 via-violet-900 to-teal-800 text-xs font-semibold text-white">
                    <th scope="col" className="px-5 py-3.5">
                      Posisi &amp; Kualifikasi
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      Total Pelamar
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      Baru
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      Shortlisted
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      Rejected
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Progres Seleksi
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {jobs.map((job) => {
                    const mustCount = job.requirements.filter((r) => r.type === 'must').length;
                    const niceCount = job.requirements.filter((r) => r.type === 'nice').length;
                    const total = job.stats.totalApplications;
                    const reviewed = job.stats.shortlistedCount + job.stats.rejectedCount;
                    const reviewedPct = total > 0 ? Math.round((reviewed / total) * 100) : 0;

                    return (
                      <tr
                        key={job.id}
                        className="transition-colors duration-150 hover:bg-indigo-50/30"
                      >
                        <td className="px-5 py-4">
                          <Link
                            href={`/hr/jobs/${job.id}`}
                            className="font-display font-bold text-slate-950 hover:text-indigo-700"
                          >
                            {job.title}
                          </Link>
                          <div className="mt-1 flex items-center gap-2 text-xs">
                            <span className="font-mono font-medium text-indigo-700 tabular-nums">
                              {mustCount} wajib
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-mono font-medium text-teal-700 tabular-nums">
                              {niceCount} nilai tambah
                            </span>
                            {job.stats.failedAnalysisCount > 0 && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="font-semibold text-rose-700">
                                  {job.stats.failedAnalysisCount} analisis gagal
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {total}
                        </td>
                        <td className="px-4 py-4 text-right font-mono font-semibold text-violet-700 tabular-nums">
                          {job.stats.newCount}
                        </td>
                        <td className="px-4 py-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                          {job.stats.shortlistedCount}
                        </td>
                        <td className="px-4 py-4 text-right font-mono font-semibold text-rose-600 tabular-nums">
                          {job.stats.rejectedCount}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="h-2 w-20 overflow-hidden rounded-sm bg-slate-100"
                              aria-hidden="true"
                            >
                              <div
                                className="h-full bg-gradient-to-r from-indigo-600 to-teal-500 transition-all duration-300"
                                style={{ width: `${reviewedPct}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                              {reviewedPct}%
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/hr/jobs/${job.id}`}
                              aria-label={`Tinjau kandidat ${job.title}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-gradient-to-r from-indigo-600 to-blue-600 px-3.5 text-xs font-semibold text-white whitespace-nowrap shadow-2xs transition-all hover:from-indigo-700 hover:to-blue-700"
                            >
                              <span>Tinjau Kandidat</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => void handleDeleteJob(job)}
                              disabled={deletingJobId === job.id}
                              aria-label={`Hapus lowongan ${job.title}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 shadow-2xs transition-colors hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{deletingJobId === job.id ? 'Menghapus...' : 'Hapus'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
