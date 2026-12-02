// HD Junior — server aplikasi (Node.js 22, tanpa framework).
// Melayani frontend (public/index.html) dan API JSON di /api/*.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, assertConfig, emailEnabled, aiEnabled } from './config.js';
import { initDb, migrate, query, dbDriver, closeDb } from './db.js';
import { parseCookies } from './security.js';
import * as auth from './auth.js';
import { snapshotFor, applyChanges, SyncError } from './data.js';
import * as ai from './ai.js';
import { sendMail, brandedEmail } from './mailer.js';
import { audit } from './audit.js';
import { loadFinance, monthlySummary } from './finance.js';
import { can } from './perms.js';
import { getLocks, closePeriod, reopenPeriod, decideApproval, ensureConfig } from './data.js';
import { saveUpload, readFile } from './files.js';
import { sendWa, waEnabled, absenceNotices, sppReminders, weeklySummary, processQueue, startScheduler } from './notify.js';
import { logError, systemReport } from './system.js';
import { exportStudent, anonymizeStudent, retentionDue } from './privacy.js';
import * as integ from './integration.js';

const VERSION = '2.5.0';
const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, '..', 'public');

// ---------- Header keamanan ----------
const CSP = [
  "default-src 'self'",
  // Tidak ada script inline: semua JS dari file /app.<hash>.js, aksi tombol lewat web/handlers.js (tanpa eval).
  "script-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'"
].join('; ');
function securityHeaders(res) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (config.cookieSecure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}

function send(res, status, obj, extraHeaders = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders });
  res.end(body);
}
class HttpError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }

async function readJson(req) {
  if (!/application\/json/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'BAD_TYPE', 'Content-Type harus application/json.');
  let size = 0; const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > config.maxBodyBytes) throw new HttpError(413, 'TOO_LARGE', 'Data yang dikirim terlalu besar.');
    chunks.push(c);
  }
  try { return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}; }
  catch { throw new HttpError(400, 'BAD_JSON', 'Format data tidak valid.'); }
}

function clientIp(req) {
  if (config.trustProxy) {
    const real = req.headers['x-real-ip'];
    if (real) return String(real).trim();
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
    if (xff.length) return xff[xff.length - 1];
  }
  return req.socket.remoteAddress;
}

// Tolak permintaan lintas situs (lapisan tambahan selain token CSRF & SameSite cookie).
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const o = new URL(origin), pub = new URL(config.publicUrl);
    return o.host === pub.host || o.host === req.headers.host;
  } catch { return false; }
}

// ---------- Router ----------
const routes = [];
const route = (method, pattern, opts, handler) => {
  const keys = []; const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, opts, handler });
};

route('GET', '/api/health', { public: true }, async () => {
  let db = 'ok'; try { await query('SELECT 1'); } catch { db = 'error'; }
  return { ok: db === 'ok', version: VERSION, db, driver: dbDriver(), email: emailEnabled(), ai: aiEnabled(), wa: waEnabled(), webhook: integ.webhookEnabled(), time: new Date().toISOString() };
});

route('GET', '/api/setup/status', { public: true }, async () => ({ needsSetup: await auth.needsSetup(), setupEnabled: !!config.setupToken }));
route('POST', '/api/setup', { public: true }, async (req, res, { body }) => { await auth.setupAdmin(req, body); return { ok: true }; });

