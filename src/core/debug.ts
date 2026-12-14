// ?debug=1 — FPS overlay. Exposes window.__fps for automated runs (Playwright reads it).
import { params } from './env';

export interface FpsStats { avg: number; min: number; p5: number; long: number; frames: number }
declare global { interface Window { __fps?: () => FpsStats; __fpsReset?: () => void } }

export function initDebug(): void {
  if (params.get('debug') !== '1') return;
  const el = document.createElement('div');
  el.className = 'dbg';
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  let dts: number[] = [], last = 0, shown = 0, frames = 0;
  const stats = (): FpsStats => {
    const a = dts.slice(1);
    if (!a.length) return { avg: 0, min: 0, p5: 0, long: 0, frames };
    const fps = a.map((d) => 1000 / d).sort((x, y) => x - y);
    const avg = 1000 / (a.reduce((s, d) => s + d, 0) / a.length);
    return { avg: +avg.toFixed(1), min: +fps[0].toFixed(1), p5: +fps[Math.floor(fps.length * 0.05)].toFixed(1), long: a.filter((d) => d > 50).length, frames };
  };
  window.__fps = stats;
  window.__fpsReset = () => { dts = []; frames = 0; last = 0; };
  const loop = (t: number) => {
    if (last) { dts.push(t - last); if (dts.length > 600) dts.shift(); frames++; }
    last = t;
    if (t - shown > 500) {
      shown = t;
      const s = stats(), recent = dts.slice(-30), now = recent.length ? 1000 / (recent.reduce((a, b) => a + b, 0) / recent.length) : 0;
      el.textContent = 'FPS ' + now.toFixed(0) + ' · ср ' + s.avg.toFixed(0) + ' · мин ' + s.min.toFixed(0) + ' · >50мс ' + s.long + ' · DPR ' + devicePixelRatio;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
