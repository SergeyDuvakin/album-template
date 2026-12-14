// Entry for every album: plain -> fetch data.json; locked -> lock screen, decrypt, then render.
import type { Album, LockCopy } from './types';
import { mode, loadPlain } from './data';
import { lockScreen } from './lock';
import { register, setKey } from './photos';
import { initDebug } from './debug';

export async function boot(lockCopy: LockCopy, render: (a: Album) => void | Promise<void>, decorateLock?: (root: HTMLElement) => void): Promise<void> {
  initDebug();
  let album: Album;
  if (mode === 'locked') { const u = await lockScreen(lockCopy, decorateLock); setKey(u.key); album = u.album; }
  else album = await loadPlain();
  register(album.memories.flatMap((m) => m.photos));
  document.documentElement.classList.add('ready');
  await render(album);
  document.documentElement.dataset.rendered = '1';
}
