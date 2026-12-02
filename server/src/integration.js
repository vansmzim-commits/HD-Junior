// Integrasi n8n: kunci API (header x-api-key), penerima lead, ringkasan data, dan webhook keluar.
// Kunci API hanya berlaku untuk alamat /api/integrasi/* dengan hak (scope) terbatas.
import crypto from 'node:crypto';
import { config } from './config.js';
import { query, tx } from './db.js';
import { audit } from './audit.js';
import { RateLimiter } from './security.js';
import { loadFinance, monthlySummary, wibToday } from './finance.js';
import { normWa } from './data.js';
import { logError } from './system.js';

export class IntegrationError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
export const SCOPES = {
  lead: 'Kirim calon siswa (lead) dari chat WA',
  ringkasan: 'Baca ringkasan harian & KPI',
  tunggakan: 'Baca daftar tunggakan SPP + nomor WA orang tua'
};
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const keyLimiter = new RateLimiter({ max: 120, windowMs: 60 * 1000 });   // per kunci: 120 permintaan/menit
const badLimiter = new RateLimiter({ max: 20, windowMs: 15 * 60 * 1000 }); // per IP: 20 kunci salah/15 menit
setInterval(() => { keyLimiter.sweep(); badLimiter.sweep(); }, 10 * 60 * 1000).unref();

// ---------- Kunci API ----------
export async function createKey(me, { name, scopes }, ip) {
  name = String(name || '').trim().slice(0, 80) || 'Integrasi n8n';
  scopes = [...new Set((Array.isArray(scopes) ? scopes : Object.keys(SCOPES)).filter(s => s in SCOPES))];
  if (!scopes.length) throw new IntegrationError(400, 'INVALID', 'Pilih minimal satu hak akses.');
  const key = 'hds_' + crypto.randomBytes(30).toString('base64url');
  const id = 'K' + crypto.randomBytes(6).toString('hex');
  await query('INSERT INTO hdjunior.api_keys(id,name,key_hash,prefix,scopes,created_by) VALUES ($1,$2,$3,$4,$5,$6)', [id, name, sha(key), key.slice(0, 10), scopes, me.label]);
  await audit(me, 'api_key_create', { detail: { id, name, scopes }, ip });
  return { id, name, scopes, key };
}
export async function listKeys() {
  return (await query(`SELECT id, name, prefix, scopes, created_by AS "createdBy", created_at AS "createdAt", last_used_at AS "lastUsedAt", last_ip AS "lastIp", revoked_at AS "revokedAt"
    FROM hdjunior.api_keys ORDER BY revoked_at NULLS FIRST, created_at DESC`)).rows;
}
export async function revokeKey(me, id, ip) {
  const r = await query('UPDATE hdjunior.api_keys SET revoked_at=now() WHERE id=$1 AND revoked_at IS NULL', [id]);
  if (!r.rowCount) throw new IntegrationError(404, 'NOT_FOUND', 'Kunci tidak ditemukan atau sudah dicabut.');
  await audit(me, 'api_key_revoke', { detail: { id }, ip });
}
// Autentikasi permintaan dengan header x-api-key. Mengembalikan identitas integrasi.
export async function authKey(req, scope) {
  const ip = req.ip;
  const bad = badLimiter.check('ip:' + ip);
  if (!bad.ok) throw Object.assign(new IntegrationError(429, 'RATE_LIMIT', 'Terlalu banyak kunci API salah. Coba lagi nanti.'), { retryAfter: bad.retryAfter });
  const key = String(req.headers['x-api-key'] || '').trim();
  const row = key.startsWith('hds_') ? (await query('SELECT id, name, scopes FROM hdjunior.api_keys WHERE key_hash=$1 AND revoked_at IS NULL', [sha(key)])).rows[0] : null;
  if (!row) { badLimiter.hit('ip:' + ip); throw new IntegrationError(401, 'BAD_KEY', 'Kunci API tidak valid atau sudah dicabut.'); }
  if (!row.scopes.includes(scope)) throw new IntegrationError(403, 'SCOPE', `Kunci API ini tidak punya hak "${scope}".`);
  const lim = keyLimiter.take(row.id);
  if (!lim.ok) throw Object.assign(new IntegrationError(429, 'RATE_LIMIT', 'Batas permintaan per menit tercapai.'), { retryAfter: lim.retryAfter });
  query('UPDATE hdjunior.api_keys SET last_used_at=now(), last_ip=$2 WHERE id=$1', [row.id, ip]).catch(() => {});
  return { kind: 'integration', role: 'integrasi', id: 'apikey:' + row.id, label: 'integrasi:' + row.name, scopes: row.scopes };
}

