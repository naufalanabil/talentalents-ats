import { handle } from 'hono/vercel';
import { db } from '../../../db/index.ts';
import { createApiApp } from '../../../server/api.ts';

export const runtime = 'nodejs';
export const maxDuration = 60;

const app = createApiApp({ db });

export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const PATCH = handle(app);
export const DELETE = handle(app);
export const OPTIONS = handle(app);
