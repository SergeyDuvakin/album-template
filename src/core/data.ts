import type { Album } from './types';
import { decrypt } from './crypto';

export type Mode = 'plain' | 'locked';
export const mode: Mode = (document.querySelector('meta[name="album-mode"]') as HTMLMetaElement | null)?.content === 'locked' ? 'locked' : 'plain';

export async function loadPlain(): Promise<Album> {
  const r = await fetch('data.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('data.json ' + r.status);
  return r.json();
}
export async function fetchLocked(): Promise<ArrayBuffer> {
  const r = await fetch('d.bin', { cache: 'no-cache' });
  if (!r.ok) throw new Error('d.bin ' + r.status);
  return r.arrayBuffer();
}
export async function openLocked(body: ArrayBuffer, key: CryptoKey): Promise<Album> {
  return JSON.parse(new TextDecoder().decode(await decrypt(key, body)));
}
