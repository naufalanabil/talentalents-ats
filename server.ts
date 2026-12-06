import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import next from 'next';
import { getRequestListener } from '@hono/node-server';
import { db } from './src/db/index.ts';
import { ensureDatabaseSeeded } from './src/db/seed.ts';
import { createApiApp } from './src/server/api.ts';

async function startServer() {
  await ensureDatabaseSeeded(db);

  const isTsxDev =
    process.execArgv.some((arg) => arg.includes('tsx')) ||
    process.env.npm_lifecycle_event === 'dev';
  const dev = process.env.NODE_ENV !== 'production' && isTsxDev;
  const port = Number(process.env.PORT || 3000);

  const nextApp = next({ dev, hostname: '0.0.0.0', port });
  const handle = nextApp.getRequestHandler();
  await nextApp.prepare();

  const app = express();
  const httpServer = http.createServer(app);

  // Mount Hono API routes directly without stripping the /api prefix
  const honoApi = createApiApp({ db });
  const honoListener = getRequestListener(honoApi.fetch);
  app.use((req, res, nextFn) => {
    if (req.url.startsWith('/api')) {
      return honoListener(req, res);
    }
    return nextFn();
  });

  // Hand off all non-API routes and static assets to Next.js App Router
  app.use((req, res) => {
    return handle(req, res);
  });

  if (dev && process.env.DISABLE_HMR !== 'true' && typeof nextApp.getUpgradeHandler === 'function') {
    const upgradeHandler = nextApp.getUpgradeHandler();
    httpServer.on('upgrade', (req, socket, head) => {
      upgradeHandler(req, socket, head).catch(() => {
        socket.destroy();
      });
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`TalentaLens ATS (Next.js App Router + Hono) running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
