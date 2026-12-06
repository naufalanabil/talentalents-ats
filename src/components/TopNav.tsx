'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sparkles } from 'lucide-react';

export function TopNav() {
  const pathname = usePathname() || '/';
  const isHr = pathname.startsWith('/hr');
  const isJobs = pathname.startsWith('/jobs') || pathname === '/';
  const isCreateJob = pathname === '/hr/jobs/new';

  return (
    <header className="sticky top-0 z-30 border-b border-indigo-100 bg-white/95 backdrop-blur-md shadow-2xs">
      <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-fuchsia-500 via-sky-500 to-emerald-500" />
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-2.5 sm:gap-8 sm:px-6">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold tracking-tight text-indigo-950 whitespace-nowrap shrink-0 sm:gap-2 sm:text-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-indigo-600 via-violet-600 to-teal-500 text-white shadow-xs sm:h-7 sm:w-7">
            <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          </span>
          <span className="bg-gradient-to-r from-indigo-950 via-indigo-700 to-teal-700 bg-clip-text text-transparent">
            TalentaLens
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="flex items-center gap-1 sm:gap-4">
          <Link
            href="/jobs"
            className={`rounded-md px-2 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 sm:px-3 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 ${
              isJobs
                ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                : 'text-slate-600 hover:bg-slate-100 hover:text-indigo-700'
            }`}
          >
            Lowongan
          </Link>
          <Link
            href="/hr"
            className={`rounded-md px-2 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 sm:px-3 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 ${
              isHr && !isCreateJob
                ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-200'
                : 'text-slate-600 hover:bg-slate-100 hover:text-violet-700'
            }`}
          >
            Portal HR
          </Link>
        </nav>

        <div className="flex items-center shrink-0">
          {isHr ? (
            <Link
              href="/hr/jobs/new"
              className="inline-flex h-8 items-center justify-center rounded-md bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 px-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-all duration-150 hover:from-emerald-700 hover:to-cyan-700 sm:h-9 sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              Buat Lowongan
            </Link>
          ) : (
            <Link
              href="/hr"
              className="inline-flex h-8 items-center justify-center rounded-md bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 px-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-all duration-150 hover:from-indigo-700 hover:to-purple-700 sm:h-9 sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Masuk HR
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
