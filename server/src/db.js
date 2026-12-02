// Akses database. Memakai paket `pg` bila terpasang (produksi / Docker),
// atau driver bawaan src/pgwire.js (tanpa dependensi) bila tidak ada atau DB_DRIVER=builtin.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';

const here = path.dirname(fileURLToPath(import.meta.url));

async function loadPoolClass() {
  if (config.dbDriver !== 'builtin') {
    try {
      const pg = (await import('pg')).default;
      // Samakan tipe dengan driver bawaan: int8 & numeric tetap string, timestamp → Date.
      return { Pool: pg.Pool, name: 'pg' };
    } catch { /* jatuh ke driver bawaan */ }
  }
  const { Pool } = await import('./pgwire.js');
  return { Pool, name: 'builtin' };
}

let pool = null, driverName = '';
export async function initDb() {
  const { Pool, name } = await loadPoolClass();
  driverName = name;
  pool = new Pool({ connectionString: config.databaseUrl, max: config.dbPoolMax });
  if (pool.on) pool.on('error', e => console.error('[db] koneksi idle error:', e.message));
  await pool.query('SELECT 1');
  return { driver: name };
}
export const dbDriver = () => driverName;

export async function query(text, values = []) {
  return pool.query(text, values);
}

// Jalankan fn(client) di dalam transaksi; rollback otomatis bila gagal.
export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    client.release();
    return out;
  } catch (e) {
    try { await client.query('ROLLBACK'); client.release(); } catch { client.release(true); }
    throw e;
  }
}

export async function closeDb() { if (pool) await pool.end(); }

// ---------- Migrasi ----------
// Setiap file sql/NNN_*.sql dijalankan sekali, berurutan, dalam transaksi.
// Checksum disimpan; file yang sudah dijalankan tidak boleh diubah (server menolak start).
export async function migrate() {
  const { Pool } = await loadPoolClass();
  const mpool = new Pool({ connectionString: config.migrationDatabaseUrl || config.databaseUrl, max: 1 });
  const dir = path.join(here, '..', 'sql');
  const files = fs.readdirSync(dir).filter(f => /^\d{3}_.+\.sql$/.test(f)).sort();
  const client = await mpool.connect();
  const applied = [];
  try {
    await client.query('CREATE SCHEMA IF NOT EXISTS hdjunior');
    await client.query(`CREATE TABLE IF NOT EXISTS hdjunior.schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
    await client.query("SELECT pg_advisory_lock(hashtext('hdjunior_migrate'))");
    const done = new Map((await client.query('SELECT name, checksum FROM hdjunior.schema_migrations')).rows.map(r => [r.name, r.checksum]));
    for (const f of files) {
      const sql = fs.readFileSync(path.join(dir, f), 'utf8');
      const sum = crypto.createHash('sha256').update(sql).digest('hex');
      if (done.has(f)) {
        if (done.get(f) !== sum) throw new Error(`Migrasi ${f} sudah dijalankan tetapi isinya berubah. Buat file migrasi baru, jangan ubah yang lama.`);
        continue;
      }
      await client.query('BEGIN');
      try {
        for (const stmt of splitSql(sql)) await client.query(stmt);
        await client.query('INSERT INTO hdjunior.schema_migrations(name, checksum) VALUES ($1,$2)', [f, sum]);
        await client.query('COMMIT');
        applied.push(f);
      } catch (e) { await client.query('ROLLBACK'); throw new Error(`Migrasi ${f} gagal: ${e.message}`); }
    }
    await client.query("SELECT pg_advisory_unlock(hashtext('hdjunior_migrate'))");
  } finally { client.release(); await mpool.end(); }
  return applied;
}

// Pisah file SQL per pernyataan (memperhatikan blok $$ … $$, string, dan komentar).
export function splitSql(sql) {
  const out = []; let cur = '', i = 0, dollar = null, quote = false;
  while (i < sql.length) {
    const c = sql[i], two = sql.slice(i, i + 2);
    if (!dollar && !quote && two === '--') { const e = sql.indexOf('\n', i); i = e === -1 ? sql.length : e; continue; }
    if (!quote) {
      const m = sql.slice(i).match(/^\$[A-Za-z_]*\$/);
      if (m) { if (!dollar) dollar = m[0]; else if (dollar === m[0]) dollar = null; cur += m[0]; i += m[0].length; continue; }
    }
    if (!dollar && c === "'") quote = !quote;
    if (!dollar && !quote && c === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; i++; continue; }
    cur += c; i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
