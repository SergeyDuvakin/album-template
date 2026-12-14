// Photo elements for both modes.
// plain : <picture> with AVIF/WebP srcset — the browser picks the size.
// locked: files are AES-GCM blobs; we pick the size ourselves (layout width x DPR), decrypt near the viewport, use blob: URLs.
import type { Photo, PhotoSrc } from './types';
import { decrypt } from './crypto';
import { mode } from './data';
import { dpr, esc } from './env';

let key: CryptoKey | null = null;
const urls = new Map<string, Promise<string>>();
let avif: Promise<boolean> | null = null;
export function setKey(k: CryptoKey): void { key = k; }

/** 1x1 AVIF decode test (iOS 16+ decodes AVIF; older Safari falls back to WebP). */
export function avifOk(): Promise<boolean> {
  return (avif ??= new Promise((res) => {
    const i = new Image();
    i.onload = () => res(i.naturalWidth > 0); i.onerror = () => res(false);
    i.src = 'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAAB0AAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAlbWRhdBIACgc4AAaQENBpMhAZQmMEwAA0AACQQMkcYIpq';
  }));
}
function pick(srcs: PhotoSrc[], fmt: string, px: number): PhotoSrc {
  const list = srcs.filter((s) => s.f === fmt).sort((a, b) => a.w - b.w);
  const l = list.length ? list : srcs.slice().sort((a, b) => a.w - b.w);
  return l.find((s) => s.w >= px) ?? l[l.length - 1];
}
function srcUrl(s: PhotoSrc): Promise<string> {
  if (mode === 'plain') return Promise.resolve(s.file);
  let u = urls.get(s.file);
  if (!u) {
    u = (async () => {
      const r = await fetch(s.file);
      if (!r.ok) throw new Error(s.file + ' ' + r.status);
      const plain = await decrypt(key as CryptoKey, await r.arrayBuffer());
      return URL.createObjectURL(new Blob([plain], { type: 'image/' + s.f }));
    })();
    u.catch(() => urls.delete(s.file));
    urls.set(s.file, u);
  }
  return u;
}
/** URL of a photo for a target CSS width (stories viewer, canvas effects). Works in both modes. */
export async function photoUrl(p: Photo, cssWidth: number): Promise<string> {
  const fmt = (await avifOk()) ? 'avif' : 'webp';
  return srcUrl(pick(p.srcs, fmt, cssWidth * dpr()));
}
export const focus = (p: Photo): string => p.focus[0] + '% ' + p.focus[1] + '%';

export interface ImgOpts { sizes?: string; eager?: boolean; cls?: string }
/** HTML for one photo. Wrap it in an element that defines the frame (aspect-ratio + overflow:hidden). */
export function photoHtml(p: Photo, o: ImgOpts = {}): string {
  const common = 'class="' + esc(o.cls ?? '') + '" alt="' + esc(p.alt) + '" width="' + p.w + '" height="' + p.h + '" decoding="async" ' +
    (o.eager ? 'fetchpriority="high"' : 'loading="lazy"') + ' style="object-position:' + focus(p) + ';background-image:url(' + p.lqip + ')"';
  if (mode === 'locked') return '<img data-pid="' + esc(p.id) + '" ' + common + ' src="' + p.lqip + '">';
  const set = (f: string) => p.srcs.filter((s) => s.f === f).map((s) => s.file + ' ' + s.w + 'w').join(', ');
  const sizes = o.sizes ?? '(max-width: 600px) 80vw, 480px';
  const webp = pick(p.srcs, 'webp', 960);
  return '<picture class="pic">' + (set('avif') ? '<source type="image/avif" srcset="' + set('avif') + '" sizes="' + sizes + '">' : '') +
    '<img ' + common + ' src="' + webp.file + '" srcset="' + set('webp') + '" sizes="' + sizes + '"></picture>';
}

// ---- locked-mode hydration ----
const byId = new Map<string, Photo>();
let io: IntersectionObserver | null = null;
const GROUP = '.cf, .stack, [data-hgroup]';
export function register(photos: Photo[]): void { photos.forEach((p) => byId.set(p.id, p)); }
async function hydrateOne(img: HTMLImageElement): Promise<void> {
  const p = byId.get(img.dataset.pid ?? ''); if (!p) return;
  const fmt = (await avifOk()) ? 'avif' : 'webp';
  const w = Math.max(img.clientWidth, img.parentElement?.clientWidth ?? 0, 200);
  const s = pick(p.srcs, fmt, w * dpr());
  if (img.dataset.loaded === s.file) return;
  img.dataset.loaded = s.file;
  try { img.src = await srcUrl(s); } catch { delete img.dataset.loaded; }
}
/** Locked mode: decrypt photos when they come near the viewport. Plain mode: no-op. */
export function hydrate(root: ParentNode = document): void {
  if (mode !== 'locked') return;
  io ??= new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io!.unobserve(e.target);
    // a group (carousel / stack) clips its own items, so the whole group is watched and loaded together
    if (e.target instanceof HTMLImageElement) void hydrateOne(e.target);
    else e.target.querySelectorAll<HTMLImageElement>('img[data-pid]').forEach((i) => void hydrateOne(i));
  }), { rootMargin: '150% 0px 150% 0px' });
  const groups = new Set<Element>();
  root.querySelectorAll<HTMLImageElement>('img[data-pid]:not([data-loaded])').forEach((i) => {
    const g = i.closest(GROUP);
    if (g) { if (!groups.has(g)) { groups.add(g); io!.observe(g); } } else io!.observe(i);
  });
}
/** Resolves when an <img> shows its real pixels (not the LQIP) — needed before drawing it to a canvas. */
export function whenReal(img: HTMLImageElement): Promise<void> {
  return new Promise((res) => {
    const ok = () => img.complete && img.naturalWidth > 64 && (mode === 'plain' || img.src.startsWith('blob:'));
    if (ok()) return res();
    if (mode === 'locked' && !img.dataset.loaded) void hydrateOne(img);
    const t = setInterval(() => { if (ok()) { clearInterval(t); res(); } }, 120);
  });
}
