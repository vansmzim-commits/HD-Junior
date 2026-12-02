// Notifikasi otomatis: pengingat SPP (H-n / H+n jatuh tempo), siswa alpa, ringkasan mingguan,
// peringatan backup. Pesan masuk antrian (tabel notifications) lalu dikirim lewat WhatsApp API
// (Fonnte / Wablas-kompatibel) dan/atau email. dedupe_key mencegah pesan ganda.
import { query } from './db.js';
import { config, emailEnabled } from './config.js';
import { sendMail, brandedEmail } from './mailer.js';
import { loadFinance, monthlySummary, wibToday } from './finance.js';
import { rolesWith } from './perms.js';

export const waEnabled = () => !!(config.wa.provider && config.wa.token);
const rupiah = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const monthLabel = m => new Date(m + '-01T00:00:00Z').toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const normPhone = hp => { let d = String(hp || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); return d.length >= 9 ? d : ''; };

export async function sendWa(target, message) {
  if (!waEnabled()) throw Object.assign(new Error('WhatsApp API belum dikonfigurasi (WA_PROVIDER & WA_TOKEN).'), { code: 'WA_DISABLED' });
  const phone = normPhone(target); if (!phone) throw new Error('Nomor WhatsApp tidak valid.');
  // Fonnte & banyak penyedia lokal memakai pola yang sama: POST /send {target, message}, header Authorization: <token>.
  const res = await fetch(`${config.wa.baseUrl.replace(/\/$/, '')}/send`, {
    method: 'POST', headers: { Authorization: config.wa.token, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ target: phone, message, countryCode: '62' }), signal: AbortSignal.timeout(20000)
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.status === false) throw new Error(body.reason || body.message || `WA API galat ${res.status}`);
  return body;
}

export async function enqueue({ kind, channel, target, subject = null, body, siswaId = null, dedupeKey = null }) {
  if (!target) return false;
  if (channel === 'wa' && !waEnabled()) return false;
  if (channel === 'email' && !emailEnabled()) return false;
  const r = await query(`INSERT INTO hdjunior.notifications(dedupe_key,kind,channel,target,siswa_id,subject,body) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (dedupe_key) DO NOTHING`,
    [dedupeKey, kind, channel, target, siswaId, subject, body]);
  return r.rowCount > 0;
}

let processing = false;
export async function processQueue() {
  if (processing) return 0; processing = true; let n = 0;
  try {
    const rows = (await query(`SELECT * FROM hdjunior.notifications WHERE status='queued' AND attempts < 3 ORDER BY id LIMIT 30`)).rows;
    for (const x of rows) {
      try {
        if (x.channel === 'wa') await sendWa(x.target, x.body);
        else { const m = brandedEmail({ title: x.subject || 'Informasi HD Junior', intro: x.body }); await sendMail({ to: x.target, subject: x.subject || 'Informasi HD Junior', ...m }); }
        await query(`UPDATE hdjunior.notifications SET status='sent', sent_at=now(), attempts=attempts+1, error=NULL WHERE id=$1`, [x.id]); n++;
      } catch (e) {
        await query(`UPDATE hdjunior.notifications SET attempts=attempts+1, error=$2, status=CASE WHEN attempts+1>=3 THEN 'failed' ELSE 'queued' END WHERE id=$1`, [x.id, String(e.message).slice(0, 300)]);
      }
      await new Promise(r => setTimeout(r, 1200)); // jeda agar tidak dianggap spam oleh penyedia WA
    }
  } finally { processing = false; }
  return n;
}

async function notifConfig() {
  const r = (await query(`SELECT data FROM hdjunior.records WHERE collection='config' AND id='notif' AND deleted_at IS NULL`)).rows[0];
  return { enabled: false, jatuhTempo: 10, ingatSebelum: 3, ingatSesudah: 3, ringkasanMingguan: true, notifAlpa: true, kanal: ['wa', 'email'], ...(r?.data || {}) };
}
async function lembaga() {
  const r = (await query(`SELECT data FROM hdjunior.records WHERE collection='config' AND id='settings'`)).rows[0];
  return r?.data?.nama || 'HD Junior';
}