// ---------- Login ----------
route('POST', '/api/auth/login', { public: true }, async (req, res, { body }) => {
  const s = await auth.staffLogin(req, body);
  if (s.otp && !s.token) return { ok: true, otp: true, challenge: s.challenge, emailHint: s.emailHint };
  res.setHeader('Set-Cookie', auth.sessionCookie(s.token, s.maxAge));
  return { ok: true };
});
route('POST', '/api/auth/otp', { public: true }, async (req, res, { body }) => {
  const s = await auth.verifyOtp(req, body);
  const cookies = [auth.sessionCookie(s.token, s.maxAge)];
  if (s.device) cookies.push(auth.deviceCookie(s.device));
  res.setHeader('Set-Cookie', cookies);
  return { ok: true };
});
route('POST', '/api/auth/student-login', { public: true }, async (req, res, { body }) => {
  const s = await auth.studentLogin(req, body);
  res.setHeader('Set-Cookie', auth.sessionCookie(s.token, s.maxAge));
  return { ok: true };
});
route('GET', '/api/auth/me', { public: true }, async (req, res, { me }) => ({ me: auth.publicMe(me) }));
route('POST', '/api/auth/logout', { allowMustChange: true }, async (req, res, { me }) => {
  await auth.logout(me); await audit(me, 'logout', { ip: req.ip });
  res.setHeader('Set-Cookie', auth.clearSessionCookie());
  return { ok: true };
});
route('POST', '/api/auth/password', { staff: true, allowMustChange: true }, async (req, res, { me, body }) => {
  const s = await auth.changePassword(me, req, body);
  res.setHeader('Set-Cookie', auth.sessionCookie(s.token, s.maxAge));
  return { ok: true };
});
route('POST', '/api/auth/forgot', { public: true }, async (req, res, { body }) => {
  await auth.forgotPassword(req, body);
  return { ok: true, message: 'Jika email terdaftar, tautan untuk mengatur password sudah dikirim. Periksa juga folder Spam.' };
});
route('POST', '/api/auth/token-info', { public: true }, async (req, res, { body }) => ({ info: await auth.tokenInfo(body.token) }));
route('POST', '/api/auth/reset', { public: true }, async (req, res, { body }) => ({ ok: true, email: await auth.resetWithToken(req, body) }));

// ---------- Data ----------
route('GET', '/api/data', {}, async (req, res, { me, url }) => {
  const snap = await snapshotFor(me, { all: url.searchParams.get('arsip') === '1' });
  return { me: auth.publicMe(me), ...snap, features: { email: emailEnabled(), wa: waEnabled(), ai: aiEnabled() && ['aiAssistant', 'aiDraft', 'aiRapor', 'aiFinance'].some(p => can(me, p)) } };
});
route('POST', '/api/sync', {}, async (req, res, { me, body }) => {
  const r = await applyChanges(me, body.changes, req.ip);
  if (r.events?.length) {
    absenceNotices(r.events).catch(e => console.error('[notif] alpa', e.message));
    integ.emitFromChanges(r.events).catch(e => console.error('[webhook] kabar', e.message));
  }
  delete r.events;
  return r;
});

// ---------- Keuangan: laporan resmi, tutup buku, persetujuan ----------
route('GET', '/api/finance/report', { perm: 'finance' }, async (req, res, { url }) => {
  const m = url.searchParams.get('bulan') || '';
  if (!/^\d{4}-\d{2}$/.test(m)) throw new HttpError(400, 'INVALID', 'Parameter bulan (YYYY-MM) wajib.');
  const { core, state } = await loadFinance();
  return { report: monthlySummary(core, state, m) };
});
route('GET', '/api/finance/locks', { perm: 'billing' }, async () => ({ locks: await getLocks() }));
route('POST', '/api/finance/close', { perm: 'closeBooks' }, async (req, res, { me, body }) => { await closePeriod(me, body.bulan, body.catatan, req.ip); return { ok: true, locks: await getLocks() }; });
route('POST', '/api/finance/reopen', { perm: 'closeBooks' }, async (req, res, { me, body }) => { await reopenPeriod(me, body.bulan, body.alasan, req.ip); return { ok: true, locks: await getLocks() }; });
route('POST', '/api/approvals/expense/:id', { perm: 'approve' }, async (req, res, { me, body, params }) => decideApproval(me, params.id, !!body.approve, body.note, req.ip));

