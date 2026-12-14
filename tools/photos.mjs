// Photo pipeline: photos/<file> -> public/p/<id>-<w>.<avif|webp> + gen/photos.json
// - rotate by EXIF orientation, then ALL metadata (EXIF/GPS/XMP/ICC) is dropped (sharp default)
// - NO cropping at all: faces and hair stay untouched; framing is done later in CSS via focus points
// - widths 480/960/1600 (never upscaled; the original width is used as the largest if smaller)
// - LQIP: ~24px webp as data URI (shown blurred while the real photo loads)
import sharp from 'sharp';
import { mkdirSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readJson } from './lib/env.mjs';
import { photoRefs, photoId } from './lib/data.mjs';

const album = readJson('album.json');
const cfg = { widths: [480, 960, 1600], formats: ['avif', 'webp'], quality: { avif: 52, webp: 78 }, lqip: 24, ...(album.photoPipeline ?? {}) };
const sig = createHash('sha1').update(JSON.stringify(cfg)).digest('hex').slice(0, 8);
mkdirSync('public/p', { recursive: true });
mkdirSync('gen', { recursive: true });
const old = existsSync('gen/photos.json') ? readJson('gen/photos.json') : {};
const files = [...new Set(photoRefs(album).map((p) => p.file))];
const manifest = {};
let made = 0;
for (const file of files) {
  const src = 'photos/' + file;
  if (!existsSync(src)) throw new Error('Нет файла ' + src);
  const id = photoId(file);
  const mt = statSync(src).mtimeMs;
  const prev = old[id];
  if (prev && prev.sig === sig && prev.mtime === mt && prev.srcs.every((s) => existsSync('public/' + s.file))) { manifest[id] = prev; continue; }
  const meta = await sharp(src).metadata();
  const swap = (meta.orientation ?? 1) >= 5;
  const W = swap ? meta.height : meta.width, H = swap ? meta.width : meta.height;
  const widths = [...new Set(cfg.widths.filter((w) => w < W).concat(Math.min(W, Math.max(...cfg.widths))))].sort((a, b) => a - b);
  const srcs = [];
  for (const f of cfg.formats) for (const w of widths) {
    const out = 'p/' + id + '-' + w + '.' + f;
    let pipe = sharp(src).rotate().resize({ width: w, withoutEnlargement: true });
    pipe = f === 'avif' ? pipe.avif({ quality: cfg.quality.avif, effort: 4 }) : pipe.webp({ quality: cfg.quality.webp, effort: 5 });
    await pipe.toFile('public/' + out);
    srcs.push({ f, w, file: out });
  }
  const lq = await sharp(src).rotate().resize({ width: cfg.lqip }).webp({ quality: 40 }).toBuffer();
  manifest[id] = { w: W, h: H, lqip: 'data:image/webp;base64,' + lq.toString('base64'), srcs, sig, mtime: mt };
  made++;
}
writeFileSync('gen/photos.json', JSON.stringify(manifest, null, 1));
console.log('photos: ' + files.length + ' фото, обработано заново: ' + made);