// ---------- Lead dari chat WA & formulir pendaftaran online ----------
// Data tambahan dari formulir pendaftaran online (semua opsional). Disimpan di record pendaftar,
// ditampilkan di menu PSB, dan ikut terbawa ke Data Siswa saat pendaftar diterima.
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
function formFields(b = {}) {
  const jkRaw = clip(b.jk || b.jenisKelamin, 20).toLowerCase();
  const jk = /^(l|laki|pria|cowok|putra)/.test(jkRaw) ? 'L' : /^(p|perempuan|wanita|cewek|putri)/.test(jkRaw) ? 'P' : '';
  const tgl = clip(b.tglLahir || b.tanggalLahir, 10);
  const usia = Number(b.usia);
  const f = {
    kodeDaftar: clip(b.kode || b.kodeDaftar, 40).toUpperCase(),
    panggilan: clip(b.panggilan || b.namaPanggilan, 60),
    jk, tglLahir: /^\d{4}-\d{2}-\d{2}$/.test(tgl) ? tgl : '',
    usia: Number.isFinite(usia) && usia > 0 && usia < 20 ? Math.floor(usia) : null,
    sekolah: clip(b.sekolah, 120), alamat: clip(b.alamat || b.domisili, 200),
    waktuBelajar: clip(b.waktuBelajar, 60), kemampuan: clip(b.kemampuan, 300), tujuan: clip(b.tujuan, 300),
    ukuranBaju: clip(b.ukuranBaju, 20), kelayakan: clip(b.kelayakan || b.syarat, 120), tahuDari: clip(b.tahuDari, 60)
  };
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== null));
}
export async function receiveLead(me, body, ip) {
  const nama = String(body?.nama || '').trim().slice(0, 120);
  const wa = normWa(body?.wa || body?.hp || '');
  if (!nama) throw new IntegrationError(400, 'INVALID', 'Field "nama" wajib diisi.');
  if (!/^62\d{8,13}$/.test(wa)) throw new IntegrationError(400, 'INVALID', 'Field "wa" wajib berisi nomor WhatsApp yang valid (mis. 081234567890).');
  const program = String(body?.program || '').trim().slice(0, 120);
  const sumber = String(body?.sumber || 'Konektor').trim().slice(0, 60) || 'Konektor';
  const catatan = String(body?.catatan || body?.pesan || '').trim().slice(0, 1000);
  const ortu = String(body?.ortu || '').trim().slice(0, 120);
  const form = formFields(body);
  const out = await tx(async client => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('hdjunior:lead'))");
    // Formulir pendaftaran online: satu kode = satu pendaftar (kirim ulang tidak membuat data ganda).
    // Kakak-adik dengan nomor WA yang sama tetap tercatat terpisah karena kodenya berbeda.
    if (form.kodeDaftar) {
      const same = (await client.query(`SELECT id, data FROM hdjunior.records WHERE collection='pendaftar' AND deleted_at IS NULL AND data->>'kodeDaftar'=$1 LIMIT 1`, [form.kodeDaftar])).rows[0];
      if (same) return { id: same.id, duplikat: true, data: same.data };
      const id = 'D' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
      const data = { id, nama, level: program, ortu: ortu || '—', hp: wa, sumber, catatan, status: 'Baru', tanggal: wibToday(), ...form };
      await client.query('INSERT INTO hdjunior.records(collection,id,data,updated_by) VALUES ($1,$2,$3,$4)', ['pendaftar', id, data, me.label]);
      await audit(me, 'create', { collection: 'pendaftar', recordId: id, detail: { nama, sumber, via: 'form', kode: form.kodeDaftar }, ip, client });
      return { id, duplikat: false, data };
    }
    // Nomor yang sama dalam 30 hari terakhir (dan belum diterima/batal) dianggap lead yang sama.
    const dup = (await client.query(`SELECT id, data FROM hdjunior.records WHERE collection='pendaftar' AND deleted_at IS NULL AND data->>'hp'=$1
      AND coalesce(data->>'status','Baru') NOT IN ('Diterima','Batal') AND (data->>'tanggal') >= $2 ORDER BY data->>'tanggal' DESC LIMIT 1`,
      [wa, new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)])).rows[0];
    if (dup) {
      const d = { ...dup.data };
      if (catatan) d.catatan = [d.catatan, `[${wibToday()}] ${catatan}`].filter(Boolean).join('\n').slice(-2000);
      if (program && !d.level) d.level = program;
      await client.query(`UPDATE hdjunior.records SET data=$2, version=version+1, updated_at=now(), updated_by=$3 WHERE collection='pendaftar' AND id=$1`, [dup.id, d, me.label]);
      return { id: dup.id, duplikat: true, data: d };
    }
    const id = 'D' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
    const data = { id, nama, level: program, ortu: ortu || '—', hp: wa, sumber, catatan, status: 'Baru', tanggal: wibToday() };
    await client.query('INSERT INTO hdjunior.records(collection,id,data,updated_by) VALUES ($1,$2,$3,$4)', ['pendaftar', id, data, me.label]);
    await audit(me, 'create', { collection: 'pendaftar', recordId: id, detail: { nama, sumber, via: 'api' }, ip, client });
    return { id, duplikat: false, data };
  });
  if (!out.duplikat) emit('lead.baru', { id: out.id, nama: out.data.nama, program: out.data.level || null, sumber: out.data.sumber, tanggal: out.data.tanggal });
  return { ok: true, id: out.id, duplikat: out.duplikat };
}

