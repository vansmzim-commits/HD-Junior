// Autentikasi: staf (email + password), siswa & orang tua (NIS + PIN), sesi, CSRF, reset password.
import { query, tx } from './db.js';
import { config, emailEnabled } from './config.js';
import { hashSecret, verifySecret, randomToken, sha256, newId, randomPin, passwordProblem, validEmail, RateLimiter, cookie, safeEqual } from './security.js';
import { audit } from './audit.js';
import { sendMail, brandedEmail } from './mailer.js';
import { seedDefaults } from './data.js';
import { permsOf, STAFF_ROLES } from './perms.js';

export const SESSION_COOKIE = 'hd_sess';
const ipLimiter = new RateLimiter({ max: 30, windowMs: 15 * 60 * 1000 });     // per IP: maks 30 percobaan GAGAL / 15 menit
const idLimiter = new RateLimiter({ max: 10, windowMs: 15 * 60 * 1000 });     // per akun/NIS: maks 10 gagal / 15 menit
const mailLimiter = new RateLimiter({ max: 5, windowMs: 60 * 60 * 1000 });    // email reset per IP
setInterval(() => { ipLimiter.sweep(); idLimiter.sweep(); mailLimiter.sweep(); }, 10 * 60 * 1000).unref();

const LOCK_AFTER = 8, LOCK_MINUTES = 15;
const csrfFor = token => sha256('csrf:' + token).slice(0, 40);

export class AuthError extends Error { constructor(status, code, message, extra = {}) { super(message); this.status = status; this.code = code; Object.assign(this, extra); } }

function limit(ip, id) {
  const a = ipLimiter.check('ip:' + ip);
  const b = id ? idLimiter.check('id:' + id) : { ok: true };
  if (!a.ok || !b.ok) throw new AuthError(429, 'RATE_LIMIT', `Terlalu banyak percobaan gagal. Coba lagi dalam ${Math.ceil((a.retryAfter || b.retryAfter || 60) / 60)} menit.`);
}
function failed(ip, id) { ipLimiter.hit('ip:' + ip); if (id) idLimiter.hit('id:' + id); }

async function createSession(kind, subjectId, sessionVersion, req) {
  const token = randomToken(32);
  const days = kind === 'staff' ? config.sessionDaysStaff : config.sessionDaysStudent;
  await query(`INSERT INTO hdjunior.sessions(token_hash,kind,subject_id,session_version,ip,user_agent,expires_at) VALUES ($1,$2,$3,$4,$5,$6, now() + ($7 || ' days')::interval)`,
    [sha256(token), kind, subjectId, sessionVersion, req.ip, String(req.headers['user-agent'] || '').slice(0, 300), String(days)]);
  return { token, maxAge: days * 86400 };
}
export function sessionCookie(token, maxAge) { return cookie(SESSION_COOKIE, token, { maxAge, secure: config.cookieSecure, sameSite: 'Lax' }); }
export function clearSessionCookie() { return cookie(SESSION_COOKIE, '', { maxAge: 0, secure: config.cookieSecure, sameSite: 'Lax' }); }

// Ambil identitas pengguna dari cookie sesi. Mengembalikan null bila tidak login.
export async function currentUser(req) {
  const token = req.cookies[SESSION_COOKIE];
  if (!token || token.length > 100) return null;
  const s = (await query(`SELECT token_hash, kind, subject_id, session_version FROM hdjunior.sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at > now()`, [sha256(token)])).rows[0];
  if (!s) return null;
  let me = null;
  if (s.kind === 'staff') {
    const u = (await query('SELECT id,email,name,role,tutor_id,active,session_version,must_change_password FROM hdjunior.users WHERE id=$1', [s.subject_id])).rows[0];
    if (!u || !u.active || u.session_version !== s.session_version) return null;
    me = { kind: 'staff', id: u.id, role: u.role, tutorId: u.tutor_id, email: u.email, name: u.name, label: u.email, mustChangePassword: u.must_change_password };
  } else {
    const c = (await query('SELECT session_version FROM hdjunior.student_credentials WHERE siswa_id=$1', [s.subject_id])).rows[0];
    if (!c || c.session_version !== s.session_version) return null;
    const st = (await query(`SELECT data FROM hdjunior.records WHERE collection='siswa' AND id=$1 AND deleted_at IS NULL`, [s.subject_id])).rows[0];
    if (!st) return null;
    const name = s.kind === 'siswa' ? st.data.nama : (st.data.ortu || 'Orang Tua');
    me = { kind: s.kind, id: s.subject_id, role: s.kind, siswaId: s.subject_id, name, nis: st.data.nis, label: `${s.kind}:${st.data.nis}` };
  }
  query('UPDATE hdjunior.sessions SET last_seen_at=now() WHERE token_hash=$1 AND last_seen_at < now() - interval \'5 minutes\'', [s.token_hash]).catch(() => {});
  me.csrf = csrfFor(token);
  me.tokenHash = s.token_hash;
  return me;
}
export const checkCsrf = (req, me) => safeEqual(req.headers['x-csrf-token'], me.csrf);

