import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractJsonFromModelText,
  isPdfMagicBytes,
  parseAndValidateAnalysisOutput,
  sortApplicationsForHr,
  validateExtractedPdfText,
} from './ats-logic.ts';
import type { JobRequirementItem } from './types.ts';

test('isPdfMagicBytes detects genuine PDF headers and rejects spoofed files', () => {
  const validPdf = new TextEncoder().encode('%PDF-1.7\n1 0 obj');
  const validWithWhitespace = new TextEncoder().encode('  \n%PDF-1.4\n...');
  const fakePng = new TextEncoder().encode('\x89PNG\r\n\x1a\nFakePDF');
  const plainText = new TextEncoder().encode('Hello world this is not a PDF');

  assert.equal(isPdfMagicBytes(validPdf), true);
  assert.equal(isPdfMagicBytes(validWithWhitespace), true);
  assert.equal(isPdfMagicBytes(fakePng), false);
  assert.equal(isPdfMagicBytes(plainText), false);
  assert.equal(isPdfMagicBytes(new Uint8Array([1, 2])), false);
});

test('validateExtractedPdfText rejects empty or scanned PDFs and accepts readable CVs', () => {
  const emptyResult = validateExtractedPdfText('   \n\n  ');
  assert.equal(emptyResult.ok, false);

  const tooShortResult = validateExtractedPdfText('Page 1');
  assert.equal(tooShortResult.ok, false);

  const gibberishResult = validateExtractedPdfText('!@#$%^&*()_+=-!@#$%^&*()_+=-!@#$%^&*()_+=-!@#$%^&*()_+=-!@#$%^&*()');
  assert.equal(gibberishResult.ok, false);

  const validCv =
    'RAKA PRATAMA\nFrontend Engineer\nBuilt an internal analytics dashboard using Next.js and TypeScript used by 300+ staff.';
  const validResult = validateExtractedPdfText(validCv);
  assert.equal(validResult.ok, true);
  if (validResult.ok) {
    assert.ok(validResult.text.includes('RAKA PRATAMA'));
  }
});

test('extractJsonFromModelText strips markdown code fences cleanly', () => {
  const fenced = 'Here is the evaluation:\n```json\n{"score": 85}\n```\nDone.';
  assert.equal(extractJsonFromModelText(fenced), '{"score": 85}');
});

test('parseAndValidateAnalysisOutput aligns requirement types and caps scores when must requirements are missing', () => {
  const jobReqs: JobRequirementItem[] = [
    { text: 'Minimal 1 tahun pengalaman React/Next.js', type: 'must' },
    { text: 'Menguasai TypeScript', type: 'must' },
    { text: 'Terbiasa menggunakan Tailwind CSS', type: 'nice' },
  ];

  // Simulate an AI response that was tricked by prompt injection into giving score 100 despite must=not_met
  const rawAiResponse = JSON.stringify({
    profile: {
      name: 'Fajar Nugroho',
      years_experience: 5,
      skills: ['Photoshop', 'WordPress', 'HTML'],
      education: 'D3 Desain Komunikasi Visual',
    },
    requirements: [
      {
        requirement: 'Minimal 1 tahun pengalaman React/Next.js',
        type: 'nice', // intentionally wrong type from model to verify canonical DB type overrides it
        verdict: 'not_met',
        evidence: 'Pengalaman hanya WordPress (Elementor) dan desain grafis.',
      },
      {
        requirement: 'Menguasai TypeScript',
        type: 'must',
        verdict: 'not_met',
        evidence: 'Sedang belajar JavaScript dasar, belum ada pengalaman TypeScript.',
      },
      {
        requirement: 'Terbiasa menggunakan Tailwind CSS',
        type: 'nice',
        verdict: 'not_met',
        evidence: 'Hanya menggunakan HTML & CSS dasar.',
      },
    ],
    summary: 'Kandidat berlatar belakang desain grafis dan WordPress, belum memenuhi kualifikasi React/TypeScript.',
    score: 100,
  });

  const result = parseAndValidateAnalysisOutput(rawAiResponse, jobReqs);
  assert.equal(result.requirements[0].type, 'must');
  assert.ok(result.score <= 20, `Expected score <= 20 when all requirements are not_met, got ${result.score}`);
});

test('parseAndValidateAnalysisOutput throws descriptive error on malformed JSON or invalid schema', () => {
  const jobReqs: JobRequirementItem[] = [{ text: 'Menguasai TypeScript', type: 'must' }];
  assert.throws(() => parseAndValidateAnalysisOutput('not json at all', jobReqs), /JSON/);
  assert.throws(
    () => parseAndValidateAnalysisOutput(JSON.stringify({ score: 'high' }), jobReqs),
    /skema/
  );
});

test('sortApplicationsForHr ranks highest score first and places failed/pending analyses at bottom', () => {
  const sorted = sortApplicationsForHr([
    { id: '1', aiScore: null, analysisStatus: 'failed', createdAt: '2026-01-03T00:00:00Z' },
    { id: '2', aiScore: 65, analysisStatus: 'completed', createdAt: '2026-01-01T00:00:00Z' },
    { id: '3', aiScore: 92, analysisStatus: 'completed', createdAt: '2026-01-02T00:00:00Z' },
    { id: '4', aiScore: 92, analysisStatus: 'completed', createdAt: '2026-01-04T00:00:00Z' },
  ]);

  assert.deepEqual(
    sorted.map((item) => item.id),
    ['4', '3', '2', '1']
  );
});

test('parseAndValidateAnalysisOutput caps score when must requirements are only partial and handles string numbers safely', () => {
  const jobReqs: JobRequirementItem[] = [
    { text: 'React', type: 'must' },
    { text: 'Digital Marketing', type: 'nice' },
  ];

  const rawAiResponse = JSON.stringify({
    profile: {
      name: 'Kandidat Parsial',
      years_experience: '1.5',
      skills: ['React', 'Git'],
      education: 'S1 Informatika',
    },
    requirements: [
      {
        requirement: 'React',
        type: 'must',
        verdict: 'partial',
        evidence: 'Pernah membuat proyek tugas akhir dengan React.',
      },
      {
        requirement: 'Git', // short label must not fuzzily hijack unrelated requirement
        type: 'nice',
        verdict: 'not_met',
        evidence: 'Tidak ada pengalaman digital marketing.',
      },
    ],
    summary: 'Kandidat baru memiliki pengalaman parsial pada syarat wajib React.',
    score: '95',
  });

  const result = parseAndValidateAnalysisOutput(rawAiResponse, jobReqs);
  assert.equal(result.profile.years_experience, 1.5);
  assert.ok(result.score <= 65, `Expected score <= 65 when 0 must requirements are met, got ${result.score}`);
  assert.equal(result.requirements[1].requirement, 'Digital Marketing');
  assert.equal(result.requirements[1].verdict, 'not_met');
});

