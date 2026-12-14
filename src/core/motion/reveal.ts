// Add a class once an element enters the viewport (IntersectionObserver; no scroll listeners).
import { $$, RM } from '../env';
export interface RevealOpts { cls?: string; rootMargin?: string; threshold?: number; onEnter?: (el: HTMLElement) => void }
export function reveal(sel: string | HTMLElement[], o: RevealOpts = {}): void {
  const els = typeof sel === 'string' ? $$(sel) : sel, cls = o.cls ?? 'in';
  const go = (e: HTMLElement) => { e.classList.add(cls); o.onEnter?.(e); };
  if (RM || !('IntersectionObserver' in window)) { els.forEach(go); return; }
  const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { go(en.target as HTMLElement); io.unobserve(en.target); } }),
    { rootMargin: o.rootMargin ?? '0px 0px -10% 0px', threshold: o.threshold ?? .01 });
  els.forEach((e) => io.observe(e));
}
/** Toggle a class while an element is on screen (use it to pause looping ambience offscreen). */
export function whileVisible(els: Element[], cls = 'vis', rootMargin = '40px 0px'): void {
  const io = new IntersectionObserver((es) => es.forEach((en) => en.target.classList.toggle(cls, en.isIntersecting)), { rootMargin });
  els.forEach((e) => io.observe(e));
}