export function publicMe(me) {
  if (!me) return null;
  return { id: me.id, kind: me.kind, role: me.role, perms: permsOf(me.role), name: me.name, email: me.email || null, tutorId: me.tutorId || null, siswaId: me.siswaId || null, nis: me.nis || null, mustChangePassword: !!me.mustChangePassword, csrf: me.csrf };
}

// ---------- Login staf ----------
export async function staffLogin(req, { email, password }) {
  email = String(email || '').trim().toLowerCase();
  limit(req.ip, 'staff:' + email);
  if (!validEmail(email) || typeof password !== 'string' || !password) throw new AuthError(400, 'INVALID', 'Email dan password wajib diisi.');
  const u = (await query('SELECT * FROM hdjunior.users WHERE lower(email)=$1', [email])).rows[0];
  if (u && u.locked_until && new Date(u.locked_until) > new Date()) throw new AuthError(423, 'LOCKED', `Akun dikunci sementara karena terlalu banyak percobaan. Coba lagi setelah ${new Date(u.locked_until).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB atau gunakan "Lupa password".`);
  const ok = await verifySecret(password, u?.password_hash);
  if (!u || !ok || !u.active) {
    if (u) {
      const f = u.failed_attempts + 1;
      await query(`UPDATE hdjunior.users SET failed_attempts=$2, locked_until=CASE WHEN $3 THEN now() + interval '${LOCK_MINUTES} minutes' ELSE locked_until END WHERE id=$1`, [u.id, f >= LOCK_AFTER ? 0 : f, f >= LOCK_AFTER]);
      if (f >= LOCK_AFTER) await audit({ kind: 'staff', id: u.id, label: u.email }, 'login_locked', { ip: req.ip });
    }
    failed(req.ip, 'staff:' + email);
    await audit({ kind: 'staff', label: email }, 'login_failed', { ip: req.ip });
    throw new AuthError(401, 'BAD_LOGIN', u && !u.active && ok ? 'Akun ini dinonaktifkan. Hubungi admin.' : 'Email atau password salah.');
  }
  await query('UPDATE hdjunior.users SET failed_attempts=0, locked_until=NULL WHERE id=$1', [u.id]);
  idLimiter.reset('id:staff:' + email);
  // Verifikasi dua langkah: staf manajemen dari perangkat yang belum dikenal menerima kode via email.
  if (needs2fa(u) && !(await trustedDevice(req, u.id))) {
    const challenge = randomToken(24), code = randomPin(6);
    await query(`INSERT INTO hdjunior.login_challenges(id_hash,user_id,code_hash,expires_at) VALUES ($1,$2,$3, now() + interval '10 minutes')`, [sha256(challenge), u.id, sha256(code + ':' + challenge)]);
    const m = brandedEmail({ title: 'Kode masuk HD Junior', intro: `Kode verifikasi Anda: ${code}. Berlaku 10 menit. Jangan berikan kode ini kepada siapa pun, termasuk yang mengaku dari HD Junior.`, outro: `Permintaan masuk dari IP ${req.ip}. Jika bukan Anda, segera ganti password.` });
    try { await sendMail({ to: u.email, subject: `Kode masuk HD Junior: ${code}`, ...m }); }
    catch (e) { console.error('[2fa] email gagal:', e.message); throw new AuthError(503, 'OTP_EMAIL_FAILED', 'Kode verifikasi gagal dikirim ke email. Coba lagi beberapa saat.'); }
    await audit({ kind: 'staff', id: u.id, label: u.email }, 'otp_sent', { ip: req.ip });
    return { otp: true, challenge, emailHint: u.email.replace(/^(.{2}).*(@.*)$/, '$1***$2') };
  }
  return finishStaffLogin(req, u);
}
const needs2fa = u => config.require2fa && emailEnabled() && ['pimpinan', 'akademik', 'keuangan'].includes(u.role);
export const DEVICE_COOKIE = 'hd_dev';
async function trustedDevice(req, userId) {
  const t = req.cookies[DEVICE_COOKIE];
  if (!t || t.length > 100) return false;
  return (await query('SELECT 1 FROM hdjunior.trusted_devices WHERE token_hash=$1 AND user_id=$2 AND expires_at > now()', [sha256(t), userId])).rowCount > 0;
}
async function finishStaffLogin(req, u, extra = {}) {
  await query('UPDATE hdjunior.users SET last_login_at=now() WHERE id=$1', [u.id]);
  const s = await createSession('staff', u.id, u.session_version, req);
  await audit({ kind: 'staff', id: u.id, label: u.email }, 'login', { ip: req.ip, detail: extra.otp ? { twoFactor: true } : null });
  return { ...s, ...extra };
}
export async function verifyOtp(req, { challenge, code, remember }) {
  limit(req.ip, 'otp:' + String(challenge || '').slice(0, 12));
  const c = (await query(`SELECT * FROM hdjunior.login_challenges WHERE id_hash=$1`, [sha256(String(challenge || ''))])).rows[0];
  if (!c || c.used_at || new Date(c.expires_at) < new Date() || c.attempts >= 5) { failed(req.ip, null); throw new AuthError(400, 'OTP_EXPIRED', 'Kode kedaluwarsa atau sudah dipakai. Silakan login ulang.'); }
  if (!safeEqual(sha256(String(code || '').trim() + ':' + challenge), c.code_hash)) {
    await query('UPDATE hdjunior.login_challenges SET attempts=attempts+1 WHERE id_hash=$1', [c.id_hash]);
    failed(req.ip, 'otp:' + String(challenge).slice(0, 12));
    throw new AuthError(401, 'OTP_WRONG', `Kode salah. Sisa percobaan: ${Math.max(0, 4 - c.attempts)}.`);
  }
  await query('UPDATE hdjunior.login_challenges SET used_at=now() WHERE id_hash=$1', [c.id_hash]);
  const u = (await query('SELECT * FROM hdjunior.users WHERE id=$1 AND active', [c.user_id])).rows[0];
  if (!u) throw new AuthError(401, 'BAD_LOGIN', 'Akun tidak aktif.');
  let device = null;
  if (remember) {
    device = randomToken(32);
    await query(`INSERT INTO hdjunior.trusted_devices(token_hash,user_id,user_agent,expires_at) VALUES ($1,$2,$3, now() + interval '30 days')`, [sha256(device), u.id, String(req.headers['user-agent'] || '').slice(0, 300)]);
  }
  return finishStaffLogin(req, u, { otp: true, device });
}
export const deviceCookie = token => cookie(DEVICE_COOKIE, token, { maxAge: 30 * 86400, secure: config.cookieSecure, sameSite: 'Strict' });

