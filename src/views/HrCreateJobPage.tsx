'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { createJob } from '../lib/api-client';
import type { RequirementType } from '../lib/types';

interface DraftRequirement {
  key: string;
  text: string;
  type: RequirementType;
}

export function HrCreateJobPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [requirements, setRequirements] = useState<DraftRequirement[]>([
    { key: 'req-1', text: '', type: 'must' },
    { key: 'req-2', text: '', type: 'nice' },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const errorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [error]);

  function addRequirement() {
    setRequirements((prev) => [
      ...prev,
      { key: `req-${Date.now()}-${Math.random()}`, text: '', type: 'must' },
    ]);
  }

  function removeRequirement(key: string) {
    if (requirements.length <= 1) return;
    setRequirements((prev) => prev.filter((item) => item.key !== key));
  }

  function updateRequirement(
    key: string,
    patch: Partial<{ text: string; type: RequirementType }>
  ) {
    setRequirements((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item))
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const cleanedReqs = requirements
      .map((r) => ({ text: r.text.trim(), type: r.type }))
      .filter((r) => r.text.length > 0);

    if (trimmedTitle.length < 2) {
      setError('Judul lowongan minimal 2 karakter.');
      return;
    }
    if (trimmedDesc.length < 5) {
      setError('Deskripsi lowongan minimal 5 karakter.');
      return;
    }
    if (cleanedReqs.length === 0) {
      setError('Tambahkan minimal 1 requirement untuk lowongan ini.');
      return;
    }
    const shortReq = cleanedReqs.find((r) => r.text.length < 2);
    if (shortReq) {
      setError('Setiap requirement minimal berisi 2 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createJob({
        title: trimmedTitle,
        description: trimmedDesc,
        requirements: cleanedReqs,
      });
      router.push(`/hr/jobs/${created.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat lowongan baru.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <Link
          href="/hr"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-700 transition-colors hover:text-indigo-950"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Dashboard HR</span>
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-indigo-200/80 bg-white shadow-sm">
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-fuchsia-500 via-sky-500 to-emerald-500" />
        <div className="p-6 sm:p-8">
          <div className="rounded-lg border border-indigo-100 bg-gradient-to-r from-indigo-50 via-sky-50/70 to-teal-50/70 p-4">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-indigo-950">
              Buat Lowongan Baru
            </h1>
            <p className="mt-1.5 text-sm text-slate-700">
              Definisikan peran dan daftar requirement. Setiap requirement bertipe{' '}
              <span className="font-semibold text-indigo-700">Wajib (must)</span> atau{' '}
              <span className="font-semibold text-teal-700">Nilai Tambah (nice)</span> akan dinilai langsung oleh AI saat kandidat mengunggah CV.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
            {error && (
              <div
                ref={errorRef}
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50/90 p-3.5 text-sm text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="job-title" className="block text-sm font-medium text-slate-800">
                Judul Lowongan
              </label>
              <input
                id="job-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Backend Engineer (TypeScript / Hono)"
                disabled={submitting}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              />
            </div>

            <div>
              <label htmlFor="job-description" className="block text-sm font-medium text-slate-800">
                Deskripsi Pekerjaan
              </label>
              <textarea
                id="job-description"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan tanggung jawab utama, konteks tim, dan tujuan peran ini..."
                disabled={submitting}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              />
            </div>

            <div className="border-t border-slate-200 pt-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Daftar Requirement
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Pilih kategori Wajib untuk syarat mutlak, atau Nilai Tambah untuk kualifikasi pendukung.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addRequirement}
                  disabled={submitting || requirements.length >= 25}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-semibold text-indigo-800 whitespace-nowrap shrink-0 transition-colors hover:bg-indigo-100 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tambah Requirement</span>
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {requirements.map((req, index) => (
                  <div
                    key={req.key}
                    className={`flex flex-col gap-2.5 rounded-lg border p-2.5 sm:flex-row sm:items-center ${
                      req.type === 'must'
                        ? 'border-indigo-100 border-l-4 border-l-indigo-500 bg-indigo-50/30'
                        : 'border-teal-100 border-l-4 border-l-teal-500 bg-teal-50/30'
                    }`}
                  >
                    <div className="flex-1">
                      <label htmlFor={`req-text-${req.key}`} className="sr-only">
                        Requirement {index + 1}
                      </label>
                      <input
                        id={`req-text-${req.key}`}
                        type="text"
                        value={req.text}
                        onChange={(e) =>
                          updateRequirement(req.key, { text: e.target.value })
                        }
                        placeholder={`Requirement #${index + 1}`}
                        disabled={submitting}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label htmlFor={`req-type-${req.key}`} className="sr-only">
                        Tipe requirement {index + 1}
                      </label>
                      <select
                        id={`req-type-${req.key}`}
                        value={req.type}
                        onChange={(e) =>
                          updateRequirement(req.key, {
                            type: e.target.value as RequirementType,
                          })
                        }
                        disabled={submitting}
                        className={`h-10 rounded-lg border px-3 text-xs font-semibold focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 ${
                          req.type === 'must'
                            ? 'border-indigo-200 bg-indigo-50/60 text-indigo-900'
                            : 'border-teal-200 bg-teal-50/60 text-teal-900'
                        }`}
                      >
                        <option value="must">Wajib (Must)</option>
                        <option value="nice">Nilai Tambah (Nice)</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => removeRequirement(req.key)}
                        disabled={submitting || requirements.length <= 1}
                        aria-label={`Hapus requirement ${index + 1}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-6">
              <Link
                href="/hr"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Menyimpan Lowongan...' : 'Publikasikan Lowongan'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
