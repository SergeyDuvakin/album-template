// Lock screen. Nothing personal is in the page until the password decrypts d.bin.
// PIN mode (copy.pin = 4): on-screen keypad. Otherwise a password field.
import type { Album, LockCopy } from './types';
import { deriveKey, exportKey, importKey, parseHeader } from './crypto';
import { fetchLocked, openLocked } from './data';
import { esc } from './env';

const KEY = 'album-key:' + location.pathname.replace(/index\.html$/, '');
export interface Unlocked { album: Album; key: CryptoKey }

export async function lockScreen(copy: LockCopy, decorate?: (root: HTMLElement) => void): Promise<Unlocked> {
  const buf = await fetchLocked();
  const h = parseHeader(buf);
  // remembered on this device?
  const saved = localStorage.getItem(KEY);
  if (saved) {
    try { const key = await importKey(saved); return { album: await openLocked(h.body, key), key }; }
    catch { localStorage.removeItem(KEY); }
  }
  const pin = copy.pin ?? 0;
  const root = document.createElement('div');
  root.className = 'lock';
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'lockT');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  root.innerHTML = '<div class="lock-bg" aria-hidden="true"></div><form class="lock-card" novalidate>' +
    '<div class="lock-mark" aria-hidden="true">' + (copy.mark ?? '') + '</div>' +
    '<h1 class="lock-title" id="lockT">' + esc(copy.title) + '</h1>' +
    (copy.subtitle ? '<p class="lock-sub">' + esc(copy.subtitle) + '</p>' : '') +
    (pin
      ? '<div class="lock-dots" aria-hidden="true">' + '<i></i>'.repeat(pin) + '</div>' +
        '<input class="lock-input sr" name="pin" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="' + pin + '" aria-label="' + esc(copy.placeholder ?? 'Код') + '">' +
        '<div class="lock-pad">' + keys.map((k) => k === 'del' ? '<button type="button" class="lock-k lock-del" data-k="del" aria-label="Стереть">⌫</button>'
          : k === 'ok' ? '<button type="submit" class="lock-k lock-ok" aria-label="' + esc(copy.button ?? 'Открыть') + '">♥</button>'
          : '<button type="button" class="lock-k" data-k="' + k + '">' + k + '</button>').join('') + '</div>'
      : '<input class="lock-input" name="pw" type="password" autocomplete="current-password" placeholder="' + esc(copy.placeholder ?? 'пароль') + '" aria-label="Пароль">' +
        '<button class="lock-btn" type="submit">' + esc(copy.button ?? 'Открыть') + '</button>') +
    '<p class="lock-err" role="alert" aria-live="assertive"></p>' +
    (copy.hint ? '<p class="lock-hint">' + esc(copy.hint) + '</p>' : '') +
    '<label class="lock-rem"><input type="checkbox" checked> <span>' + esc(copy.remember ?? 'запомнить на этом устройстве') + '</span></label>' +
    '</form>';
  document.body.appendChild(root);
  document.documentElement.classList.add('locked');
  decorate?.(root);
  const form = root.querySelector('form') as HTMLFormElement;
  const input = root.querySelector('.lock-input') as HTMLInputElement;
  const err = root.querySelector('.lock-err') as HTMLElement;
  const dots = [...root.querySelectorAll<HTMLElement>('.lock-dots i')];
  const rem = root.querySelector('.lock-rem input') as HTMLInputElement;
  const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < input.value.length));
  let busy = false;

  return new Promise<Unlocked>((resolve) => {
    const tryOpen = async () => {
      if (busy) return;
      const pw = input.value;
      if (!pw || (pin && pw.length < pin)) return;
      busy = true; root.classList.add('busy'); err.textContent = copy.unlocking ?? '';
      await new Promise((r) => setTimeout(r, 30));
      try {
        const key = await deriveKey(pw, h.salt, h.iter);
        const album = await openLocked(h.body, key);
        if (rem.checked) { try { localStorage.setItem(KEY, await exportKey(key)); } catch { /* private mode */ } }
        err.textContent = '';
        root.classList.remove('busy'); root.classList.add('ok');
        setTimeout(() => { root.classList.add('out'); document.documentElement.classList.remove('locked'); }, 650);
        setTimeout(() => root.remove(), 1500);
        resolve({ album, key });
      } catch {
        busy = false; root.classList.remove('busy');
        err.textContent = copy.error ?? 'Неверный пароль';
        root.classList.remove('bad'); void root.offsetWidth; root.classList.add('bad');
        input.value = ''; paint();
        try { navigator.vibrate?.(120); } catch { /* ignore */ }
      }
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); void tryOpen(); });
    root.querySelectorAll<HTMLButtonElement>('[data-k]').forEach((b) => b.addEventListener('click', () => {
      if (busy) return;
      const k = b.dataset.k as string;
      if (k === 'del') input.value = input.value.slice(0, -1);
      else if (input.value.length < pin) input.value += k;
      err.textContent = ''; paint();
      if (input.value.length === pin) void tryOpen();
    }));
    if (pin) {
      addEventListener('keydown', function onKey(e) {
        if (!root.isConnected) return removeEventListener('keydown', onKey);
        if (/^[0-9]$/.test(e.key)) (root.querySelector('[data-k="' + e.key + '"]') as HTMLButtonElement)?.click();
        else if (e.key === 'Backspace') (root.querySelector('[data-k="del"]') as HTMLButtonElement).click();
        else if (e.key === 'Enter') void tryOpen();
      });
      input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, pin); paint(); if (input.value.length === pin) void tryOpen(); });
    } else setTimeout(() => input.focus({ preventScroll: true }), 300);
  });
}
