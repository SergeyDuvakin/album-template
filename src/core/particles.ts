// Canvas particle bursts with a budget. The rAF loop runs only while particles are alive and the tab is visible.
import { RM, dpr } from './env';

export type Shape = 'heart' | 'dot' | 'star';
export interface ParticlesOpts { colors?: string[]; shape?: Shape; max?: number; dprCap?: number; z?: number }
export interface Particles { burst(x: number, y: number, n?: number, power?: number): void; rain(n?: number): void; spriteUrl(i?: number): string; readonly active: boolean }

export function heartPath(g: CanvasRenderingContext2D, x: number, y: number, z: number): void {
  g.beginPath(); g.moveTo(x, y + z * .3);
  g.bezierCurveTo(x, y, x - z * .5, y, x - z * .5, y + z * .3); g.bezierCurveTo(x - z * .5, y + z * .62, x, y + z * .8, x, y + z);
  g.bezierCurveTo(x, y + z * .8, x + z * .5, y + z * .62, x + z * .5, y + z * .3); g.bezierCurveTo(x + z * .5, y, x, y, x, y + z * .3);
}

export function createParticles(o: ParticlesOpts = {}): Particles {
  const colors = o.colors ?? ['255,95,162', '255,150,190', '170,120,255', '255,200,120'];
  const shape = o.shape ?? 'heart', max = o.max ?? 140;
  type P = { x: number; y: number; vx: number; vy: number; life: number; z: number; rot: number; vr: number; s: HTMLCanvasElement };
  let cv: HTMLCanvasElement | null = null, cx: CanvasRenderingContext2D, W = 0, H = 0, running = false;
  const parts: P[] = [];
  const sprites = new Map<string, HTMLCanvasElement>();
  function sprite(c: string, glow: number): HTMLCanvasElement {
    const k = c + glow; const hit = sprites.get(k); if (hit) return hit;
    const s = 64, el = document.createElement('canvas'); el.width = el.height = s;
    const g = el.getContext('2d') as CanvasRenderingContext2D;
    g.shadowColor = 'rgba(' + c + ',.95)'; g.shadowBlur = glow; g.fillStyle = 'rgb(' + c + ')';
    if (shape === 'heart') heartPath(g, 32, 18, 26);
    else if (shape === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 17, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.closePath(); }
    else { g.beginPath(); g.arc(32, 32, 10, 0, 7); }
    g.fill(); sprites.set(k, el); return el;
  }
  function ensure(): void {
    if (cv) return;
    cv = document.createElement('canvas'); cv.className = 'fx-canvas'; cv.setAttribute('aria-hidden', 'true');
    if (o.z != null) cv.style.zIndex = String(o.z);
    document.body.appendChild(cv); cx = cv.getContext('2d') as CanvasRenderingContext2D; size();
    addEventListener('resize', size);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && parts.length) start(); });
  }
  function size(): void {
    if (!cv) return; const d = dpr(o.dprCap ?? 1.5); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); cx.setTransform(d, 0, 0, d, 0, 0);
  }
  function loop(): void {
    if (!running) return;
    if (document.hidden) { running = false; return; }
    cx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.vy += .12; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.life -= 1; p.rot += p.vr;
      if (p.life <= 0 || p.y > H + 60) { parts.splice(i, 1); continue; }
      cx.globalAlpha = Math.min(1, p.life / 30); cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.drawImage(p.s, -p.z / 2, -p.z / 2, p.z, p.z); cx.restore();
    }
    cx.globalAlpha = 1;
    if (!parts.length) { running = false; cx.clearRect(0, 0, W, H); return; }
    requestAnimationFrame(loop);
  }
  function start(): void { if (!running) { running = true; requestAnimationFrame(loop); } }
  const api: Particles = {
    burst(x, y, n = 18, power = 1) {
      ensure(); n = RM ? Math.min(n, 6) : n;
      for (let i = 0; i < n && parts.length < max; i++) {
        const a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.4, s = (3 + Math.random() * 6) * power;
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 60 + Math.random() * 40, z: 14 + Math.random() * 22, rot: (Math.random() - .5) * .6, vr: (Math.random() - .5) * .08, s: sprite(colors[i % colors.length], 10) });
      }
      start();
    },
    rain(n = 60) { for (let i = 0; i < n; i++) setTimeout(() => api.burst(Math.random() * innerWidth, innerHeight * .2 + Math.random() * innerHeight * .6, 2, 1.2), i * 25); },
    spriteUrl(i = 0) { return sprite(colors[i % colors.length], 14).toDataURL(); },
    get active() { return running; },
  };
  return api;
}

/** Ambient floating sprites driven purely by CSS (transform/opacity) — no rAF at all. */
export function ambient(host: HTMLElement, urls: string[], count = 14, seed = Math.random): HTMLElement {
  if (RM) return host;
  const box = document.createElement('div'); box.className = 'ambient'; box.setAttribute('aria-hidden', 'true');
  let h = '';
  for (let i = 0; i < count; i++) {
    const z = 10 + seed() * 16;
    h += '<i style="--x:' + (seed() * 100).toFixed(1) + 'vw;--z:' + z.toFixed(0) + 'px;--t:' + (16 + seed() * 18).toFixed(1) + 's;--d:' + (-seed() * 30).toFixed(1) +
      's;--o:' + (.25 + seed() * .45).toFixed(2) + ';--sw:' + ((seed() - .5) * 60).toFixed(0) + 'px;background-image:url(' + urls[i % urls.length] + ')"></i>';
  }
  box.innerHTML = h; host.appendChild(box);
  document.addEventListener('visibilitychange', () => box.classList.toggle('paused', document.hidden));
  return box;
}
