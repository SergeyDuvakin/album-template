// 3D tilt: gyroscope only after an explicit tap (iOS permission prompt must come from the tap);
// fallbacks: mouse on desktop, otherwise a soft scroll-driven depth. Targets get --tx/--ty in [-1..1].
import { $$, clamp } from '../env';

export interface TiltOpts { targets: string; toast?: (msg: string, ms?: number) => void; onChange?: (on: boolean) => void; copy?: Partial<Record<'gyro' | 'mouse' | 'noSensor' | 'denied', string>> }
export interface Tilt { toggle(): void; readonly on: boolean }
export function createTilt(o: TiltOpts): Tilt {
  const root = document.documentElement;
  const c = { gyro: 'наклоняй телефон — фото оживут', mouse: 'двигай мышкой — фото оживут', noSensor: 'датчик наклона недоступен — 3D будет от прокрутки', denied: 'без доступа к датчику — 3D будет от прокрутки', ...o.copy };
  const T = { on: false, got: false, base: null as [number, number] | null, raw: [0, 0] as [number, number], nx: 0, ny: 0, cx: 0, cy: 0, raf: 0, vis: new Set<HTMLElement>(), io: null as IntersectionObserver | null, mouse: false, mode: null as null | 'gyro' | 'mouse' | 'scroll', geo: new Map<HTMLElement, number>() };
  function measure(): void { const y = scrollY; T.vis.forEach((e) => { const r = e.getBoundingClientRect(); T.geo.set(e, r.top + y + r.height / 2); }); }
  function loop(t: number): void {
    T.raf = 0;
    if (T.mode === 'scroll') {
      const H = innerHeight, y = scrollY;
      T.vis.forEach((e) => { let mid = T.geo.get(e); if (mid == null) { measure(); mid = T.geo.get(e) ?? 0; } const k = clamp((mid - y - H / 2) / (H / 2 + 200), -1, 1);
        e.style.setProperty('--tx', (k * .85).toFixed(3)); e.style.setProperty('--ty', (Math.sin(t / 1700 + mid / 260) * .3).toFixed(3)); });
      if (T.on) T.raf = requestAnimationFrame(loop); return;
    }
    T.cx += (T.nx - T.cx) * .12; T.cy += (T.ny - T.cy) * .12;
    if (T.base && T.got) { T.base[0] += (T.raw[0] - T.base[0]) * .002; T.base[1] += (T.raw[1] - T.base[1]) * .002; }
    const sx = T.cx.toFixed(3), sy = T.cy.toFixed(3); T.vis.forEach((e) => { e.style.setProperty('--ty', sx); e.style.setProperty('--tx', sy); });
    if (T.on || Math.abs(T.cx) + Math.abs(T.cy) > .002) T.raf = requestAnimationFrame(loop);
    else { root.classList.remove('t3d'); T.vis.forEach((e) => { e.style.removeProperty('--tx'); e.style.removeProperty('--ty'); }); }
  }
  const kick = () => { if (!T.raf) T.raf = requestAnimationFrame(loop); };
  function onOri(e: DeviceOrientationEvent): void {
    if (e.beta == null || e.gamma == null) return; if (T.mode === 'scroll') { T.mode = 'gyro'; T.base = null; } T.got = true;
    const a = (screen.orientation && screen.orientation.angle) || 0;
    let gx = e.gamma, gy = e.beta; if (a === 90) { gx = e.beta; gy = -e.gamma; } else if (a === 270) { gx = -e.beta; gy = e.gamma; }
    T.raw = [gx, gy]; if (!T.base) T.base = [gx, gy]; T.nx = clamp((gx - T.base[0]) / 18, -1, 1); T.ny = clamp((gy - T.base[1]) / 18, -1, 1); kick();
  }
  function onMouse(e: PointerEvent): void { if (e.pointerType !== 'mouse') return; T.nx = clamp((e.clientX / innerWidth - .5) * 2, -1, 1); T.ny = clamp((e.clientY / innerHeight - .5) * 2, -1, 1); kick(); }
  function targets(): void {
    if (T.io) return;
    T.io = new IntersectionObserver((es) => es.forEach((en) => { const el = en.target as HTMLElement; if (en.isIntersecting) { T.vis.add(el); const r = en.boundingClientRect; T.geo.set(el, r.top + scrollY + r.height / 2); } else T.vis.delete(el); }), { rootMargin: '80px 0px' });
    $$(o.targets).forEach((e) => T.io!.observe(e)); addEventListener('resize', measure);
  }
  function set(on: boolean): void { T.on = on; o.onChange?.(on); }
  function fallback(msg?: string): void {
    targets(); set(true); root.classList.add('t3d');
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) { T.mode = 'mouse'; T.mouse = true; addEventListener('pointermove', onMouse, { passive: true }); o.toast?.(c.mouse); }
    else { T.mode = 'scroll'; o.toast?.(msg ?? c.noSensor, 3400); }
    kick();
  }
  function start(): void {
    targets(); set(true); root.classList.add('t3d'); T.mode = 'gyro'; T.base = null; T.got = false; addEventListener('deviceorientation', onOri);
    setTimeout(() => { if (T.on && !T.got && T.mode === 'gyro') fallback(); }, 1300); o.toast?.(c.gyro);
  }
  function stop(): void {
    set(false); removeEventListener('deviceorientation', onOri); if (T.mouse) { removeEventListener('pointermove', onMouse); T.mouse = false; }
    if (T.mode === 'scroll') {
      T.mode = null; T.vis.forEach((e) => { e.style.setProperty('--tx', '0'); e.style.setProperty('--ty', '0'); }); root.classList.add('t3d-ease');
      setTimeout(() => { if (T.on) return; root.classList.remove('t3d', 't3d-ease'); T.vis.forEach((e) => { e.style.removeProperty('--tx'); e.style.removeProperty('--ty'); }); }, 520); return;
    }
    T.mode = null; T.nx = T.ny = 0; kick();
  }
  const blocked = () => { const d = document as unknown as { permissionsPolicy?: { allowsFeature(f: string): boolean }; featurePolicy?: { allowsFeature(f: string): boolean } }; const fp = d.permissionsPolicy || d.featurePolicy;
    try { return !!(fp && fp.allowsFeature && !(fp.allowsFeature('accelerometer') && fp.allowsFeature('gyroscope'))); } catch { return false; } };
  function toggle(): void {
    if (T.on) return stop();
    const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    if (!D || blocked()) return fallback();
    if (typeof D.requestPermission === 'function') D.requestPermission().then((s) => s === 'granted' ? start() : fallback(c.denied)).catch(() => fallback());
    else start();
  }
  return { toggle, get on() { return T.on; } };
}
