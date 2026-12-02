// Perintah administrasi dari terminal / skrip (dijalankan di container app):
//   node src/cli.js backup-status ok "hdjunior-20261113.sql.gz 2.1 MB"
//   node src/cli.js backup-status fail "pesan galat"
//   node src/cli.js notify-run            (jalankan pengingat & kirim antrian notifikasi sekarang)
//   node src/cli.js demo-data --ya-hapus-semua   (HAPUS semua data lembaga, isi data contoh HD Junior)
import { initDb, closeDb } from './db.js';
import { setStatus } from './system.js';
import { backupWatch, processQueue, sppReminders, weeklySummary } from './notify.js';
import { resetToDemo, DEMO_PIN } from './demo.js';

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
  } else {
    console.log('Perintah: backup-status ok|fail <info> | notify-run | demo-data --ya-hapus-semua'); process.exitCode = 1;
  }
  await closeDb();
}
main().catch(e => { console.error('[cli] gagal:', e.message); process.exit(1); });