// ---------- Ringkasan & tunggakan ----------
const monthOf = d => String(d || '').slice(0, 7);
const prevMonths = (m, n) => { const out = []; let [y, mo] = m.split('-').map(Number); for (let i = 0; i < n; i++) { out.unshift(`${y}-${String(mo).padStart(2, '0')}`); mo--; if (!mo) { mo = 12; y--; } } return out; };

export async function summary(tanggal) {
  tanggal = /^\d{4}-\d{2}-\d{2}$/.test(tanggal || '') ? tanggal : wibToday();
  const { core, state, by } = await loadFinance(tanggal);
  const m = monthOf(tanggal), s = monthlySummary(core, state, m);
  const siswa = (by.siswa || []).map(r => r.data);
  const pays = state.payments.filter(p => !p.void && p.date === tanggal);
  const sum = a => a.reduce((x, p) => x + Number(p.amount || 0), 0);
  const perJenis = {}; pays.forEach(p => { const t = p.type || 'SPP'; perJenis[t] = (perJenis[t] || 0) + Number(p.amount || 0); });
  const ex = state.expenses.filter(e => !e.void && e.date === tanggal);
  const other = (await query(`SELECT collection, data FROM hdjunior.records WHERE deleted_at IS NULL AND collection IN ('pendaftar','presensi') AND (data->>'tanggal') >= $1`, [m + '-01'])).rows;
  const leads = other.filter(r => r.collection === 'pendaftar');
  const pres = other.filter(r => r.collection === 'presensi' && r.data.tanggal === tanggal);
  const att = pres.flatMap(r => Object.values(r.data.records || {}));
  return {
    tanggal, bulan: m,
    siswa: { aktif: siswa.filter(x => x.status === 'Aktif').length, total: siswa.length, cuti: siswa.filter(x => x.status === 'Cuti').length,
      baruHariIni: siswa.filter(x => (x.tglMasuk || x.tglDaftar) === tanggal).length, baruBulanIni: siswa.filter(x => monthOf(x.tglMasuk || x.tglDaftar) === m).length },
    pemasukanHariIni: { total: sum(pays), transaksi: pays.length, perJenis },
    pengeluaranHariIni: { total: sum(ex), transaksi: ex.length },
    sppBulanIni: { ditagih: s.siswaDitagih, lunas: s.siswaDitagih - s.siswaBelumLunas, belumLunas: s.siswaBelumLunas, piutang: s.piutang, tertagih: s.pendapatan.sppTertagih, target: s.pendapatan.sppTagihan,
      persenTertagih: s.pendapatan.sppTagihan ? Math.round(s.pendapatan.sppTertagih / s.pendapatan.sppTagihan * 100) : 0 },
    lead: { hariIni: leads.filter(r => r.data.tanggal === tanggal).length, bulanIni: leads.length, diterimaBulanIni: leads.filter(r => r.data.status === 'Diterima').length },
    presensiHariIni: { sesi: pres.length, hadir: att.filter(v => v === 'H').length, alpa: att.filter(v => v === 'A').length, persenHadir: att.length ? Math.round(att.filter(v => v === 'H').length / att.length * 100) : null },
    kas: { saldo: s.kas.saldo, kasMasukBulanIni: s.pendapatan.kasMasukBulanIni },
    profitBulanIni: s.profit
  };
}