// ---------- Akun staf & PIN ----------
route('GET', '/api/users', { perm: 'accounts' }, async () => ({ users: await auth.listUsers() }));
route('POST', '/api/users', { perm: 'accounts' }, async (req, res, { me, body }) => auth.createUser(me, req, body));
route('PATCH', '/api/users/:id', { perm: 'accounts' }, async (req, res, { me, body, params }) => { await auth.updateUser(me, req, params.id, body); return { ok: true }; });
route('DELETE', '/api/users/:id', { perm: 'accounts' }, async (req, res, { me, params }) => { await auth.deleteUser(me, req, params.id); return { ok: true }; });
route('POST', '/api/users/:id/invite', { perm: 'accounts' }, async (req, res, { me, params }) => auth.sendInvite(me, req, params.id));
route('POST', '/api/students/:id/pins', { perm: 'pins' }, async (req, res, { me, body, params }) => auth.resetStudentPins(me, req, params.id, body.which));

// ---------- File ----------
route('POST', '/api/files', {}, async (req, res, { me, body }) => saveUpload(me, body, req.ip));
route('GET', '/api/files/:id', { raw: true }, async (req, res, { me, params }) => {
  const f = await readFile(me, params.id);
  res.writeHead(200, { 'Content-Type': f.mime, 'Content-Length': f.buf.length, 'Cache-Control': 'private, no-store',
    'Content-Disposition': `inline; filename="${f.name.replace(/"/g, '')}"`, 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" });
  res.end(f.buf);
});

// ---------- Notifikasi ----------
route('POST', '/api/notify/email', { perm: 'notify' }, async (req, res, { me, body }) => {
  if (!emailEnabled()) throw new HttpError(503, 'EMAIL_DISABLED', 'Email belum dikonfigurasi di server.');
  const st = (await query(`SELECT data FROM hdjunior.records WHERE collection='siswa' AND id=$1 AND deleted_at IS NULL`, [body.siswaId])).rows[0];
  const to = st?.data?.emailOrtu;
  if (!to) throw new HttpError(400, 'NO_EMAIL', 'Email orang tua belum diisi di Data Siswa.');
  const subject = String(body.subject || 'Informasi dari HD Junior').slice(0, 150);
  const message = String(body.message || '').slice(0, 4000);
  if (!message.trim()) throw new HttpError(400, 'INVALID', 'Isi pesan kosong.');
  await sendMail({ to, subject, ...brandedEmail({ title: subject, intro: message }) });
  await audit(me, 'email_sent', { collection: 'siswa', recordId: body.siswaId, detail: { subject }, ip: req.ip });
  return { ok: true, to };
});
route('POST', '/api/notify/wa', { perm: 'notify' }, async (req, res, { me, body }) => {
  const st = (await query(`SELECT data FROM hdjunior.records WHERE collection='siswa' AND id=$1 AND deleted_at IS NULL`, [body.siswaId])).rows[0];
  if (!st?.data?.hp) throw new HttpError(400, 'NO_WA', 'No. WhatsApp orang tua belum diisi.');
  const message = String(body.message || '').slice(0, 4000); if (!message.trim()) throw new HttpError(400, 'INVALID', 'Isi pesan kosong.');
  await sendWa(st.data.hp, message);
  await query(`INSERT INTO hdjunior.notifications(kind,channel,target,siswa_id,body,status,sent_at,attempts) VALUES ('manual','wa',$1,$2,$3,'sent',now(),1)`, [st.data.hp, body.siswaId, message]);
  await audit(me, 'wa_sent', { collection: 'siswa', recordId: body.siswaId, ip: req.ip });
  return { ok: true };
});
route('GET', '/api/notifications', { perm: 'notify' }, async () => ({ rows: (await query(`SELECT id, created_at, sent_at, kind, channel, target, siswa_id, subject, left(body,200) AS body, status, error FROM hdjunior.notifications ORDER BY id DESC LIMIT 200`)).rows }));
route('POST', '/api/notifications/run', { perm: 'system' }, async () => ({ queued: (await sppReminders()) + (await weeklySummary()), sent: await processQueue() }));

// ---------- Monitoring & uji koneksi ----------
route('GET', '/api/admin/system', { perm: 'system' }, async () => systemReport(VERSION));
route('POST', '/api/admin/errors/:id/resolve', { perm: 'system' }, async (req, res, { params }) => { await query('UPDATE hdjunior.system_errors SET resolved_at=now() WHERE id=$1', [Number(params.id) || 0]); return { ok: true }; });
route('POST', '/api/admin/test-email', { perm: 'system' }, async (req, res, { me }) => {
  if (!emailEnabled()) throw new HttpError(503, 'EMAIL_DISABLED', 'SMTP belum diisi di .env.');
  await sendMail({ to: me.email, subject: 'Uji email HD Junior', ...brandedEmail({ title: 'Email berfungsi ✓', intro: `Pengaturan email server HD Junior sudah benar. Dikirim ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB.` }) });
  return { ok: true, to: me.email };
});
route('POST', '/api/admin/test-wa', { perm: 'system' }, async (req, res, { body }) => { await sendWa(body.target, 'Uji WhatsApp HD Junior ✓ — pengaturan WA API sudah benar.'); return { ok: true }; });
route('POST', '/api/admin/test-ai', { perm: 'system' }, async (req, res, { me }) => ({ text: await ai.draft(me, { kind: 'bebas', instruksi: 'Balas tepat dengan kalimat: "AI HD Junior berfungsi dengan baik."' }) }));
route('POST', '/api/client-error', { public: true }, async (req, res, { me, body }) => {
  await logError('client', String(body.message || 'error'), { detail: body.stack, path: body.page, user: me?.label || req.ip });
  return { ok: true };
});
route('GET', '/api/admin/audit', { perm: 'audit' }, async (req, res, { url }) => {
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 200));
  const r = await query('SELECT id, at, actor_kind, actor_label, action, collection, record_id, detail, ip FROM hdjunior.audit_log ORDER BY id DESC LIMIT $1', [limit]);
  return { rows: r.rows };
});