// ---------- Login siswa / orang tua ----------
export async function studentLogin(req, { nis, pin, as }) {
  nis = String(nis || '').trim().toUpperCase();
  if (!['siswa', 'ortu'].includes(as)) throw new AuthError(400, 'INVALID', 'Peran tidak valid.');
  limit(req.ip, 'nis:' + nis);
  if (!nis || !/^\d{4,8}$/.test(String(pin || ''))) throw new AuthError(400, 'INVALID', 'Masukkan NIS dan PIN (angka).');
  const st = (await query(`SELECT id, data FROM hdjunior.records WHERE collection='siswa' AND deleted_at IS NULL AND upper(data->>'nis')=$1`, [nis])).rows[0];
  const c = st ? (await query('SELECT * FROM hdjunior.student_credentials WHERE siswa_id=$1', [st.id])).rows[0] : null;
  if (c?.locked_until && new Date(c.locked_until) > new Date()) throw new AuthError(423, 'LOCKED', 'Terlalu banyak PIN salah. Coba lagi 15 menit lagi atau hubungi admin.');
  const hash = as === 'siswa' ? c?.pin_siswa_hash : c?.pin_ortu_hash;
  const ok = await verifySecret(pin, hash);
  const active = st && !['Berhenti', 'Lulus'].includes(st.data.status) || as === 'ortu';
  if (!st || !ok || !active) {
    if (c) {
      const f = c.failed_attempts + 1;
      await query(`UPDATE hdjunior.student_credentials SET failed_attempts=$2, locked_until=CASE WHEN $3 THEN now() + interval '15 minutes' ELSE locked_until END WHERE siswa_id=$1`, [c.siswa_id, f >= 6 ? 0 : f, f >= 6]);
    }
    failed(req.ip, 'nis:' + nis);
    await audit({ kind: as, label: `${as}:${nis}` }, 'login_failed', { ip: req.ip });
    if (st && ok && !active) throw new AuthError(403, 'INACTIVE', 'Akun siswa sudah tidak aktif.');
    if (st && !hash) throw new AuthError(401, 'NO_PIN', 'PIN akun ini belum dibuat. Silakan hubungi admin lembaga.');
    throw new AuthError(401, 'BAD_LOGIN', 'NIS atau PIN salah.');
  }
  await query('UPDATE hdjunior.student_credentials SET failed_attempts=0, locked_until=NULL WHERE siswa_id=$1', [st.id]);
  idLimiter.reset('id:nis:' + nis);
  const s = await createSession(as, st.id, c.session_version, req);
  await audit({ kind: as, id: st.id, label: `${as}:${nis}` }, 'login', { ip: req.ip });
  return s;
}

