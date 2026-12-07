import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { createDatabase, ensureSchema } from '../db/index.ts';
import { applications, jobRequirements, jobs } from '../db/schema.ts';
import { ensureDatabaseSeeded } from '../db/seed.ts';
import {
  computeRetryDelayMs,
  formatFriendlyAiError,
  getCandidateModels,
  isRateLimitError,
  parseRetryAfterMs,
  type CvAnalyzer,
} from './ai.ts';
import { createApiApp } from './api.ts';

function buildSuccessAnalyzer(): CvAnalyzer {
  return {
    async analyze({ requirements }) {
      return {
        profile: {
          name: 'Kandidat Uji',
          years_experience: 3,
          skills: ['React', 'TypeScript', 'Next.js'],
          education: 'S1 Informatika',
        },
        requirements: requirements.map((req) => ({
          requirement: req.text,
          type: req.type,
          verdict: 'met',
          evidence: 'Pengalaman membangun dashboard dengan React dan TypeScript.',
        })),
        summary: 'Kandidat sangat cocok berdasarkan pengalaman React dan TypeScript.',
        score: 91,
        model: 'gemini-test',
      };
    },
  };
}

function buildFailingAnalyzer(): CvAnalyzer {
  return {
    async analyze() {
      throw new Error('Simulasi rate limit 429 RESOURCE_EXHAUSTED');
    },
  };
}

test('ensureSchema adds AI model provenance to existing application databases', async () => {
  const { client } = createDatabase(':memory:');
  try {
    await client.execute(`
      CREATE TABLE applications (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        candidate_name TEXT NOT NULL,
        candidate_email TEXT NOT NULL,
        cv_filename TEXT NOT NULL,
        cv_file_size INTEGER NOT NULL,
        cv_text TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'shortlisted', 'rejected')),
        analysis_status TEXT NOT NULL DEFAULT 'pending' CHECK(analysis_status IN ('pending', 'completed', 'failed')),
        analysis_error TEXT,
        ai_score INTEGER,
        ai_summary TEXT,
        ai_profile_json TEXT,
        ai_requirements_json TEXT,
        analyzed_at TEXT,
        created_at TEXT NOT NULL
      )
    `);

    await ensureSchema(client);
    await ensureSchema(client);

    const columns = await client.execute('PRAGMA table_info(applications)');
    assert.equal(columns.rows.filter((column) => column.name === 'ai_model').length, 1);
  } finally {
    client.close();
  }
});

test('HR can create a job with Zod validation and list it', async () => {
  const { db, client } = createDatabase(':memory:');
  try {
    await ensureSchema(client);
    const app = createApiApp({ db, analyzer: buildSuccessAnalyzer() });

    const invalidRes = await app.request('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'A', description: 'short', requirements: [] }),
    });
    assert.equal(invalidRes.status, 400);

    const createRes = await app.request('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Backend Engineer Hono',
        description: 'Membangun layanan API berkinerja tinggi menggunakan Hono dan Drizzle ORM.',
        requirements: [
          { text: 'Menguasai TypeScript dan Node.js', type: 'must' },
          { text: 'Berpengalaman dengan SQLite atau Postgres', type: 'nice' },
        ],
      }),
    });
    assert.equal(createRes.status, 201);
    const createdJson = (await createRes.json()) as { job: { id: string; title: string } };
    assert.equal(createdJson.job.title, 'Backend Engineer Hono');

    const listRes = await app.request('/api/jobs');
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as { jobs: Array<{ id: string }> };
    assert.equal(listJson.jobs.length, 1);
  } finally {
    client.close();
  }
});

