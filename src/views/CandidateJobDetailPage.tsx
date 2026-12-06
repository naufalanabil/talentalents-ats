'use client';

import {
  useEffect,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Upload,
} from 'lucide-react';
import { fetchJob, submitApplication } from '../lib/api-client';
import type { CandidateApplyResponse, JobSummary } from '../lib/types';
import { ErrorBanner, TableSkeleton } from '../components/States';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CandidateJobDetailPage({ initialJob }: { initialJob?: JobSummary }) {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : Array.isArray(params?.id) ? params.id[0] : '';

  const [job, setJob] = useState<JobSummary | null>(initialJob ?? null);
  const [loading, setLoading] = useState(initialJob === undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<CandidateApplyResponse | null>(null);

  async function loadJobDetail(silent = false) {
    if (!id) return;
    if (!silent) {
      setLoading(true);
    }
    setLoadError(null);
    try {
      const data = await fetchJob(id);
      setJob(data);
    } catch (err) {
      if (!silent) {
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat detail lowongan.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (initialJob && initialJob.id === id) {
      setJob(initialJob);
    }
  }, [id, initialJob]);

  useEffect(() => {
    void loadJobDetail(Boolean(initialJob && initialJob.id === id));
  }, [id]);

  function validateAndSetFile(file: File | null, resetInput?: () => void) {
    setFormError(null);
    if (!file) {
      setCvFile(null);
      return;
    }

    const isPdfExt = file.name.toLowerCase().endsWith('.pdf');
    const isPdfType =
      file.type === 'application/pdf' ||
      file.type === 'application/x-pdf' ||
      file.type === 'application/octet-stream' ||
      file.type === 'binary/octet-stream' ||
      file.type === '';

    if (!isPdfExt || !isPdfType) {
      setCvFile(null);
      resetInput?.();
      setFormError('Hanya file berformat PDF (.pdf) yang diterima. Silakan pilih file PDF.');
      return;
    }

    if (file.size === 0) {
      setCvFile(null);
      resetInput?.();
      setFormError('File PDF yang dipilih kosong (0 byte).');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setCvFile(null);
      resetInput?.();
      setFormError('Ukuran file CV maksimal 5 MB.');
      return;
    }

    setCvFile(file);
  }

  function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    validateAndSetFile(file, () => {
      event.target.value = '';
    });
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (submitting) return;
    const file = event.dataTransfer.files?.[0] ?? null;
    validateAndSetFile(file);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!job) return;
    setFormError(null);

    if (name.trim().length < 2) {
      setFormError('Mohon isi nama lengkap minimal 2 karakter.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Mohon masukkan alamat email yang valid.');
      return;
    }
    if (!cvFile) {
      setFormError('Mohon unggah file CV Anda dalam format PDF.');
      return;
    }

    setSubmitting(true);
    try {
      const receipt = await submitApplication(job.id, {
        name: name.trim(),
        email: email.trim(),
        cv: cvFile,
      });
      setSubmittedApp(receipt);
      router.refresh();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim lamaran. Pastikan CV berbentuk PDF berbasis teks yang dapat dibaca.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 transition-colors hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Daftar Lowongan</span>
        </Link>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : loadError || !job ? (
        <ErrorBanner
          message={loadError || 'Lowongan tidak ditemukan.'}
          onRetry={() => void loadJobDetail()}
        />
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <section className="lg:col-span-7">
            <div className="overflow-hidden rounded-lg border border-indigo-200/80 bg-white shadow-xs">
              <div className="bg-gradient-to-br from-indigo-950 via-violet-900 to-teal-800 p-6 text-white sm:p-8">
                <div className="bg-architectural-grid-dark -m-6 p-6 sm:-m-8 sm:p-8">
                  <p className="inline-flex items-center rounded-md border border-sky-300/35 bg-sky-400/15 px-2.5 py-0.5 text-xs font-semibold text-sky-200">
                    Detail Lowongan
                  </p>
                  <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white text-balance sm:text-3xl">
                    {job.title}
                  </h1>

                  <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center rounded-md border border-amber-300/35 bg-amber-400/15 px-2.5 py-0.5 font-mono font-semibold text-amber-200 tabular-nums">
                      {job.requirements.filter((r) => r.type === 'must').length} syarat wajib
                    </span>
                    <span className="inline-flex items-center rounded-md border border-emerald-300/35 bg-emerald-400/15 px-2.5 py-0.5 font-mono font-semibold text-emerald-200 tabular-nums">
                      {job.requirements.filter((r) => r.type === 'nice').length} nilai tambah
                    </span>
                    <span className="inline-flex items-center rounded-md border border-sky-300/35 bg-sky-400/15 px-2.5 py-0.5 font-medium text-sky-100">
                      Format CV: PDF
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-8">

                <div>
                  <h2 className="font-display text-sm font-bold text-indigo-950">
                    Deskripsi Pekerjaan
                  </h2>
                  <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {job.description}
                  </p>
                </div>

                <div className="mt-8 border-t border-slate-200 pt-6">
                  <div className="flex items-baseline justify-between gap-4 rounded-md border border-indigo-200/80 bg-gradient-to-r from-indigo-50 via-blue-50/70 to-sky-50 px-3.5 py-2.5">
                    <h2 className="font-display text-sm font-bold text-indigo-950">
                      01. Persyaratan Wajib (Must-have)
                    </h2>
                    <span className="font-mono text-xs font-bold text-indigo-700 tabular-nums">
                      {job.requirements.filter((r) => r.type === 'must').length} item
                    </span>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {job.requirements
                      .filter((r) => r.type === 'must')
                      .map((req, idx) => (
                        <li
                          key={req.id ?? idx}
                          className="flex items-start justify-between gap-4 rounded-md border border-indigo-100 border-l-4 border-l-indigo-500 bg-indigo-50/25 px-3.5 py-3 text-sm text-slate-800"
                        >
                          <span className="leading-relaxed">{req.text}</span>
                          <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 whitespace-nowrap shrink-0">
                            Wajib
                          </span>
                        </li>
                      ))}
                  </ul>

                  {job.requirements.some((r) => r.type === 'nice') && (
                    <div className="mt-7 border-t border-slate-200 pt-6">
                      <div className="flex items-baseline justify-between gap-4 rounded-md border border-teal-200/80 bg-gradient-to-r from-teal-50 via-emerald-50/70 to-cyan-50 px-3.5 py-2.5">
                        <h2 className="font-display text-sm font-bold text-teal-950">
                          02. Nilai Tambah (Nice-to-have)
                        </h2>
                        <span className="font-mono text-xs font-bold text-teal-700 tabular-nums">
                          {job.requirements.filter((r) => r.type === 'nice').length} item
                        </span>
                      </div>
                      <ul className="mt-3 space-y-2">
                        {job.requirements
                          .filter((r) => r.type === 'nice')
                          .map((req, idx) => (
                            <li
                              key={req.id ?? idx}
                              className="flex items-start justify-between gap-4 rounded-md border border-teal-100 border-l-4 border-l-teal-500 bg-teal-50/25 px-3.5 py-3 text-sm text-slate-700"
                            >
                              <span className="leading-relaxed">{req.text}</span>
                              <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700 whitespace-nowrap shrink-0">
                                Nilai Tambah
                              </span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          <aside className="lg:col-span-5 lg:sticky lg:top-20">
            <div className="overflow-hidden rounded-lg border border-indigo-200/80 bg-white shadow-xs">
              <div className="h-1.5 w-full bg-gradient-to-r from-violet-600 via-indigo-600 to-emerald-500" />
              <div className="p-6 sm:p-7">
                {submittedApp ? (
                  <div role="status" className="space-y-5">
                    <div className="flex items-start gap-3 rounded-md bg-emerald-50/80 p-4">
                      <CheckCircle2
                        className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700"
                        aria-hidden="true"
                      />
                      <div>
                        <h2 className="font-display text-lg font-bold text-emerald-950">
                          Lamaran Anda Telah Diterima
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-emerald-900">
                          Terima kasih,{' '}
                          <span className="font-semibold">{submittedApp.candidateName}</span>.
                          Berkas lamaran Anda untuk posisi{' '}
                          <span className="font-semibold">{submittedApp.jobTitle}</span> telah
                          tersimpan dan akan ditinjau oleh tim HR kami.
                        </p>
                      </div>
                    </div>

                    <dl className="divide-y divide-slate-100 border-y border-slate-200 text-sm">
                      <div className="flex items-center justify-between gap-4 py-2.5">
                        <dt className="text-slate-500">ID Lamaran</dt>
                        <dd className="font-mono text-xs text-slate-900 truncate max-w-[200px]">
                          {submittedApp.id}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2.5">
                        <dt className="text-slate-500">Email</dt>
                        <dd className="text-slate-900 truncate max-w-[220px]">
                          {submittedApp.candidateEmail}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2.5">
                        <dt className="text-slate-500">File CV</dt>
                        <dd className="text-slate-900 truncate max-w-[220px]">
                          {submittedApp.cvFilename}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex flex-col gap-2.5 pt-1">
                      <Link
                        href="/jobs"
                        className="inline-flex h-10 w-full items-center justify-center rounded-md bg-gradient-to-r from-indigo-600 to-blue-600 px-4 text-sm font-semibold text-white transition-all hover:from-indigo-700 hover:to-blue-700"
                      >
                        Lihat Lowongan Lainnya
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setSubmittedApp(null);
                          setName('');
                          setEmail('');
                          setCvFile(null);
                          setFormError(null);
                        }}
                        className="inline-flex h-10 w-full items-center justify-center rounded-md border border-indigo-200 bg-indigo-50/70 px-4 text-sm font-semibold text-indigo-800 transition-colors hover:bg-indigo-100"
                      >
                        Kirim Lamaran Lain
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    <div className="rounded-md bg-gradient-to-r from-indigo-600 via-violet-600 to-teal-600 p-4 text-white shadow-xs">
                      <h2 className="font-display text-lg font-bold">
                        Kirim Lamaran
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-indigo-100">
                        Lengkapi data diri dan unggah CV dalam format PDF (berbasis teks, maks. 5 MB).
                      </p>
                    </div>

                    {formError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50/90 p-3 text-xs leading-relaxed text-rose-900"
                      >
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                          aria-hidden="true"
                        />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="candidate-name"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Nama Lengkap
                      </label>
                      <input
                        id="candidate-name"
                        name="name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Contoh: Raka Pratama"
                        disabled={submitting}
                        className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="candidate-email"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Alamat Email
                      </label>
                      <input
                        id="candidate-email"
                        name="email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        disabled={submitting}
                        className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="candidate-cv"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Unggah CV (PDF)
                      </label>
                      <div className="mt-1.5">
                        <label
                          htmlFor="candidate-cv"
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (!submitting) setIsDragging(true);
                          }}
                          onDragLeave={() => setIsDragging(false)}
                          onDrop={handleDrop}
                          className={`flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed px-4 py-6 text-center transition-colors ${
                            isDragging
                              ? 'border-indigo-600 bg-indigo-100/70'
                              : cvFile
                                ? 'border-emerald-400 bg-gradient-to-br from-emerald-50 to-teal-50'
                                : 'border-indigo-300/80 bg-gradient-to-br from-indigo-50/70 via-sky-50/50 to-teal-50/60 hover:border-indigo-500 hover:from-indigo-100/60 hover:to-teal-100/50'
                          }`}
                        >
                          {cvFile ? (
                            <div className="flex items-center gap-3 text-sm text-slate-900">
                              <FileText
                                className="h-5 w-5 shrink-0 text-emerald-700"
                                aria-hidden="true"
                              />
                              <div className="text-left">
                                <p className="font-medium break-all">{cvFile.name}</p>
                                <p className="font-mono text-xs text-emerald-700 tabular-nums">
                                  {formatBytes(cvFile.size)} · Klik untuk mengganti file
                                </p>
                              </div>
                            </div>
                          ) : (
                            <>
                              <Upload className="h-5 w-5 text-indigo-500" aria-hidden="true" />
                              <span className="mt-2 text-sm font-medium text-slate-800">
                                Tarik &amp; lepas PDF atau klik untuk memilih
                              </span>
                              <span className="mt-1 text-xs text-slate-500">
                                Hanya format .pdf berbasis teks (maks. 5 MB)
                              </span>
                            </>
                          )}
                          <input
                            id="candidate-cv"
                            name="cv"
                            type="file"
                            accept=".pdf,application/pdf"
                            onChange={handleFileSelect}
                            disabled={submitting}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-10 w-full items-center justify-center rounded-md bg-gradient-to-r from-indigo-600 to-blue-600 px-4 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:from-indigo-700 hover:to-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? 'Memproses & Mengirim Lamaran...' : 'Kirim Lamaran'}
                    </button>
                    {submitting && (
                      <p className="text-center text-xs text-indigo-700">
                        Sedang mengekstrak teks PDF dan mencatat lamaran Anda. Mohon tunggu sebentar.
                      </p>
                    )}
                  </form>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
