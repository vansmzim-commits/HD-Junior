// Penyimpanan data aplikasi + kontrol akses per peran.
// Prinsip: browser hanya menerima data yang boleh dilihat perannya, dan setiap perubahan
// diperiksa di server (bukan hanya disembunyikan di tampilan).
import { query, tx } from './db.js';
import { hashSecret } from './security.js';
import { audit } from './audit.js';
import { can, rolesWith } from './perms.js';

export const COLLECTIONS = ['tutor', 'kelas', 'siswa', 'presensi', 'nilai', 'tugas', 'pengumuman', 'materi', 'pendaftar', 'payments', 'expenses', 'konfirmasi', 'pengumpulan'];
export const CONFIG_IDS = ['settings', 'levels', 'jenisKelas', 'finSettings', 'notif', 'privacy'];
const ALL = ['config', ...COLLECTIONS];
const ACADEMIC = ['tutor', 'kelas', 'siswa', 'presensi', 'nilai', 'tugas', 'pengumuman', 'materi', 'pendaftar'];
// Koleksi yang memakai jendela waktu (data lama tidak dimuat otomatis, lihat snapshotFor).
const TIME_FIELD = { presensi: 'tanggal', tugas: 'dibuat', materi: 'tanggal', pengumuman: 'tanggal', pengumpulan: 'submittedAt', konfirmasi: 'tanggal' };
const MAX_RECORD_BYTES = 200 * 1024;

export const DEFAULT_RECORDS = () => ([
  ['config', 'settings', { nama: 'HD Junior', alamat: 'Area Kolam Renang Pilar Mas', telepon: '6285721122647' }],
  ['config', 'levels', { list: ['BIMBA HD Junior (4–6 Tahun)'] }],
  ['config', 'jenisKelas', { list: [] }],
  ['config', 'finSettings', { spp: 250000, founderFee: 65000, regularFee: 60000, hannyShare: 50, opex: 15, growth: 5, mgmt: 5, mgmtHannyShare: 50, openingBalance: 0, rateHistory: [{ from: '2000-01', business: 20, mgmt: 5 }], approvalThreshold: 500000,
    founders: [{ tutorId: 'teacher_hanny', profitPct: 50, mgmtPct: 50 }, { tutorId: 'teacher_dhea', profitPct: 50, mgmtPct: 50 }] }],
  ['config', 'notif', { enabled: false, jatuhTempo: 10, ingatSebelum: 3, ingatSesudah: 3, ringkasanMingguan: true, notifAlpa: true, kanal: ['wa', 'email'] }],
  ['config', 'privacy', { retensiBulan: 24, versiPersetujuan: '1.0' }],
  ['tutor', 'teacher_hanny', { id: 'teacher_hanny', nama: 'Ms Hanny', spesialisasi: 'Founder', hp: '', status: 'Aktif', jenis: 'founder', feeSiswa: 65000 }],
  ['tutor', 'teacher_dhea', { id: 'teacher_dhea', nama: 'Ms Dhea', spesialisasi: 'Founder', hp: '', status: 'Aktif', jenis: 'founder', feeSiswa: 65000 }]
]);

export async function seedDefaults(client = null) {
  const q = client ? client.query.bind(client) : query;
  // Hanya untuk database baru (belum ada data selain konfigurasi).
  const n = (await q("SELECT count(*)::int AS n FROM hdjunior.records WHERE collection<>'config'")).rows[0].n;
  if (n > 0) return false;
  for (const [c, id, d] of DEFAULT_RECORDS()) {
    await q('INSERT INTO hdjunior.records(collection,id,data,updated_by) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [c, id, d, 'system']);
  }
  return true;
}
// Lengkapi konfigurasi baru untuk database lama (dipanggil saat server start).
export async function ensureConfig() {
  for (const [c, id, d] of DEFAULT_RECORDS()) if (c === 'config') {
    await query('INSERT INTO hdjunior.records(collection,id,data,updated_by) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [c, id, d, 'system']);
  }
}

export async function getLocks() {
  return (await query('SELECT month, locked_at AS "lockedAt", locked_by AS "lockedBy", note FROM hdjunior.period_locks ORDER BY month')).rows;
}

const pick = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));
const strip = (o, keys) => { const c = { ...o }; keys.forEach(k => delete c[k]); return c; };
const SISWA_PUBLIC = ['id', 'nis', 'nama', 'level', 'kelasId', 'status', 'mulaiSpp', 'berhentiSpp', 'tglDaftar'];
const TUTOR_PUBLIC = ['id', 'nama', 'spesialisasi', 'status', 'jenis'];
const monthsAgo = n => { const d = new Date(Date.now() + 7 * 3600e3); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 10); };

