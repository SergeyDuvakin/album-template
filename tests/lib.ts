import { type Page } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Shared helpers for album tests (import these in tests/album-*.spec.ts; never import a spec file from another spec).
export const DIST = 'dist';
export const LOCKED = existsSync(join(DIST, 'd.bin'));
export const PASSWORD = process.env.ALBUM_PASSWORD ?? '';
export const lockCopy = JSON.parse(readFileSync('theme/theme.json', 'utf8')).lock ?? {};
export const SHOTS = process.env.SHOTS_DIR ?? 'test-results/screens';
export function watch(page: Page) {
  const errors: string[] = [], bad: string[] = [];
  let bytes = 0;
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  page.on('requestfinished', async (req) => { try { const s = await req.sizes(); bytes += s.responseBodySize + s.responseHeadersSize; } catch { /* */ } });
  return { errors, bad, bytes: () => bytes };
}
export async function unlock(page: Page, pw: string) {
  await page.waitForSelector('.lock');
  if (lockCopy.pin) { for (const d of pw) await page.click('.lock-k[data-k="' + d + '"]'); }
  else { await page.fill('.lock-input', pw); await page.click('.lock-btn'); }
}
export async function open(page: Page, path = './') {
  await page.goto(path);
  if (LOCKED) await unlock(page, PASSWORD);
  await page.waitForSelector('html[data-rendered="1"]', { timeout: 30_000 });
}
export async function scrollThrough(page: Page, each?: () => Promise<void>) {
  const H = await page.evaluate(() => innerHeight);
  for (let y = 0; ; y += Math.round(H * .8)) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(250);
    if (each) await each();
    const end = await page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2);
    if (end) break;
  }
}

