// "Rub the glass": a fogged canvas over a photo that the finger wipes clean. The blurred view is drawn once
// (downscale/upscale, no CSS filter); wiping uses destination-out strokes. Clears itself past a threshold.
import { RM, dpr, seeded } from '../env';
import { whenReal } from '../photos';

export interface RubOpts {
  tint?: [string, string]; drops?: number; threshold?: number; hint?: string;
  doodle?: (cx: CanvasRenderingContext2D, W: number, H: number) => void;
  button?: HTMLButtonElement | null; onStart?: () => void; onDone?: () => void;
}
export function initRub(frame: HTMLElement, o: RubOpts = {}): void {
  const img = frame.querySelector('img') as HTMLImageElement; if (!img) return;
  const rand = seeded(11);
  const cv = document.createElement('canvas'); cv.className = 'rub'; cv.setAttribute('aria-hidden', 'true'); frame.appendChild(cv);
  let hint: HTMLElement | null = null;
  if (o.hint) { frame.insertAdjacentHTML('beforeend', '<span class="rub-hint" aria-hidden="true">' + o.hint + '</span>'); hint = frame.querySelector('.rub-hint'); }
  let cx: CanvasRenderingContext2D, W = 0, H = 0, ready = false, done = false, lp: [number, number] | null = null, strokes = 0;
  function paint(): void {
    W = frame.clientWidth; H = frame.clientHeight; if (!W || !H || !img.naturalWidth) return; const d = dpr(2);
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); cx = cv.getContext('2d') as CanvasRenderingContext2D; cx.setTransform(d, 0, 0, d, 0, 0);
    const sm = (w: number, h: number, src: CanvasImageSource, sw: number, sh: number, cover: boolean) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d') as CanvasRenderingContext2D; g.imageSmoothingEnabled = true;
      if (cover) { const s = Math.max(w / sw, h / sh), [px, py] = (img.style.objectPosition || '50% 50%').split(' ').map((v) => parseFloat(v) / 100); g.drawImage(src, (w - sw * s) * px, (h - sh * s) * py, sw * s, sh * s); }
      else g.drawImage(src, 0, 0, w, h);
      return c;
    };
    const t1 = sm(Math.max(6, Math.round(W / 16)), Math.max(6, Math.round(H / 16)), img, img.naturalWidth, img.naturalHeight, true);
    const t2 = sm(Math.round(W / 4), Math.round(H / 4), t1, 0, 0, false);
    cx.imageSmoothingEnabled = true; cx.drawImage(t2, 0, 0, W, H);
    const [a, b] = o.tint ?? ['rgba(236,243,252,.66)', 'rgba(206,220,240,.52)'];
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    for (let i = 0; i < (o.drops ?? 90); i++) {
      const x = rand() * W, y = rand() * H, r = .5 + rand() * 1.7;
      cx.fillStyle = 'rgba(120,140,175,.2)'; cx.beginPath(); cx.arc(x + r * .35, y + r * .45, r, 0, 7); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,.7)'; cx.beginPath(); cx.arc(x, y, r * .8, 0, 7); cx.fill();
    }
    if (o.doodle) { cx.globalCompositeOperation = 'destination-out'; cx.lineCap = cx.lineJoin = 'round'; o.doodle(cx, W, H); cx.globalCompositeOperation = 'source-over'; }
    ready = true; cv.classList.add('ok');
  }
  void whenReal(img).then(() => requestAnimationFrame(paint));
  const wipe = (a: [number, number], b: [number, number], w: number) => {
    cx.globalCompositeOperation = 'destination-out'; cx.lineCap = 'round';
    cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = w * 1.6; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke();
    cx.strokeStyle = '#000'; cx.lineWidth = w; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); cx.globalCompositeOperation = 'source-over';
  };
  const pt = (e: PointerEvent): [number, number] => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const cleared = () => { try { const d = cx.getImageData(0, 0, cv.width, cv.height).data; let n = 0, c = 0; for (let i = 3; i < d.length; i += 4 * 23) { n++; if (d[i] < 40) c++; } return c / n; } catch { return 1; } };
  function finish(): void {
    if (done) return; done = true; cv.classList.add('gone'); hint?.classList.add('off'); o.button?.remove(); o.onDone?.();
    setTimeout(() => { cv.remove(); hint?.remove(); }, 1000);
  }
  const check = () => { if (cleared() > (o.threshold ?? .55)) finish(); };
  cv.addEventListener('pointerdown', (e) => { if (!ready || done) return; lp = pt(e); wipe(lp, [lp[0] + .1, lp[1]], W * .11); hint?.classList.add('off'); o.onStart?.(); try { cv.setPointerCapture(e.pointerId); } catch { /* */ } });
  cv.addEventListener('pointermove', (e) => { if (!lp || done) return; const p = pt(e); wipe(lp, p, W * .11); lp = p; if (++strokes % 25 === 0) check(); });
  const up = () => { if (lp) { lp = null; check(); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('click', (e) => { if (!done) e.stopPropagation(); });
  o.button?.addEventListener('click', () => {
    if (!ready || done) return; hint?.classList.add('off'); (o.button as HTMLButtonElement).disabled = true; let k = 0; const N = 7;
    const run = () => { const y = H * (k + .5) / N, a: [number, number] = [k % 2 ? W * 1.05 : -W * .05, y], b: [number, number] = [k % 2 ? -W * .05 : W * 1.05, y + H * .04]; wipe(a, b, H / N * 1.25); if (++k < N) setTimeout(run, RM ? 0 : 70); else setTimeout(finish, 150); };
    run();
  });
}