// Bangun snapshot data sesuai peran pengguna yang login.
// opts.all = true memuat seluruh arsip (default: 12 bulan terakhir untuk presensi, tugas, dsb.).
export async function snapshotFor(me, opts = {}) {
  const since = opts.all ? null : monthsAgo(12);
  const r = await query('SELECT collection, id, data, version FROM hdjunior.records WHERE deleted_at IS NULL');
  const all = Object.fromEntries(ALL.map(c => [c, []]));
  for (const row of r.rows) {
    const f = TIME_FIELD[row.collection];
    if (since && f && row.data[f] && String(row.data[f]).slice(0, 10) < since) continue;
    if (all[row.collection]) all[row.collection].push(row);
  }
  const versions = {};
  const out = Object.fromEntries(COLLECTIONS.map(c => [c, []])); out.config = {};
  const add = (col, row, data) => { out[col].push(data); versions[`${col}:${row.id}`] = row.version; };
  for (const row of all.config) { out.config[row.id] = row.data; versions[`config:${row.id}`] = row.version; }
  const meta = { since, locks: [] };

  if (['pimpinan', 'akademik', 'keuangan'].includes(me.role)) {
    const creds = can(me, 'pins') ? new Map((await query('SELECT siswa_id, pin_siswa_hash IS NOT NULL AS s, pin_ortu_hash IS NOT NULL AS o FROM hdjunior.student_credentials')).rows.map(x => [x.siswa_id, x])) : null;
    const users = can(me, 'accounts') ? new Map((await query('SELECT tutor_id, email, active, password_hash IS NOT NULL AS ready FROM hdjunior.users WHERE tutor_id IS NOT NULL')).rows.map(x => [x.tutor_id, x])) : null;
    for (const col of COLLECTIONS) {
      if (col === 'expenses' && !can(me, 'finance')) continue;
      for (const row of all[col]) {
        let d = row.data;
        if (col === 'siswa' && creds) { const c = creds.get(row.id); d = { ...d, _pin: { siswa: !!c?.s, ortu: !!c?.o } }; }
        if (col === 'tutor' && users) { const u = users.get(row.id); d = { ...d, _akun: u ? { email: u.email, aktif: u.active, siap: u.ready } : null }; }
        if (col === 'payments' && !can(me, 'finance') && d.type === 'Pemasukan Lainnya') continue;
        add(col, row, d);
      }
    }
    if (can(me, 'billing')) meta.locks = await getLocks();
    return { data: out, versions, meta };
  }

  if (me.role === 'tutor') {
    const myKelas = new Set(all.kelas.filter(k => k.data.tutorId === me.tutorId).map(k => k.id));
    const myTugas = new Set(all.tugas.filter(t => myKelas.has(t.data.kelasId)).map(t => t.id));
    for (const row of all.tutor) add('tutor', row, row.id === me.tutorId ? strip(row.data, ['pin']) : pick(row.data, TUTOR_PUBLIC));
    for (const row of all.kelas) add('kelas', row, row.data);
    for (const row of all.siswa) if (myKelas.has(row.data.kelasId)) add('siswa', row, pick(row.data, SISWA_PUBLIC));
    for (const col of ['presensi', 'nilai', 'tugas', 'materi']) for (const row of all[col]) if (myKelas.has(row.data.kelasId)) add(col, row, row.data);
    for (const row of all.pengumpulan) if (myTugas.has(row.data.tugasId)) add('pengumpulan', row, row.data);
    for (const row of all.pengumuman) if (['Semua', 'Tutor'].includes(row.data.target)) add('pengumuman', row, row.data);
    for (const row of all.expenses) if (row.data.category === 'Teaching Fee' && row.data.recipientId === me.tutorId && !row.data.void) add('expenses', row, row.data);
    out.config = pick(out.config, ['settings', 'levels', 'jenisKelas', 'finSettings']);
    return { data: out, versions, meta };
  }

  // siswa / ortu: hanya data anak yang bersangkutan.
  const sid = me.siswaId;
  const self = all.siswa.find(s => s.id === sid);
  if (self) add('siswa', self, strip(self.data, ['pinSiswa', 'pinOrtu']));
  const kelasId = self?.data.kelasId;
  for (const row of all.kelas) add('kelas', row, row.data);
  for (const row of all.tutor) add('tutor', row, pick(row.data, TUTOR_PUBLIC));
  for (const row of all.presensi) if (row.data.records && sid in row.data.records) add('presensi', row, { ...row.data, records: { [sid]: row.data.records[sid] } });
  for (const row of all.nilai) if (row.data.siswaId === sid) add('nilai', row, row.data);
  for (const col of ['tugas', 'materi']) for (const row of all[col]) if (row.data.kelasId === kelasId) add(col, row, row.data);
  for (const row of all.pengumpulan) if (row.data.siswaId === sid) add('pengumpulan', row, row.data);
  const target = me.role === 'ortu' ? 'Orang Tua' : 'Siswa';
  for (const row of all.pengumuman) if (['Semua', target].includes(row.data.target)) add('pengumuman', row, row.data);
  if (me.role === 'ortu') {
    for (const row of all.payments) if (row.data.studentId === sid && !row.data.void) add('payments', row, row.data);
    for (const row of all.konfirmasi) if (row.data.siswaId === sid) add('konfirmasi', row, row.data);
  }
  out.config = pick(out.config, ['settings', 'levels', 'finSettings', 'privacy']);
  return { data: out, versions, meta };
}