export async function logout(me) {
  if (me?.tokenHash) await query('UPDATE hdjunior.sessions SET revoked_at=now() WHERE token_hash=$1', [me.tokenHash]);
}

// ---------- Setup admin pertama ----------
export async function needsSetup() {
  return (await query(`SELECT count(*)::int AS n FROM hdjunior.users WHERE role='pimpinan'`)).rows[0].n === 0;
}
export async function setupAdmin(req, { token, email, name, password }) {
  limit(req.ip, 'setup');
  if (!config.setupToken) throw new AuthError(403, 'SETUP_DISABLED', 'SETUP_TOKEN belum diisi di file .env server.');
  if (!safeEqual(token, config.setupToken)) { failed(req.ip, 'setup'); throw new AuthError(403, 'BAD_TOKEN', 'Kode setup salah.'); }
  return createFirstAdmin({ email, name, password }, req.ip);
}
// Dipakai halaman setup (dengan SETUP_TOKEN) dan perintah terminal `node src/cli.js buat-admin`
// (akses root di server sudah setara kode setup). Hanya berhasil bila belum ada pimpinan.
export async function createFirstAdmin({ email, name, password }, ip = null) {
  email = String(email || '').trim().toLowerCase();
  if (!validEmail(email)) throw new AuthError(400, 'INVALID', 'Email tidak valid.');
  const p = passwordProblem(password, email); if (p) throw new AuthError(400, 'WEAK_PASSWORD', p);
  const hash = await hashSecret(password);
  return tx(async client => {
    const n = (await client.query(`SELECT count(*)::int AS n FROM hdjunior.users WHERE role='pimpinan'`)).rows[0].n;
    if (n > 0) throw new AuthError(409, 'ALREADY_SETUP', 'Admin sudah dibuat. Silakan login.');
    const id = newId('U');
    await client.query('INSERT INTO hdjunior.users(id,email,name,role,password_hash) VALUES ($1,$2,$3,$4,$5)', [id, email, String(name || 'Pimpinan').slice(0, 120), 'pimpinan', hash]);
    await seedDefaults(client);
    await audit({ kind: 'staff', id, label: email }, 'setup_admin', { ip, client });
    return id;
  });
}

