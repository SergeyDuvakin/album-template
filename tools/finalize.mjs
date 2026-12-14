// After vite build: icons, og, manifest, data.json (plain) or encrypted d.bin + p/*.bin (locked), budget report.
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnv, readJson } from './lib/env.mjs';
import { buildData } from './lib/data.mjs';
import { deriveKey, encrypt, header, randomBytes, randomName, ITER } from './lib/crypto.mjs';

loadEnv();
const D = process.env.ALBUM_OUT || 'dist';
const theme = readJson('theme/theme.json');
const meta = theme.meta ?? {};
const data = buildData();

// icons + og from theme (never personal photos: the og image is visible without a password)
mkdirSync(join(D, 'icons'), { recursive: true });
const icon = readFileSync(existsSync('theme/icon.svg') ? 'theme/icon.svg' : 'public/icon.svg');
for (const s of [180, 192, 512]) await sharp(icon, { density: 300 }).resize(s, s).png().toFile(join(D, 'icons', 'icon-' + s + '.png'));
await sharp(icon, { density: 300 }).resize(180, 180).png().toFile(join(D, 'icons', 'apple-touch-icon.png'));
if (existsSync('theme/og.svg')) await sharp(readFileSync('theme/og.svg'), { density: 150 }).resize(1200, 630).jpeg({ quality: 82 }).toFile(join(D, 'og.jpg'));
writeFileSync(join(D, 'manifest.webmanifest'), JSON.stringify({
  name: meta.title, short_name: meta.shortName ?? meta.title, lang: meta.lang ?? 'ru', start_url: './', scope: './', display: 'standalone',
  background_color: theme.palette?.bg ?? '#000', theme_color: meta.themeColor ?? '#000',
  icons: [192, 512].map((s) => ({ src: 'icons/icon-' + s + '.png', sizes: s + 'x' + s, type: 'image/png', purpose: 'any' })),
}, null, 1));

const password = process.env.ALBUM_PASSWORD;
let html = readFileSync(join(D, 'index.html'), 'utf8');
if (password) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, ITER);
  const rename = new Map();
  for (const m of data.memories) for (const p of m.photos) for (const s of p.srcs) {
    if (!rename.has(s.file)) {
      const bytes = readFileSync(join(D, s.file));
      const name = 'p/' + randomName() + '.bin';
      writeFileSync(join(D, name), await encrypt(key, bytes));
      rename.set(s.file, name);
    }
    s.file = rename.get(s.file);
  }
  for (const f of readdirSync(join(D, 'p'))) if (!f.endsWith('.bin')) rmSync(join(D, 'p', f));
  const body = await encrypt(key, new TextEncoder().encode(JSON.stringify(data)));
  const h = header(salt, ITER);
  const out = new Uint8Array(h.length + body.length); out.set(h); out.set(body, h.length);
  writeFileSync(join(D, 'd.bin'), out);
  rmSync(join(D, 'data.json'), { force: true });
  html = html.replace('<meta name="album-mode" content="plain">', '<meta name="album-mode" content="locked">');
  console.log('finalize: замок ВКЛ — данные и ' + rename.size + ' файлов фото зашифрованы (AES-GCM, PBKDF2 ' + ITER + ')');
} else {
  writeFileSync(join(D, 'data.json'), JSON.stringify(data));
  rmSync(join(D, 'd.bin'), { force: true });
  console.log('finalize: замок выключен (нет ALBUM_PASSWORD) — data.json открытым текстом');
}
writeFileSync(join(D, 'index.html'), html);
writeFileSync(join(D, '.nojekyll'), '');

// budget report
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const all = walk(D); const total = all.reduce((a, f) => a + statSync(f).size, 0);
const mb = (b) => (b / 1048576).toFixed(2) + ' МБ';
console.log('finalize: ' + D + ' = ' + all.length + ' файлов, ' + mb(total) + ' на диске (браузер качает только нужный формат и размер)');