// ---------- Validasi ringan per koleksi ----------
const isStr = (v, max = 2000) => v === undefined || v === null || (typeof v === 'string' && v.length <= max);
const isNum = v => v === undefined || v === null || v === '' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v));
const isMonth = v => v === undefined || v === null || v === '' || /^\d{4}-\d{2}$/.test(v);
const isDate = v => v === undefined || v === null || v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v);
function validate(col, id, d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return 'Data harus berupa objek.';
  if (Buffer.byteLength(JSON.stringify(d)) > MAX_RECORD_BYTES) return 'Data terlalu besar.';
  if (col === 'config') {
    if (!CONFIG_IDS.includes(id)) return 'Konfigurasi tidak dikenal.';
    if (['levels', 'jenisKelas'].includes(id) && (!Array.isArray(d.list) || d.list.some(x => !isStr(x, 120)))) return 'Daftar tidak valid.';
    if (id === 'finSettings' && d.founderHistory !== undefined) {
      if (!Array.isArray(d.founderHistory)) return 'Riwayat founder tidak valid.';
      for (const h of d.founderHistory) {
        if (!/^\d{4}-\d{2}$/.test(h?.from || '') || !Array.isArray(h.founders) || !h.founders.length) return 'Riwayat founder tidak valid.';
        const sp = h.founders.reduce((a, f) => a + Number(f.profitPct || 0), 0), sm = h.founders.reduce((a, f) => a + Number(f.mgmtPct || 0), 0);
        if (Math.abs(sp - 100) > 0.01 || Math.abs(sm - 100) > 0.01) return `Total porsi founder (${h.from}) harus 100%.`;
      }
    }
    if (id === 'notif' && (d.jatuhTempo !== undefined && !(d.jatuhTempo >= 1 && d.jatuhTempo <= 28))) return 'Tanggal jatuh tempo harus 1–28.';
    return '';
  }
  if (d.id !== undefined && d.id !== id) return 'ID record tidak cocok.';
  switch (col) {
    case 'siswa': if (!isStr(d.nama, 200) || !d.nama) return 'Nama siswa wajib.'; if (!isStr(d.nis, 40)) return 'NIS tidak valid.'; if (!isNum(d.spp)) return 'SPP tidak valid.'; if (!isMonth(d.mulaiSpp) || !isMonth(d.berhentiSpp)) return 'Bulan SPP tidak valid.'; if (d.emailOrtu && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.emailOrtu)) return 'Email orang tua tidak valid.'; if (d.diskon !== undefined && !(isNum(d.diskon) && Number(d.diskon) >= 0 && Number(d.diskon) <= Number(d.spp || 0))) return 'Diskon SPP harus antara 0 dan nominal SPP.'; if (d.tglLahir && !isDate(d.tglLahir)) return 'Tanggal lahir tidak valid.'; if (d.jk && !['L', 'P'].includes(d.jk)) return 'Jenis kelamin tidak valid.'; break;
    case 'tutor': if (!isStr(d.nama, 200) || !d.nama) return 'Nama tutor wajib.'; if (!isNum(d.feeSiswa)) return 'Fee tidak valid.'; break;
    case 'kelas': if (!isStr(d.nama, 200) || !d.nama) return 'Nama kelas wajib.'; if (d.hari && !Array.isArray(d.hari)) return 'Hari tidak valid.'; if ((d.jamMulai && !/^\d{2}:\d{2}$/.test(d.jamMulai)) || (d.jamSelesai && !/^\d{2}:\d{2}$/.test(d.jamSelesai))) return 'Jam kelas tidak valid.'; if (d.jamMulai && d.jamSelesai && d.jamSelesai <= d.jamMulai) return 'Jam selesai harus setelah jam mulai.'; break;
    case 'presensi': if (!d.kelasId || !isDate(d.tanggal)) return 'Presensi tidak valid.'; if (d.records && (typeof d.records !== 'object' || Object.values(d.records).some(v => !['H', 'I', 'S', 'A'].includes(v)))) return 'Status presensi tidak valid.'; break;
    case 'nilai': if (!d.siswaId || !d.kelasId) return 'Nilai tidak valid.'; for (const k of ['speaking', 'listening', 'reading', 'writing', 'grammar', 'vocab']) if (!(typeof d[k] === 'number' && d[k] >= 0 && d[k] <= 100)) return 'Nilai harus 0–100.'; break;
    case 'payments': if (!['SPP', 'Pendaftaran', 'Modul', 'Pemasukan Lainnya'].includes(d.type)) return 'Jenis pemasukan tidak valid.'; if (!(Number(d.amount) > 0)) return 'Nominal harus lebih dari 0.'; if (!isDate(d.date) || !d.date) return 'Tanggal tidak valid.'; if (d.type === 'SPP' && !/^\d{4}-\d{2}$/.test(d.month || '')) return 'Bulan SPP tidak valid.'; if (d.void && (typeof d.void.reason !== 'string' || d.void.reason.length < 3)) return 'Alasan pembatalan wajib.'; break;
    case 'expenses': if (!(Number(d.amount) > 0)) return 'Nominal harus lebih dari 0.'; if (!isDate(d.date) || !d.date) return 'Tanggal tidak valid.'; if (!isMonth(d.period)) return 'Periode tidak valid.'; if (!isStr(d.category, 100)) return 'Kategori tidak valid.'; if (d.void && (typeof d.void.reason !== 'string' || d.void.reason.length < 3)) return 'Alasan pembatalan wajib.'; break;
    case 'konfirmasi': if (!d.siswaId || !/^\d{4}-\d{2}$/.test(d.bulan || '') || !(Number(d.jumlah) > 0) || !isDate(d.tanggal)) return 'Konfirmasi pembayaran tidak lengkap.'; if (!['menunggu', 'disetujui', 'ditolak'].includes(d.status)) return 'Status konfirmasi tidak valid.'; break;
    case 'pengumpulan': if (!d.tugasId || !d.siswaId) return 'Pengumpulan tugas tidak valid.'; if (!isStr(d.jawaban, 5000)) return 'Jawaban terlalu panjang.'; if (d.nilai !== undefined && d.nilai !== null && !(typeof d.nilai === 'number' && d.nilai >= 0 && d.nilai <= 100)) return 'Nilai tugas harus 0–100.'; break;
    default: break;
  }
  return '';
}