// Riwayat perubahan satu data (siapa mengubah apa & kapan).
const HISTORY_PERM = { siswa: 'academic', tutor: 'academic', kelas: 'academic', nilai: 'academic', presensi: 'academic', pendaftar: 'academic', payments: 'billing', expenses: 'finance', konfirmasi: 'confirmPay' };
route('GET', '/api/history/:collection/:id', {}, async (req, res, { me, params }) => {
  const perm = HISTORY_PERM[params.collection];
  if (!perm || !can(me, perm)) throw new HttpError(403, 'FORBIDDEN', 'Anda tidak berhak melihat riwayat data ini.');
  const r = await query(`SELECT at, actor_label, action, detail FROM hdjunior.audit_log WHERE collection=$1 AND record_id=$2 ORDER BY id DESC LIMIT 100`, [params.collection, params.id]);
  return { rows: r.rows };
});

// ---------- Integrasi n8n ----------
route('POST', '/api/integrasi/lead', { apiKey: 'lead' }, async (req, res, { me, body }) => integ.receiveLead(me, body, req.ip));
route('GET', '/api/integrasi/ringkasan', { apiKey: 'ringkasan' }, async (req, res, { url }) => integ.summary(url.searchParams.get('tanggal')));
route('GET', '/api/integrasi/spp-tunggakan', { apiKey: 'tunggakan' }, async (req, res, { url }) => integ.arrears(url.searchParams.get('bulan')));
route('GET', '/api/admin/integrasi', { perm: 'system' }, async () => ({ keys: await integ.listKeys(), scopes: integ.SCOPES, webhook: await integ.outboxStatus() }));
route('POST', '/api/admin/integrasi/keys', { perm: 'system' }, async (req, res, { me, body }) => integ.createKey(me, body, req.ip));
route('POST', '/api/admin/integrasi/keys/:id/revoke', { perm: 'system' }, async (req, res, { me, params }) => { await integ.revokeKey(me, params.id, req.ip); return { ok: true }; });
route('POST', '/api/admin/integrasi/webhook-test', { perm: 'system' }, async (req, res, { me }) => {
  if (!integ.webhookEnabled()) throw new HttpError(400, 'NO_WEBHOOK', 'N8N_WEBHOOK_URL belum diisi di file .env server.');
  integ.emit('tes', { pesan: 'Tes kabar dari HD Junior', oleh: me.label });
  await new Promise(r => setTimeout(r, 1500));
  return integ.outboxStatus();
});
route('POST', '/api/admin/integrasi/webhook-retry', { perm: 'system' }, async () => { await integ.retryFailed(); return integ.outboxStatus(); });

