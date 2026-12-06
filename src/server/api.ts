import crypto from 'node:crypto';
import { zValidator } from '@hono/zod-validator';
import { asc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import type { AtsDatabase } from '../db/index.ts';
import { applications, jobRequirements, jobs } from '../db/schema.ts';
import {
  CandidateApplicationFieldsSchema,
  CreateJobSchema,
  slugifyJobId,
  UpdateApplicationStatusSchema,
} from '../lib/ats-logic.ts';
import type {
  ApplicationStatus,
  CandidateApplyResponse,
  JobRequirementItem,
  JobSummary,
} from '../lib/types.ts';
import { defaultCvAnalyzer, type CvAnalyzer } from './ai.ts';
import { extractAndValidatePdfBuffer } from './pdf.ts';
import {
  getHrApplicationDetailById,
  getJobSummaryById,
  listHrApplicationsForJob,
  listJobSummaries,
} from './queries.ts';

const MAX_CV_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ApiDeps {
  db: AtsDatabase;
  analyzer?: CvAnalyzer;
}

export function createApiApp({ db, analyzer = defaultCvAnalyzer }: ApiDeps) {
  const app = new Hono().basePath('/api');

  app.onError((err, c) => {
    console.error('[API Error]', err);
    return c.json(
      {
        error: 'Terjadi kesalahan internal pada server. Silakan coba lagi.',
      },
      500
    );
  });

  app.get('/health', (c) => {
    return c.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // List all jobs with requirements and application summary stats
  app.get('/jobs', async (c) => {
    return c.json({ jobs: await listJobSummaries(db) });
  });

  // Get single job detail + requirements
  app.get('/jobs/:id', async (c) => {
    const jobId = c.req.param('id');
    const payload = await getJobSummaryById(db, jobId);
    if (!payload) {
      return c.json({ error: 'Lowongan tidak ditemukan.' }, 404);
    }
    return c.json({ job: payload });
  });

  // Create a new job opening (HR) inside a transaction
  app.post(
    '/jobs',
    zValidator('json', CreateJobSchema, (result, c) => {
      if (!result.success) {
        const msg = result.error.issues.map((i) => i.message).join('; ');
        return c.json({ error: msg }, 400);
      }
    }),
    async (c) => {
      const data = c.req.valid('json');
      const jobId = slugifyJobId(data.title);
      const createdAt = new Date().toISOString();

      const insertedReqs: JobRequirementItem[] = await db.transaction(async (tx) => {
        await tx.insert(jobs).values({
          id: jobId,
          title: data.title,
          description: data.description,
          createdAt,
        });

        const results: JobRequirementItem[] = [];
        for (let idx = 0; idx < data.requirements.length; idx++) {
          const req = data.requirements[idx];
          const reqId = `${jobId}-req-${idx + 1}-${crypto.randomBytes(2).toString('hex')}`;
          await tx.insert(jobRequirements).values({
            id: reqId,
            jobId,
            text: req.text,
            type: req.type,
            sortOrder: idx,
          });
          results.push({ id: reqId, text: req.text, type: req.type, sortOrder: idx });
        }
        return results;
      });

      const createdJob: JobSummary = {
        id: jobId,
        title: data.title,
        description: data.description,
        createdAt,
        requirements: insertedReqs,
        stats: {
          totalApplications: 0,
          newCount: 0,
          shortlistedCount: 0,
          rejectedCount: 0,
          failedAnalysisCount: 0,
        },
      };

      return c.json({ job: createdJob }, 201);
    }
  );

  // Candidate submits application with PDF CV
  app.post('/jobs/:id/apply', async (c) => {
    const jobId = c.req.param('id');
    const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
    if (!job) {
      return c.json({ error: 'Lowongan yang dipilih tidak ditemukan.' }, 404);
    }

    let body: Record<string, unknown>;
    try {
      body = (await c.req.parseBody()) as Record<string, unknown>;
    } catch {
      return c.json(
        { error: 'Format pengiriman lamaran tidak valid. Gunakan form upload PDF.' },
        400
      );
    }

    const fieldsResult = CandidateApplicationFieldsSchema.safeParse({
      name: typeof body.name === 'string' ? body.name : '',
      email: typeof body.email === 'string' ? body.email : '',
    });

    if (!fieldsResult.success) {
      return c.json(
        { error: fieldsResult.error.issues.map((i) => i.message).join('; ') },
        400
      );
    }

    const uploaded = body.cv;
    if (!(uploaded instanceof File)) {
      return c.json({ error: 'File CV dalam format PDF wajib diunggah.' }, 400);
    }

    if (uploaded.size === 0) {
      return c.json({ error: 'File CV kosong (0 byte). Unggah file PDF yang valid.' }, 400);
    }

    if (uploaded.size > MAX_CV_FILE_BYTES) {
      return c.json(
        { error: 'Ukuran file CV melebihi batas maksimal 5 MB.' },
        400
      );
    }

    const lowerName = uploaded.name.toLowerCase();
    const isPdfExt = lowerName.endsWith('.pdf');
    const isPdfMime =
      uploaded.type === 'application/pdf' ||
      uploaded.type === 'application/x-pdf' ||
      uploaded.type === 'application/octet-stream' ||
      uploaded.type === 'binary/octet-stream' ||
      uploaded.type === '';

    if (!isPdfExt || !isPdfMime) {
      return c.json(
        {
          error:
            'Hanya file berformat PDF (.pdf) yang diterima. File selain PDF tidak dapat diproses.',
        },
        400
      );
    }

    const arrayBuffer = await uploaded.arrayBuffer();
    const pdfBytes = new Uint8Array(arrayBuffer);

    const extracted = await extractAndValidatePdfBuffer(pdfBytes);
    if (!extracted.ok) {
      return c.json({ error: extracted.error }, 400);
    }

    const jobReqs = await db
      .select()
      .from(jobRequirements)
      .where(eq(jobRequirements.jobId, jobId))
      .orderBy(asc(jobRequirements.sortOrder));

    const appId = `app-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();

    // Persist application immediately so even if AI fails, the submission is safely recorded
    await db.insert(applications).values({
      id: appId,
      jobId,
      candidateName: fieldsResult.data.name,
      candidateEmail: fieldsResult.data.email,
      cvFilename: uploaded.name,
      cvFileSize: uploaded.size,
      cvText: extracted.text,
      status: 'new',
      analysisStatus: 'pending',
      analysisError: null,
      aiScore: null,
      aiSummary: null,
      aiProfileJson: null,
      aiRequirementsJson: null,
      analyzedAt: null,
      createdAt,
    });

    // Run LLM evaluation on backend; failures are recorded on the application rather than failing submission
    try {
      const analysis = await analyzer.analyze({
        jobTitle: job.title,
        jobDescription: job.description,
        requirements: jobReqs.map((r) => ({ text: r.text, type: r.type })),
        cvText: extracted.text,
      });

      await db
        .update(applications)
        .set({
          analysisStatus: 'completed',
          analysisError: null,
          aiScore: analysis.score,
          aiSummary: analysis.summary,
          aiProfileJson: JSON.stringify(analysis.profile),
          aiRequirementsJson: JSON.stringify(analysis.requirements),
          analyzedAt: new Date().toISOString(),
        })
        .where(eq(applications.id, appId));
    } catch (err) {
      const errMessage =
        err instanceof Error ? err.message : 'Analisis AI gagal diproses.';
      await db
        .update(applications)
        .set({
          analysisStatus: 'failed',
          analysisError: errMessage,
          analyzedAt: new Date().toISOString(),
        })
        .where(eq(applications.id, appId));
    }

    // Candidate response intentionally omits AI score, summary, and requirement verdicts
    const responsePayload: CandidateApplyResponse = {
      id: appId,
      jobId,
      jobTitle: job.title,
      candidateName: fieldsResult.data.name,
      candidateEmail: fieldsResult.data.email,
      cvFilename: uploaded.name,
      status: 'received',
      createdAt,
    };

    return c.json({ application: responsePayload }, 201);
  });

  // HR: List applications for a specific job, sorted by score descending, with status/search filters
  app.get('/hr/jobs/:id/applications', async (c) => {
    const jobId = c.req.param('id');
    const statusFilter = c.req.query('status');
    const search = c.req.query('search');

    const apps = await listHrApplicationsForJob(db, jobId, { statusFilter, search });
    if (!apps) {
      return c.json({ error: 'Lowongan tidak ditemukan.' }, 404);
    }

    return c.json({ applications: apps });
  });

  // HR: View single application full analysis detail
  app.get('/hr/applications/:id', async (c) => {
    const appId = c.req.param('id');
    const detail = await getHrApplicationDetailById(db, appId);
    if (!detail) {
      return c.json({ error: 'Lamaran kandidat tidak ditemukan.' }, 404);
    }
    return c.json({ application: detail });
  });

  // HR: Update candidate status (new -> shortlisted / rejected)
  app.patch(
    '/hr/applications/:id/status',
    zValidator('json', UpdateApplicationStatusSchema, (result, c) => {
      if (!result.success) {
        return c.json({ error: 'Status kandidat tidak valid.' }, 400);
      }
    }),
    async (c) => {
      const appId = c.req.param('id');
      const { status } = c.req.valid('json') as { status: ApplicationStatus };

      const [existing] = await db
        .select({ id: applications.id })
        .from(applications)
        .where(eq(applications.id, appId));

      if (!existing) {
        return c.json({ error: 'Lamaran kandidat tidak ditemukan.' }, 404);
      }

      await db
        .update(applications)
        .set({ status })
        .where(eq(applications.id, appId));

      return c.json({ ok: true, id: appId, status });
    }
  );

  // HR: Re-run AI analysis for an application (especially when analysis failed)
  app.post('/hr/applications/:id/reanalyze', async (c) => {
    const appId = c.req.param('id');
    const [row] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, appId));

    if (!row) {
      return c.json({ error: 'Lamaran kandidat tidak ditemukan.' }, 404);
    }

    const [job] = await db.select().from(jobs).where(eq(jobs.id, row.jobId));
    if (!job) {
      return c.json({ error: 'Lowongan terkait tidak ditemukan.' }, 404);
    }

    const jobReqs = await db
      .select()
      .from(jobRequirements)
      .where(eq(jobRequirements.jobId, job.id))
      .orderBy(asc(jobRequirements.sortOrder));

    try {
      const analysis = await analyzer.analyze({
        jobTitle: job.title,
        jobDescription: job.description,
        requirements: jobReqs.map((r) => ({ text: r.text, type: r.type })),
        cvText: row.cvText,
      });

      const analyzedAt = new Date().toISOString();
      await db
        .update(applications)
        .set({
          analysisStatus: 'completed',
          analysisError: null,
          aiScore: analysis.score,
          aiSummary: analysis.summary,
          aiProfileJson: JSON.stringify(analysis.profile),
          aiRequirementsJson: JSON.stringify(analysis.requirements),
          analyzedAt,
        })
        .where(eq(applications.id, appId));

      return c.json({
        ok: true,
        analysisStatus: 'completed',
        analysis,
        analyzedAt,
      });
    } catch (err) {
      const errMessage =
        err instanceof Error ? err.message : 'Analisis ulang AI gagal diproses.';
      const analyzedAt = new Date().toISOString();

      await db
        .update(applications)
        .set({
          analysisStatus: 'failed',
          analysisError: errMessage,
          analyzedAt,
        })
        .where(eq(applications.id, appId));

      return c.json(
        {
          ok: false,
          analysisStatus: 'failed',
          error: errMessage,
          analyzedAt,
        },
        502
      );
    }
  });

  return app;
}