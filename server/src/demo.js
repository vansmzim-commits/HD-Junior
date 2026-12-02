// Data dummy (contoh) HD Junior: menghapus SEMUA data lembaga lalu mengisi data contoh
// Kelas BIMBA untuk demo/latihan. Akun pimpinan (email) tetap dipertahankan.
//
// Jalankan di container app:
//   docker compose exec app node src/cli.js demo-data --ya-hapus-semua
import { tx } from './db.js';
import { hashSecret } from './security.js';
import { audit } from './audit.js';
import { DEFAULT_RECORDS } from './data.js';

export const DEMO_PIN = { siswa: '123456', ortu: '654321' };
export const DEMO_LEVEL = 'BIMBA HD Junior (4–6 Tahun)';
const LOKASI = 'Area Kolam Renang Pilar Mas';
const SPP = 250000, ADMINISTRASI = 350000;

// ---------- utilitas tanggal (WIB) ----------
const wibToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const addMonths = (m, n) => { const d = new Date(m + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const hariOf = iso => HARI[new Date(iso + 'T00:00:00Z').getUTCDay()];
// Angka "acak" yang selalu sama untuk input yang sama, supaya data contoh stabil.
const seeded = (...k) => { let h = 2166136261; for (const c of k.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

export function buildDemoRecords(today = wibToday()) {
  const m0 = today.slice(0, 7), m1 = addMonths(m0, -1), m2 = addMonths(m0, -2);
  const day = n => String(n).padStart(2, '0');
  const dateIn = (m, d) => { const iso = `${m}-${day(d)}`; return iso > today ? today : iso; };
  const out = [];
  const put = (c, id, d) => out.push([c, id, { ...(c === 'config' ? {} : { id }), ...d }]);

  // ---------- konfigurasi ----------
  const defaults = Object.fromEntries(DEFAULT_RECORDS().filter(r => r[0] === 'config').map(r => [r[1], r[2]]));
  put('config', 'settings', { ...defaults.settings, nama: 'HD Junior', alamat: LOKASI, telepon: '6285721122647' });
  put('config', 'levels', { list: [DEMO_LEVEL] });
  put('config', 'jenisKelas', { list: ['Kelas Reguler', 'Kelas Ganti'] });
  put('config', 'finSettings', { ...defaults.finSettings, spp: SPP, bookStart: m2 });
  for (const id of Object.keys(defaults)) if (!['settings', 'levels', 'jenisKelas', 'finSettings'].includes(id)) put('config', id, defaults[id]);

  // ---------- tutor ----------
  const tutors = [
    ['teacher_hanny', 'Ms Hanny', 'Founder', 'founder', 65000, '6281200009001'],
    ['teacher_dhea', 'Ms Dhea', 'Founder', 'founder', 65000, '6281200009002'],
    ['T_DEMO_NISA', 'Bu Nisa', 'Guru BIMBA', 'reguler', 60000, '6281200009003'],
    ['T_DEMO_RANI', 'Bu Rani', 'Guru BIMBA', 'reguler', 60000, '6281200009004'],
  ];
  for (const [id, nama, spesialisasi, jenis, feeSiswa, hp] of tutors) put('tutor', id, { nama, spesialisasi, hp, status: 'Aktif', jenis, feeSiswa });
  const fee = Object.fromEntries(tutors.map(t => [t[0], t[4]]));
  const tutorName = Object.fromEntries(tutors.map(t => [t[0], t[1]]));

  // ---------- kelas ----------
  const kelas = [
    ['K_DEMO_BTGA', 'Bintang A (Pagi)', 'T_DEMO_NISA', ['Senin', 'Rabu'], '08:00', '09:30'],
    ['K_DEMO_BTGB', 'Bintang B (Pagi)', 'T_DEMO_RANI', ['Selasa', 'Kamis'], '08:00', '09:30'],
    ['K_DEMO_PLG', 'Pelangi (Sore)', 'teacher_hanny', ['Senin', 'Rabu'], '15:30', '17:00'],
  ];
  for (const [id, nama, tutorId, hari, jamMulai, jamSelesai] of kelas)
    put('kelas', id, { nama, jenis: 'Kelas Reguler', level: DEMO_LEVEL, tutorId, hari, jamMulai, jamSelesai, jam: `${jamMulai.replace(':', '.')}–${jamSelesai.replace(':', '.')}`, lokasi: LOKASI, kapasitas: 10 });

  // ---------- siswa ----------
  // [nama, jk, kelas, ortu, mulai (0 = bulan ini, 1 = bulan lalu, 2 = dua bulan lalu), lahir, catatan]
  const anak = [
    ['Alif Ramadhan', 'L', 'K_DEMO_BTGA', 'Ibu Siti Aminah', 2, '2021-03-14'],
    ['Aisyah Putri', 'P', 'K_DEMO_BTGA', 'Ibu Rina Marlina', 2, '2020-11-02'],
    ['Bima Pratama', 'L', 'K_DEMO_BTGA', 'Bapak Dedi Kurnia', 1, '2021-07-21'],
    ['Citra Ayu Lestari', 'P', 'K_DEMO_BTGA', 'Ibu Yanti Rahayu', 0, '2022-01-09'],
    ['Daffa Akbar', 'L', 'K_DEMO_BTGB', 'Ibu Neng Hasanah', 2, '2020-09-30'],
    ['Embun Larasati', 'P', 'K_DEMO_BTGB', 'Ibu Lilis Suryani', 2, '2021-05-17', 'diskon'],
    ['Farel Saputra', 'L', 'K_DEMO_BTGB', 'Ibu Lilis Suryani', 2, '2022-02-25', 'diskon'],
    ['Gendis Maharani', 'P', 'K_DEMO_BTGB', 'Bapak Asep Saepudin', 1, '2021-10-11'],
    ['Hafiz Nugraha', 'L', 'K_DEMO_PLG', 'Ibu Euis Kartika', 2, '2020-12-05'],
    ['Inara Salsabila', 'P', 'K_DEMO_PLG', 'Ibu Dewi Sartika', 2, '2021-08-19', 'berhenti'],
    ['Kenzo Wijaya', 'L', 'K_DEMO_PLG', 'Bapak Hendra Wijaya', 1, '2021-04-03'],
    ['Naura Azzahra', 'P', 'K_DEMO_PLG', 'Ibu Fitri Handayani', 0, '2022-06-27'],
  ];
  const siswa = anak.map(([nama, jk, kelasId, ortu, mulai, tglLahir, tanda], i) => {
    const id = 'S_DEMO_' + day(i + 1), mulaiSpp = addMonths(m0, -mulai);
    const tglDaftar = dateIn(mulaiSpp, 2 + (i % 5));
    const diskon = tanda === 'diskon' ? 25000 : 0;
    const d = {
      nis: 'HDJ-' + (2601 + i), nama, level: DEMO_LEVEL, kelasId, ortu, hp: '6281200001' + String(101 + i), emailOrtu: '',
      status: tanda === 'berhenti' ? 'Nonaktif' : 'Aktif', spp: SPP, diskon, ketDiskon: diskon ? 'Diskon saudara kandung' : '',
      mulaiSpp, berhentiSpp: tanda === 'berhenti' ? m0 : '', tglDaftar, tglMasuk: tglDaftar, jk, tglLahir, sekolah: '', alamat: 'Sukabumi'
    };
    put('siswa', id, d);
    return { id, ...d };
  });
  const aktifDi = (s, m) => s.mulaiSpp <= m && (!s.berhentiSpp || m < s.berhentiSpp);

  // ---------- presensi (3 minggu terakhir) ----------
  const status = r => r < 0.86 ? 'H' : r < 0.93 ? 'I' : r < 0.97 ? 'S' : 'A';
  for (let i = 21; i >= 1; i--) {
    const tgl = addDays(today, -i);
    for (const [kid, nama, , hari] of kelas) {
      if (!hari.includes(hariOf(tgl))) continue;
      const anggota = siswa.filter(s => s.kelasId === kid && s.tglDaftar <= tgl && aktifDi(s, tgl.slice(0, 7)));
      if (!anggota.length) continue;
      const records = Object.fromEntries(anggota.map(s => [s.id, status(seeded(s.id, tgl))]));
      const tema = ['Myself: Mengenal Diri', 'My Family: Keluargaku', 'Colors: Warna di Sekitarku', 'Numbers 1–5', 'Animals: Hewan Peliharaan', 'Fruits: Buah-buahan'];
      put('presensi', `PR_DEMO_${kid.slice(7)}_${tgl.replaceAll('-', '')}`, { kelasId: kid, tanggal: tgl, materi: tema[Math.floor(seeded(nama, tgl) * tema.length)], records });
    }
  }

  // ---------- nilai / rapor ----------
  const aspek = ['speaking', 'listening', 'reading', 'writing', 'grammar', 'vocab'];
  const catatan = ['Ananda aktif bernyanyi dan berani tampil di depan teman.', 'Sudah mengenal warna dan angka 1–5 dengan baik. Terus latih motorik halus di rumah.',
    'Senang bercerita, perlu pendampingan saat menulis huruf.', 'Mandiri dan rapi. Mulai percaya diri menjawab pertanyaan guru.'];
  siswa.filter(s => s.status === 'Aktif' && s.mulaiSpp <= m1).forEach((s, i) => {
    const n = { siswaId: s.id, kelasId: s.kelasId, periode: 'Term 1', catatan: catatan[i % catatan.length] };
    for (const a of aspek) n[a] = 70 + Math.round(seeded(s.id, a) * 25);
    put('nilai', 'N_DEMO_' + s.id.slice(7), n);
  });

  // ---------- tugas, materi, pengumuman ----------
  for (const [kid, nama] of kelas) {
    const k = kid.slice(7);
    put('tugas', 'G_DEMO_' + k, { kelasId: kid, judul: 'Mewarnai "My Family"', deskripsi: 'Warnai gambar keluarga di Buku Latihan halaman 8, lalu ceritakan kepada orang tua siapa saja anggota keluargamu.', link: '', deadline: addDays(today, 5), dibuat: addDays(today, -2) });
    put('materi', 'M_DEMO_' + k + '_1', { kelasId: kid, judul: 'Lagu "Hello, How Are You?"', deskripsi: `Lagu pembuka kelas ${nama}. Putar di rumah dan ajak anak bernyanyi sambil bergerak.`, link: '', tanggal: addDays(today, -10) });
    put('materi', 'M_DEMO_' + k + '_2', { kelasId: kid, judul: 'Trace and Write: Huruf A–E', deskripsi: 'Latihan menebalkan huruf A sampai E (Buku Latihan halaman 16).', link: '', tanggal: addDays(today, -3) });
  }
  put('pengumuman', 'A_DEMO_1', { judul: 'Selamat datang di Kelas BIMBA HD Junior!', isi: 'Ini data contoh (dummy) untuk mencoba aplikasi. Silakan hapus atau ganti dengan data asli kapan saja.', target: 'Semua', tanggal: addDays(today, -14) });
  put('pengumuman', 'A_DEMO_2', { judul: 'Pembagian Kaos Program & Rompi', isi: 'Kaos program dan rompi untuk siswa baru dapat diambil di meja admin setelah kelas. Mohon bawa bukti pembayaran administrasi.', target: 'Orang Tua', tanggal: addDays(today, -6) });
  put('pengumuman', 'A_DEMO_3', { judul: 'Rapat Guru Bulanan', isi: 'Rapat evaluasi pembelajaran dan persiapan tema bulan depan, Sabtu pukul 10.00 di area kolam.', target: 'Tutor', tanggal: addDays(today, -1) });

  // ---------- PSB / calon siswa ----------
  const psb = [['Raka Mahendra', 'Ibu Wulan Sari', 'Instagram', 'Baru', 'Tanya jadwal kelas sore'], ['Zahra Khairunnisa', 'Ibu Mira Lestari', 'Spanduk/Brosur', 'Dihubungi', 'Minta info promo SPP Rp250.000'],
    ['Arkan Fauzan', 'Bapak Rudi Hartono', 'Rekomendasi teman', 'Trial Class', 'Trial class Bintang A minggu ini'], ['Keisha Amalia', 'Ibu Nur Aini', 'Meta Ads', 'Baru', 'Usia 4 tahun, kelas pagi']];
  psb.forEach(([nama, ortu, sumber, st, cat], i) => put('pendaftar', 'D_DEMO_' + (i + 1), { nama, level: DEMO_LEVEL, ortu, hp: '6281200002' + String(201 + i), sumber, catatan: cat, status: st, tanggal: addDays(today, -(i * 3 + 1)) }));

  // ---------- pemasukan ----------
  const pays = [];
  const pay = (p) => pays.push(p);
  siswa.forEach((s, i) => {
    pay({ type: 'Pendaftaran', studentId: s.id, month: '', title: 'Biaya Administrasi', amount: ADMINISTRASI, date: s.tglDaftar, method: i % 3 ? 'Transfer' : 'Tunai', note: 'Kaos program, rompi, buku latihan & buku pegangan orang tua', fulfilled: true, fulfilledDate: s.tglDaftar });
    for (let m = s.mulaiSpp; m <= m0; m = addMonths(m, 1)) {
      if (!aktifDi(s, m)) continue;
      const tunggak = (m === m1 && s.id === 'S_DEMO_08') || (m === m0 && seeded(s.id, m) > 0.55);
      if (tunggak) continue;
      const date = m === s.mulaiSpp ? s.tglDaftar : dateIn(m, 3 + Math.floor(seeded(s.id, 'tgl', m) * 7));
      pay({ type: 'SPP', studentId: s.id, month: m, title: 'SPP', amount: s.spp - s.diskon, date, method: seeded(s.id, m) > 0.3 ? 'Transfer' : 'Tunai', note: s.diskon ? s.ketDiskon : '', fulfilled: true, fulfilledDate: '' });
    }
  });
  pays.sort((a, b) => (a.date + a.type + a.studentId).localeCompare(b.date + b.type + b.studentId));
  const kw = {};
  pays.forEach((p, i) => { const y = p.date.slice(0, 4); kw[y] = (kw[y] || 0) + 1; put('payments', 'PY_DEMO_' + String(i + 1).padStart(3, '0'), { ...p, receiptNo: `KW-${y}-${String(kw[y]).padStart(4, '0')}` }); });

  // ---------- pengeluaran ----------
  let ex = 0;
  const spend = (m, d, category, amount, desc, recipientId = '') => put('expenses', 'EX_DEMO_' + String(++ex).padStart(3, '0'),
    { date: dateIn(m, d), period: m, category, recipientId, recipientName: recipientId ? tutorName[recipientId] : '', amount, desc });
  for (const m of [m2, m1, m0]) {
    const baru = siswa.filter(s => s.mulaiSpp === m).length;
    if (baru) spend(m, 3, 'Paket Pendaftaran (Kaos & Modul)', baru * 180000, `Kaos program, rompi & buku untuk ${baru} siswa baru`);
    spend(m, 5, 'Operasional', 150000, 'ATK, kertas mewarnai & alat peraga');
  }
  spend(m2, 4, 'Marketing & Promotion', 300000, 'Cetak brosur & roll banner Kelas BIMBA');
  spend(m1, 12, 'Student Activities', 120000, 'Sticker reward & hadiah kecil');
  spend(m2, 6, 'Aset & Investasi', 450000, 'Puppet, flashcard & kartu angka-huruf');
  // Teaching fee guru reguler untuk bulan yang sudah lewat (dibayar tanggal 28).
  for (const m of [m2, m1]) for (const [kid, , tutorId] of kelas) {
    if (!tutorId.startsWith('T_DEMO')) continue;
    const n = siswa.filter(s => s.kelasId === kid && aktifDi(s, m)).length;
    if (n) spend(m, 28, 'Teaching Fee', n * fee[tutorId], `Teaching fee ${m} (${n} siswa)`, tutorId);
  }

  return { records: out, kw, tutorIds: tutors.map(t => t[0]), months: [m2, m1, m0] };
}

// Hapus semua data lembaga dan isi data contoh, dalam satu transaksi.
export async function resetToDemo({ actor = 'cli' } = {}) {
  const demo = buildDemoRecords();
  const pinS = await hashSecret(DEMO_PIN.siswa), pinO = await hashSecret(DEMO_PIN.ortu);
  return tx(async client => {
    const q = (sql, args) => client.query(sql, args);
    await q('DELETE FROM hdjunior.records');
    await q('DELETE FROM hdjunior.student_credentials');
    await q('DELETE FROM hdjunior.period_locks');
    await q('DELETE FROM hdjunior.notifications');
    await q('DELETE FROM hdjunior.webhook_outbox');
    await q("DELETE FROM hdjunior.sessions WHERE kind <> 'staff'");
    // Akun ber-peran tutor yang tutornya tidak ada di data contoh ikut dihapus; akun pimpinan/staf lain tetap.
    await q("UPDATE hdjunior.users SET tutor_id = NULL WHERE role <> 'tutor' AND tutor_id IS NOT NULL AND NOT (tutor_id = ANY($1))", [demo.tutorIds]);
    const stale = (await q("SELECT id FROM hdjunior.users WHERE role = 'tutor' AND tutor_id IS NOT NULL AND NOT (tutor_id = ANY($1))", [demo.tutorIds])).rows.map(r => r.id);
    if (stale.length) {
      await q(`UPDATE hdjunior.sessions SET revoked_at=now() WHERE kind='staff' AND subject_id = ANY($1) AND revoked_at IS NULL`, [stale]);
      await q('DELETE FROM hdjunior.users WHERE id = ANY($1)', [stale]);
    }
    await q('UPDATE hdjunior.counters SET value = 0');
    for (const [c, id, d] of demo.records)
      await q('INSERT INTO hdjunior.records(collection,id,data,updated_by) VALUES ($1,$2,$3,$4)', [c, id, d, 'demo']);
    for (const [c, id] of demo.records) if (c === 'siswa')
      await q('INSERT INTO hdjunior.student_credentials(siswa_id,pin_siswa_hash,pin_ortu_hash) VALUES ($1,$2,$3)', [id, pinS, pinO]);
    const nis = demo.records.filter(r => r[0] === 'siswa').length + 2600;
    for (const [name, value] of [['nis', nis], ...Object.entries(demo.kw).map(([y, v]) => ['kw:' + y, v])])
      await q('INSERT INTO hdjunior.counters(name,value) VALUES ($1,$2) ON CONFLICT (name) DO UPDATE SET value = EXCLUDED.value', [name, value]);
    await audit({ kind: 'system', id: actor, label: actor }, 'demo_reset', { detail: { records: demo.records.length, bulan: demo.months }, client });
    const count = c => demo.records.filter(r => r[0] === c).length;
    return { total: demo.records.length, siswa: count('siswa'), kelas: count('kelas'), tutor: count('tutor'), payments: count('payments'), expenses: count('expenses'), presensi: count('presensi'), removedTutorAccounts: stale.length };
  });
}