// ---------- Privasi (UU PDP) ----------
route('GET', '/api/privacy/export/:id', { raw: true }, async (req, res, { me, params }) => {
  if (!(can(me, 'privacy') || (me.role === 'ortu' && me.siswaId === params.id))) throw new HttpError(403, 'FORBIDDEN', 'Tidak berhak.');
  const data = await exportStudent(params.id);
  await audit(me, 'privacy_export', { collection: 'siswa', recordId: params.id, ip: req.ip });
  const body = JSON.stringify(data, null, 2);
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="data-pribadi-${params.id}.json"`, 'Cache-Control': 'no-store' });
  res.end(body);
});
route('POST', '/api/privacy/anonymize/:id', { perm: 'privacy' }, async (req, res, { me, body, params }) => anonymizeStudent(me, params.id, body.alasan, req.ip));
route('GET', '/api/privacy/due', { perm: 'privacy' }, async () => retentionDue());

// ---------- AI ----------
route('GET', '/api/ai/status', {}, async (req, res, { me }) => ai.aiStatus(me));
route('POST', '/api/ai/assistant', { perm: 'aiAssistant' }, async (req, res, { me, body }) => ({ text: await ai.assistant(me, body, req.ip) }));
route('POST', '/api/ai/rapor', { perm: 'aiRapor' }, async (req, res, { me, body }) => ({ text: await ai.raporNote(me, body) }));
route('POST', '/api/ai/draft', { perm: 'aiDraft' }, async (req, res, { me, body }) => ({ text: await ai.draft(me, body) }));
route('POST', '/api/ai/finance', { perm: 'aiFinance' }, async (req, res, { me, body }) => ({ text: await ai.financeAnalysis(me, body) }));

async function handleApi(req, res, url) {
  const r = routes.find(x => x.method === req.method && x.re.test(url.pathname));
  if (!r) return send(res, 404, { ok: false, code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' });
  const m = url.pathname.match(r.re);
  const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
  const mutating = req.method !== 'GET' && req.method !== 'HEAD';
  // Alamat integrasi (n8n): masuk dengan header x-api-key, tanpa cookie/CSRF. Pimpinan yang login
  // boleh membuka alamat GET-nya untuk mencoba (pratinjau).
  if (r.opts.apiKey) {
    let me;
    if (req.headers['x-api-key']) me = await integ.authKey(req, r.opts.apiKey);
    else {
      const u = await auth.currentUser(req);
      if (!u || mutating || !can(u, 'system')) return send(res, 401, { ok: false, code: 'NO_KEY', message: 'Sertakan header x-api-key.' });
      me = u;
    }
    const body = mutating ? await readJson(req) : {};
    return send(res, 200, await r.handler(req, res, { me, body, params, url }));
  }
  if (req.headers['x-api-key']) return send(res, 403, { ok: false, code: 'KEY_NOT_ALLOWED', message: 'Kunci API hanya berlaku untuk alamat /api/integrasi/.' });
  if (mutating && !sameOrigin(req)) return send(res, 403, { ok: false, code: 'ORIGIN', message: 'Permintaan dari situs lain ditolak.' });
  const me = await auth.currentUser(req);
  if (!r.opts.public) {
    if (!me) return send(res, 401, { ok: false, code: 'AUTH', message: 'Sesi berakhir. Silakan login kembali.' });
    if (mutating && !auth.checkCsrf(req, me)) return send(res, 403, { ok: false, code: 'CSRF', message: 'Token keamanan tidak valid. Muat ulang halaman.' });
    if (r.opts.staff && me.kind !== 'staff') return send(res, 403, { ok: false, code: 'FORBIDDEN', message: 'Hanya untuk staf.' });
    if (r.opts.perm && !can(me, r.opts.perm)) return send(res, 403, { ok: false, code: 'FORBIDDEN', message: 'Anda tidak punya akses ke fitur ini.' });
    if (me.mustChangePassword && !r.opts.allowMustChange) return send(res, 403, { ok: false, code: 'MUST_CHANGE_PASSWORD', message: 'Ganti password terlebih dahulu.' });
  }
  const body = mutating ? await readJson(req) : {};
  const out = await r.handler(req, res, { me, body, params, url });
  if (r.opts.raw) return;
  return send(res, 200, out ?? { ok: true });
}

// ---------- File statis ----------
const STATIC_TYPES = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff': 'font/woff', '.woff2': 'font/woff2' };
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/' || !path.extname(p)) p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(400); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Tidak ditemukan'); }
    const type = STATIC_TYPES[path.extname(file)] || 'application/octet-stream';
    const name = path.basename(file);
    const cache = /^app\.[0-9a-f]{10}\.(js|css)$/.test(name) ? 'public, max-age=31536000, immutable' : (type.startsWith('text/html') || name === 'sw.js') ? 'no-cache' : 'public, max-age=86400';
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': cache });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  req.ip = clientIp(req);
  req.cookies = parseCookies(req.headers.cookie);
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400); return res.end(); }
  if (!url.pathname.startsWith('/api/')) {
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
    return serveStatic(req, res, url);
  }
  try { await handleApi(req, res, url); }
  catch (e) {
    const status = e.status || 500;
    if (status >= 500 && !(e instanceof ai.AiError)) { console.error('[api]', req.method, url.pathname, e); logError('server', e.message, { detail: e.stack, path: req.method + ' ' + url.pathname }).catch(() => {}); }
    const extra = e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {};
    if (!res.headersSent) send(res, status, { ok: false, code: e.code || 'ERROR', message: status >= 500 && !(e.code) ? 'Terjadi kesalahan di server. Coba lagi.' : e.message, key: e.key }, extra);
  }
});
server.headersTimeout = 30000; server.requestTimeout = 120000; server.keepAliveTimeout = 5000;

async function cleanup() {
  try {
    await query(`DELETE FROM hdjunior.sessions WHERE expires_at < now() - interval '7 days' OR revoked_at < now() - interval '7 days'`);
    await query(`DELETE FROM hdjunior.auth_tokens WHERE expires_at < now() - interval '7 days'`);
  } catch (e) { console.error('[cleanup]', e.message); }
}

export async function start() {
  assertConfig();
  // Di Docker, migrasi dijalankan service terpisah (akun pemilik DB) dan app memakai SKIP_MIGRATIONS=true.
  if (!/^(1|true)$/i.test(process.env.SKIP_MIGRATIONS || '')) {
    const applied = await migrate();
    if (applied.length) console.log('[db] migrasi dijalankan:', applied.join(', '));
  }
  const { driver } = await initDb();
  await ensureConfig();
  startScheduler();
  integ.startWebhookWorker();
  await cleanup(); setInterval(cleanup, 6 * 3600e3).unref();
  await new Promise(r => server.listen(config.port, config.host, r));
  console.log(`[hdjunior] v${VERSION} berjalan di http://${config.host}:${config.port} (driver db: ${driver}, email: ${emailEnabled() ? 'aktif' : 'nonaktif'}, AI: ${aiEnabled() ? 'aktif' : 'nonaktif'})`);
  if (await auth.needsSetup()) console.log(`[hdjunior] Belum ada admin. Buka ${config.publicUrl} lalu isi kode SETUP_TOKEN untuk membuat akun admin pertama.`);
  return server;
}

const shutdown = async sig => { console.log(`[hdjunior] ${sig}, berhenti…`); server.close(); await closeDb().catch(() => {}); process.exit(0); };
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

if (import.meta.url === `file://${process.argv[1]}`) start().catch(e => { console.error('[hdjunior] gagal start:', e.message); process.exit(1); });
