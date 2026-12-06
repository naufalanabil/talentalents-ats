'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { fetchJobs } from '../lib/api-client';
import type { JobSummary } from '../lib/types';
import { EmptyState, ErrorBanner, TableSkeleton } from '../components/States';

const CARD_THEMES = [
  {
    topBar: 'bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500',
    cardBg: 'border-indigo-200/80 bg-gradient-to-br from-white via-indigo-50/35 to-sky-50/55 hover:border-indigo-400 hover:shadow-md',
    indexBg: 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white border-indigo-500 shadow-xs',
    ctaBg: 'bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 hover:from-indigo-700 hover:to-cyan-700',
    reqBox: 'border-indigo-200/70 bg-gradient-to-r from-indigo-50/80 to-sky-50/60',
    reqLabelColor: 'text-indigo-900',
    mustBadge: 'bg-indigo-100/80 text-indigo-800 border-indigo-200',
    niceBadge: 'bg-sky-100/80 text-sky-800 border-sky-200',
  },
  {
    topBar: 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500',
    cardBg: 'border-teal-200/80 bg-gradient-to-br from-white via-teal-50/35 to-emerald-50/55 hover:border-teal-400 hover:shadow-md',
    indexBg: 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white border-teal-500 shadow-xs',
    ctaBg: 'bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-700 hover:to-cyan-700',
    reqBox: 'border-teal-200/70 bg-gradient-to-r from-teal-50/80 to-emerald-50/60',
    reqLabelColor: 'text-teal-900',
    mustBadge: 'bg-teal-100/80 text-teal-800 border-teal-200',
    niceBadge: 'bg-emerald-100/80 text-emerald-800 border-emerald-200',
  },
  {
    topBar: 'bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500',
    cardBg: 'border-violet-200/80 bg-gradient-to-br from-white via-violet-50/35 to-fuchsia-50/50 hover:border-violet-400 hover:shadow-md',
    indexBg: 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white border-violet-500 shadow-xs',
    ctaBg: 'bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700',
    reqBox: 'border-violet-200/70 bg-gradient-to-r from-violet-50/80 to-fuchsia-50/60',
    reqLabelColor: 'text-violet-900',
    mustBadge: 'bg-violet-100/80 text-violet-800 border-violet-200',
    niceBadge: 'bg-fuchsia-100/80 text-fuchsia-800 border-fuchsia-200',
  },
  {
    topBar: 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500',
    cardBg: 'border-amber-200/80 bg-gradient-to-br from-white via-amber-50/35 to-rose-50/50 hover:border-amber-400 hover:shadow-md',
    indexBg: 'bg-gradient-to-br from-amber-500 to-rose-500 text-white border-amber-500 shadow-xs',
    ctaBg: 'bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 hover:from-amber-700 hover:to-rose-700',
    reqBox: 'border-amber-200/70 bg-gradient-to-r from-amber-50/80 to-rose-50/60',
    reqLabelColor: 'text-amber-900',
    mustBadge: 'bg-amber-100/80 text-amber-800 border-amber-200',
    niceBadge: 'bg-rose-100/80 text-rose-800 border-rose-200',
  },
];