// ---------- Password ----------
export async function changePassword(me, req, { current, next }) {
  limit(req.ip, 'pw:' + me.id);
  const u = (await query('SELECT password_hash, email FROM hdjunior.users WHERE id=$1', [me.id])).rows[0];
  if (!await verifySecret(current, u?.password_hash)) { failed(req.ip, 'pw:' + me.id); throw new AuthError(400, 'BAD_PASSWORD', 'Password lama salah.'); }
  const p = passwordProblem(next, u.email); if (p) throw new AuthError(400, 'WEAK_PASSWORD', p);
  if (next === current) throw new AuthError(400, 'SAME_PASSWORD', 'Password baru harus berbeda.');
  await query('UPDATE hdjunior.users SET password_hash=$2, must_change_password=false, session_version=session_version+1, updated_at=now() WHERE id=$1', [me.id, await hashSecret(next)]);
  await query('DELETE FROM hdjunior.trusted_devices WHERE user_id=$1', [me.id]);
  await audit(me, 'password_change', { ip: req.ip });
  // Semua sesi lama dicabut; buat sesi baru untuk perangkat ini.
  const v = (await query('SELECT session_version FROM hdjunior.users WHERE id=$1', [me.id])).rows[0].session_version;
  return createSession('staff', me.id, v, req);
}

async function issueToken(userId, purpose, hours) {
  const token = randomToken(32);
  await query(`UPDATE hdjunior.auth_tokens SET used_at=now() WHERE user_id=$1 AND purpose=$2 AND used_at IS NULL`, [userId, purpose]);
  await query(`INSERT INTO hdjunior.auth_tokens(token_hash,user_id,purpose,expires_at) VALUES ($1,$2,$3, now() + ($4 || ' hours')::interval)`, [sha256(token), userId, purpose, String(hours)]);
  return token;
}
export const linkFor = (purpose, token) => `${config.publicUrl}/#${purpose === 'invite' ? 'undangan' : 'reset'}=${token}`;

export async function forgotPassword(req, { email }) {
  email = String(email || '').trim().toLowerCase();
  const lim = mailLimiter.take('fp:' + req.ip);
  if (!lim.ok) throw new AuthError(429, 'RATE_LIMIT', 'Terlalu banyak permintaan. Coba lagi nanti.');
  if (!emailEnabled()) throw new AuthError(503, 'EMAIL_DISABLED', 'Pengiriman email belum diaktifkan. Minta admin membuatkan tautan reset password.');
  const u = validEmail(email) ? (await query('SELECT id,email,name,active,password_hash FROM hdjunior.users WHERE lower(email)=$1', [email])).rows[0] : null;
  if (u && u.active) {
    const token = await issueToken(u.id, u.password_hash ? 'reset' : 'invite', u.password_hash ? 1 : 72);
    const link = linkFor(u.password_hash ? 'reset' : 'invite', token);
    const m = brandedEmail({ title: 'Atur ulang password', intro: `Halo ${u.name}, kami menerima permintaan untuk mengatur ulang password akun HD Junior Anda. Tautan berlaku 1 jam.`, buttonText: 'Atur Password Baru', buttonUrl: link, outro: 'Jika Anda tidak meminta ini, abaikan email ini — password Anda tidak berubah.' });
    sendMail({ to: u.email, subject: 'Atur ulang password HD Junior', ...m }).catch(e => console.error('[mail] gagal kirim reset:', e.message));
    await audit({ kind: 'staff', id: u.id, label: u.email }, 'password_reset_requested', { ip: req.ip });
  }
  // Jawaban selalu sama agar tidak membocorkan email mana yang terdaftar.
}

export async function resetWithToken(req, { token, password }) {
  limit(req.ip, 'reset');
  const t = (await query(`SELECT t.*, u.email FROM hdjunior.auth_tokens t JOIN hdjunior.users u ON u.id=t.user_id WHERE t.token_hash=$1`, [sha256(String(token || ''))])).rows[0];
  if (!t || t.used_at || new Date(t.expires_at) < new Date()) { failed(req.ip, 'reset'); throw new AuthError(400, 'BAD_TOKEN', 'Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru.'); }
  const p = passwordProblem(password, t.email); if (p) throw new AuthError(400, 'WEAK_PASSWORD', p);
  await tx(async client => {
    await client.query('UPDATE hdjunior.auth_tokens SET used_at=now() WHERE token_hash=$1', [t.token_hash]);
    await client.query('UPDATE hdjunior.users SET password_hash=$2, must_change_password=false, failed_attempts=0, locked_until=NULL, session_version=session_version+1, updated_at=now() WHERE id=$1', [t.user_id, await hashSecret(password)]);
    await client.query('DELETE FROM hdjunior.trusted_devices WHERE user_id=$1', [t.user_id]);
    await audit({ kind: 'staff', id: t.user_id, label: t.email }, t.purpose === 'invite' ? 'invite_accepted' : 'password_reset', { ip: req.ip, client });
  });
  return t.email;
}

