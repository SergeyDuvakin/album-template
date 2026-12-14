// Coverflow carousel on native horizontal scroll-snap. Item centres are cached (measured on resize), so the scroll
// handler does no layout reads except scrollLeft.
import { $$, RM } from '../env';
export function initCarousel(root: HTMLElement, o: { rot?: number; scale?: number; start?: number; dots?: HTMLElement | null } = {}): void {
  const rot = o.rot ?? 34, scale = o.scale ?? .15, start = o.start ?? 0, its = $$('.it', root), dots = o.dots ?? null;
  if (dots) dots.innerHTML = its.map((_, k) => '<i class="' + (k === start ? 'a' : '') + '"></i>').join('');
  let mids: number[] = [], w = 1, cw = 0, tick = false;
  const measure = () => { mids = its.map((el) => el.offsetLeft + el.offsetWidth / 2); w = its[0]?.offsetWidth || 1; cw = root.clientWidth; };
  const upd = () => {
    tick = false; const c = root.scrollLeft + cw / 2; let best = 0, bd = 1e9;
    its.forEach((el, k) => {
      const d = (mids[k] - c) / w; if (Math.abs(d) < bd) { bd = Math.abs(d); best = k; }
      const cl = Math.max(-1.6, Math.min(1.6, d));
      el.style.transform = RM ? '' : 'rotateY(' + (-cl * rot) + 'deg) scale(' + (1 - Math.abs(cl) * scale) + ') translateZ(' + (-Math.abs(cl) * 50) + 'px)';
      el.style.zIndex = String(20 - Math.round(Math.abs(d) * 4)); el.style.opacity = String(1 - Math.min(.5, Math.abs(cl) * .3));
    });
    if (dots) [...dots.children].forEach((e, k) => e.classList.toggle('a', k === best));
  };
  root.addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
  requestAnimationFrame(() => { measure(); if (start && its[start]) root.scrollLeft = mids[start] - cw / 2; upd(); });
  addEventListener('resize', () => { measure(); upd(); });
}
