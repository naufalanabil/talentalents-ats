import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { TopNav } from '../components/TopNav';
import './globals.css';

export const metadata: Metadata = {
  title: 'TalentaLens ATS — Portal Karier & Evaluasi Kandidat',
  description:
    'AI-powered Applicant Tracking System for HR screening and candidate job applications.',
  openGraph: {
    title: 'TalentaLens ATS — Portal Karier & Evaluasi Kandidat',
    description:
      'AI-powered Applicant Tracking System for HR screening and candidate job applications.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-canvas-mesh text-slate-900 antialiased">
        <TopNav />
        <div className="flex-1">{children}</div>
        <footer className="border-t border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white/95 to-teal-50/90">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span className="font-display font-bold bg-gradient-to-r from-indigo-700 via-violet-700 to-teal-600 bg-clip-text text-transparent">
              TalentaLens ATS
            </span>
            <span>Portal Karier &amp; Evaluasi CV Kandidat</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
