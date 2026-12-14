import { test, expect } from '@playwright/test';
import { readFileSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { DIST, LOCKED, PASSWORD, SHOTS, lockCopy, watch, unlock, open, scrollThrough } from './lib';

// Generic album checks (iPhone 11, WebKit). Album-specific interaction tests go in tests/album-*.spec.ts (helpers: tests/lib.ts).
const album = JSON.parse(readFileSync('album.json', 'utf8'));
const MB = 1048576;

test('нет JS-ошибок, нет 404, нет горизонтального скролла', async ({ page }) => {
  const w = watch(page);
  await open(page);
  const over: number[] = [];
  await scrollThrough(page, async () => {
    const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (o > 1) over.push(o);
  });
  await page.waitForTimeout(800);
  expect(over, 'горизонтальный скролл').toEqual([]);
  expect(w.bad, '404/ошибки сети').toEqual([]);
  expect(w.errors, 'JS-ошибки').toEqual([]);
});

test('вес: первый экран ≤ 2 МБ, весь альбом ≤ 15 МБ', async ({ page }) => {
  const w = watch(page);
  await open(page);
  await page.waitForTimeout(2500);
  const first = w.bytes();
  await scrollThrough(page);
  await page.waitForTimeout(2500);
  const all = w.bytes();
  console.log('weight: first screen ' + (first / MB).toFixed(2) + ' MB, whole album ' + (all / MB).toFixed(2) + ' MB');
  expect(first).toBeLessThan(2 * MB);
  expect(all).toBeLessThan(15 * MB);
});

test('приватность: в фото нет EXIF/GPS; под замком нет открытого текста и фото', async () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
  const files = walk(DIST);
  if (LOCKED) {
    const photoLike = files.filter((f) => f.startsWith(join(DIST, 'p')) && !f.endsWith('.bin'));
    expect(photoLike, 'незашифрованные фото').toEqual([]);
    expect(existsSync(join(DIST, 'data.json'))).toBe(false);
    const texts: string[] = [];
    for (const m of album.memories) { texts.push(m.title, m.text, m.note, m.place, m.caption); for (const p of m.photos) texts.push(p.alt); }
    for (const v of Object.values(album.texts ?? {})) if (typeof v === 'string') texts.push(v);
    const priv: string[] = (album.privateStrings ?? []).filter((v: unknown) => typeof v === 'string' && v.trim());
    // generic UI copy that is also a default inside src/core (e.g. tilt toasts) is not personal — skip it; privateStrings are checked at any length
    const core = walk('src/core').map((f) => readFileSync(f, 'utf8')).join('\n');
    const needles = texts.filter((s) => typeof s === 'string' && s.replace(/\s+/g, ' ').trim().length >= 8 && !core.includes(s)).concat(priv);
    const hay = files.filter((f) => /\.(html|js|css|json|webmanifest|txt|svg)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
    const leaks = [...new Set(needles.filter((s) => hay.includes(s)))];
    expect(leaks, 'открытый текст альбома в файлах сайта').toEqual([]);
  }
  const imgs = files.filter((f) => /\.(jpe?g|webp|avif|png)$/i.test(f));
  for (const f of imgs) {
    const m = await sharp(f).metadata();
    expect(m.exif, 'EXIF в ' + f).toBeUndefined();
    expect(m.xmp, 'XMP в ' + f).toBeUndefined();
    expect(m.iptc, 'IPTC в ' + f).toBeUndefined();
  }
  // raw scan for an EXIF block header ("Exif\0\0"); a bare 'GPS' can occur by chance inside compressed pixels, sharp's metadata check above covers GPS tags
  const raw = imgs.map((f) => readFileSync(f)).filter((b) => b.includes(Buffer.from('Exif\0\0', 'binary')));
  expect(raw.length, 'GPS/Exif-маркеры').toBe(0);
});

test('замок: неверный код не пускает, верный открывает', async ({ page }) => {
  test.skip(!LOCKED, 'сборка без пароля');
  const w = watch(page);
  await page.goto('./');
  await page.waitForSelector('.lock');
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(SHOTS, '00-lock.png') });
  const wrong = PASSWORD === '0000' ? '1111' : '0000';
  await unlock(page, lockCopy.pin ? wrong.slice(0, lockCopy.pin) : 'wrong-password');
  await expect(page.locator('.lock-err')).not.toBeEmpty();
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(SHOTS, '00-lock-wrong.png') });
  expect(await page.locator('html[data-rendered="1"]').count()).toBe(0);
  expect(await page.locator('#app').innerHTML()).toBe('');
  await unlock(page, PASSWORD);
  await page.waitForSelector('html[data-rendered="1"]');
  await expect(page.locator('.lock')).toHaveCount(0, { timeout: 5000 });
  // a decrypted photo actually shows
  await page.waitForFunction(() => [...document.querySelectorAll('img[data-pid]')].some((i) => (i as HTMLImageElement).src.startsWith('blob:') && (i as HTMLImageElement).naturalWidth > 64));
  // remembered: reload opens without the lock
  await page.reload();
  await page.waitForSelector('html[data-rendered="1"]');
  expect(w.errors).toEqual([]);
});

