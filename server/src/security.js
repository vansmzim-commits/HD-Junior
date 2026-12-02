// Utilitas keamanan: hash password/PIN (scrypt), token acak, pembatas percobaan, cookie.
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashSecret(secret) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(String(secret).normalize('NFKC'), salt, 64, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}
export async function verifySecret(secret, stored) {
  if (!stored || typeof stored !== 'string') {
    // Tetap kerjakan hash palsu agar waktu respons tidak membocorkan keberadaan akun.
    await scrypt('x', 'hdjunior-dummy-salt', 64, SCRYPT); return false;
  }
  const [alg, N, r, p, salt, key] = stored.split('$');
  if (alg !== 'scrypt') return false;
  const expected = Buffer.from(key, 'base64');
  const got = await scrypt(String(secret).normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length, { N: +N, r: +r, p: +p, maxmem: 64 * 1024 * 1024 });
  return crypto.timingSafeEqual(expected, got);
}

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
export const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');
export const newId = prefix => prefix + Date.now().toString(36).toUpperCase() + crypto.randomBytes(4).toString('hex').toUpperCase();
export const randomPin = (len = 6) => { let s = ''; while (s.length < len) s += crypto.randomInt(0, 10); return s; };

// Aturan password staf: minimal 10 karakter, ada huruf & angka, bukan password umum.
const COMMON = ['password', 'password1', '1234567890', 'qwertyuiop', 'hdjunior123', 'admin12345', 'bismillah1', 'sukabumi123', 'junior2025'];
export function passwordProblem(pw, email = '') {
  pw = String(pw || '');
  if (pw.length < 10) return 'Password minimal 10 karakter.';
  if (pw.length > 200) return 'Password terlalu panjang.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password harus berisi huruf dan angka.';
  if (COMMON.includes(pw.toLowerCase())) return 'Password terlalu umum, pilih yang lain.';
  const local = String(email).split('@')[0].toLowerCase();
  if (local.length >= 4 && pw.toLowerCase().includes(local)) return 'Password tidak boleh memuat nama email.';
  return '';
}
export const validEmail = e => typeof e === 'string' && e.length <= 254 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[A-Za-z]{2,}$/.test(e);

// Pembatas percobaan berbasis memori (per IP + kunci), jendela geser sederhana.
export class RateLimiter {
  constructor({ max, windowMs }) { this.max = max; this.windowMs = windowMs; this.hits = new Map(); }
  // Periksa tanpa mencatat (hanya percobaan GAGAL yang dihitung — lihat hit()).
  check(key) {
    const now = Date.now();
    const arr = (this.hits.get(key) || []).filter(t => now - t < this.windowMs);
    this.hits.set(key, arr);
    if (arr.length >= this.max) return { ok: false, retryAfter: Math.ceil((this.windowMs - (now - arr[0])) / 1000) };
    return { ok: true };
  }
  hit(key) { const arr = this.hits.get(key) || []; arr.push(Date.now()); this.hits.set(key, arr); }
  // check + hit sekaligus (untuk pembatasan jumlah permintaan, mis. kirim email).
  take(key) { const r = this.check(key); if (r.ok) this.hit(key); return r; }
  reset(key) { this.hits.delete(key); }
  sweep() { const now = Date.now(); for (const [k, v] of this.hits) if (!v.some(t => now - t < this.windowMs)) this.hits.delete(k); }
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim(); const v = part.slice(i + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}
export function cookie(name, value, { maxAge, httpOnly = true, secure = true, sameSite = 'Lax', path = '/' } = {}) {
  let c = `${name}=${encodeURIComponent(value)}; Path=${path}; SameSite=${sameSite}`;
  if (maxAge !== undefined) c += `; Max-Age=${Math.floor(maxAge)}`;
  if (httpOnly) c += '; HttpOnly';
  if (secure) c += '; Secure';
  return c;
}
export const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};