export async function arrears(bulan) {
  const today = wibToday();
  const { core, by } = await loadFinance(today);
  const months = /^\d{4}-\d{2}$/.test(bulan || '') ? [bulan] : prevMonths(today.slice(0, 7), 12);
  const siswa = Object.fromEntries((by.siswa || []).map(r => [r.id, r.data]));
  const kelas = Object.fromEntries((by.kelas || []).map(r => [r.id, r.data]));
  const out = {};
  for (const m of months) for (const st of core.activeStudents(m)) {
    const s = core.statusForStudent(st, m), sisa = Math.max(0, s.due - s.paid);
    if (!sisa) continue;
    const d = siswa[st.id] || {};
    const o = out[st.id] ||= { id: st.id, nis: d.nis || null, nama: d.nama || st.name, kelas: kelas[d.kelasId]?.nama || null, status: d.status || null,
      ortu: d.ortu && d.ortu !== '—' ? d.ortu : null, wa: normWa(d.hp) || null, emailOrtu: d.emailOrtu || null, bulan: [], totalTunggakan: 0 };
    o.bulan.push({ bulan: m, tagihan: s.due, dibayar: s.paid, sisa }); o.totalTunggakan += sisa;
  }
  const list = Object.values(out).sort((a, b) => b.totalTunggakan - a.totalTunggakan);
  return { dihitung: today, periode: months.length === 1 ? months[0] : `${months[0]} s.d. ${months.at(-1)}`, jumlahSiswa: list.length,
    totalTunggakan: list.reduce((a, x) => a + x.totalTunggakan, 0), tanpaNomorWa: list.filter(x => !x.wa).length, siswa: list };
}