export async function tokenInfo(token) {
  const t = (await query(`SELECT t.purpose, t.expires_at, t.used_at, u.email, u.name FROM hdjunior.auth_tokens t JOIN hdjunior.users u ON u.id=t.user_id WHERE t.token_hash=$1`, [sha256(String(token || ''))])).rows[0];
  if (!t || t.used_at || new Date(t.expires_at) < new Date()) return null;
  return { purpose: t.purpose, email: t.email, name: t.name };
}

// ---------- Manajemen akun staf (admin) ----------
export async function listUsers() {
  return (await query(`SELECT id,email,name,role,tutor_id AS "tutorId",active,password_hash IS NOT NULL AS ready,last_login_at AS "lastLoginAt",locked_until AS "lockedUntil",created_at AS "createdAt" FROM hdjunior.users ORDER BY role, name`)).rows;
}

export async function createUser(me, req, { email, name, role, tutorId }) {
  email = String(email || '').trim().toLowerCase();
  if (!validEmail(email)) throw new AuthError(400, 'INVALID', 'Email tidak valid.');
  if (!STAFF_ROLES.includes(role)) throw new AuthError(400, 'INVALID', 'Peran tidak valid.');
  if (role === 'tutor') {
    const t = (await query(`SELECT data FROM hdjunior.records WHERE collection='tutor' AND id=$1 AND deleted_at IS NULL`, [tutorId])).rows[0];
    if (!t) throw new AuthError(400, 'INVALID', 'Data tutor tidak ditemukan.');
    name = name || t.data.nama;
  } else tutorId = null;
  const id = newId('U');
  try {
    await query('INSERT INTO hdjunior.users(id,email,name,role,tutor_id) VALUES ($1,$2,$3,$4,$5)', [id, email, String(name || email).slice(0, 120), role, tutorId]);
  } catch (e) {
    if (e.code === '23505') throw new AuthError(409, 'DUPLICATE', e.constraint === 'users_tutor_uq' ? 'Tutor ini sudah punya akun.' : 'Email sudah dipakai akun lain.');
    throw e;
  }
  await audit(me, 'user_create', { collection: 'users', recordId: id, detail: { email, role, tutorId }, ip: req.ip });
  return { id, ...(await sendInvite(me, req, id)) };
}

export async function sendInvite(me, req, userId) {
  const u = (await query('SELECT id,email,name,role,password_hash FROM hdjunior.users WHERE id=$1', [userId])).rows[0];
  if (!u) throw new AuthError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  const purpose = u.password_hash ? 'reset' : 'invite';
  const token = await issueToken(u.id, purpose, purpose === 'invite' ? 72 : 24);
  const link = linkFor(purpose, token);
  let emailed = false, emailError = '';
  if (emailEnabled()) {
    const m = purpose === 'invite'
      ? brandedEmail({ title: 'Undangan akun HD Junior', intro: `Halo ${u.name}, Anda diundang menggunakan aplikasi HD Junior sebagai ${({ pimpinan: 'Pimpinan', akademik: 'Admin Akademik', keuangan: 'Bagian Keuangan', tutor: 'Tutor' })[u.role] || u.role}. Klik tombol di bawah untuk membuat password. Tautan berlaku 3 hari.`, buttonText: 'Buat Password', buttonUrl: link, outro: 'Setelah itu login dengan email ini dan password yang Anda buat.' })
      : brandedEmail({ title: 'Atur ulang password', intro: `Halo ${u.name}, admin membuatkan tautan untuk mengatur ulang password akun HD Junior Anda. Tautan berlaku 24 jam.`, buttonText: 'Atur Password Baru', buttonUrl: link });
    try { await sendMail({ to: u.email, subject: purpose === 'invite' ? 'Undangan akun HD Junior' : 'Atur ulang password HD Junior', ...m }); emailed = true; }
    catch (e) { emailError = e.message; console.error('[mail] undangan gagal:', e.message); }
  }
  await audit(me, purpose === 'invite' ? 'user_invite' : 'user_reset_link', { collection: 'users', recordId: u.id, detail: { emailed }, ip: req.ip });
  // Tautan dikembalikan ke admin hanya bila email tidak terkirim, untuk dibagikan manual.
  return { emailed, link: emailed ? null : link, emailError };
}