// Hapus field rahasia/turunan sebelum disimpan. PIN dari backup lama di-hash ke tabel kredensial.
async function sanitize(col, id, d, client) {
  const clean = {};
  for (const [k, v] of Object.entries(d)) if (!k.startsWith('_')) clean[k] = v;
  if (col === 'siswa') {
    const pins = { s: clean.pinSiswa, o: clean.pinOrtu };
    delete clean.pinSiswa; delete clean.pinOrtu;
    if ([pins.s, pins.o].some(p => typeof p === 'string' && /^\d{4,8}$/.test(p))) {
      const hs = /^\d{4,8}$/.test(pins.s || '') ? await hashSecret(pins.s) : null;
      const ho = /^\d{4,8}$/.test(pins.o || '') ? await hashSecret(pins.o) : null;
      await client.query(`INSERT INTO hdjunior.student_credentials(siswa_id,pin_siswa_hash,pin_ortu_hash) VALUES ($1,$2,$3)
        ON CONFLICT (siswa_id) DO UPDATE SET pin_siswa_hash=COALESCE(hdjunior.student_credentials.pin_siswa_hash,EXCLUDED.pin_siswa_hash),
        pin_ortu_hash=COALESCE(hdjunior.student_credentials.pin_ortu_hash,EXCLUDED.pin_ortu_hash), updated_at=now()`, [id, hs, ho]);
    }
  }
  if (col === 'tutor') delete clean.pin;
  if (col === 'config' && id === 'settings') delete clean.pins;
  return clean;
}

// Nomor WhatsApp ke format internasional Indonesia: 0812… / +62812… / 812… → 62812…
export function normWa(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d;
}
const waOk = v => !v || /^62\d{8,13}$/.test(v);

export class SyncError extends Error { constructor(status, code, message, extra = {}) { super(message); this.status = status; this.code = code; Object.assign(this, extra); } }
const forbid = msg => { throw new SyncError(403, 'FORBIDDEN', msg); };

// Bulan keuangan yang tersentuh sebuah transaksi (untuk tutup buku).
const monthsOf = (col, d) => !d ? [] : col === 'payments' ? [d.month, String(d.date || '').slice(0, 7)].filter(Boolean) : col === 'expenses' ? [d.period, String(d.date || '').slice(0, 7)].filter(Boolean) : [];
const FOUNDER_PAYOUT = ['Profit Sharing', 'Management Fee'];
// Belanja usaha (termasuk aset) dengan nominal ≥ ambang perlu persetujuan bersama pimpinan.
const BUSINESS_CATS = ['Operasional', 'Marketing & Promotion', 'Academic Development', 'Student Activities', 'System & Teacher Development', 'Aset & Investasi', 'Lainnya'];
const MONEY_KEYS = ['amount', 'type', 'studentId', 'month', 'date', 'period', 'category', 'recipientId'];

