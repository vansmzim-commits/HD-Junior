# HD Junior v2.5 — Revisi Keuangan (Final Revision Spec)

Ruang lingkup: logika & perhitungan keuangan. Tampilan, navigasi, dan alur kerja lain tidak diubah.

## Perubahan
| # | Spesifikasi | Implementasi |
|---|---|---|
| 1 | Dana Usaha 20% sebagai acuan | `rateHistory` per periode (`ratesFor(m)`). Data lama: Operasional+Growth lama (25%) tetap untuk bulan yang sudah berjalan; **20% & Mgmt 5% mulai Desember 2026** (migrasi 006, bisa diubah di Pengaturan Keuangan → "Berlaku mulai bulan"). |
| 2 | Klasifikasi Operasional / Growth / Aset | Kategori baru **Aset & Investasi**. Operasional & Growth tetap terpisah di laporan sebagai porsi *indikatif* (bukan kuota). Petunjuk singkat muncul saat memilih pos. |
| 3 | Satu kolam kas; overspend | Dana Usaha = satu kolam (Operasional, Growth, Aset, Lainnya). Belanja di atas acuan **tidak** lagi dibebankan ke profit periode; tercatat ditutup kas utama (`funding.kasUtama`). Tidak diblokir — tampil peringatan & minta konfirmasi. |
| 4 | Aset & belanja besar | Belanja usaha/aset ≥ **ambang (default Rp500.000)** → menunggu persetujuan pimpinan lain (server). Panel dampak kas: saldo, kewajiban, Safety Floor, nominal, proyeksi kas. |
| 5 | Safety Floor data-driven | Pengaturan Safety Floor & Cadangan Sehat (default 0 = belum diatur) + tombol **Audit biaya wajib dari data** (3× & 6× biaya wajib bulanan, periode & asumsi ditampilkan). Hanya peringatan. |
| 6 | Profit Sharing tidak dikunci | Batas keras = sisa hak hasil perhitungan closing. Kondisi kas / Safety Floor hanya **peringatan** + konfirmasi. |
| 7 | Teaching Fee penuh + talangan/pemulihan | Hak penuh; kekurangan SPP ditalangi Dana Usaha lalu kas utama. SPP tunggakan memulihkan talangan lebih dulu. Profit periode tertutup tidak dibuka ulang. Tabel **Jejak Talangan & Pemulihan**. |
| 8 | Management Fee | Tetap terpisah, **5% × tagihan SPP periode**, ditampilkan jelas di Pengaturan & Ringkasan. |
| 9 | Siswa cuti | Periode cuti `cuti:[{dari,sampai}]`; tidak ada tagihan SPP/piutang & tidak dihitung fee mengajar selama cuti. Kembali Aktif → periode ditutup otomatis. Data lama berstatus Cuti dimigrasikan tanpa mengubah tagihan. |
| 10 | Hint entri | Petunjuk per pos & panel dampak kas di form pengeluaran. |
| 11 | Pengaman | Migrasi non-destruktif (005–006), `update.sh` mencadangkan DB sebelum update, diuji di salinan staging (angka Sep–Nov identik; Des memakai 20%). |

## Revisi dashboard (20 Nov)
- Siswa **Cuti** tidak ditagih di periode berjalan (lihat #9).
- **Kas Masuk Bulan Ini → lihat**: rincian per jenis, per periode SPP (berjalan/tunggakan/bayar di muka), daftar transaksi.
- **Rekonsiliasi kas**: bandingkan saldo aplikasi dengan saldo riil per tanggal dan tampilkan penyebab yang cocok (menunggu persetujuan, ditolak, saldo awal, saldo bawaan, SPP dobel, transaksi belum dicatat).

## Uji
- 19 uji emas keuangan (`npm test`): alokasi per periode, kolam & overspend, Safety Floor informatif, talangan/pemulihan, cuti, klasifikasi.
- 164 uji end-to-end (`tools/test_e2e.py`), termasuk bagian 23 untuk revisi ini.
