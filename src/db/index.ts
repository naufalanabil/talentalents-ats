import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema.ts';

function resolveDbPath(): string {
  const configured = process.env.DATABASE_URL?.trim();
  if (!configured) {
    return path.resolve(process.cwd(), 'data', 'ats.db');
  }
  if (configured === ':memory:') {
    return ':memory:';
  }
  return path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    configured.replace(/^file:/, '')
  );
}

export function createDatabase(customPath?: string) {
  const dbPath = customPath ?? resolveDbPath();
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS job_requirements (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('must', 'nice')),
      sort_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS applications (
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
    );

    CREATE INDEX IF NOT EXISTS idx_job_requirements_job_id ON job_requirements(job_id);
    CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications(job_id);
    CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
  `);

  const db = drizzle(sqlite, { schema });
  return { db, sqlite };
}

const singleton = createDatabase();
export const db = singleton.db;
export const sqlite = singleton.sqlite;
export type AtsDatabase = typeof db;