// Aturan tulis per peran. Melempar SyncError bila tidak boleh.
async function authorizeWrite(me, col, id, op, cur, next, ctx) {
  const role = me.role;
  if (col === 'config') {
    if (id === 'finSettings') return can(me, 'finSettings') || forbid('Hanya pimpinan yang boleh mengubah pengaturan keuangan.');
    if (id === 'notif' || id === 'privacy') return role === 'pimpinan' || forbid('Hanya pimpinan yang boleh mengubah pengaturan ini.');
    return can(me, 'academic') || forbid('Anda tidak boleh mengubah pengaturan lembaga.');
  }
  if (ACADEMIC.includes(col)) {
    if (can(me, 'academic')) return true;
    if (role === 'tutor' && ['presensi', 'nilai', 'tugas', 'materi'].includes(col)) {
      const kOld = cur?.kelasId, kNew = next?.kelasId;
      if ((cur && !ctx.myKelas.has(kOld)) || (op === 'put' && !ctx.myKelas.has(kNew))) forbid('Hanya data kelas yang Anda ampu yang boleh diubah.');
      if (col === 'nilai' && op === 'put') {
        const s = (await ctx.client.query(`SELECT data->>'kelasId' AS k FROM hdjunior.records WHERE collection='siswa' AND id=$1 AND deleted_at IS NULL`, [next.siswaId])).rows[0];
        if (!s || s.k !== kNew) forbid('Siswa bukan anggota kelas tersebut.');
      }
      return true;
    }
    forbid('Anda tidak boleh mengubah data akademik.');
  }
  if (col === 'payments' || col === 'expenses') {
    if (op === 'delete') throw new SyncError(400, 'NO_DELETE', 'Transaksi keuangan tidak boleh dihapus — gunakan "Batalkan" dengan alasan.');
    const full = can(me, 'finance');
    if (col === 'expenses' && !full) forbid('Hanya bagian keuangan yang boleh mencatat pengeluaran.');
    // Transaksi yang sudah dibatalkan bersifat final: tidak bisa dipulihkan atau diubah oleh siapa pun.
    if (cur?.void) {
      if (!next.void) throw new SyncError(400, 'VOID_FINAL', 'Transaksi yang sudah dibatalkan tidak bisa dipulihkan. Catat transaksi baru bila perlu.');
      if (JSON.stringify(strip(cur, ['approval'])) !== JSON.stringify(strip(next, ['approval']))) throw new SyncError(400, 'VOID_FINAL', 'Transaksi yang sudah dibatalkan tidak bisa diubah.');
    }
    if (col === 'payments' && !full) {
      if (!can(me, 'billing')) forbid('Anda tidak boleh mencatat pembayaran.');
      if (!['SPP', 'Pendaftaran', 'Modul'].includes(next.type)) forbid('Admin akademik hanya boleh mencatat SPP, pendaftaran, dan modul.');
      if (next.void && !cur?.void) forbid('Pembatalan transaksi hanya oleh bagian keuangan / pimpinan.');
      if (cur && MONEY_KEYS.some(k => JSON.stringify(cur[k]) !== JSON.stringify(next[k]))) forbid('Koreksi nominal/tanggal/siswa transaksi hanya oleh bagian keuangan / pimpinan.');
    }
    if (cur && cur.receiptNo && next.receiptNo !== cur.receiptNo) next.receiptNo = cur.receiptNo;
    for (const m of new Set([...monthsOf(col, cur), ...monthsOf(col, next)])) {
      if (ctx.locks.has(m)) throw new SyncError(423, 'LOCKED', `Buku bulan ${m} sudah ditutup. Minta pimpinan membuka kembali bila perlu koreksi.`);
    }
    return true;
  }
  if (col === 'konfirmasi') {
    if (role === 'ortu') {
      if (next.siswaId !== me.siswaId || cur || next.status !== 'menunggu') forbid('Konfirmasi hanya bisa dikirim sekali untuk anak sendiri.');
      return true;
    }
    if (can(me, 'confirmPay')) return true;
    forbid('Anda tidak boleh memproses konfirmasi pembayaran.');
  }
  if (col === 'pengumpulan') {
    if (role === 'siswa') {
      if (op !== 'put' || next.siswaId !== me.siswaId || (cur && cur.siswaId !== me.siswaId)) forbid('Hanya tugas milik Anda.');
      if (cur && cur.nilai !== undefined && cur.nilai !== null) forbid('Tugas sudah dinilai, tidak bisa diubah.');
      if (next.nilai !== undefined && next.nilai !== null) forbid('Siswa tidak boleh memberi nilai.');
      const t = (await ctx.client.query(`SELECT data FROM hdjunior.records WHERE collection='tugas' AND id=$1 AND deleted_at IS NULL`, [next.tugasId])).rows[0];
      const s = (await ctx.client.query(`SELECT data->>'kelasId' AS k FROM hdjunior.records WHERE collection='siswa' AND id=$1`, [me.siswaId])).rows[0];
      if (!t || t.data.kelasId !== s?.k) forbid('Tugas bukan untuk kelas Anda.');
      return true;
    }
    if (can(me, 'academic')) return true;
    if (role === 'tutor') {
      const t = (await ctx.client.query(`SELECT data->>'kelasId' AS k FROM hdjunior.records WHERE collection='tugas' AND id=$1`, [(next || cur).tugasId])).rows[0];
      if (!t || !ctx.myKelas.has(t.k)) forbid('Hanya tugas kelas Anda.');
      if (op === 'delete') forbid('Tutor tidak boleh menghapus pengumpulan siswa.');
      if (['jawaban', 'fileId', 'link', 'siswaId', 'tugasId'].some(k => JSON.stringify(next[k]) !== JSON.stringify(cur?.[k]))) forbid('Tutor hanya boleh mengisi nilai & komentar.');
      return true;
    }
  }
  forbid('Akun ini tidak boleh mengubah data.');
}