// Pengingat SPP otomatis untuk bulan berjalan.
export async function sppReminders(today = wibToday()) {
  const cfg = await notifConfig(); if (!cfg.enabled) return 0;
  const m = today.slice(0, 7), day = Number(today.slice(8, 10));
  const kinds = [];
  if (day === cfg.jatuhTempo - cfg.ingatSebelum) kinds.push('spp_sebelum');
  if (day === cfg.jatuhTempo + cfg.ingatSesudah) kinds.push('spp_lewat');
  if (!kinds.length) return 0;
  const { core, state, by } = await loadFinance(today);
  const siswa = Object.fromEntries((by.siswa || []).map(r => [r.id, r.data]));
  const nama = await lembaga(); let n = 0;
  for (const st of core.activeStudents(m)) {
    const s = core.statusForStudent(st, m); if (s.isPaid) continue;
    const d = siswa[st.id] || {}, sisa = Math.max(0, s.due - s.paid);
    for (const kind of kinds) {
      const msg = kind === 'spp_sebelum'
        ? `Assalamualaikum ${d.ortu || 'Bapak/Ibu'}, kami dari ${nama}. Mengingatkan SPP ananda ${d.nama} bulan ${monthLabel(m)} sebesar ${rupiah(sisa)} jatuh tempo tanggal ${cfg.jatuhTempo}. Abaikan pesan ini bila sudah membayar. Terima kasih 🙏`
        : `Assalamualaikum ${d.ortu || 'Bapak/Ibu'}, kami dari ${nama}. SPP ananda ${d.nama} bulan ${monthLabel(m)} sebesar ${rupiah(sisa)} belum kami terima (jatuh tempo tanggal ${cfg.jatuhTempo}). Mohon konfirmasi bila sudah membayar. Terima kasih 🙏`;
      if (cfg.kanal.includes('wa') && d.hp) n += await enqueue({ kind, channel: 'wa', target: d.hp, body: msg, siswaId: st.id, dedupeKey: `${kind}:${st.id}:${m}:wa` }) ? 1 : 0;
      if (cfg.kanal.includes('email') && d.emailOrtu) n += await enqueue({ kind, channel: 'email', target: d.emailOrtu, subject: `SPP ${d.nama} — ${monthLabel(m)}`, body: msg, siswaId: st.id, dedupeKey: `${kind}:${st.id}:${m}:email` }) ? 1 : 0;
    }
  }
  return n;
}

// Notifikasi ke orang tua saat anak tercatat Alpa (dipanggil setelah presensi disimpan).
export async function absenceNotices(events) {
  const cfg = await notifConfig(); if (!cfg.enabled || !cfg.notifAlpa) return 0;
  const nama = await lembaga(); let n = 0;
  for (const ev of events.filter(e => e.type === 'presensi')) {
    const alpa = Object.entries(ev.data.records || {}).filter(([sid, v]) => v === 'A' && ev.prev?.records?.[sid] !== 'A');
    if (!alpa.length) continue;
    const kelas = (await query(`SELECT data FROM hdjunior.records WHERE collection='kelas' AND id=$1`, [ev.data.kelasId])).rows[0]?.data;
    for (const [sid] of alpa) {
      const d = (await query(`SELECT data FROM hdjunior.records WHERE collection='siswa' AND id=$1 AND deleted_at IS NULL`, [sid])).rows[0]?.data; if (!d) continue;
      const tgl = new Date(ev.data.tanggal + 'T00:00:00Z').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
      const msg = `Assalamualaikum ${d.ortu || 'Bapak/Ibu'}, kami dari ${nama} menginformasikan ananda ${d.nama} tidak hadir (tanpa keterangan) di kelas ${kelas?.nama || ''} pada ${tgl}. Mohon kabari kami bila ananda berhalangan. Terima kasih 🙏`;
      const key = `alpa:${ev.data.kelasId}:${ev.data.tanggal}:${sid}`;
      if (cfg.kanal.includes('wa') && d.hp) n += await enqueue({ kind: 'alpa', channel: 'wa', target: d.hp, body: msg, siswaId: sid, dedupeKey: key + ':wa' }) ? 1 : 0;
      if (cfg.kanal.includes('email') && d.emailOrtu) n += await enqueue({ kind: 'alpa', channel: 'email', target: d.emailOrtu, subject: `Ketidakhadiran ${d.nama}`, body: msg, siswaId: sid, dedupeKey: key + ':email' }) ? 1 : 0;
    }
  }
  if (n) processQueue().catch(() => {});
  return n;
}

