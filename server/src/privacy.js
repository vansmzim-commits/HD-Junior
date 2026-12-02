// Pelindungan data pribadi (UU No. 27/2022 PDP): ekspor data seorang siswa, anonimisasi
// atas permintaan / setelah masa simpan berakhir, dan daftar siswa yang melewati masa simpan.
import { query, tx } from './db.js';
import { audit } from './audit.js';
import { deleteFilesOfStudent } from './files.js';

export class PrivacyError extends Error { constructor(status, message) { super(message); this.status = status; this.code = 'PRIVACY'; } }

export async function exportStudent(siswaId) {
  const s = (await query(`SELECT data FROM hdjunior.records WHERE collection='siswa' AND id=$1`, [siswaId])).rows[0];
  if (!s) throw new PrivacyError(404, 'Siswa tidak ditemukan.');
  const rows = (await query(`SELECT collection, data FROM hdjunior.records WHERE deleted_at IS NULL AND (
      (collection IN ('nilai','konfirmasi','pengumpulan') AND data->>'siswaId'=$1) OR
      (collection='payments' AND data->>'studentId'=$1) OR
      (collection='presensi' AND data->'records' ? $1))`, [siswaId])).rows;
  const by = c => rows.filter(r => r.collection === c).map(r => r.data);
  return {
    dibuat: new Date().toISOString(),
    keterangan: 'Salinan data pribadi siswa yang disimpan HD Junior (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi).',
    siswa: s.data,
    nilai: by('nilai'),
    kehadiran: by('presensi').map(p => ({ tanggal: p.tanggal, materi: p.materi, status: p.records[siswaId] })),
    pembayaran: by('payments').map(p => ({ tanggal: p.date, jenis: p.type, bulan: p.month, jumlah: p.amount, metode: p.method, dibatalkan: !!p.void })),
    konfirmasiPembayaran: by('konfirmasi'),
    pengumpulanTugas: by('pengumpulan')
  };
}

// Anonimisasi: identitas dihapus, catatan keuangan & nilai tetap (tanpa nama) agar laporan keuangan tidak rusak.
export async function anonymizeStudent(me, siswaId, reason, ip) {
  if (String(reason || '').trim().length < 5) throw new PrivacyError(400, 'Tulis alasan anonimisasi (min. 5 karakter).');
  const out = await tx(async client => {
    const row = (await client.query(`SELECT data FROM hdjunior.records WHERE collection='siswa' AND id=$1 FOR UPDATE`, [siswaId])).rows[0];
    if (!row) throw new PrivacyError(404, 'Siswa tidak ditemukan.');
    if (row.data.status === 'Aktif') throw new PrivacyError(400, 'Siswa masih Aktif. Ubah status menjadi Berhenti/Lulus terlebih dahulu.');
    const tag = siswaId.slice(-4).toUpperCase();
    const keep = ['id', 'level', 'kelasId', 'status', 'spp', 'diskon', 'mulaiSpp', 'berhentiSpp', 'tglDaftar', 'tglMasuk'];
    const data = Object.fromEntries(keep.filter(k => k in row.data).map(k => [k, row.data[k]]));
    Object.assign(data, { nama: `Siswa Anonim ${tag}`, nis: `ANON-${tag}`, anonim: { tanggal: new Date().toISOString().slice(0, 10), alasan: String(reason).slice(0, 200) } });
    await client.query(`UPDATE hdjunior.records SET data=$2, version=version+1, updated_at=now(), updated_by=$3 WHERE collection='siswa' AND id=$1`, [siswaId, data, me.label]);
    await client.query(`UPDATE hdjunior.records SET data = data - 'jawaban' - 'link' - 'fileId', version=version+1 WHERE collection='pengumpulan' AND data->>'siswaId'=$1`, [siswaId]);
    await client.query(`UPDATE hdjunior.records SET data = data - 'fileId' - 'catatan', version=version+1 WHERE collection='konfirmasi' AND data->>'siswaId'=$1`, [siswaId]);
    await client.query(`UPDATE hdjunior.records SET data = jsonb_set(data, '{catatan}', '""'), version=version+1 WHERE collection='nilai' AND data->>'siswaId'=$1`, [siswaId]);
    await client.query(`DELETE FROM hdjunior.student_credentials WHERE siswa_id=$1`, [siswaId]);
    await client.query(`UPDATE hdjunior.sessions SET revoked_at=now() WHERE kind IN ('siswa','ortu') AND subject_id=$1 AND revoked_at IS NULL`, [siswaId]);
    await client.query(`UPDATE hdjunior.notifications SET target='(dihapus)', body='(dihapus)' WHERE siswa_id=$1`, [siswaId]);
    await audit(me, 'anonymize', { collection: 'siswa', recordId: siswaId, detail: { alasan: String(reason).slice(0, 200) }, ip, client });
    return { nama: data.nama };
  });
  out.filesDeleted = await deleteFilesOfStudent(siswaId);
  return out;
}

// Siswa nonaktif yang sudah melewati masa simpan (config privacy.retensiBulan) dan belum dianonimkan.
export async function retentionDue() {
  const cfg = (await query(`SELECT data FROM hdjunior.records WHERE collection='config' AND id='privacy'`)).rows[0]?.data || {};
  const months = Number(cfg.retensiBulan) || 24;
  const d = new Date(Date.now() + 7 * 3600e3); d.setUTCMonth(d.getUTCMonth() - months);
  const cutoff = d.toISOString().slice(0, 7);
  const rows = (await query(`SELECT id, data FROM hdjunior.records WHERE collection='siswa' AND deleted_at IS NULL AND data->>'status' IN ('Berhenti','Lulus') AND NOT (data ? 'anonim')
    AND COALESCE(NULLIF(data->>'berhentiSpp',''), left(updated_at::text,7)) <= $1`, [cutoff])).rows;
  return { retensiBulan: months, batas: cutoff, siswa: rows.map(r => ({ id: r.id, nama: r.data.nama, nis: r.data.nis, status: r.data.status, berhenti: r.data.berhentiSpp || null })) };
}
