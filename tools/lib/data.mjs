import { readJson } from './env.mjs';
import { existsSync } from 'node:fs';

/** All photo refs of the album: memories[].photos[] plus any {file} objects inside album.extra. */
export function photoRefs(album) {
  const refs = [];
  for (const m of album.memories ?? []) for (const p of m.photos ?? []) refs.push(p);
  return refs;
}
export const photoId = (file) => file.replace(/\.[a-z0-9]+$/i, '');

/** Merge album.json with the photo manifest into the runtime data object (data.json / encrypted d.bin). */
export function buildData(album = readJson('album.json'), manifest = existsSync('gen/photos.json') ? readJson('gen/photos.json') : {}) {
  const full = (p) => {
    const id = photoId(p.file);
    const m = manifest[id];
    if (!m) throw new Error('Нет обработанного фото: ' + p.file + ' — запусти npm run photos');
    return { id, w: m.w, h: m.h, lqip: m.lqip, srcs: m.srcs, alt: p.alt ?? '', focus: p.focus ?? [50, 50] };
  };
  const { photoPipeline, ...rest } = album;
  return { ...rest, memories: (album.memories ?? []).map((m) => ({ ...m, photos: (m.photos ?? []).map(full) })) };
}