// Terapkan sekumpulan perubahan dalam satu transaksi (semua berhasil atau semua batal).
export async function applyChanges(me, changes, ip) {
  if (!Array.isArray(changes) || !changes.length) return { versions: {} };
  if (changes.length > 2000) throw new SyncError(413, 'TOO_MANY', 'Terlalu banyak perubahan sekaligus.');
  const events = [];
  const result = await tx(async client => {
    const ctx = { client, myKelas: new Set(), locks: new Set((await client.query('SELECT month FROM hdjunior.period_locks')).rows.map(r => r.month)) };
    if (me.role === 'tutor') ctx.myKelas = new Set((await client.query(`SELECT id FROM hdjunior.records WHERE collection='kelas' AND deleted_at IS NULL AND data->>'tutorId'=$1`, [me.tutorId])).rows.map(r => r.id));
    const pimpinanCount = (await client.query(`SELECT count(*)::int AS n FROM hdjunior.users WHERE role='pimpinan' AND active AND id<>$1`, [me.id || ''])).rows[0].n;
    const versions = {}; const auditRows = []; const patched = {};
    for (const ch of changes) {
      const col = ch?.collection, id = String(ch?.id || ''), op = ch?.op;
      if (!ALL.includes(col) || !id || id.length > 80 || !['put', 'delete'].includes(op)) throw new SyncError(400, 'BAD_CHANGE', 'Perubahan tidak valid.');
      const row = (await client.query('SELECT data, version, deleted_at FROM hdjunior.records WHERE collection=$1 AND id=$2 FOR UPDATE', [col, id])).rows[0];
      const live = row && !row.deleted_at;
      const cur = live ? row.data : null;
      // Versi dasar harus sama dengan versi di server (record baru / terhapus = 0).
      if (Number(ch.baseVersion || 0) !== (live ? row.version : 0)) {
        throw new SyncError(409, 'CONFLICT', 'Data sudah diubah pengguna lain. Halaman dimuat ulang dengan data terbaru.', { key: `${col}:${id}` });
      }
      if (op === 'delete') {
        if (!live) { versions[`${col}:${id}`] = row ? row.version : 0; continue; }
        if (col === 'config') throw new SyncError(400, 'BAD_CHANGE', 'Konfigurasi tidak boleh dihapus.');
        await authorizeWrite(me, col, id, op, cur, null, ctx);
        await checkInUse(client, col, id, cur);
        const r = await client.query('UPDATE hdjunior.records SET deleted_at=now(), version=version+1, updated_at=now(), updated_by=$3 WHERE collection=$1 AND id=$2 RETURNING version', [col, id, me.label]);
        versions[`${col}:${id}`] = r.rows[0].version;
        if (col === 'siswa') await client.query('DELETE FROM hdjunior.student_credentials WHERE siswa_id=$1', [id]);
        auditRows.push({ action: 'delete', collection: col, recordId: id, detail: summarize(col, cur) });
        continue;
      }
      const problem = validate(col, id, ch.data);
      if (problem) throw new SyncError(400, 'INVALID', `${col} ${id}: ${problem}`);
      await authorizeWrite(me, col, id, op, cur, ch.data, ctx);
      const data = await sanitize(col, id, ch.data, client);
      const before = JSON.stringify(ch.data);
      await enrich(client, col, id, cur, data);
      if (JSON.stringify(data) !== before) patched[`${col}:${id}`] = data;
      // Persetujuan pembayaran founder (maker–checker) dikendalikan server, bukan browser.
      if (col === 'expenses') {
        delete data.approval;
        let threshold = 500000;
        if (BUSINESS_CATS.includes(data.category)) {
          const fs = (await client.query(`SELECT data FROM hdjunior.records WHERE collection='config' AND id='finSettings'`)).rows[0]?.data || {};
          if (fs.approvalThreshold !== undefined && Number.isFinite(Number(fs.approvalThreshold))) threshold = Number(fs.approvalThreshold);
        }
        const needsMutual = FOUNDER_PAYOUT.includes(data.category) || (BUSINESS_CATS.includes(data.category) && threshold > 0 && Number(data.amount) >= threshold);
        if (needsMutual) {
          const same = cur && cur.approval && ['category', 'amount', 'recipientId', 'period', 'void', 'date'].every(k => JSON.stringify(cur[k]) === JSON.stringify(data[k]));
          if (same) data.approval = cur.approval;
          else data.approval = pimpinanCount > 0
            ? { status: 'pending', requestedBy: me.id, requestedByLabel: me.label, requestedAt: new Date().toISOString() }
            : { status: 'approved', by: me.label, at: new Date().toISOString(), note: 'Disetujui otomatis (hanya satu pimpinan aktif)' };
        }
      }
      if (!live && col === 'siswa') events.push({ type: 'siswa.baru', data, by: me.label });
      if (!live && col === 'payments' && !data.void) events.push({ type: 'pembayaran.baru', data, by: me.label });
      if (col === 'presensi' && cur === null) events.push({ type: 'presensi', data });
      if (col === 'presensi' && cur) events.push({ type: 'presensi', data, prev: cur });
      const r = await client.query(`INSERT INTO hdjunior.records(collection,id,data,updated_by) VALUES ($1,$2,$3,$4)
        ON CONFLICT (collection,id) DO UPDATE SET data=EXCLUDED.data, version=hdjunior.records.version+1, updated_at=now(), updated_by=EXCLUDED.updated_by, deleted_at=NULL
        RETURNING version`, [col, id, data, me.label]);
      versions[`${col}:${id}`] = r.rows[0].version;
      const action = !live ? 'create' : (data.void && !cur.void) ? 'void' : 'update';
      auditRows.push({ action, collection: col, recordId: id, detail: { ...summarize(col, data), ...(action === 'void' ? { alasan: data.void.reason } : {}), ...(action === 'update' ? { diubah: diff(cur, data) } : {}) } });
    }
    for (const a of auditRows) await audit(me, a.action, { collection: a.collection, recordId: a.recordId, detail: a.detail, ip, client });
    // Expense dengan status persetujuan dari server juga dikirim balik agar tampilan langsung sesuai.
    for (const ch of changes) if (ch?.collection === 'expenses' && ch.op === 'put') {
      const r = (await client.query(`SELECT data FROM hdjunior.records WHERE collection='expenses' AND id=$1`, [String(ch.id)])).rows[0];
      if (r && JSON.stringify(r.data) !== JSON.stringify(ch.data)) patched[`expenses:${ch.id}`] = r.data;
    }
    return { versions, patched };
  });
  result.events = events;
  return result;
}

