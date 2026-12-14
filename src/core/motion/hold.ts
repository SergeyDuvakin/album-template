// Press & hold: --p grows 0..1 while held (falls back when released); onDone fires at 1.
export function initHold(el: HTMLElement, o: { dur?: number; onDone: () => void; onBeat?: (p: number) => void; onTapAfter?: () => void }): void {
  const dur = o.dur ?? 1600;
  let p = 0, holding = false, raf = 0, done = false, last = 0, beat = 0;
  const step = (t: number) => {
    const dt = last ? Math.min(50, t - last) : 16; last = t;
    p = holding ? Math.min(1, p + dt / dur) : Math.max(0, p - dt / (dur * .5)); el.style.setProperty('--p', p.toFixed(3));
    if (holding && t - beat > 260) { beat = t; o.onBeat?.(p); }
    if (p >= 1 && !done) { done = true; holding = false; el.classList.add('done'); o.onDone(); return; }
    if (holding || p > 0) raf = requestAnimationFrame(step); else last = 0;
  };
  el.addEventListener('pointerdown', (e) => { if (done) { o.onTapAfter?.(); return; } e.preventDefault(); holding = true; last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(step); });
  const up = () => { holding = false; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !done) { e.preventDefault(); done = true; el.style.setProperty('--p', '1'); el.classList.add('done'); o.onDone(); } });
}
