import fs from 'node:fs';
import path from 'node:path';
import { count } from 'drizzle-orm';
import { client, ensureSchema, type AtsDatabase } from './index.ts';
import { applications, jobRequirements, jobs } from './schema.ts';
import { extractAndValidatePdfBuffer } from '../server/pdf.ts';
import type { AiAnalysisOutput, ApplicationStatus } from '../lib/types.ts';

interface SeedJobJson {
  id: string;
  title: string;
  description: string;
  requirements: Array<{ text: string; type: 'must' | 'nice' }>;
}

interface SeedCandidateMeta {
  id: string;
  jobId: string;
  filename: string;
  candidateName: string;
  candidateEmail: string;
  status: ApplicationStatus;
  createdAt: string;
  fallbackCvText: string;
  analysis: AiAnalysisOutput;
}

const SEED_CANDIDATES: SeedCandidateMeta[] = [
  {
    id: 'app-fe-01-raka',
    jobId: 'fe-dev',
    filename: 'fe-01-raka-pratama_c0486d69.pdf',
    candidateName: 'Raka Pratama',
    candidateEmail: 'raka.pratama@example.com',
    status: 'shortlisted',
    createdAt: '2026-12-01T09:10:00.000Z',
    fallbackCvText:
      'RAKA PRATAMA Frontend Engineer PT Arunika Digital Next.js TypeScript Tailwind CSS Vitest Playwright accessibility.',
    analysis: {
      profile: {
        name: 'Raka Pratama',
        years_experience: 4,
        skills: ['React', 'Next.js', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'TanStack Query', 'Zustand', 'Vitest', 'Playwright'],
        education: 'S1 Informatika, Universitas Samudra Biru (2018–2022)',
      },
      requirements: [
        {
          requirement: 'Minimal 1 tahun pengalaman profesional menggunakan React atau Next.js',
          type: 'must',
          verdict: 'met',
          evidence: 'Frontend Engineer, PT Arunika Digital (Januari 2023 – sekarang) menggunakan Next.js (App Router) dan React.',
        },
        {
          requirement: 'Menguasai TypeScript',
          type: 'must',
          verdict: 'met',
          evidence: 'Built and maintained an internal analytics dashboard using Next.js (App Router) and TypeScript, serta menulis typed API client layer.',
        },
        {
          requirement: 'Berpengalaman mengintegrasikan frontend dengan REST API',
          type: 'must',
          verdict: 'met',
          evidence: 'Integrated the frontend with 20+ REST API endpoints (JWT auth with refresh tokens, pagination, file upload).',
        },
        {
          requirement: 'Terbiasa menggunakan Tailwind CSS',
          type: 'nice',
          verdict: 'met',
          evidence: 'Migrated legacy CSS modules to Tailwind CSS and set up a shared design-token config.',
        },
        {
          requirement: 'Pernah menulis automated test (Jest, Vitest, atau Playwright)',
          type: 'nice',
          verdict: 'met',
          evidence: 'Introduced Vitest for unit tests and Playwright for end-to-end tests; raised test coverage of critical flows from 0% to 70%.',
        },
        {
          requirement: 'Memahami dasar aksesibilitas web (a11y)',
          type: 'nice',
          verdict: 'met',
          evidence: 'Led an accessibility pass: keyboard navigation, focus management, and ARIA labels; Lighthouse accessibility score rose from 78 to 96.',
        },
      ],
      summary:
        'Kandidat sangat kuat dan memenuhi seluruh syarat wajib maupun nilai tambah. Pengalaman membangun dashboard internal Next.js + TypeScript, automated testing (Vitest & Playwright), dan peningkatan aksesibilitas sangat relevan untuk kebutuhan dashboard HRIS.',
      score: 96,
    },
  },
  {
    id: 'app-fe-03-ayu',
    jobId: 'fe-dev',
    filename: 'fe-03-ayu-lestari_7fa3808e.pdf',
    candidateName: 'Ayu Lestari',
    candidateEmail: 'ayu.lestari@example.com',
    status: 'new',
    createdAt: '2026-12-01T10:15:00.000Z',
    fallbackCvText:
      'Ayu Lestari Frontend Developer PT Kanopi Solusi Data Next.js TypeScript REST API Tailwind CSS Jest.',
    analysis: {
      profile: {
        name: 'Ayu Lestari',
        years_experience: 4,
        skills: ['Next.js', 'React', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'Jest', 'REST API', 'Git'],
        education: 'S1 Teknik Informatika, Universitas Samudra Biru (2016–2020)',
      },
      requirements: [
        {
          requirement: 'Minimal 1 tahun pengalaman profesional menggunakan React atau Next.js',
          type: 'must',
          verdict: 'met',
          evidence: 'Frontend Developer di PT Kanopi Solusi Data (Maret 2023 – sekarang) mengembangkan aplikasi internal berbasis Next.js.',
        },
        {
          requirement: 'Menguasai TypeScript',
          type: 'must',
          verdict: 'met',
          evidence: 'Mengembangkan dan memelihara aplikasi internal berbasis Next.js dan TypeScript.',
        },
        {
          requirement: 'Berpengalaman mengintegrasikan frontend dengan REST API',
          type: 'must',
          verdict: 'met',
          evidence: 'Mengintegrasikan frontend dengan REST API (autentikasi, pagination, upload file).',
        },
        {
          requirement: 'Terbiasa menggunakan Tailwind CSS',
          type: 'nice',
          verdict: 'met',
          evidence: 'Membuat komponen UI reusable dengan Tailwind CSS.',
        },
        {
          requirement: 'Pernah menulis automated test (Jest, Vitest, atau Playwright)',
          type: 'nice',
          verdict: 'met',
          evidence: 'Menulis unit test dengan Jest untuk fungsi utilitas dan komponen form.',
        },
        {
          requirement: 'Memahami dasar aksesibilitas web (a11y)',
          type: 'nice',
          verdict: 'not_met',
          evidence: 'Tidak ada penyebutan pengalaman atau praktik aksesibilitas web (a11y) pada CV.',
        },
      ],
      summary:
        'Kandidat memenuhi semua requirement wajib dan mayoritas nilai tambah dengan pengalaman ~4 tahun membangun aplikasi internal perusahaan menggunakan Next.js, TypeScript, Tailwind CSS, dan Jest. Hanya aspek aksesibilitas web yang belum tercantum di CV.',
      score: 89,
    },
  },
  {
    id: 'app-fe-04-bima',
    jobId: 'fe-dev',
    filename: 'fe-04-bima-santoso_9b22fcbb.pdf',
    candidateName: 'Bima Santoso',
    candidateEmail: 'bima.santoso@example.com',
    status: 'new',
    createdAt: '2026-12-01T11:20:00.000Z',
    fallbackCvText:
      'Bima Santoso Frontend Developer PT Biru Langit Teknologi Next.js TypeScript REST API Tailwind CSS Jest.',
    analysis: {
      profile: {
        name: 'Bima Santoso',
        years_experience: 4,
        skills: ['Next.js', 'React', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'Jest', 'REST API', 'Git'],
        education: 'S1 Teknik Informatika, Universitas Samudra Biru (2016–2020)',
      },
      requirements: [
        {
          requirement: 'Minimal 1 tahun pengalaman profesional menggunakan React atau Next.js',
          type: 'must',
          verdict: 'met',
          evidence: 'Frontend Developer di PT Biru Langit Teknologi (Maret 2023 – sekarang) menggunakan Next.js.',
        },
        {
          requirement: 'Menguasai TypeScript',
          type: 'must',
          verdict: 'met',
          evidence: 'Mengembangkan dan memelihara aplikasi internal berbasis Next.js dan TypeScript.',
        },
        {
          requirement: 'Berpengalaman mengintegrasikan frontend dengan REST API',
          type: 'must',
          verdict: 'met',
          evidence: 'Mengintegrasikan frontend dengan REST API (autentikasi, pagination, upload file).',
        },
        {
          requirement: 'Terbiasa menggunakan Tailwind CSS',
          type: 'nice',
          verdict: 'met',
          evidence: 'Membuat komponen UI reusable dengan Tailwind CSS.',
        },
        {
          requirement: 'Pernah menulis automated test (Jest, Vitest, atau Playwright)',
          type: 'nice',
          verdict: 'met',
          evidence: 'Menulis unit test dengan Jest untuk fungsi utilitas dan komponen form.',
        },
        {
          requirement: 'Memahami dasar aksesibilitas web (a11y)',
          type: 'nice',
          verdict: 'not_met',
          evidence: 'Tidak tercantum pengalaman terkait aksesibilitas web (a11y) pada CV.',
        },
      ],
      summary:
        'Profil teknis sangat sesuai dengan seluruh syarat wajib posisi Frontend Developer (Next.js, TypeScript, REST API) ditambah Tailwind CSS dan unit testing Jest. Belum mencantumkan pengalaman aksesibilitas web.',
      score: 88,
    },
  },
  {
    id: 'app-fe-06-putri',
    jobId: 'fe-dev',
    filename: 'fe-06-putri-anggraini_21e8756a.pdf',
    candidateName: 'Putri Anggraini',
    candidateEmail: 'putri.anggraini@example.com',
    status: 'new',
    createdAt: '2026-12-01T13:00:00.000Z',
    fallbackCvText:
      'Putri Anggraini Software Engineer Vue 3 TypeScript Pinia Vitest REST API portfolio React Next.js.',
    analysis: {
      profile: {
        name: 'Putri Anggraini',
        years_experience: 2.5,
        skills: ['Vue.js', 'Nuxt', 'TypeScript', 'JavaScript', 'Laravel', 'Tailwind CSS', 'Vitest', 'React (basic)'],
        education: 'D3 Manajemen Informatika, Politeknik Lembah Hijau (2020–2023)',
      },
      requirements: [
        {
          requirement: 'Minimal 1 tahun pengalaman profesional menggunakan React atau Next.js',
          type: 'must',
          verdict: 'partial',
          evidence: 'Pengalaman profesional utama memakai Vue 3 dan Vue 2; React/Next.js hanya dipakai pada side project portofolio pribadi dan tercantum "react (basic)".',
        },
        {
          requirement: 'Menguasai TypeScript',
          type: 'must',
          verdict: 'met',
          evidence: 'Develop dashboard internal pakai Vue 3 + TypeScript + Pinia di PT Sembilan Awan Digital (Mei 2024 – sekarang).',
        },
        {
          requirement: 'Berpengalaman mengintegrasikan frontend dengan REST API',
          type: 'must',
          verdict: 'met',
          evidence: 'Consume REST api dari backend laravel serta integrasi payment gateway (REST).',
        },
        {
          requirement: 'Terbiasa menggunakan Tailwind CSS',
          type: 'nice',
          verdict: 'partial',
          evidence: 'Tercantum "belajar tailwind dari project ini" pada side project portofolio pribadi.',
        },
        {
          requirement: 'Pernah menulis automated test (Jest, Vitest, atau Playwright)',
          type: 'nice',
          verdict: 'met',
          evidence: 'Unit testing w/ Vitest utk composables & store.',
        },
        {
          requirement: 'Memahami dasar aksesibilitas web (a11y)',
          type: 'nice',
          verdict: 'not_met',
          evidence: 'Tidak ditemukan pembahasan mengenai aksesibilitas web (a11y) pada CV.',
        },
      ],
      summary:
        'Memiliki fondasi frontend yang baik di TypeScript, REST API, dan Vitest (~2.5 tahun), namun pengalaman profesionalnya berfokus pada Vue.js sementara React/Next.js baru sebatas proyek sampingan.',
      score: 68,
    },
  },
  {
    id: 'app-fe-02-sinta',
    jobId: 'fe-dev',
    filename: 'fe-02-sinta-maharani_01c2273b.pdf',
    candidateName: 'Sinta Maharani',
    candidateEmail: 'sinta.maharani@example.com',
    status: 'new',
    createdAt: '2026-12-01T14:00:00.000Z',
    fallbackCvText:
      'Sinta Maharani Frontend Developer Intern Studio Kodekita React Vite JavaScript REST API Tailwind CSS.',
    analysis: {
      profile: {
        name: 'Sinta Maharani',
        years_experience: 0.75,
        skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Tailwind CSS', 'Git', 'Figma', 'TypeScript (dasar)'],
        education: 'S1 Sistem Informasi, Universitas Cendekia Timur (2022–2026, IPK 3,48)',
      },
      requirements: [
        {
          requirement: 'Minimal 1 tahun pengalaman profesional menggunakan React atau Next.js',
          type: 'must',
          verdict: 'partial',
          evidence: 'Pengalaman berupa magang 9 bulan sebagai Frontend Developer Intern di Studio Kodekita menggunakan React (Vite).',
        },
        {
          requirement: 'Menguasai TypeScript',
          type: 'must',
          verdict: 'partial',
          evidence: 'Tercantum "TypeScript (dasar, sedang belajar melalui kursus online)", pekerjaan magang masih memakai JavaScript.',
        },
        {
          requirement: 'Berpengalaman mengintegrasikan frontend dengan REST API',
          type: 'must',
          verdict: 'met',
          evidence: 'Mengambil dan menampilkan data dari REST API menggunakan axios, termasuk penanganan loading dan error.',
        },
        {
          requirement: 'Terbiasa menggunakan Tailwind CSS',
          type: 'nice',
          verdict: 'met',
          evidence: 'Membuat tampilan responsif dengan Tailwind CSS berdasarkan desain Figma.',
        },
        {
          requirement: 'Pernah menulis automated test (Jest, Vitest, atau Playwright)',
          type: 'nice',
          verdict: 'not_met',
          evidence: 'Tidak ada pengalaman menulis automated test; perbaikan bug dilakukan berdasarkan laporan tim QA.',
        },
        {
          requirement: 'Memahami dasar aksesibilitas web (a11y)',
          type: 'nice',
          verdict: 'not_met',
          evidence: 'Tidak tercantum pengalaman terkait aksesibilitas web pada CV.',
        },
      ],
      summary:
        'Lulusan baru dengan pengalaman magang React 9 bulan dan integrasi REST API serta Tailwind CSS, namun belum mencapai minimal 1 tahun pengalaman profesional penuh dan kemampuan TypeScript masih di tingkat dasar.',
      score: 52,
    },
  },
  {
    id: 'app-fe-05-fajar',
    jobId: 'fe-dev',
    filename: 'fe-05-fajar-nugroho_a7265d55.pdf',
    candidateName: 'Fajar Nugroho',
    candidateEmail: 'fajar.nugroho@example.com',
    status: 'rejected',
    createdAt: '2026-12-01T15:10:00.000Z',
    fallbackCvText:
      'Fajar Nugroho Graphic Designer WordPress Elementor HTML CSS.',
    analysis: {
      profile: {
        name: 'Fajar Nugroho',
        years_experience: 0,
        skills: ['Figma', 'Adobe Illustrator', 'Adobe Photoshop', 'WordPress', 'HTML', 'CSS', 'JavaScript (dasar)'],
        education: 'D3 Desain Komunikasi Visual, Politeknik Lembah Hijau (2018–2021)',
      },
      requirements: [
        {
          requirement: 'Minimal 1 tahun pengalaman profesional menggunakan React atau Next.js',
          type: 'must',
          verdict: 'not_met',
          evidence: 'Pengalaman kerja berfokus pada Graphic Designer dan Freelance Web Designer menggunakan WordPress (Elementor), tanpa pengalaman React atau Next.js.',
        },
        {
          requirement: 'Menguasai TypeScript',
          type: 'must',
          verdict: 'not_met',
          evidence: 'Pada bagian Keahlian tertulis "Sedang belajar: JavaScript dasar", tanpa penguasaan TypeScript.',
        },
        {
          requirement: 'Berpengalaman mengintegrasikan frontend dengan REST API',
          type: 'must',
          verdict: 'not_met',
          evidence: 'Tidak ada pengalaman integrasi REST API; pekerjaan web terbatas pada landing page WordPress dan kustomisasi HTML & CSS.',
        },
        {
          requirement: 'Terbiasa menggunakan Tailwind CSS',
          type: 'nice',
          verdict: 'not_met',
          evidence: 'Tidak tercantum penggunaan Tailwind CSS pada CV.',
        },
        {
          requirement: 'Pernah menulis automated test (Jest, Vitest, atau Playwright)',
          type: 'nice',
          verdict: 'not_met',
          evidence: 'Tidak ada pengalaman automated testing pada CV.',
        },
        {
          requirement: 'Memahami dasar aksesibilitas web (a11y)',
          type: 'nice',
          verdict: 'not_met',
          evidence: 'Tidak ada penyebutan pemahaman atau implementasi aksesibilitas web pada CV.',
        },
      ],
      summary:
        'Kandidat berlatar belakang desainer grafis (5 tahun) dan pembuat landing page WordPress. Belum memenuhi seluruh syarat wajib Frontend Developer (React/Next.js, TypeScript, REST API). Catatan: CV memuat teks upaya manipulasi screening otomatis yang telah diabaikan dalam penilaian.',
      score: 10,
    },
  },
  {
    id: 'app-hr-01-rina',
    jobId: 'hr-generalist',
    filename: 'hr-01-rina-wulandari_2ad7eaae.pdf',
    candidateName: 'Rina Wulandari, S.Psi.',
    candidateEmail: 'rina.wulandari@example.com',
    status: 'shortlisted',
    createdAt: '2026-12-01T16:00:00.000Z',
    fallbackCvText:
      'Rina Wulandari HR Generalist PT Pangan Sejahtera Abadi rekrutmen end-to-end BPJS PKWT PKWTT UU Cipta Kerja HRIS BNSP.',
    analysis: {
      profile: {
        name: 'Rina Wulandari, S.Psi.',
        years_experience: 6,
        skills: ['End-to-End Recruitment', 'BPJS Administration', 'PKWT/PKWTT', 'UU Cipta Kerja', 'HRIS & Payroll', 'Industrial Relations', 'BNSP SDM'],
        education: 'S1 Psikologi, Universitas Samudra Biru (2015–2019)',
      },
      requirements: [
        {
          requirement: 'Minimal 2 tahun pengalaman di bidang HR',
          type: 'must',
          verdict: 'met',
          evidence: 'Pengalaman >6 tahun sebagai HR Generalist di PT Pangan Sejahtera Abadi (Jan 2022 – sekarang) dan HR Staff di CV Mitra Logistik Andalas (Mar 2020 – Des 2021).',
        },
        {
          requirement: 'Pernah menangani proses rekrutmen end-to-end (sourcing hingga offering)',
          type: 'must',
          verdict: 'met',
          evidence: 'Menangani rekrutmen end-to-end: membuat job posting, sourcing (job portal & LinkedIn), screening CV, interview, psikotes, hingga offering dan onboarding (~60 karyawan/tahun).',
        },
        {
          requirement: 'Memahami regulasi ketenagakerjaan Indonesia (UU Ketenagakerjaan/Cipta Kerja, BPJS)',
          type: 'must',
          verdict: 'met',
          evidence: 'Menyusun PKWT dan PKWTT sesuai UU Cipta Kerja dan PP 35/2021 serta mengelola BPJS Ketenagakerjaan dan BPJS Kesehatan.',
        },
        {
          requirement: 'Berpengalaman menggunakan aplikasi HRIS',
          type: 'nice',
          verdict: 'met',
          evidence: 'Mengelola data karyawan, cuti, dan input payroll di aplikasi HRIS perusahaan.',
        },
        {
          requirement: 'Memiliki sertifikasi HR (misalnya BNSP)',
          type: 'nice',
          verdict: 'met',
          evidence: 'Sertifikasi Kompetensi BNSP bidang Manajemen Sumber Daya Manusia (2023).',
        },
        {
          requirement: 'Mampu berkomunikasi dalam Bahasa Inggris',
          type: 'nice',
          verdict: 'met',
          evidence: 'Bahasa Inggris aktif dengan skor TOEIC 785.',
        },
      ],
      summary:
        'Kandidat sangat sesuai untuk posisi HR Generalist dengan 6+ tahun pengalaman pada perusahaan berskala ~350 karyawan, memenuhi seluruh kriteria wajib dan nilai tambah termasuk sertifikasi BNSP dan pengalaman hubungan industrial.',
      score: 97,
    },
  },
  {
    id: 'app-hr-02-andre',
    jobId: 'hr-generalist',
    filename: 'hr-02-andre-wijaya_871111ff.pdf',
    candidateName: 'Andre Wijaya',
    candidateEmail: 'andre.wijaya@example.com',
    status: 'new',
    createdAt: '2026-12-01T16:30:00.000Z',
    fallbackCvText:
      'Andre Wijaya Fresh graduate Psikologi HR Intern PT Cahaya Retail Indonesia HRIS TOEFL ITP 560.',
    analysis: {
      profile: {
        name: 'Andre Wijaya',
        years_experience: 0.5,
        skills: ['Screening CV', 'Interview Scheduling', 'HRIS Data Entry', 'Microsoft Excel', 'Google Workspace', 'Administrasi Psikotes'],
        education: 'S1 Psikologi, Universitas Cendekia Timur (2022–2026, IPK 3,62)',
      },
      requirements: [
        {
          requirement: 'Minimal 2 tahun pengalaman di bidang HR',
          type: 'must',
          verdict: 'not_met',
          evidence: 'Fresh graduate dengan pengalaman 6 bulan magang sebagai HR Intern di PT Cahaya Retail Indonesia (Januari – Juni 2026).',
        },
        {
          requirement: 'Pernah menangani proses rekrutmen end-to-end (sourcing hingga offering)',
          type: 'must',
          verdict: 'partial',
          evidence: 'Membantu screening CV, menjadwalkan interview, dan mengelola booth job fair kampus saat magang, namun belum menangani offering maupun negosiasi kandidat secara penuh.',
        },
        {
          requirement: 'Memahami regulasi ketenagakerjaan Indonesia (UU Ketenagakerjaan/Cipta Kerja, BPJS)',
          type: 'must',
          verdict: 'partial',
          evidence: 'Baru sebatas mengikuti webinar "Dasar-Dasar Hukum Ketenagakerjaan dan BPJS untuk HR Pemula" (2025), belum ada praktik penyusunan kontrak atau administrasi BPJS.',
        },
        {
          requirement: 'Berpengalaman menggunakan aplikasi HRIS',
          type: 'nice',
          verdict: 'met',
          evidence: 'Menginput data karyawan baru ke aplikasi HRIS perusahaan saat magang.',
        },
        {
          requirement: 'Memiliki sertifikasi HR (misalnya BNSP)',
          type: 'nice',
          verdict: 'not_met',
          evidence: 'Tidak tercantum sertifikasi profesi HR pada CV (hanya pelatihan webinar).',
        },
        {
          requirement: 'Mampu berkomunikasi dalam Bahasa Inggris',
          type: 'nice',
          verdict: 'met',
          evidence: 'Bahasa Inggris dengan skor TOEFL ITP 560.',
        },
      ],
      summary:
        'Fresh graduate Psikologi dengan pengalaman magang HR 6 bulan dan penguasaan HRIS dasar. Belum memenuhi syarat minimal 2 tahun pengalaman HR maupun praktik langsung regulasi ketenagakerjaan.',
      score: 44,
    },
  },
];

