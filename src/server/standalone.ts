import 'dotenv/config';
import { serve } from '@hono/node-server';
import { cors } from 'hono/cors';
import { Hono } from 'hono';
import { db } from '../db/index.ts';
import { ensureDatabaseSeeded } from '../db/seed.ts';
import { createApiApp } from './api.ts';

async function main() {
  await ensureDatabaseSeeded(db);

  const root = new Hono();
  const allowedOrigin = process.env.FRONTEND_ORIGIN || '*';
  root.use('/api/*', cors({ origin: allowedOrigin }));

  const apiApp = createApiApp({ db });
  root.route('/', apiApp);

  const port = Number(process.env.PORT || 8787);
  const server = serve(
    {
      fetch: root.fetch,
      port,
      hostname: '0.0.0.0',
    },
    (info) => {
      console.log(`Hono ATS API server listening on http://0.0.0.0:${info.port}`);
    }
  );

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down Hono ATS API server...`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('Failed to start Hono API server:', err);
  process.exit(1);
});