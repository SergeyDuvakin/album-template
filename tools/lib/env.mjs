import { readFileSync, existsSync } from 'node:fs';
// Reads KEY=VALUE pairs from .env.local (gitignored). Real env vars win.
export function loadEnv(file = '.env.local') {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
export const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
