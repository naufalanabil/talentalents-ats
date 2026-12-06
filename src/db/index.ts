import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema.ts';

export interface DbConnectionConfig {
  url: string;
  authToken?: string;
  isLocalFile: boolean;
}

export function resolveDbConfig(customUrl?: string): DbConnectionConfig {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (!customUrl && tursoUrl) {
    return {
      url: tursoUrl,
      authToken: tursoToken || undefined,
      isLocalFile: false,
    };
  }

  const rawTarget = (customUrl ?? process.env.DATABASE_URL)?.trim();

  if (!rawTarget) {
    const defaultPath = path.resolve(process.cwd(), 'data', 'ats.db');
    fs.mkdirSync(path.dirname(defaultPath), { recursive: true });
    return {
      url: `file:${defaultPath}`,
      isLocalFile: true,
    };
  }

  if (rawTarget === ':memory:') {
    return {
      url: ':memory:',
      isLocalFile: false,
    };
  }

  if (rawTarget.startsWith('libsql://') || rawTarget.startsWith('https://') || rawTarget.startsWith('http://')) {
    return {
      url: rawTarget,
      authToken: tursoToken || undefined,
      isLocalFile: false,
    };
  }

  const resolvedPath = path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    rawTarget.replace(/^file:/, '')
  );
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  return {
    url: `file:${resolvedPath}`,
    isLocalFile: true,
  };
}

export async function ensureSchema(client: Client): Promise<void> {
  await client.execute('PRAGMA foreign_keys = ON');

  await client.execute(`
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS job_requirements (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('must', 'nice')),
      sort_order INTEGER NOT NULL
    )
  `);

  await client.execute(`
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
      ai_model TEXT,
      analyzed_at TEXT,
      created_at TEXT NOT NULL
    )
  `);

  const applicationColumns = await client.execute('PRAGMA table_info(applications)');
  if (!applicationColumns.rows.some((column) => column.name === 'ai_model')) {
    try {
      await client.execute('ALTER TABLE applications ADD COLUMN ai_model TEXT');
    } catch (error) {
      const refreshedColumns = await client.execute('PRAGMA table_info(applications)');
      if (!refreshedColumns.rows.some((column) => column.name === 'ai_model')) {
        throw error;
      }
    }
  }

  await client.execute(
    'CREATE INDEX IF NOT EXISTS idx_job_requirements_job_id ON job_requirements(job_id)'
  );
  await client.execute(
    'CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications(job_id)'
  );
  await client.execute(
    'CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status)'
  );
}

export function createDatabase(customUrl?: string) {
  const config = resolveDbConfig(customUrl);
  const client = createClient({
    url: config.url,
    authToken: config.authToken,
  });

  if (config.isLocalFile) {
    void client.execute('PRAGMA journal_mode = WAL').catch(() => {
      // Abaikan jika mode WAL tidak didukung pada target tertentu
    });
  }

  const db = drizzle(client, { schema });
  return { db, client, config };
}

const singleton = createDatabase();
export const db = singleton.db;
export const client = singleton.client;
export type AtsDatabase = typeof db;