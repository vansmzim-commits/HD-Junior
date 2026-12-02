// Unggahan file (bukti transfer orang tua, jawaban tugas siswa).
// File disimpan di UPLOAD_DIR dengan nama acak (tanpa ekstensi), izin 0600; jenis file
// diverifikasi dari isinya (magic bytes), bukan dari nama. Akses selalu lewat server + cek hak.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from './config.js';
import { query } from './db.js';
import { newId } from './security.js';
import { can } from './perms.js';
import { audit } from './audit.js';

const MAX = 3 * 1024 * 1024;
const TYPES = {
  'image/jpeg': b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
  'application/pdf': b => b.subarray(0, 5).toString() === '%PDF-'
};
export class FileError extends Error { constructor(status, message) { super(message); this.status = status; this.code = 'FILE'; } }

export async function saveUpload(me, { purpose, name, mime, dataBase64 }, ip) {
  if (!['bukti_bayar', 'tugas'].includes(purpose)) throw new FileError(400, 'Jenis unggahan tidak valid.');
  if (purpose === 'bukti_bayar' && !(me.role === 'ortu' || can(me, 'confirmPay'))) throw new FileError(403, 'Tidak berhak mengunggah bukti bayar.');
  if (purpose === 'tugas' && !(me.role === 'siswa' || can(me, 'academic'))) throw new FileError(403, 'Tidak berhak mengunggah tugas.');
  const buf = Buffer.from(String(dataBase64 || ''), 'base64');
  if (!buf.length) throw new FileError(400, 'File kosong.');
  if (buf.length > MAX) throw new FileError(413, 'Ukuran file maksimal 3 MB.');
  const check = TYPES[mime];
  if (!check || !check(buf)) throw new FileError(415, 'Hanya file JPG, PNG, WEBP, atau PDF yang diterima.');
  const id = newId('F');
  await fs.mkdir(config.uploadDir, { recursive: true, mode: 0o700 });
  await fs.writeFile(path.join(config.uploadDir, id), buf, { mode: 0o600, flag: 'wx' });
  const siswaId = ['siswa', 'ortu'].includes(me.role) ? me.siswaId : null;
  await query(`INSERT INTO hdjunior.files(id,owner_kind,owner_id,siswa_id,purpose,name,mime,size,sha256) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, me.kind, me.id, siswaId, purpose, String(name || '').replace(/[^\w.\- ]/g, '_').slice(0, 120), mime, buf.length, crypto.createHash('sha256').update(buf).digest('hex')]);
  await audit(me, 'file_upload', { collection: 'files', recordId: id, detail: { purpose, size: buf.length }, ip });
  return { id, size: buf.length, mime };
}

// Siapa boleh membuka file: pemilik (siswa/ortu dari anak yang sama), staf yang berwenang,
// atau tutor bila file adalah tugas siswa di kelasnya.
export async function readFile(me, id) {
  if (!/^F[A-Z0-9]+$/.test(id)) throw new FileError(404, 'File tidak ditemukan.');
  const f = (await query('SELECT * FROM hdjunior.files WHERE id=$1 AND deleted_at IS NULL', [id])).rows[0];
  if (!f) throw new FileError(404, 'File tidak ditemukan.');
  let ok = false;
  if (['siswa', 'ortu'].includes(me.role)) ok = f.siswa_id === me.siswaId;
  else if (f.purpose === 'bukti_bayar') ok = can(me, 'confirmPay');
  else if (f.purpose === 'tugas') {
    ok = can(me, 'academic');
    if (!ok && me.role === 'tutor' && f.siswa_id) {
      const k = (await query(`SELECT k.data->>'tutorId' AS t FROM hdjunior.records s JOIN hdjunior.records k ON k.collection='kelas' AND k.id=s.data->>'kelasId' WHERE s.collection='siswa' AND s.id=$1`, [f.siswa_id])).rows[0];
      ok = k?.t === me.tutorId;
    }
  }
  if (!ok) throw new FileError(403, 'Anda tidak berhak membuka file ini.');
  const buf = await fs.readFile(path.join(config.uploadDir, f.id));
  return { buf, mime: f.mime, name: f.name || f.id };
}

export async function deleteFilesOfStudent(siswaId) {
  const rows = (await query('UPDATE hdjunior.files SET deleted_at=now() WHERE siswa_id=$1 AND deleted_at IS NULL RETURNING id', [siswaId])).rows;
  for (const r of rows) await fs.rm(path.join(config.uploadDir, r.id), { force: true });
  return rows.length;
}
