// Perintah administrasi dari terminal / skrip (dijalankan di container app):
//   node src/cli.js backup-status ok "hdjunior-20261113.sql.gz 2.1 MB"
//   node src/cli.js backup-status fail "pesan galat"
//   node src/cli.js notify-run            (jalankan pengingat & kirim antrian notifikasi sekarang)
//   node src/cli.js demo-data --ya-hapus-semua   (HAPUS semua data lembaga, isi data contoh HD Junior)
//   node src/cli.js buat-admin            (buat akun pimpinan pertama lewat terminal; pakai: docker compose exec app ...)
//   node src/cli.js kunci-api "Nama" lead [ringkasan tunggakan]   (buat kunci API integrasi n8n, ditampilkan sekali)
import { initDb, closeDb } from './db.js';
import { setStatus } from './system.js';
import { backupWatch, processQueue, sppReminders, weeklySummary } from './notify.js';
import { resetToDemo, DEMO_PIN } from './demo.js';
import { createFirstAdmin, needsSetup } from './auth.js';
import { createKey, SCOPES } from './integration.js';
import readline from 'node:readline';

// Tanya di terminal. Baris jawaban diantrikan (aman untuk ketikan maupun input yang dialirkan);
// jawaban rahasia tidak ditampilkan di layar.
let rl = null, muted = false;
const lines = [], waiting = [];
function ask(q, secret = false) {
  if (!rl) {
    rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
    rl._writeToOutput = t => { if (!muted) rl.output.write(t); };
    rl.on('line', l => { const w = waiting.shift(); if (w) w(l); else lines.push(l); });
    rl.on('close', () => { while (waiting.length) waiting.shift()(''); });
  }
  process.stdout.write(q);
  muted = secret;
  return new Promise(resolve => {
    const done = a => { if (muted) process.stdout.write('\n'); muted = false; resolve(String(a).trim()); };
    if (lines.length) done(lines.shift()); else waiting.push(done);
  });
}
const CLI_ACTOR = { kind: 'system', id: 'cli', label: 'cli' };

const [cmd, ...args] = process.argv.slice(2);
async function main() {
  await initDb();
  if (cmd === 'backup-status') {
    const ok = args[0] === 'ok';
    await setStatus('backup', { ok, info: (args.slice(1).join(' ') || '').slice(0, 300) });
    if (!ok) { await backupWatch(); await processQueue(); }
    console.log(`[cli] status backup dicatat: ${ok ? 'OK' : 'GAGAL'}`);
  } else if (cmd === 'notify-run') {
    const q = (await sppReminders()) + (await weeklySummary());
    console.log(`[cli] ${q} pesan diantrikan, ${await processQueue()} terkirim`);
  } else if (cmd === 'demo-data') {
    if (!args.includes('--ya-hapus-semua')) {
      console.log('PERINGATAN: perintah ini MENGHAPUS SEMUA data lembaga (siswa, kelas, presensi, nilai, pembayaran, dll.)');
      console.log('lalu mengisi data contoh. Akun pimpinan tetap ada. Unduh backup dulu bila perlu.');
      console.log('Jalankan ulang dengan: node src/cli.js demo-data --ya-hapus-semua');
      process.exitCode = 1;
    } else {
      const r = await resetToDemo({ actor: 'cli:demo-data' });
      console.log(`[cli] data dihapus & diisi data contoh: ${r.siswa} siswa, ${r.kelas} kelas, ${r.tutor} tutor, ${r.presensi} presensi, ${r.payments} pemasukan, ${r.expenses} pengeluaran.`);
      if (r.removedTutorAccounts) console.log(`[cli] ${r.removedTutorAccounts} akun tutor lama dihapus.`);
      console.log(`[cli] Login siswa: NIS HDJ-2601 s.d. HDJ-2612, PIN ${DEMO_PIN.siswa}. Login orang tua: NIS anak, PIN ${DEMO_PIN.ortu}.`);
    }
  } else if (cmd === 'buat-admin') {
    if (!(await needsSetup())) { console.log('[cli] Akun pimpinan sudah ada. Login di aplikasi, atau pakai "Lupa password".'); process.exitCode = 1; }
    else {
      const name = (await ask('Nama admin   : ')) || 'Pimpinan';
      const email = await ask('Email admin  : ');
      const pw = await ask('Password     : ', true);
      if (pw !== await ask('Ulangi       : ', true)) { console.log('[cli] Password tidak sama.'); process.exitCode = 1; }
      else {
        try { await createFirstAdmin({ email, name, password: pw }, 'cli'); console.log(`[cli] Akun pimpinan ${email.toLowerCase()} dibuat. Silakan login di aplikasi.`); }
        catch (e) { console.log('[cli] Gagal: ' + e.message); process.exitCode = 1; }
      }
    }
  } else if (cmd === 'kunci-api') {
    const scopes = args.slice(1).filter(a => a in SCOPES);
    if (!args[0] || !scopes.length) { console.log(`Pemakaian: node src/cli.js kunci-api "Nama kunci" ${Object.keys(SCOPES).join('|')} [...]`); process.exitCode = 1; }
    else {
      const k = await createKey(CLI_ACTOR, { name: args[0], scopes }, 'cli');
      console.log(`[cli] Kunci API "${k.name}" (${k.scopes.join(', ')}) dibuat. Simpan sekarang, tidak ditampilkan lagi:`);
      console.log(k.key);
    }
  } else {
    console.log('Perintah: backup-status ok|fail <info> | notify-run | demo-data --ya-hapus-semua | buat-admin | kunci-api "Nama" lead ...'); process.exitCode = 1;
  }
  if (rl) rl.close();
  await closeDb();
}
main().catch(e => { console.error('[cli] gagal:', e.message); process.exit(1); });
