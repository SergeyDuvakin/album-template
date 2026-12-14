// Throwable photo stack with real physics: drag sideways and fling, it flies off with air drag and tucks under the stack;
// a short drag springs back with a damped wobble. Vertical drags are left to page scroll.
import { $$, RM, clamp } from '../env';

export const DEAL = {
  bottom: 'translate(-24px,170px) rotate(-22deg) scale(.86)',
  left: 'translate(-115vw,30px) rotate(-34deg)',
  top: 'translate(30px,-320px) rotate(24deg) scale(1.12)',
} as const;
export interface StackOpts { from?: keyof typeof DEAL | null; onThrow?: (x: number, y: number) => void; nextBtn?: HTMLElement | null; onOpen?: (card: HTMLElement) => void; label?: string }
export interface Stack { deal(delay?: number): void; throwTop(dir: 1 | -1): void; el: HTMLElement }

export function initStack(dk: HTMLElement, o: StackOpts = {}): Stack {
  const cards = () => $$('.card', dk);
  cards().forEach((c, i) => c.dataset.r = (((i * 37) % 11) - 5).toFixed(1));
  const slot = (c: HTMLElement, i: number) => { const r = +(c.dataset.r ?? 0); return 'translate(' + i * 5 + 'px,' + i * 7 + 'px) rotate(' + (i === 0 ? r * .4 : r) + 'deg) scale(' + (1 - i * .035) + ')'; };
  const layout = () => cards().forEach((c, i) => { c.style.zIndex = String(100 - i); c.style.transform = slot(c, i); c.style.opacity = i > 3 ? '0' : '1'; });
  layout();
  dk.tabIndex = 0; dk.setAttribute('role', 'group'); dk.setAttribute('aria-label', o.label ?? 'Стопка фото: стрелки — листать, Enter — открыть');
  let top: HTMLElement | null = null, sx = 0, sy = 0, gy = 0, x = 0, y = 0, rot = 0, r0 = 0, axis: 'x' | 'y' | null = null, active = false, raf = 0, busy = false;
  let samples: [number, number, number][] = [];
  const paint = () => { if (top) top.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg)'; };
  const settle = (c: HTMLElement) => { c.style.transition = ''; c.classList.remove('drag'); setTimeout(() => c.dataset.moved = '0', 60); };
  const burst = () => { if (Math.random() < .5 && o.onThrow) { const r = dk.getBoundingClientRect(); o.onThrow(r.left + r.width / 2, r.top + r.height * .4); } };
  function toBack(c: HTMLElement): void {
    busy = false; dk.appendChild(c); c.classList.remove('drag'); c.style.transition = 'transform .6s cubic-bezier(.2,.8,.25,1),opacity .3s'; layout();
    setTimeout(() => { c.style.transition = ''; c.dataset.moved = '0'; }, 650);
  }
  function fling(vx: number, vy: number, vr: number): void {
    busy = true; const W = dk.offsetWidth; let last = 0;
    const step = (t: number) => {
      const dt = last ? Math.min(32, t - last) : 16; last = t; x += vx * dt; y += vy * dt; rot += vr * dt; vy += .0016 * dt; vx *= Math.pow(.999, dt); paint();
      if (Math.abs(x) > W * .95 || Math.abs(y) > W * 1.3) return toBack(top as HTMLElement);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step); burst();
  }
  function spring(vx: number, vy: number): void {
    let last = 0, vr = 0; const c = top as HTMLElement;
    const step = (t: number) => {
      const s = (last ? Math.min(32, t - last) : 16) / 16.67; last = t;
      vx += -x * .14 * s; vy += -y * .14 * s; vr += -(rot - r0) * .14 * s; const d = Math.pow(.74, s); vx *= d; vy *= d; vr *= d; x += vx * s; y += vy * s; rot += vr * s; paint();
      if (Math.abs(x) + Math.abs(y) < .4 && Math.abs(vx) + Math.abs(vy) < .05 && Math.abs(rot - r0) < .05) { layout(); requestAnimationFrame(() => settle(c)); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function throwTop(dir: 1 | -1): void {
    if (busy) return; top = cards()[0]; if (!top) return; top.classList.add('drag'); top.dataset.moved = '1';
    const r = +(top.dataset.r ?? 0); x = 0; y = 0; rot = r * .4; fling(dir * (RM ? 2.2 : 1.5), -.15, dir * .05);
  }
  dk.addEventListener('pointerdown', (e) => {
    if (busy || e.button > 0) return; top = cards()[0]; if (!top || !top.contains(e.target as Node)) return;
    cancelAnimationFrame(raf); const b = top.getBoundingClientRect(); gy = clamp((e.clientY - (b.top + b.height / 2)) / (b.height / 2), -1, 1);
    sx = e.clientX; sy = e.clientY; x = y = 0; r0 = (+(top.dataset.r ?? 0)) * .4; rot = r0; axis = null; active = true; samples = [[e.timeStamp, 0, 0]]; top.dataset.moved = '0';
  });
  dk.addEventListener('pointermove', (e) => {
    if (!active || !top) return; const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!axis) {
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (axis === 'y') { active = false; return; }
      top.classList.add('drag'); top.dataset.moved = '1'; try { dk.setPointerCapture(e.pointerId); } catch { /* */ }
    }
    x = dx; y = dy * .6; rot = r0 + (RM ? 0 : clamp(dx * .075 * (.3 - gy), -30, 30));
    samples.push([e.timeStamp, x, y]); while (samples.length > 2 && e.timeStamp - samples[0][0] > 90) samples.shift();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(paint);
  });
  const end = () => {
    if (!active) return; active = false; if (axis !== 'x') return; cancelAnimationFrame(raf);
    const a = samples[0], b = samples[samples.length - 1], dt = Math.max(16, b[0] - a[0]); let vx = (b[1] - a[1]) / dt; const vy = (b[2] - a[2]) / dt;
    const W = dk.offsetWidth;
    if (Math.abs(x) > W * .33 || (Math.abs(vx) > .45 && Math.sign(vx) === Math.sign(x))) {
      const dir = Math.sign(x) || 1; vx = dir * Math.max(Math.abs(vx), 1.1); fling(vx, clamp(vy, -1, 1), RM ? 0 : vx * .03 * (.3 - gy));
    } else spring(vx * 16.67, vy * 16.67);
  };
  dk.addEventListener('pointerup', end); dk.addEventListener('pointercancel', end);
  dk.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); throwTop(e.key === 'ArrowRight' ? 1 : -1); }
    if (e.key === 'Enter' && o.onOpen) o.onOpen(cards()[0]);
  });
  o.nextBtn?.addEventListener('click', () => throwTop(-1));
  let dealt = false;
  const deal = (delay = 90) => {
    if (dealt) return; dealt = true; if (RM || !o.from) return; const cs = cards(), from = DEAL[o.from]; busy = true;
    cs.forEach((c) => { c.style.transition = 'none'; c.style.transform = from; c.style.opacity = '0'; }); void dk.offsetWidth;
    cs.slice().reverse().forEach((c, k) => setTimeout(() => { const i = cs.indexOf(c); c.style.transition = 'transform .85s cubic-bezier(.2,.9,.25,1.06),opacity .3s'; c.style.transform = slot(c, i); c.style.opacity = i > 3 ? '0' : '1'; }, delay + k * 150));
    setTimeout(() => { cs.forEach((c) => c.style.transition = ''); busy = false; }, delay + cs.length * 150 + 900);
  };
  return { deal, throwTop, el: dk };
}
