// Scroll-linked custom property (--sp: -1 below … 0 centred … 1 above) for visible elements.
// Geometry is measured on resize only — no getBoundingClientRect() inside the scroll handler.
import { $$, RM } from '../env';
export function scrollVars(sel: string, prop = '--sp'): void {
  if (RM) return;
  const els = $$(sel); if (!els.length) return;
  const geo = new Map<HTMLElement, { top: number; h: number }>();
  const vis = new Set<HTMLElement>();
  const measure = () => { const y = scrollY; els.forEach((e) => { const r = e.getBoundingClientRect(); geo.set(e, { top: r.top + y, h: r.height }); }); upd(); };
  const io = new IntersectionObserver((es) => es.forEach((en) => en.isIntersecting ? vis.add(en.target as HTMLElement) : vis.delete(en.target as HTMLElement)), { rootMargin: '20% 0px' });
  els.forEach((e) => io.observe(e));
  let tick = false;
  function upd(): void {
    tick = false; const H = innerHeight, y = scrollY;
    vis.forEach((e) => { const g = geo.get(e); if (!g) return; const c = (g.top - y + g.h / 2 - H / 2) / (H / 2 + g.h / 2); e.style.setProperty(prop, (-Math.max(-1.2, Math.min(1.2, c))).toFixed(3)); });
  }
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
  let rt = 0; const re = () => { clearTimeout(rt); rt = window.setTimeout(measure, 120); };
  addEventListener('resize', re); new ResizeObserver(re).observe(document.body);
  requestAnimationFrame(measure);
}