async function staffEmails(perm) {
  return (await query(`SELECT email FROM hdjunior.users WHERE active AND role = ANY($1)`, [rolesWith(perm)])).rows.map(r => r.email);
}

// Ringkasan mingguan (Senin) untuk pimpinan & keuangan: kas, tunggakan, profit.
export async function weeklySummary(today = wibToday()) {
  const cfg = await notifConfig(); if (!cfg.enabled || !cfg.ringkasanMingguan) return 0;
  const d = new Date(today + 'T00:00:00Z'); if (d.getUTCDay() !== 1) return 0;
  const m = today.slice(0, 7);
  const { core, state } = await loadFinance(today);
  const s = monthlySummary(core, state, m);
  const belum = s.perSiswa.filter(x => !x.lunas).map(x => `• ${x.nama} (${x.kelas || '-'}) — sisa ${rupiah(x.tagihan - x.dibayar)}`).slice(0, 30).join('\n');
  const body = `Ringkasan ${monthLabel(m)} per ${today}:\n\nSiswa ditagih: ${s.siswaDitagih}, belum lunas: ${s.siswaBelumLunas} (piutang ${rupiah(s.piutang)})\nSPP tertagih: ${rupiah(s.pendapatan.sppTertagih)} dari ${rupiah(s.pendapatan.sppTagihan)}\nSaldo kas: ${rupiah(s.kas.saldo)}\nProfit siap: ${rupiah(s.profit.siap)} (tertahan ${rupiah(s.profit.tertahan)})\nTeaching fee belum terdanai: ${rupiah(s.teachingFee.belumTerdanai)}\n\nBelum lunas:\n${belum || '— semua lunas —'}`;
  let n = 0;
  for (const to of await staffEmails('finance')) n += await enqueue({ kind: 'ringkasan', channel: 'email', target: to, subject: `Ringkasan mingguan HD Junior — ${today}`, body, dedupeKey: `ringkasan:${today}:${to}` }) ? 1 : 0;
  return n;
}

// Peringatan bila backup terakhir gagal / sudah lebih dari 36 jam.
export async function backupWatch(today = wibToday()) {
  const r = (await query(`SELECT value, updated_at FROM hdjunior.system_status WHERE key='backup'`)).rows[0];
  const stale = !r || Date.now() - new Date(r.updated_at).getTime() > 36 * 3600e3 || r.value?.ok === false;
  if (!stale) return 0;
  const body = r ? (r.value?.ok === false ? `Backup terakhir GAGAL (${new Date(r.updated_at).toLocaleString('id-ID')}): ${r.value?.info || ''}` : `Backup terakhir sudah lebih dari 36 jam (${new Date(r.updated_at).toLocaleString('id-ID')}).`) : 'Belum pernah ada backup yang tercatat. Pastikan jadwal backup (cron) aktif.';
  let n = 0;
  for (const to of await staffEmails('system')) n += await enqueue({ kind: 'backup', channel: 'email', target: to, subject: '⚠️ Backup HD Junior bermasalah', body: body + '\n\nPeriksa server: sudo bash scripts/backup.sh', dedupeKey: `backup:${today}:${to}` }) ? 1 : 0;
  return n;
}

let timer = null;
export function startScheduler() {
  if (timer || !config.scheduler) return;
  const tick = async () => {
    const hour = new Date(Date.now() + 7 * 3600e3).getUTCHours();
    try {
      if (hour >= 8 && hour <= 20) { await sppReminders(); await weeklySummary(); }
      if (hour === 9) await backupWatch();
      await processQueue();
    } catch (e) { console.error('[scheduler]', e.message); }
  };
  timer = setInterval(tick, 15 * 60 * 1000); timer.unref();
  setTimeout(tick, 20000).unref();
}
