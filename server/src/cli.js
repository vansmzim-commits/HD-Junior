// Perintah administrasi dari terminal / skrip (dijalankan di container app):
//   node src/cli.js backup-status ok "hdstar-20261113.sql.gz 2.1 MB"
//   node src/cli.js backup-status fail "pesan galat"
//   node src/cli.js notify-run            (jalankan pengingat & kirim antrian notifikasi sekarang)
import { initDb, closeDb } from './db.js';
import { setStatus } from './system.js';
import { backupWatch, processQueue, sppReminders, weeklySummary } from './notify.js';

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
  } else {
    console.log('Perintah: backup-status ok|fail <info> | notify-run'); process.exitCode = 1;
  }
  await closeDb();
}
main().catch(e => { console.error('[cli] gagal:', e.message); process.exit(1); });
