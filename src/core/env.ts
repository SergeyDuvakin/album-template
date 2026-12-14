// Small shared helpers. `$` returns the element typed as T (use `$maybe` when it may be absent).
export const RM: boolean = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** devicePixelRatio capped (canvas cost grows with DPR^2; iPhone 11 is 2). */
export const dpr = (cap = 2): number => Math.min(cap, window.devicePixelRatio || 1);
export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T => r.querySelector(s) as T;
export const $maybe = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T | null => r.querySelector(s) as T | null;
export const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T[] => [...r.querySelectorAll(s)] as T[];
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const params = new URLSearchParams(location.search);
export const raf = (f: FrameRequestCallback): number => requestAnimationFrame(f);
/** Re-trigger a CSS animation class. */
export function retrigger(el: Element, cls: string, ms = 600): void {
  el.classList.remove(cls); void (el as HTMLElement).offsetWidth; el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}
/** Seeded PRNG so decorative randomness is stable between visits. */
export function seeded(seed = 7): () => number { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