test('HR can delete a job and its requirements and applications', async () => {
  const { db, client } = createDatabase(':memory:');
  try {
    await ensureSchema(client);
    await ensureDatabaseSeeded(db);
    const app = createApiApp({ db, analyzer: buildSuccessAnalyzer() });

    const deleteRes = await app.request('/api/hr/jobs/fe-dev', {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 200);
    const deleteJson = (await deleteRes.json()) as { ok: boolean; id: string };
    assert.equal(deleteJson.ok, true);
    assert.equal(deleteJson.id, 'fe-dev');

    const remainingJobs = await db.select().from(jobs).where(eq(jobs.id, 'fe-dev'));
    const remainingRequirements = await db
      .select()
      .from(jobRequirements)
      .where(eq(jobRequirements.jobId, 'fe-dev'));
    const remainingApplications = await db
      .select()
      .from(applications)
      .where(eq(applications.jobId, 'fe-dev'));

    assert.equal(remainingJobs.length, 0);
    assert.equal(remainingRequirements.length, 0);
    assert.equal(remainingApplications.length, 0);

    const missingRes = await app.request('/api/hr/jobs/fe-dev', {
      method: 'DELETE',
    });
    assert.equal(missingRes.status, 404);
  } finally {
    client.close();
  }
});

test('HR can delete one candidate application without affecting other applications', async () => {
  const { db, client } = createDatabase(':memory:');
  try {
    await ensureSchema(client);
    await ensureDatabaseSeeded(db);
    const app = createApiApp({ db, analyzer: buildSuccessAnalyzer() });
    const before = await db
      .select({ id: applications.id })
      .from(applications)
      .where(eq(applications.jobId, 'fe-dev'));
    assert.equal(before.length, 6);

    const targetId = before[0].id;
    const deleteRes = await app.request(`/api/hr/applications/${targetId}`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 200);
    const deleteJson = (await deleteRes.json()) as { ok: boolean; id: string };
    assert.equal(deleteJson.ok, true);
    assert.equal(deleteJson.id, targetId);

    const remaining = await db
      .select({ id: applications.id })
      .from(applications)
      .where(eq(applications.jobId, 'fe-dev'));
    assert.equal(remaining.length, 5);
    assert.ok(remaining.every((item) => item.id !== targetId));

    const missingRes = await app.request(`/api/hr/applications/${targetId}`, {
      method: 'DELETE',
    });
    assert.equal(missingRes.status, 404);
  } finally {
    client.close();
  }
});

test('Candidate apply rejects non-PDF files and hides AI results on valid PDF submission', async () => {
  const { db, client } = createDatabase(':memory:');
  try {
    await ensureSchema(client);
    await ensureDatabaseSeeded(db);
    const app = createApiApp({ db, analyzer: buildSuccessAnalyzer() });

    // 1. Non-PDF file rejected
    const badForm = new FormData();
    badForm.set('name', 'Budi');
    badForm.set('email', 'budi@example.com');
    badForm.set('cv', new File(['not a pdf'], 'resume.txt', { type: 'text/plain' }));

    const badRes = await app.request('/api/jobs/fe-dev/apply', {
      method: 'POST',
      body: badForm,
    });
    assert.equal(badRes.status, 400);
    const badPayload = (await badRes.json()) as { error: string };
    assert.match(badPayload.error, /PDF/i);

    // 2. Spoofed .pdf filename with non-PDF bytes rejected by magic byte check
    const spoofForm = new FormData();
    spoofForm.set('name', 'Budi');
    spoofForm.set('email', 'budi@example.com');
    spoofForm.set('cv', new File(['PNG_FAKE_CONTENT'], 'fake.pdf', { type: 'application/pdf' }));

    const spoofRes = await app.request('/api/jobs/fe-dev/apply', {
      method: 'POST',
      body: spoofForm,
    });
    assert.equal(spoofRes.status, 400);

    // 3. Valid sample PDF from dataset/cvs accepted & AI result NOT exposed to candidate
    const pdfBuffer = fs.readFileSync(
      path.resolve(process.cwd(), 'dataset/cvs/fe-01-raka-pratama.pdf')
    );
    const validForm = new FormData();
    validForm.set('name', 'Pelamar Baru');
    validForm.set('email', 'pelamar@example.com');
    validForm.set('cv', new File([pdfBuffer], 'cv-pelamar.pdf', { type: 'application/pdf' }));

    const okRes = await app.request('/api/jobs/fe-dev/apply', {
      method: 'POST',
      body: validForm,
    });
    assert.equal(okRes.status, 201);
    const okJson = (await okRes.json()) as {
      application: Record<string, unknown>;
    };
    assert.equal(okJson.application.status, 'received');
    assert.equal('aiScore' in okJson.application, false);
    assert.equal('score' in okJson.application, false);
    assert.equal('analysis' in okJson.application, false);
  } finally {
    client.close();
  }
});

test('Failed AI analysis still saves application and HR can re-run analysis and update status', async () => {
  const { db, client } = createDatabase(':memory:');
  try {
    await ensureSchema(client);
    await ensureDatabaseSeeded(db);

    let shouldFail = true;
    const toggleAnalyzer: CvAnalyzer = {
      async analyze(input) {
        if (shouldFail) {
          return buildFailingAnalyzer().analyze(input);
        }
        return buildSuccessAnalyzer().analyze(input);
      },
    };

    const app = createApiApp({ db, analyzer: toggleAnalyzer });
    const pdfBuffer = fs.readFileSync(
      path.resolve(process.cwd(), 'dataset/cvs/fe-02-sinta-maharani.pdf')
    );

    const form = new FormData();
    form.set('name', 'Dewi Retry');
    form.set('email', 'dewi@example.com');
    form.set('cv', new File([pdfBuffer], 'dewi.pdf', { type: 'application/pdf' }));

    const applyRes = await app.request('/api/jobs/fe-dev/apply', {
      method: 'POST',
      body: form,
    });
    assert.equal(applyRes.status, 201);
    const applyJson = (await applyRes.json()) as { application: { id: string } };
    const newAppId = applyJson.application.id;

    // HR checks detail: sees failed analysis status
    const detailBefore = await app.request(`/api/hr/applications/${newAppId}`);
    assert.equal(detailBefore.status, 200);
    const detailBeforeJson = (await detailBefore.json()) as {
      application: { analysisStatus: string; analysisError: string | null };
    };
    assert.equal(detailBeforeJson.application.analysisStatus, 'failed');
    assert.ok(detailBeforeJson.application.analysisError);

    // Fix AI upstream and trigger HR re-analyze
    shouldFail = false;
    const reanalyzeRes = await app.request(`/api/hr/applications/${newAppId}/reanalyze`, {
      method: 'POST',
    });
    assert.equal(reanalyzeRes.status, 200);
    const reanalyzeJson = (await reanalyzeRes.json()) as {
      ok: boolean;
      analysisStatus: string;
      analysis: { score: number; model: string };
    };
    assert.equal(reanalyzeJson.ok, true);
    assert.equal(reanalyzeJson.analysisStatus, 'completed');
    assert.equal(reanalyzeJson.analysis.score, 91);
    assert.equal(reanalyzeJson.analysis.model, 'gemini-test');

    const updatedDetailRes = await app.request(`/api/hr/applications/${newAppId}`);
    const updatedDetailJson = (await updatedDetailRes.json()) as {
      application: { aiModel: string | null };
    };
    assert.equal(updatedDetailJson.application.aiModel, 'gemini-test');

    // HR updates status to shortlisted
    const statusRes = await app.request(`/api/hr/applications/${newAppId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'shortlisted' }),
    });
    assert.equal(statusRes.status, 200);
  } finally {
    client.close();
  }
});

test('Candidate status stays current across separate writers and shortlist/reject transitions', async () => {
  const { db, client } = createDatabase(':memory:');
  try {
    await ensureSchema(client);
    await ensureDatabaseSeeded(db);
    const app = createApiApp({ db, analyzer: buildSuccessAnalyzer() });

    const allBeforeRes = await app.request('/api/hr/jobs/fe-dev/applications');
    assert.equal(allBeforeRes.status, 200);
    const allBefore = (await allBeforeRes.json()) as {
      applications: Array<{ id: string; candidateName: string; status: string }>;
    };
    const candidate = allBefore.applications.find((item) => item.status === 'new');
    assert.ok(candidate);

    const detailBeforeRes = await app.request(`/api/hr/applications/${candidate.id}`);
    assert.equal(detailBeforeRes.status, 200);

    await db
      .update(applications)
      .set({ status: 'rejected' })
      .where(eq(applications.id, candidate.id));

    const detailAfterExternalUpdateRes = await app.request(
      `/api/hr/applications/${candidate.id}`
    );
    assert.equal(detailAfterExternalUpdateRes.status, 200);
    const detailAfterExternalUpdate = (await detailAfterExternalUpdateRes.json()) as {
      application: { status: string };
    };
    assert.equal(detailAfterExternalUpdate.application.status, 'rejected');

    const allAfterExternalUpdateRes = await app.request('/api/hr/jobs/fe-dev/applications');
    assert.equal(allAfterExternalUpdateRes.status, 200);
    const allAfterExternalUpdate = (await allAfterExternalUpdateRes.json()) as {
      applications: Array<{ id: string; status: string }>;
    };
    assert.equal(
      allAfterExternalUpdate.applications.find((item) => item.id === candidate.id)?.status,
      'rejected'
    );

    const shortlistRes = await app.request(`/api/hr/applications/${candidate.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'shortlisted' }),
    });
    assert.equal(shortlistRes.status, 200);

    const detailAfterShortlistRes = await app.request(
      `/api/hr/applications/${candidate.id}`
    );
    assert.equal(detailAfterShortlistRes.status, 200);
    const detailAfterShortlist = (await detailAfterShortlistRes.json()) as {
      application: { status: string };
    };
    assert.equal(detailAfterShortlist.application.status, 'shortlisted');

    const allAfterShortlistRes = await app.request('/api/hr/jobs/fe-dev/applications');
    assert.equal(allAfterShortlistRes.status, 200);
    const allAfterShortlist = (await allAfterShortlistRes.json()) as {
      applications: Array<{ id: string; status: string }>;
    };
    assert.equal(
      allAfterShortlist.applications.find((item) => item.id === candidate.id)?.status,
      'shortlisted'
    );

    const rejectedAfterShortlistRes = await app.request(
      '/api/hr/jobs/fe-dev/applications?status=rejected'
    );
    assert.equal(rejectedAfterShortlistRes.status, 200);
    const rejectedAfterShortlist = (await rejectedAfterShortlistRes.json()) as {
      applications: Array<{ id: string }>;
    };
    assert.ok(
      rejectedAfterShortlist.applications.every((item) => item.id !== candidate.id)
    );

    const rejectRes = await app.request(`/api/hr/applications/${candidate.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'rejected' }),
    });
    assert.equal(rejectRes.status, 200);

    const detailAfterRejectRes = await app.request(`/api/hr/applications/${candidate.id}`);
    assert.equal(detailAfterRejectRes.status, 200);
    const detailAfterReject = (await detailAfterRejectRes.json()) as {
      application: { status: string };
    };
    assert.equal(detailAfterReject.application.status, 'rejected');
  } finally {
    client.close();
  }
});

test('HR applications endpoint sorts by score descending and filters by status/search', async () => {
  const { db, client } = createDatabase(':memory:');
  try {
    await ensureSchema(client);
    await ensureDatabaseSeeded(db);
    const app = createApiApp({ db, analyzer: buildSuccessAnalyzer() });

    const allRes = await app.request('/api/hr/jobs/fe-dev/applications');
    assert.equal(allRes.status, 200);
    const allJson = (await allRes.json()) as {
      applications: Array<{ candidateName: string; aiScore: number | null; status: string }>;
    };
    assert.equal(allJson.applications.length, 6);
    assert.equal(allJson.applications[0].candidateName, 'Raka Pratama');
    for (let i = 1; i < allJson.applications.length; i++) {
      const prev = allJson.applications[i - 1].aiScore ?? -1;
      const curr = allJson.applications[i].aiScore ?? -1;
      assert.ok(prev >= curr);
    }

    const shortlistedRes = await app.request('/api/hr/jobs/fe-dev/applications?status=shortlisted');
    assert.equal(shortlistedRes.status, 200);
    const shortlistedJson = (await shortlistedRes.json()) as {
      applications: Array<{ status: string }>;
    };
    assert.ok(shortlistedJson.applications.length >= 1);
    assert.ok(shortlistedJson.applications.every((a) => a.status === 'shortlisted'));

    const searchRes = await app.request('/api/hr/jobs/fe-dev/applications?search=fajar');
    assert.equal(searchRes.status, 200);
    const searchJson = (await searchRes.json()) as {
      applications: Array<{ candidateName: string }>;
    };
    assert.equal(searchJson.applications.length, 1);
    assert.equal(searchJson.applications[0].candidateName, 'Fajar Nugroho');
  } finally {
    client.close();
  }
});

test('AI retry backoff adapts to rate-limit errors and formats friendly Indonesian error messages', () => {
  const rateLimitErr = new Error('429 RESOURCE_EXHAUSTED quota exceeded');
  const retryHintErr = new Error('429 RESOURCE_EXHAUSTED Please retry in 3.2s');
  const timeoutErr = new Error('TIMEOUT after 25000ms');

  assert.equal(isRateLimitError(rateLimitErr), true);
  assert.equal(isRateLimitError(timeoutErr), false);

  assert.equal(computeRetryDelayMs(rateLimitErr, 1, 0), 2500);
  assert.equal(computeRetryDelayMs(rateLimitErr, 2, 0), 5000);
  assert.equal(parseRetryAfterMs(retryHintErr), 3200);
  assert.equal(computeRetryDelayMs(retryHintErr, 1, 0), 3200);
  assert.equal(computeRetryDelayMs(timeoutErr, 1, 0), 1000);

  assert.deepEqual(getCandidateModels(''), [
    'gemini-2.5-flash',
    'gemini-3.5-flash-lite',
  ]);
  assert.deepEqual(getCandidateModels('gemini-2.5-flash'), [
    'gemini-2.5-flash',
    'gemini-3.5-flash-lite',
  ]);
  assert.deepEqual(getCandidateModels('gemini-3.5-flash-lite'), [
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash',
  ]);

  assert.match(formatFriendlyAiError(rateLimitErr), /rate limit/i);
  assert.match(formatFriendlyAiError(timeoutErr), /timeout/i);
});