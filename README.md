# HD Junior — Sistem Kursus & Keuangan

Aplikasi satu file untuk **Kelas BIMBA HD Junior** (Pilar Mas Group), program belajar anak usia dini 4–6 tahun. Tagline: *Teman Belajar, Bertumbuh dan Berkarakter*. Aplikasi ini disalin dari sistem HD Star, lalu diganti brandingnya. Isinya:

- **Akademik**: login per peran, data siswa, tutor, kelas & jadwal, presensi, nilai & rapor, sertifikat, tugas, materi, PSB, dan pengumuman.
- **Keuangan**: pemasukan, pengeluaran, waterfall dana, fee mengajar, management fee, profit sharing, dan laporan bulanan.

## Identitas & pengaturan bawaan

| Hal | Nilai |
|---|---|
| Logo | Logo resmi HD Junior (`src/logo.datauri`), ditaruh di bidang putih tanpa diubah bentuk/warnanya |
| Warna | Navy `#0B2D6B`, Kuning `#FFC700`, Putih `#FFFFFF` |
| Font | Baloo 2 (judul), Nunito (isi) |
| Program/level awal | BIMBA HD Junior (4–6 Tahun) |
| SPP bawaan | Rp250.000/bulan (harga promo) |
| Biaya administrasi di form PSB | Rp350.000 (sekali di awal) |
| Kontak & lokasi | Fiska 0857-2112-2647 · Area Kolam Renang Pilar Mas |
| Awalan NIS & kwitansi | `HDJ-` |

Semua nilai di atas bisa diubah lewat aplikasi (Pengaturan, Kelas & Jadwal, Pengaturan Keuangan).

## Cara pakai

1. Unduh file **`HD_JUNIOR.html`**, lalu buka dengan Chrome/Edge (di laptop atau HP).
2. Login sebagai **Manajemen** dengan PIN bawaan `Junior2025`. **Segera ganti PIN ini** di menu *Pengaturan & Backup*.
3. Kalau punya data lama, buka *Pengaturan & Backup* lalu *Gabungkan Data dari Aplikasi Lama*, dan pilih file backup HD Junior Finance (`HD_Junior_Finance_Backup.json`) dan/atau HD Junior Course (`hdjunior-backup-….json`).
   - Jika aplikasi Finance lama pernah dibuka di browser yang sama, datanya **digabung otomatis** saat aplikasi ini pertama kali dibuka.

> Data tersimpan otomatis di browser perangkat yang dipakai. Data tidak ikut pindah ke perangkat lain dan bisa hilang kalau riwayat browser dihapus, jadi **unduh backup secara berkala**.

## Peran & menu

| Peran | Menu |
|---|---|
| Manajemen | Dashboard, Data Siswa, Data Tutor, Kelas & Jadwal, Presensi, Buku Nilai, PSB, Pengumuman, Laporan Akademik · **Keuangan:** Tagihan SPP, Dashboard Keuangan, Pemasukan, Pengeluaran, Fee Mengajar, Profit Sharing, Laporan Keuangan, Pengaturan Keuangan · Pengaturan & Backup |
| Tutor | Dashboard, Presensi, Buku Nilai, Tugas, Materi, Fee Saya (dengan slip), Pengumuman |
| Siswa | Dashboard, Jadwal, Tugas, Nilai (rapor & sertifikat), Materi, Pengumuman |
| Orang Tua | Dashboard, Progres Anak, Pembayaran (status SPP per bulan + bukti bayar), Pengumuman |

## Bagaimana kedua aplikasi digabung

- **Satu sumber data siswa & tutor.** Modul keuangan langsung membaca Data Siswa dan Data Tutor. Siswa terhubung ke tutor lewat **kelas**, dan fee mengajar = fee per siswa × siswa aktif di kelas tutor itu. Jenis pengajar (Founder/Guru Reguler) dan fee per siswa diatur di Data Tutor.
- **Satu buku kas.** Pembayaran SPP dari menu *Tagihan SPP*, biaya pendaftaran dari PSB, dan transaksi di menu *Pemasukan* tercatat di tempat yang sama. Orang tua melihat status yang sama.
- **Logika keuangan tidak diubah**: waterfall Teaching Fee → Operasional → Growth → Management Fee → Profit, jendela pembayaran tanggal 28–30, talangan Dana Operasional, dan profit dari tunggakan semuanya tetap sama.
- Honor tutor model lama (*sesi × tarif*) dari Course diganti dengan **fee mengajar per siswa** dari Finance, supaya hanya ada satu cara menghitung honor.

## Perbaikan bug

| Asal | Masalah | Perbaikan |
|---|---|---|
| Course | Data hilang setiap halaman ditutup/di-refresh | Simpan otomatis ke browser + backup/restore |
| Course | Tanggal memakai UTC, sehingga di WIB transaksi sebelum jam 07.00 tercatat sebagai kemarin | Memakai tanggal lokal |
| Course | Kolom pencarian siswa kehilangan kursor setiap mengetik satu huruf | Hanya tabel yang diperbarui |
| Course | Cetak rapor/kwitansi/sertifikat ikut mencetak seluruh halaman di belakang modal | Hanya isi modal yang dicetak |
| Course | NIS bisa ganda; tutor/kelas/siswa yang masih dipakai bisa dihapus | Validasi NIS unik; penghapusan diblokir dengan penjelasan |
| Course | Warna "Kelas Ganti" tidak muncul jika nama jenisnya "Kelas Ganti" | Pencocokan diperbaiki |
| Course | Restore backup versi lama bisa membuat aplikasi error (field hilang) | Normalisasi data saat memuat |
| Finance | Laporan bulan lalu ikut berubah ketika siswa baru masuk atau ada siswa berhenti (SPP & fee selalu dihitung dari daftar siswa *hari ini*) | Field **Mulai ditagih** & **Tidak ditagih lagi mulai bulan**, jadi perhitungan per bulan memakai siswa yang benar-benar ditagih pada bulan itu |
| Finance | Transaksi siswa nonaktif tidak bisa diedit (siswa hilang dari pilihan) | Siswa transaksi yang diedit tetap muncul |
| Finance | Rincian pengeluaran di laporan memakai tanggal, sedangkan totalnya memakai periode, sehingga angkanya bisa tidak cocok | Keduanya memakai periode |
| Finance | Persentase Growth di tabel target dibagi total pendapatan, bukan SPP | Dibagi SPP, sama dengan dasar targetnya |
| Finance | Pengaturan bisa diisi persen > 100 atau negatif | Validasi pengaturan |

## Struktur repo

```
HD_JUNIOR.html            ← aplikasi jadi (file yang dipakai)
src/                    ← sumber yang diedit
  app.css  shell.html  finance_sections.html  course.js  finance.js  logo.datauri
tools/build.py          ← rakit src/ menjadi HD_JUNIOR.html
tools/test_app.py       ← uji otomatis di browser (Playwright)
arsip/                  ← file asli sebelum digabung
```

Setelah mengubah file di `src/`, jalankan:

```bash
python3 tools/build.py      # buat ulang HD_JUNIOR.html
python3 tools/test_app.py   # uji semua menu & alur utama
```