// ---------- Webhook keluar (kotak keluar + kirim ulang) ----------
export const webhookEnabled = () => !!config.integration.webhookUrl;
export function emit(event, data) {
  if (!webhookEnabled()) return;
  const payload = { event, at: new Date().toISOString(), sumber: 'hdjunior', lembaga: 'HD Junior', data };
  query('INSERT INTO hdjunior.webhook_outbox(event, payload) VALUES ($1,$2)', [event, payload])
    .then(() => { if (delivering) again = true; else return deliverOutbox(); }).catch(e => console.error('[webhook] antre gagal', e.message));
}
let delivering = false, again = false;
const BACKOFF_MIN = [1, 5, 15, 60, 180, 360, 720];
export async function deliverOutbox() {
  if (delivering || !webhookEnabled()) return { sent: 0 };
  delivering = true; let sent = 0;
  try {
    const due = (await query(`SELECT id, event, payload, attempts FROM hdjunior.webhook_outbox WHERE sent_at IS NULL AND attempts < 8 AND next_at <= now() ORDER BY id LIMIT 50`)).rows;
    for (const w of due) {
      const body = JSON.stringify({ id: Number(w.id), ...w.payload });
      const headers = { 'content-type': 'application/json', 'user-agent': 'HDJunior-Webhook/1', 'x-hd-event': w.event, 'x-hd-delivery': String(w.id) };
      if (config.integration.webhookSecret) headers['x-hd-signature'] = 'sha256=' + crypto.createHmac('sha256', config.integration.webhookSecret).update(body).digest('hex');
      let status = 0, err = '';
      try { const r = await fetch(config.integration.webhookUrl, { method: 'POST', headers, body, signal: AbortSignal.timeout(15000) }); status = r.status; if (!r.ok) err = `HTTP ${r.status}`; }
      catch (e) { err = e.message; }
      if (!err) { await query('UPDATE hdjunior.webhook_outbox SET sent_at=now(), attempts=attempts+1, last_status=$2, last_error=NULL WHERE id=$1', [w.id, status]); sent++; }
      else {
        const wait = BACKOFF_MIN[Math.min(w.attempts, BACKOFF_MIN.length - 1)];
        await query(`UPDATE hdjunior.webhook_outbox SET attempts=attempts+1, last_status=$2, last_error=$3, next_at=now() + ($4::text || ' minutes')::interval WHERE id=$1`, [w.id, status || null, err.slice(0, 300), String(wait)]);
        if (w.attempts + 1 >= 8) logError('webhook', `Kabar ${w.event} #${w.id} gagal dikirim ke n8n setelah 8 kali: ${err}`).catch(() => {});
      }
    }
    await query(`DELETE FROM hdjunior.webhook_outbox WHERE sent_at < now() - interval '30 days'`);
  } finally { delivering = false; if (again) { again = false; setTimeout(() => deliverOutbox().catch(() => {}), 200); } }
  return { sent };
}
export async function outboxStatus() {
  const r = (await query(`SELECT count(*) FILTER (WHERE sent_at IS NULL AND attempts < 8)::int AS antre, count(*) FILTER (WHERE sent_at IS NULL AND attempts >= 8)::int AS gagal,
    count(*) FILTER (WHERE sent_at > now() - interval '1 day')::int AS terkirim24j, max(sent_at) AS "terakhirTerkirim" FROM hdjunior.webhook_outbox`)).rows[0];
  const last = (await query(`SELECT id, event, attempts, last_status AS "status", last_error AS "error", created_at AS "at", sent_at AS "sentAt" FROM hdjunior.webhook_outbox ORDER BY id DESC LIMIT 10`)).rows;
  return { aktif: webhookEnabled(), url: config.integration.webhookUrl || null, bertandaTangan: !!config.integration.webhookSecret, ...r, terbaru: last };
}
export async function retryFailed() { await query(`UPDATE hdjunior.webhook_outbox SET attempts=0, next_at=now() WHERE sent_at IS NULL`); return deliverOutbox(); }
let wtimer = null;
export function startWebhookWorker() {
  if (wtimer) return;
  wtimer = setInterval(() => deliverOutbox().catch(e => console.error('[webhook]', e.message)), 30 * 1000); wtimer.unref();
}

// Kabar dari perubahan data (dipanggil setelah transaksi sinkronisasi berhasil).
export async function emitFromChanges(events) {
  if (!webhookEnabled() || !events?.length) return;
  const wanted = events.filter(e => e.type === 'siswa.baru' || e.type === 'pembayaran.baru');
  if (!wanted.length) return;
  const { core, state, by } = await loadFinance();
  const kelas = Object.fromEntries((by.kelas || []).map(r => [r.id, r.data]));
  const tutor = Object.fromEntries((by.tutor || []).map(r => [r.id, r.data.nama]));
  const siswa = Object.fromEntries((by.siswa || []).map(r => [r.id, r.data]));
  for (const e of wanted) {
    const d = e.data;
    if (e.type === 'siswa.baru') {
      const k = kelas[d.kelasId];
      emit('siswa.baru', { id: d.id, nis: d.nis, nama: d.nama, status: d.status, level: d.level || null, kelas: k?.nama || null, tutor: tutor[k?.tutorId] || null,
        spp: Number(d.spp || 0), diskon: Number(d.diskon || 0), tanggalMasuk: d.tglMasuk || d.tglDaftar || wibToday(), sumber: e.via || 'aplikasi' });
    } else {
      const s = siswa[d.studentId], st = state.students.find(x => x.id === d.studentId);
      const stat = d.type === 'SPP' && st && d.month ? core.statusForStudent(st, d.month) : null;
      emit(d.type === 'SPP' ? 'pembayaran.spp' : 'pembayaran.baru', { id: d.id, kuitansi: d.receiptNo || null, jenis: d.type, nominal: Number(d.amount || 0), metode: d.method || null, tanggal: d.date,
        bulan: d.month || null, siswa: s ? { id: d.studentId, nis: s.nis, nama: s.nama, kelas: kelas[s.kelasId]?.nama || null } : null,
        ...(stat ? { tagihanBulanIni: stat.due, totalDibayarBulanIni: stat.paid, lunas: stat.isPaid, sisa: Math.max(0, stat.due - stat.paid) } : {}),
        dicatatOleh: e.by || null });
    }
  }
}