// Nilai yang berubah (untuk audit "siapa mengubah apa"). Field pribadi/teks panjang disamarkan.
function diff(a, b) {
  const out = {};
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    if (['approval', 'persetujuan'].includes(k)) continue;
    const x = a?.[k], y = b?.[k];
    if (JSON.stringify(x) === JSON.stringify(y)) continue;
    const show = v => v === undefined || v === null ? '' : typeof v === 'object' ? '(diubah)' : String(v).slice(0, 80);
    out[k] = ['hp', 'emailOrtu', 'alamat', 'records', 'jawaban'].includes(k) ? ['(lama)', '(baru)'] : [show(x), show(y)];
  }
  return out;
}

async function nextCounter(client, name, start) {
  const r = await client.query(`INSERT INTO hdjunior.counters(name, value) VALUES ($1, $2)
    ON CONFLICT (name) DO UPDATE SET value = GREATEST(hdjunior.counters.value, $2 - 1) + 1 RETURNING value`, [name, start]);
  return Number(r.rows[0].value);
}

// Lengkapi data di server: nomor WA, NIS otomatis & unik, nomor kuitansi urut, cek relasi.
async function enrich(client, col, id, cur, d) {
  for (const k of ['hp', 'telepon']) if (k in d && d[k]) {
    d[k] = normWa(d[k]);
    if (!waOk(d[k])) throw new SyncError(400, 'INVALID', `Nomor WhatsApp "${d[k]}" tidak valid. Contoh: 081234567890.`);
  }
  const exists = async (c, rid) => !rid || (await client.query('SELECT 1 FROM hdjunior.records WHERE collection=$1 AND id=$2 AND deleted_at IS NULL', [c, rid])).rowCount > 0;
  if (col === 'siswa') {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('hdjunior:nis'))");
    if (!d.nis) {
      const max = (await client.query(`SELECT coalesce(max((substring(upper(data->>'nis') from '^HDJ-(\\d+)$'))::int), 2600) AS m FROM hdjunior.records WHERE collection='siswa'`)).rows[0].m;
      d.nis = 'HDJ-' + await nextCounter(client, 'nis', Number(max) + 1);
    }
    d.nis = String(d.nis).trim().toUpperCase();
    const dup = (await client.query(`SELECT data->>'nama' AS nama FROM hdjunior.records WHERE collection='siswa' AND deleted_at IS NULL AND id<>$1 AND upper(data->>'nis')=$2`, [id, d.nis])).rows[0];
    if (dup) throw new SyncError(409, 'NIS_TAKEN', `NIS ${d.nis} sudah dipakai ${dup.nama}. Kosongkan kolom NIS agar dibuat otomatis.`);
    if (d.kelasId && !(await exists('kelas', d.kelasId))) throw new SyncError(400, 'INVALID', 'Kelas yang dipilih sudah tidak ada.');
  }
  if (col === 'kelas' && d.tutorId && !(await exists('tutor', d.tutorId))) throw new SyncError(400, 'INVALID', 'Tutor yang dipilih sudah tidak ada.');
  if (['presensi', 'nilai', 'tugas', 'materi'].includes(col) && d.kelasId && !(await exists('kelas', d.kelasId))) throw new SyncError(400, 'INVALID', 'Kelas tidak ditemukan.');
  if (col === 'nilai' && !(await exists('siswa', d.siswaId))) throw new SyncError(400, 'INVALID', 'Siswa tidak ditemukan.');
  if (col === 'payments') {
    if (d.studentId && !cur?.studentId && !(await exists('siswa', d.studentId))) throw new SyncError(400, 'INVALID', 'Siswa tidak ditemukan.');
    if (cur?.receiptNo) d.receiptNo = cur.receiptNo;
    else if (!d.receiptNo) { const y = String(d.date || '').slice(0, 4) || String(new Date().getFullYear()); d.receiptNo = `KW-${y}-${String(await nextCounter(client, 'kw:' + y, 1)).padStart(4, '0')}`; }
  }
}