test('скриншоты каждого экрана', async ({ page }) => {
  await open(page);
  mkdirSync(SHOTS, { recursive: true });
  const names = await page.$$eval('[data-screen]', (els) => els.map((e) => (e as HTMLElement).dataset.screen as string));
  let i = 1;
  for (const n of names) {
    await page.evaluate((s) => { const el = document.querySelector('[data-screen="' + s + '"]') as HTMLElement; window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 8); }, n);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: join(SHOTS, String(i++).padStart(2, '0') + '-' + n + '.png') });
  }
  expect(names.length).toBeGreaterThan(2);
});

test('FPS с ?debug=1 при плавной прокрутке', async ({ page }) => {
  test.setTimeout(300_000); // long albums on slow CI runners
  await open(page, './?debug=1');
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__fpsReset?.());
  await page.evaluate(() => new Promise<void>((res) => {
    const max = document.documentElement.scrollHeight - innerHeight; let y = 0;
    const step = () => { y += 14; window.scrollTo(0, y); if (y < max) requestAnimationFrame(step); else res(); };
    requestAnimationFrame(step);
  }));
  const s = await page.evaluate(() => window.__fps?.());
  console.log('fps (headless WebKit on the build box, not a real iPhone): ' + JSON.stringify(s));
  expect(s && s.frames).toBeGreaterThan(30);
});

test('взаимодействия: сторис, переворот, стопка', async ({ page }) => {
  const w = watch(page);
  await open(page);
  const flip = page.locator('[data-flip]').first();
  if (await flip.count()) {
    await flip.scrollIntoViewIfNeeded(); await page.waitForTimeout(1200);
    await flip.click(); await expect(page.locator('.flip-card.flipped, .pol.flipped').first()).toBeVisible();
  }
  const story = page.locator('[data-story]').first();
  await story.scrollIntoViewIfNeeded(); await page.waitForTimeout(1500);
  await story.click({ force: true });
  await expect(page.locator('.sv.open')).toBeVisible();
  await page.waitForTimeout(800);
  await page.locator('.sv-x').click();
  await expect(page.locator('.sv.open')).toHaveCount(0);
  const stack = page.locator('.stack, .deck').first();
  if (await stack.count()) {
    await stack.scrollIntoViewIfNeeded(); await page.waitForTimeout(2500);
    const b = await stack.boundingBox();
    if (b) {
      const first = await stack.locator('.card').first().innerHTML();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
      for (let k = 1; k <= 8; k++) await page.mouse.move(b.x + b.width / 2 + k * 30, b.y + b.height / 2 + 4);
      await page.mouse.up(); await page.waitForTimeout(1500);
      expect(await stack.locator('.card').first().innerHTML()).not.toBe(first);
    }
  }
  expect(w.errors).toEqual([]);
});
