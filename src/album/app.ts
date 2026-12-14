// Example album renderer ("Тёплая плёнка"). Replace this folder for a new style; keep src/core as the foundation.
import type { Album, Memory } from '../core/types';
import { $, $$, esc, RM } from '../core/env';
import { photoHtml, hydrate } from '../core/photos';
import { createParticles, ambient } from '../core/particles';
import { createStories } from '../core/stories';
import { reveal, whileVisible } from '../core/motion/reveal';
import { splitText } from '../core/motion/stagger';
import { scrollVars } from '../core/motion/parallax';
import { initFlip } from '../core/motion/flip';
import { initStack } from '../core/motion/stack';
import { initRub } from '../core/motion/rub';
import { createTilt } from '../core/motion/tilt';
import { initCarousel } from '../core/motion/carousel';
import { initHold } from '../core/motion/hold';

const HEART = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 57S6 41 6 22C6 13 13 7 21 7c5 0 9 3 11 7 2-4 6-7 11-7 8 0 15 6 15 15 0 19-26 35-26 35z"/></svg>';

export function render(a: Album): void {
  const t = a.texts, M = a.memories;
  const fx = createParticles({ colors: ['255,122,89', '255,198,107', '255,170,150'] });
  const pol = (m: Memory, mi: number, pi: number, o: { flip?: boolean; r?: number; eager?: boolean; develop?: boolean } = {}) => {
    const p = m.photos[pi], flip = o.flip ?? pi === 0, r = o.r ?? (((mi * 7 + pi * 13) % 9) - 4) * .9;
    return '<figure class="pol flip-card" style="--r:' + r.toFixed(1) + 'deg"><div class="flip-in"><div class="pol-f flip-front">' +
      '<div class="ph' + (o.develop ? ' m-develop' : '') + '" data-story="' + mi + ',' + pi + '" role="button" aria-label="Открыть фото: ' + esc(p.alt) + '">' + photoHtml(p, { eager: o.eager }) + (o.develop ? '<i class="dev-warm"></i>' : '') + '</div>' +
      '<figcaption' + (flip ? ' data-flip' : '') + '>' + esc(pi === 0 ? m.title : (m.place ?? m.title)) + (flip ? ' <span class="flip ring-pulse" aria-label="перевернуть">↻</span>' : '') + '</figcaption></div>' +
      (flip ? '<div class="pol-b flip-back" data-flip><div class="back-heart">' + HEART + '</div><p>' + esc(m.note ?? '') + '</p><small>— ' + esc(t.signature) + '</small></div>' : '') + '</div></figure>';
  };
  const photos = (m: Memory, mi: number) => {
    const n = m.photos.length;
    switch (m.layout) {
      case 'two': return '<div class="two tilt m-develop-wrap">' + pol(m, mi, 0) + pol(m, mi, 1, { flip: false }) + '</div>';
      case 'stack': return '<div class="stack ministack tilt">' + m.photos.map((_, pi) => '<div class="card">' + pol(m, mi, pi, { r: 0, flip: false }) + '</div>').join('') + '</div><p class="hint-row">' + esc(t.stackHint) + ' · ' + n + ' фото <button class="btn" type="button" data-next aria-label="Следующее фото">→</button></p>';
      case 'carousel': return '<div class="cf" style="--cw:64%;--ov:14px"><div class="sp"></div>' + m.photos.map((_, pi) => '<div class="it">' + pol(m, mi, pi, { r: 0, flip: pi === 0 }) + '</div>').join('') + '<div class="sp"></div></div><div class="hint-row"><span>' + esc(t.swipe) + '</span><span class="dots"></span></div>';
      case 'rub': return '<div class="one tilt rubbox">' + pol(m, mi, 0, { flip: false }) + '</div><p class="hint-row"><span class="rub-t">' + esc(t.rubHint) + '</span><button class="btn" type="button" data-rub>' + esc(t.rubButton) + '</button></p>';
      default: return '<div class="one tilt">' + pol(m, mi, 0, { develop: true }) + '</div>';
    }
  };
  const app = $('#app');
  app.innerHTML =
    '<section class="hero" data-screen="hero"><p class="kicker rv">' + esc(t.kicker) + '</p><h1 class="title" id="ttl">' + esc(t.heroTitle) + '</h1><p class="lead rv d1">' + esc(t.lead) + '</p>' +
    '<div class="stack hero-stack tilt rv d2" id="heroStack">' + M.slice(0, 4).map((m, mi) => '<div class="card">' + pol(m, mi, 0, { r: 0, flip: false, eager: mi < 2 }) + '</div>').join('') + '</div>' +
    '<p class="hint rv d3">' + esc(t.hint) + '</p><button class="btn tilt-btn rv d3" type="button" data-3d aria-pressed="false">◈ <span class="l">' + esc(t.tilt) + '</span></button></section>' +
    M.map((m, mi) => '<section class="mem" id="' + esc(m.id) + '" data-screen="' + esc(m.id) + '"><div class="card-m rv" data-sp><div class="num">' + String(mi + 1).padStart(2, '0') + '</div>' +
      '<span class="tag">' + esc([m.place, m.date].filter(Boolean).join(' · ')) + '</span><h2>' + esc(m.title) + '</h2><p class="txt">' + esc(m.text ?? '') + '</p>' +
      '<div class="photos">' + photos(m, mi) + '</div></div></section>').join('') +
    '<section class="finale" data-screen="finale"><div class="to rv">' + esc(t.finaleTo) + '</div><p class="sub rv">' + esc(t.finaleSub) + '</p>' +
    '<div class="hh hold rv" id="hh" role="button" tabindex="0" aria-label="' + esc(t.holdHint) + '"><svg class="ring" viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="60"/><circle class="prog" cx="66" cy="66" r="60"/></svg><span class="core">' + HEART + '</span><span class="core-glow">' + HEART + '</span></div>' +
    '<p class="holdhint">' + esc(t.holdHint) + '</p><div class="love" id="love"><h3>' + esc(t.loveTitle) + '</h3><p>' + esc(t.loveText) + '</p><small>' + esc(t.signature) + '</small></div></section>' +
    '<footer class="foot">' + esc(t.foot) + '</footer><div class="toast" id="toast" role="status" aria-live="polite"></div>';
  hydrate(app);
  ambient(document.body, [fx.spriteUrl(0), fx.spriteUrl(1)], 10);
  splitText($('#ttl'), 'char');
  reveal('.rv, .m-stagger');
  reveal($$('.m-develop'), { rootMargin: '0px 0px -15% 0px' });
  scrollVars('[data-sp]');
  whileVisible($$('.card-m'));
  const stories = createStories({ memories: M, onHeart: (x, y) => fx.burst(x, y, 14) });
  initFlip('.flip-card', (c, on) => { if (on) { const r = c.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, 10, .7); } });
  let dx = 0, dy = 0;
  document.addEventListener('pointerdown', (e) => { dx = e.clientX; dy = e.clientY; }, { passive: true });
  document.addEventListener('click', (e) => {
    if (Math.abs(e.clientX - dx) > 8 || Math.abs(e.clientY - dy) > 8) return;
    const s = (e.target as Element).closest('[data-story]') as HTMLElement | null; if (!s || (e.target as Element).closest('[data-flip]')) return;
    if (s.closest('.card')?.getAttribute('data-moved') === '1') return;
    const [mi, pi] = (s.dataset.story ?? '0,0').split(',').map(Number); stories.open(mi, pi);
  });
  let last = 0;
  document.addEventListener('dblclick', (e) => { if (!(e.target as Element).closest('[data-story],[data-flip],button,.hh')) fx.burst(e.clientX, e.clientY, 16); });
  document.addEventListener('touchend', (e) => { const tt = e.changedTouches[0]; if ((e.target as Element).closest('[data-story],[data-flip],button,.hh')) return; const now = Date.now(); if (now - last < 320) { fx.burst(tt.clientX, tt.clientY, 16); last = 0; } else last = now; }, { passive: true });
  const heroStack = initStack($('#heroStack'), { from: 'bottom', onThrow: (x, y) => fx.burst(x, y, 5, .6), onOpen: (c) => (c.querySelector('[data-story]') as HTMLElement)?.click() });
  setTimeout(() => heroStack.deal(300), 50);
  $$('.ministack').forEach((s) => { const st = initStack(s, { from: 'top', nextBtn: s.parentElement?.querySelector('[data-next]'), onThrow: (x, y) => fx.burst(x, y, 5, .6) }); reveal([s], { onEnter: () => st.deal() }); });
  $$('.cf').forEach((c) => initCarousel(c, { start: 1, dots: c.parentElement?.querySelector('.dots') }));
  $$('.rubbox').forEach((b) => initRub(b.querySelector('.ph') as HTMLElement, { hint: esc(t.rubHint), button: b.parentElement?.querySelector('[data-rub]') as HTMLButtonElement, onDone: () => { const s = b.parentElement?.querySelector('.rub-t'); if (s) s.textContent = t.rubDone; const r = b.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height * .4, 14, .8); } }));
  let toastT = 0; const toast = (msg: string, ms = 2600) => { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = window.setTimeout(() => el.classList.remove('show'), ms); };
  const tilt = createTilt({ targets: '.tilt', toast, onChange: (on) => $$('[data-3d]').forEach((b) => { b.setAttribute('aria-pressed', String(on)); const l = b.querySelector('.l'); if (l) l.textContent = on ? t.tiltOn : t.tilt; }) });
  $$('[data-3d]').forEach((b) => { if (RM) b.hidden = true; b.addEventListener('click', () => tilt.toggle()); });
  const hh = $('#hh');
  initHold(hh, { onDone: () => { $('#love').classList.add('show'); fx.rain(50); const r = hh.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, 30, 1.3); }, onBeat: (p) => { const r = hh.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, 2, .5 + p); }, onTapAfter: () => { const r = hh.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, 20); } });
}
