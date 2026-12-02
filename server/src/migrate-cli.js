// Jalankan migrasi database lalu keluar. Dipakai service `migrate` di docker-compose
// dengan akun pemilik database (MIGRATION_DATABASE_URL), terpisah dari akun aplikasi.
import { migrate } from './db.js';

migrate()
  .then(applied => { console.log(applied.length ? `[migrate] dijalankan: ${applied.join(', ')}` : '[migrate] skema sudah terbaru'); process.exit(0); })
  .catch(e => { console.error('[migrate] GAGAL:', e.message); process.exit(1); });
