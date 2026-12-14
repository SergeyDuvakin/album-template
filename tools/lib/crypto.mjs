import { webcrypto as wc } from 'node:crypto';
// Format (mirrors src/core/crypto.ts):
//   d.bin   = "ALB1" | iterations u32 BE | salt[16] | iv[12] | AES-GCM(ciphertext+tag)
//   *.bin   = iv[12] | AES-GCM(ciphertext+tag)          (same key)
export const ITER = 250_000;
const te = new TextEncoder();
export async function deriveKey(password, salt, iter = ITER) {
  const base = await wc.subtle.importKey('raw', te.encode(password), 'PBKDF2', false, ['deriveKey']);
  return wc.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
}
export async function encrypt(key, bytes) {
  const iv = wc.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
}
export function header(salt, iter = ITER) {
  const h = new Uint8Array(24); h.set(te.encode('ALB1')); new DataView(h.buffer).setUint32(4, iter); h.set(salt, 8); return h;
}
export const randomBytes = (n) => wc.getRandomValues(new Uint8Array(n));
export const randomName = () => Buffer.from(randomBytes(12)).toString('hex');