export async function updateUser(me, req, id, { active, name, role }) {
  const u = (await query('SELECT * FROM hdjunior.users WHERE id=$1', [id])).rows[0];
  if (!u) throw new AuthError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  const nextActive = active === undefined ? u.active : !!active;
  const nextRole = role && STAFF_ROLES.includes(role) && role !== 'tutor' && !u.tutor_id ? role : u.role;
  if (u.role === 'pimpinan' && (!nextActive || nextRole !== 'pimpinan')) {
    const n = (await query(`SELECT count(*)::int AS n FROM hdjunior.users WHERE role='pimpinan' AND active AND id<>$1`, [id])).rows[0].n;
    if (n === 0) throw new AuthError(400, 'LAST_ADMIN', 'Minimal harus ada satu pimpinan aktif.');
  }
  await query(`UPDATE hdjunior.users SET active=$2, name=COALESCE($3,name), role=$4, session_version=session_version + CASE WHEN $2 AND role=$4 THEN 0 ELSE 1 END, locked_until=CASE WHEN $2 THEN NULL ELSE locked_until END, failed_attempts=0, updated_at=now() WHERE id=$1`,
    [id, nextActive, name ? String(name).slice(0, 120) : null, nextRole]);
  await audit(me, 'user_update', { collection: 'users', recordId: id, detail: { active: nextActive, role: nextRole }, ip: req.ip });
}

export async function deleteUser(me, req, id) {
  if (id === me.id) throw new AuthError(400, 'SELF', 'Tidak bisa menghapus akun sendiri.');
  const u = (await query('SELECT role FROM hdjunior.users WHERE id=$1', [id])).rows[0];
  if (!u) throw new AuthError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  if (u.role === 'pimpinan') {
    const n = (await query(`SELECT count(*)::int AS n FROM hdjunior.users WHERE role='pimpinan' AND active AND id<>$1`, [id])).rows[0].n;
    if (n === 0) throw new AuthError(400, 'LAST_ADMIN', 'Minimal harus ada satu pimpinan aktif.');
  }
  await query('DELETE FROM hdjunior.users WHERE id=$1', [id]);
  await query(`UPDATE hdjunior.sessions SET revoked_at=now() WHERE kind='staff' AND subject_id=$1 AND revoked_at IS NULL`, [id]);
  await audit(me, 'user_delete', { collection: 'users', recordId: id, ip: req.ip });
}

// PIN siswa/ortu baru (6 digit). PIN hanya ditampilkan sekali ke admin; server menyimpan hash.
export async function resetStudentPins(me, req, siswaId, which = 'both') {
  const st = (await query(`SELECT data FROM hdjunior.records WHERE collection='siswa' AND id=$1 AND deleted_at IS NULL`, [siswaId])).rows[0];
  if (!st) throw new AuthError(404, 'NOT_FOUND', 'Siswa tidak ditemukan.');
  const pins = {};
  if (which === 'both' || which === 'siswa') pins.siswa = randomPin(6);
  if (which === 'both' || which === 'ortu') pins.ortu = randomPin(6);
  const hs = pins.siswa ? await hashSecret(pins.siswa) : null, ho = pins.ortu ? await hashSecret(pins.ortu) : null;
  await query(`INSERT INTO hdjunior.student_credentials(siswa_id,pin_siswa_hash,pin_ortu_hash) VALUES ($1,$2,$3)
    ON CONFLICT (siswa_id) DO UPDATE SET pin_siswa_hash=COALESCE($2,hdjunior.student_credentials.pin_siswa_hash), pin_ortu_hash=COALESCE($3,hdjunior.student_credentials.pin_ortu_hash),
    failed_attempts=0, locked_until=NULL, session_version=hdjunior.student_credentials.session_version+1, updated_at=now()`, [siswaId, hs, ho]);
  await audit(me, 'student_pin_reset', { collection: 'siswa', recordId: siswaId, detail: { which }, ip: req.ip });
  return { nis: st.data.nis, nama: st.data.nama, ...pins };
}