export function CandidateJobsPage({ initialJobs }: { initialJobs?: JobSummary[] }) {
  const [jobs, setJobs] = useState<JobSummary[]>(initialJobs ?? []);
  const [loading, setLoading] = useState(initialJobs === undefined);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  async function loadJobs(silent = false) {
    if (!silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await fetchJobs();
      setJobs(data);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Gagal memuat daftar lowongan.');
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

  useEffect(() => {
    void loadJobs(initialJobs !== undefined);
  }, []);

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter(
      (job) =>
        job.title.toLowerCase().includes(q) ||
        job.description.toLowerCase().includes(q) ||
        job.requirements.some((r) => r.text.toLowerCase().includes(q))
    );
  }, [jobs, query]);

  const totalMustReqs = useMemo(
    () =>
      jobs.reduce(
        (acc, j) => acc + j.requirements.filter((r) => r.type === 'must').length,
        0
      ),
    [jobs]
  );

  return (
    <main>
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-900 via-45% to-teal-800 text-white">
        <div className="bg-architectural-grid-dark">
          <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="inline-flex items-center rounded-md border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 text-xs font-semibold tracking-wide text-sky-200">
                  Portal Karier Kandidat
                </p>
                <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white text-balance sm:text-4xl">
                  Temukan peran yang tepat untuk{' '}
                  <span className="bg-gradient-to-r from-amber-200 via-sky-200 to-emerald-200 bg-clip-text text-transparent">
                    langkah karier berikutnya
                  </span>
                </h1>
                <p className="mt-3 text-base leading-relaxed text-indigo-100">
                  Pelajari tanggung jawab serta kualifikasi wajib dan nilai tambah secara transparan, lalu kirimkan CV PDF Anda langsung melalui halaman detail lowongan.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-white/15 pt-5 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300/30 bg-amber-400/15 px-2.5 py-1 text-amber-100">
                    <strong className="font-mono font-bold text-amber-300 tabular-nums">
                      {loading ? '—' : jobs.length}
                    </strong>
                    <span>posisi terbuka</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300/30 bg-emerald-400/15 px-2.5 py-1 text-emerald-100">
                    <strong className="font-mono font-bold text-emerald-300 tabular-nums">
                      {loading ? '—' : totalMustReqs}
                    </strong>
                    <span>kriteria inti terukur</span>
                  </span>
                  <span className="inline-flex items-center rounded-md border border-sky-300/30 bg-sky-400/15 px-2.5 py-1 text-sky-100">
                    Format dokumen CV: PDF berbasis teks
                  </span>
                </div>
              </div>

              <div className="w-full lg:w-80 shrink-0">
                <label
                  htmlFor="candidate-job-search"
                  className="block text-xs font-semibold text-sky-200"
                >
                  Cari Posisi atau Keahlian
                </label>
                <div className="relative mt-1.5">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-200"
                    aria-hidden="true"
                  />
                  <input
                    id="candidate-job-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Misal: React, TypeScript, HRIS..."
                    className="h-11 w-full rounded-md border border-white/25 bg-white/10 pl-10 pr-3.5 text-sm text-white backdrop-blur-xs placeholder:text-indigo-200/75 focus:border-sky-300 focus:bg-white/15 focus:outline-none focus:ring-2 focus:ring-sky-300/30"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="mx-auto max-w-5xl px-4 py-10 sm:px-6"
        aria-label="Daftar lowongan pekerjaan"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-indigo-950">
            Posisi Tersedia
          </h2>
          {!loading && !error && (
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              Menampilkan {filteredJobs.length} dari {jobs.length} lowongan
            </span>
          )}
        </div>

        {loading ? (
          <TableSkeleton rows={3} />
        ) : error ? (
          <ErrorBanner message={error} onRetry={() => void loadJobs()} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="Belum ada lowongan tersedia"
            description="Saat ini belum ada posisi terbuka yang dipublikasikan. Silakan periksa kembali nanti."
          />
        ) : filteredJobs.length === 0 ? (
          <EmptyState
            title="Tidak ada lowongan yang cocok"
            description={`Pencarian "${query}" tidak menemukan posisi yang sesuai.`}
            action={
              <button
                type="button"
                onClick={() => setQuery('')}
                className="inline-flex h-9 items-center rounded-md border border-indigo-200 bg-white px-4 text-xs font-semibold text-indigo-800 hover:bg-indigo-50"
              >
                Reset Pencarian
              </button>
            }
          />
        ) : (
          <div className="space-y-5">
            {filteredJobs.map((job, idx) => {
              const mustReqs = job.requirements.filter((r) => r.type === 'must');
              const niceReqs = job.requirements.filter((r) => r.type === 'nice');
              const orderLabel = String(idx + 1).padStart(2, '0');
              const theme = CARD_THEMES[idx % CARD_THEMES.length];

              return (
                <article
                  key={job.id}
                  className={`overflow-hidden rounded-lg border shadow-xs transition-all duration-150 ${theme.cardBg}`}
                >
                  <div className={`h-1.5 w-full ${theme.topBar}`} />
                  <div className="p-6 sm:p-7">
                    <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3">
                          <span
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold tabular-nums ${theme.indexBg}`}
                          >
                            {orderLabel}
                          </span>
                          <h3 className="font-display text-xl font-bold tracking-tight text-slate-950">
                            <Link
                              href={`/jobs/${job.id}`}
                              className="transition-colors hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                            >
                              {job.title}
                            </Link>
                          </h3>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 pl-10 text-xs">
                          <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono font-semibold tabular-nums ${theme.mustBadge}`}>
                            {mustReqs.length} syarat wajib
                          </span>
                          <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono font-semibold tabular-nums ${theme.niceBadge}`}>
                            {niceReqs.length} nilai tambah
                          </span>
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-600">
                            Lamaran PDF
                          </span>
                        </div>

                        <p className="mt-3.5 max-w-2xl pl-10 text-sm leading-relaxed text-slate-600">
                          {job.description}
                        </p>

                        {mustReqs.length > 0 && (
                          <div className={`mt-4 ml-10 rounded-md border p-3.5 ${theme.reqBox}`}>
                            <p className={`text-xs font-semibold ${theme.reqLabelColor}`}>
                              Kualifikasi Utama:
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-slate-700">
                              {mustReqs
                                .slice(0, 3)
                                .map((r) => r.text)
                                .join(' · ')}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="pl-7 md:pl-0 md:pt-1 shrink-0">
                        <Link
                          href={`/jobs/${job.id}`}
                          aria-label={`Lihat detail dan lamar ${job.title}`}
                          className={`inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${theme.ctaBg}`}
                        >
                          <span>Lihat Detail &amp; Lamar</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
