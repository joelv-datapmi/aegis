import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';

// Load backend env from apps/api/.env then repo-root .env (both git-ignored).
// Real process env (hosting/shell) takes precedence: loadEnvFile never overrides it.
const here = dirname(fileURLToPath(import.meta.url));
for (const p of [join(here, '..', '.env'), join(here, '..', '..', '..', '.env')]) {
  if (existsSync(p)) {
    try { process.loadEnvFile(p); } catch { /* keep process env */ }
  }
}

const port = Number(process.env.PORT ?? 3000);
const app = createApp();
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, (info) => {
  // eslint-disable-next-line no-console
  console.log(`ripcord-api listening on ${info.port}`);
});
export default app;