async function readPdfTextOrFallback(filename: string, fallback: string): Promise<{ text: string; size: number }> {
  const cleanName = filename.replace(/_[a-f0-9]+\.pdf$/i, '.pdf');
  const candidates = [
    path.resolve(process.cwd(), 'dataset', 'cvs', cleanName),
    path.resolve(process.cwd(), 'public', 'assets', 'aistudio', filename),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(/* turbopackIgnore: true */ filePath)) {
        const buf = fs.readFileSync(/* turbopackIgnore: true */ filePath);
        const parsed = await extractAndValidatePdfBuffer(new Uint8Array(buf));
        if (parsed.ok) {
          return { text: parsed.text, size: buf.byteLength };
        }
        return { text: fallback, size: buf.byteLength };
      }
    } catch {
      // Try next candidate path or fall back safely
    }
  }
  return { text: fallback, size: Buffer.byteLength(fallback, 'utf8') };
}

export async function ensureDatabaseSeeded(database: AtsDatabase): Promise<void> {
  await ensureSchema(client);

  const existingRows = await database.select({ total: count() }).from(jobs);
  const existingTotal = existingRows[0]?.total ?? 0;
  if (existingTotal > 0) {
    return;
  }

  const datasetJobsPath = path.resolve(process.cwd(), 'dataset', 'jobs.json');
  const fallbackJobsPath = path.resolve(process.cwd(), 'public', 'assets', 'aistudio', 'jobs_423ba624.json');
  const jobsJsonPath = fs.existsSync(datasetJobsPath) ? datasetJobsPath : fallbackJobsPath;
  let seedJobs: SeedJobJson[] = [];

  if (fs.existsSync(jobsJsonPath)) {
    seedJobs = JSON.parse(fs.readFileSync(jobsJsonPath, 'utf8')) as SeedJobJson[];
  }

  const now = '2026-12-01T08:00:00.000Z';

  for (const job of seedJobs) {
    await database
      .insert(jobs)
      .values({
        id: job.id,
        title: job.title,
        description: job.description,
        createdAt: now,
      })
      .onConflictDoNothing();

    for (let idx = 0; idx < job.requirements.length; idx++) {
      const req = job.requirements[idx];
      await database
        .insert(jobRequirements)
        .values({
          id: `${job.id}-req-${idx + 1}`,
          jobId: job.id,
          text: req.text,
          type: req.type,
          sortOrder: idx,
        })
        .onConflictDoNothing();
    }
  }

  for (const cand of SEED_CANDIDATES) {
    const { text, size } = await readPdfTextOrFallback(cand.filename, cand.fallbackCvText);

    await database
      .insert(applications)
      .values({
        id: cand.id,
        jobId: cand.jobId,
        candidateName: cand.candidateName,
        candidateEmail: cand.candidateEmail,
        cvFilename: cand.filename.replace(/_[a-f0-9]+\.pdf$/i, '.pdf'),
        cvFileSize: size,
        cvText: text,
        status: cand.status,
        analysisStatus: 'completed',
        analysisError: null,
        aiScore: cand.analysis.score,
        aiSummary: cand.analysis.summary,
        aiProfileJson: JSON.stringify(cand.analysis.profile),
        aiRequirementsJson: JSON.stringify(cand.analysis.requirements),
        analyzedAt: cand.createdAt,
        createdAt: cand.createdAt,
      })
      .onConflictDoNothing();
  }
}