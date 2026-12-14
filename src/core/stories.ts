// Fullscreen "stories" photo viewer: tap = next, left third = back, swipe down = close, swipe sideways = next memory,
// press = pause, double-tap = heart. Generic: works from album.memories.
import type { Memory } from './types';
import { $, RM, esc } from './env';
import { photoUrl } from './photos';

export interface StoriesOpts { memories: Memory[]; onHeart?: (x: number, y: number) => void; hint?: string; label?: (m: Memory, i: number) => string }
export interface Stories { open(mi: number, pi?: number): void; close(): void; readonly isOpen: boolean }
const HEART = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 57S6 41 6 22C6 13 13 7 21 7c5 0 9 3 11 7 2-4 6-7 11-7 8 0 15 6 15 15 0 19-26 35-26 35z"/></svg>';

export function createStories(o: StoriesOpts): Stories {
  const M = o.memories;
  let el: HTMLElement, mi = 0, pi = 0, isOpen = false, scrollPos = 0, shownHint = false, token = 0;
  const DUR = 5500;
  function build(): void {
    el = document.createElement('div'); el.className = 'sv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Просмотр фото');
    el.innerHTML = '<div class="sv-bg"><i></i></div><div class="sv-stage"><img class="sv-lo" alt=""><img class="sv-hi" alt=""></div><div class="sv-shade"></div>' +
      '<div class="sv-top"><div class="sv-bars"></div><div class="sv-head"><div class="sv-av"><span>' + HEART + '</span></div><div><b class="sv-t"></b><small class="sv-p"></small></div><span class="sv-count"></span><button class="sv-x" type="button" aria-label="Закрыть">×</button></div></div>' +
      '<div class="sv-cap"></div><div class="sv-hint">' + esc(o.hint ?? 'тап — дальше · свайп вниз — закрыть · 2× тап — сердечко') + '</div>';
    document.body.appendChild(el);
    $('.sv-x', el).addEventListener('click', (e) => { e.stopPropagation(); close(); });
    const hi = $<HTMLImageElement>('.sv-hi', el); hi.addEventListener('load', () => hi.classList.add('ok'));
    $('.sv-bars', el).addEventListener('animationend', (e) => { if ((e.target as Element).closest('i.cur')) next(); });
    gestures();
    addEventListener('keydown', (e) => { if (!isOpen) return; if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); if (e.key === 'Escape') close(); });
  }
  function show(): void {
    const m = M[mi], p = m.photos[pi], t = ++token;
    $('.sv-bars', el).innerHTML = m.photos.map((_, k) => '<i class="' + (k < pi ? 'done' : k === pi ? 'cur' : '') + '"><b></b></i>').join('');
    el.style.setProperty('--dur', (RM ? 9000 : DUR) + 'ms');
    $('.sv-t', el).textContent = m.title; $('.sv-p', el).textContent = m.place ?? '';
    $('.sv-count', el).textContent = o.label ? o.label(m, mi) : (mi + 1) + ' / ' + M.length;
    $('.sv-cap', el).innerHTML = (m.place ? '<small>' + esc(m.place) + '</small>' : '') + esc(m.text ?? '');
    const lo = $<HTMLImageElement>('.sv-lo', el), hi = $<HTMLImageElement>('.sv-hi', el), st = $('.sv-stage', el);
    hi.classList.remove('ok'); hi.alt = p.alt; lo.src = p.lqip; hi.removeAttribute('src');
    ($('.sv-bg i', el) as HTMLElement).style.backgroundImage = 'url(' + p.lqip + ')';
    void photoUrl(p, 480).then((u) => { if (t === token) lo.src = u; });
    void photoUrl(p, Math.max(innerWidth, 600)).then((u) => { if (t === token) { hi.src = u; if (hi.complete && hi.naturalWidth) hi.classList.add('ok'); } });
    st.classList.remove('kb'); void st.offsetWidth; if (!RM) st.classList.add('kb');
    // warm the next photos
    let a = mi, b = pi;
    for (let k = 0; k < 2; k++) { if (b < M[a].photos.length - 1) b++; else if (a < M.length - 1) { a++; b = 0; } else break; void photoUrl(M[a].photos[b], Math.max(innerWidth, 600)); }
  }
  function next(): void { if (pi < M[mi].photos.length - 1) pi++; else if (mi < M.length - 1) { mi++; pi = 0; } else return close(); show(); }
  function prev(): void { if (pi > 0) pi--; else if (mi > 0) { mi--; pi = 0; } show(); }
  function nextMem(): void { if (mi < M.length - 1) { mi++; pi = 0; show(); } else close(); }
  function prevMem(): void { if (mi > 0) { mi--; pi = 0; show(); } }
  function open(m: number, p = 0): void {
    if (!el) build(); mi = m; pi = p; isOpen = true; scrollPos = scrollY;
    document.documentElement.classList.add('sv-lock'); document.body.style.position = 'fixed'; document.body.style.top = -scrollPos + 'px'; document.body.style.width = '100%';
    el.classList.add('open'); el.classList.remove('paused'); $('.sv-stage', el).style.transform = ''; show();
    if (shownHint) $('.sv-hint', el).style.display = 'none'; shownHint = true;
  }
  function close(): void {
    if (!isOpen) return; isOpen = false; el.classList.remove('open'); document.documentElement.classList.remove('sv-lock');
    document.body.style.position = ''; document.body.style.top = ''; document.body.style.width = ''; window.scrollTo(0, scrollPos);
  }
  function heart(x: number, y: number): void {
    const h = document.createElement('div'); h.className = 'sv-heart'; h.innerHTML = HEART; h.style.left = x + 'px'; h.style.top = y + 'px';
    el.appendChild(h); setTimeout(() => h.remove(), 950); o.onHeart?.(x, y);
  }
  function gestures(): void {
    let sx = 0, sy = 0, st = 0, dragging = false, axis: 'x' | 'y' | null = null, holdT = 0, held = false, lastTap = 0, navT = 0, lastX = 0, lastY = 0;
    const stage = () => $('.sv-stage', el);
    el.addEventListener('pointerdown', (e) => {
      if ((e.target as Element).closest('.sv-x')) return;
      sx = e.clientX; sy = e.clientY; st = Date.now(); axis = null; dragging = true; held = false;
      holdT = window.setTimeout(() => { held = true; el.classList.add('paused'); }, 260);
    });
    el.addEventListener('pointermove', (e) => {
      if (!dragging) return; const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!axis && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) { axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'; clearTimeout(holdT); el.classList.add('paused'); }
      if (axis === 'y' && dy > 0) { stage().style.transition = 'none'; stage().style.transform = 'translateY(' + dy + 'px) scale(' + (1 - Math.min(dy / 1600, .2)) + ')'; el.style.setProperty('--fade', String(1 - Math.min(dy / 500, .6))); }
      if (axis === 'x') { stage().style.transition = 'none'; stage().style.transform = 'translateX(' + dx * .35 + 'px)'; }
    });
    const end = (e: PointerEvent) => {
      if (!dragging) return; dragging = false; clearTimeout(holdT); const dx = e.clientX - sx, dy = e.clientY - sy; void st;
      stage().style.transition = ''; stage().style.transform = ''; el.style.removeProperty('--fade');
      if (axis === 'y' && dy > 110) { close(); return; }
      if (axis === 'x' && Math.abs(dx) > 60) { el.classList.remove('paused'); if (dx < 0) nextMem(); else prevMem(); return; }
      if (axis || held) { el.classList.remove('paused'); return; }
      el.classList.remove('paused');
      const now = Date.now(), x = e.clientX, y = e.clientY;
      if (now - lastTap < 300 && Math.abs(x - lastX) < 40 && Math.abs(y - lastY) < 40) { clearTimeout(navT); lastTap = 0; heart(x, y); return; }
      lastTap = now; lastX = x; lastY = y;
      navT = window.setTimeout(() => { if (x < innerWidth * .33) prev(); else next(); }, 250);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', () => { dragging = false; clearTimeout(holdT); el.classList.remove('paused'); stage().style.transform = ''; });
    el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  return { open, close, get isOpen() { return isOpen; } };
}
