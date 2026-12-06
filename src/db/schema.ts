import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const jobs = sqliteTable('jobs', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  createdAt: text('created_at').notNull(),
});

export const jobRequirements = sqliteTable('job_requirements', {
  id: text('id').primaryKey(),
  jobId: text('job_id')
    .notNull()
    .references(() => jobs.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  type: text('type', { enum: ['must', 'nice'] }).notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const applications = sqliteTable('applications', {
  id: text('id').primaryKey(),
  jobId: text('job_id')
    .notNull()
    .references(() => jobs.id, { onDelete: 'cascade' }),
  candidateName: text('candidate_name').notNull(),
  candidateEmail: text('candidate_email').notNull(),
  cvFilename: text('cv_filename').notNull(),
  cvFileSize: integer('cv_file_size').notNull(),
  cvText: text('cv_text').notNull(),
  status: text('status', { enum: ['new', 'shortlisted', 'rejected'] })
    .notNull()
    .default('new'),
  analysisStatus: text('analysis_status', { enum: ['pending', 'completed', 'failed'] })
    .notNull()
    .default('pending'),
  analysisError: text('analysis_error'),
  aiScore: integer('ai_score'),
  aiSummary: text('ai_summary'),
  aiProfileJson: text('ai_profile_json'),
  aiRequirementsJson: text('ai_requirements_json'),
  aiModel: text('ai_model'),
  analyzedAt: text('analyzed_at'),
  createdAt: text('created_at').notNull(),
});