// Cegah penghapusan data yang masih dipakai (laporan & relasi tetap utuh).
async function checkInUse(client, col, id, cur) {
  const count = async (sql, args) => Number((await client.query(sql, args)).rows[0].n);
  let msg = '';
  if (col === 'tutor' && await count(`SELECT count(*) AS n FROM hdjunior.records WHERE collection='kelas' AND deleted_at IS NULL AND data->>'tutorId'=$1`, [id])) msg = 'Tutor masih mengampu kelas. Pindahkan kelasnya ke tutor lain atau ubah status tutor menjadi Nonaktif.';
  if (col === 'tutor' && !msg && await count(`SELECT count(*) AS n FROM hdjunior.records WHERE collection='expenses' AND deleted_at IS NULL AND data->>'recipientId'=$1`, [id])) msg = 'Tutor sudah punya riwayat pembayaran fee. Ubah status menjadi Nonaktif saja.';
  if (col === 'kelas' && await count(`SELECT count(*) AS n FROM hdjunior.records WHERE collection='siswa' AND deleted_at IS NULL AND data->>'kelasId'=$1`, [id])) msg = 'Kelas masih punya siswa. Pindahkan siswanya terlebih dahulu.';
  if (col === 'siswa' && await count(`SELECT count(*) AS n FROM hdjunior.records WHERE collection='payments' AND deleted_at IS NULL AND data->>'studentId'=$1 AND NOT (data ? 'void')`, [id])) msg = 'Siswa sudah punya riwayat pembayaran. Ubah status menjadi Berhenti/Lulus (atau anonimkan di menu Privasi Data).';
  if (msg) throw new SyncError(409, 'IN_USE', msg);
}

// Ringkasan aman untuk jejak audit (tanpa data pribadi berlebihan).
function summarize(col, d) {
  if (!d) return null;
  if (col === 'payments') return { type: d.type, amount: d.amount, month: d.month, studentId: d.studentId, receiptNo: d.receiptNo };
  if (col === 'expenses') return { category: d.category, amount: d.amount, period: d.period, approval: d.approval?.status };
  if (col === 'siswa') return { nama: d.nama, status: d.status };
  if (col === 'tutor' || col === 'kelas') return { nama: d.nama };
  if (col === 'nilai') return { siswaId: d.siswaId, periode: d.periode };
  if (col === 'konfirmasi') return { siswaId: d.siswaId, bulan: d.bulan, jumlah: d.jumlah, status: d.status };
  return null;
}

// ---------- Persetujuan & tutup buku ----------
export async function decideApproval(me, id, approve, note, ip) {
  return tx(async client => {
    const row = (await client.query(`SELECT data, version FROM hdjunior.records WHERE collection='expenses' AND id=$1 AND deleted_at IS NULL FOR UPDATE`, [id])).rows[0];
    if (!row || row.data.approval?.status !== 'pending') throw new SyncError(400, 'NOT_PENDING', 'Tidak ada permintaan persetujuan untuk transaksi ini.');
    if (row.data.approval.requestedBy === me.id) throw new SyncError(403, 'SELF_APPROVAL', 'Persetujuan harus oleh pimpinan lain (bukan yang mencatat).');
    const locks = new Set((await client.query('SELECT month FROM hdjunior.period_locks')).rows.map(r => r.month));
    if (monthsOf('expenses', row.data).some(m => locks.has(m))) throw new SyncError(423, 'LOCKED', 'Buku bulan tersebut sudah ditutup.');
    const data = { ...row.data, approval: { ...row.data.approval, status: approve ? 'approved' : 'rejected', by: me.label, at: new Date().toISOString(), note: String(note || '').slice(0, 300) } };
    const r = await client.query(`UPDATE hdjunior.records SET data=$2, version=version+1, updated_at=now(), updated_by=$3 WHERE collection='expenses' AND id=$1 RETURNING version`, [id, data, me.label]);
    await audit(me, approve ? 'approve' : 'reject', { collection: 'expenses', recordId: id, detail: { amount: data.amount, category: data.category, note: data.approval.note }, ip, client });
    return { version: r.rows[0].version, approval: data.approval };
  });
}

export async function closePeriod(me, month, note, ip) {
  if (!/^\d{4}-\d{2}$/.test(month || '')) throw new SyncError(400, 'INVALID', 'Bulan tidak valid.');
  const nowWib = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
  if (month >= nowWib) throw new SyncError(400, 'TOO_EARLY', 'Buku hanya bisa ditutup untuk bulan yang sudah berakhir.');
  const pending = (await query(`SELECT count(*)::int AS n FROM hdjunior.records WHERE collection='expenses' AND deleted_at IS NULL AND data->'approval'->>'status'='pending' AND (data->>'period'=$1 OR left(data->>'date',7)=$1)`, [month])).rows[0].n;
  if (pending) throw new SyncError(400, 'PENDING', `Masih ada ${pending} pembayaran menunggu persetujuan di bulan ${month}.`);
  await query('INSERT INTO hdjunior.period_locks(month, locked_by, note) VALUES ($1,$2,$3) ON CONFLICT (month) DO NOTHING', [month, me.label, String(note || '').slice(0, 300)]);
  await audit(me, 'close_books', { detail: { month, note }, ip });
}
export async function reopenPeriod(me, month, reason, ip) {
  if (String(reason || '').trim().length < 5) throw new SyncError(400, 'INVALID', 'Tulis alasan membuka kembali buku (min. 5 karakter).');
  const r = await query('DELETE FROM hdjunior.period_locks WHERE month=$1', [month]);
  if (!r.rowCount) throw new SyncError(404, 'NOT_LOCKED', 'Bulan tersebut belum ditutup.');
  await audit(me, 'reopen_books', { detail: { month, alasan: reason }, ip });
}
