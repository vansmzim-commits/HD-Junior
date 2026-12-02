# HD Star — Sistem Kursus & Keuangan (v2.5, server)

Aplikasi web untuk **HD Star English Course**: akademik (siswa, tutor, kelas, presensi, nilai/rapor, PSB) + keuangan (SPP, waterfall dana, fee mengajar, profit sharing, laporan) + **login email**, **database PostgreSQL di server**, dan **fitur AI (Claude)**.

Arsitekturnya mengikuti pola GHS dan Pilarmas One: **Node.js 22 + PostgreSQL + Docker Compose + Nginx (HTTPS)** di VPS, dengan akun database ber-hak minimum, sesi berbasis cookie, CSRF, jejak audit, dan migrasi bernomor.

```
Browser ──HTTPS──> Nginx ──> app (Node.js, 127.0.0.1:3300) ──> PostgreSQL (jaringan internal, tidak terbuka)
                                    ├──> Gmail SMTP (undangan, reset password, email ortu)
                                    ├──> Claude API (asisten, rapor, draf pesan, analisis)
                                    └──> WhatsApp API (Fonnte/Wablas, opsional)
```

## Baru di v2.4 — integrasi n8n

- Kunci API (`x-api-key`) dengan hak terbatas, dibuat & dicabut di menu **Integrasi n8n**.
- `POST /api/integrasi/lead` (lead WA → PSB), `GET /api/integrasi/ringkasan`, `GET /api/integrasi/spp-tunggakan`.
- Webhook keluar bertanda tangan (siswa baru, pembayaran SPP, lead) dengan antrean kirim ulang.
- Panduan lengkap: [docs/INTEGRASI-N8N.md](docs/INTEGRASI-N8N.md).

## Baru di v2.3

**Integritas data**
- NIS siswa dibuat dan dijaga unik oleh server; nomor kuitansi urut per tahun (KW-2026-0001).
- Nomor WhatsApp otomatis dirapikan ke format 62 (tombol WA berfungsi untuk nomor 08…).
- Transaksi yang dibatalkan (void) final; koreksi nominal hanya oleh Keuangan/Pimpinan dan tercatat.
- Server menolak menghapus data yang masih dipakai (kelas berisi siswa, tutor yang mengampu kelas, siswa yang punya pembayaran).

**Form & fitur**
- Kolom uang menampilkan "= Rp 185.000", kolom wajib bertanda *, galat ditandai di kolom yang salah.
- Pemilih bulan tetap berfungsi di Firefox/Safari; jam kelas memakai jam mulai & selesai; periode nilai dipilih dari daftar.
- Data siswa: jenis kelamin, tanggal lahir, sekolah, alamat, tanggal masuk; diskon SPP & beasiswa.
- Bayar SPP di muka beberapa bulan; peringatan & pembagian otomatis bila lebih bayar.
- Peringatan kelas penuh dan bentrok jadwal (tutor/ruang sama di jam yang sama).
- Riwayat perubahan per data (🕘) dan ekspor Excel: data siswa, presensi, buku kas.

## Baru di v2.1

**Peran & kontrol keuangan**
- Enam peran: **Pimpinan**, **Keuangan**, **Admin Akademik**, **Tutor**, **Siswa**, **Orang Tua**. Menu dan data mengikuti peran, dan aturannya diperiksa di server (`server/src/perms.js`).
- **Mesin keuangan bersama** (`server/shared/finance-core.js`): angka di browser, laporan server, dan AI dihitung dengan kode yang sama. Ada 12 uji emas (`npm test`).
- **Tutup buku per bulan**: bulan yang ditutup tidak bisa diubah. Membuka kembali harus menyertakan alasan, dan alasannya tercatat di audit.
- **Pembatalan (void)**, bukan hapus. Transaksi yang dibatalkan tetap terlihat dicoret, lengkap dengan alasannya.
- **Maker-checker**: pembayaran profit sharing dan management fee ke founder harus disetujui pimpinan lain. Pencatat tidak bisa menyetujui sendiri.
- **Founder dinamis**: daftar founder dan persentasenya diatur di Pengaturan Keuangan, dengan riwayat per bulan berlaku.

**Keamanan**
- **Verifikasi 2 langkah**: Pimpinan, Keuangan, dan Admin Akademik menerima kode via email dari perangkat baru. Perangkat diingat 30 hari.
- **CSP ketat** tanpa `unsafe-inline`. Tidak ada script inline di halaman.
- Upload file dibatasi 3 MB, isinya diperiksa (hanya JPG/PNG/WEBP/PDF), dan disimpan di luar folder publik dengan cek hak akses.

**Fitur baru**
- **Konfirmasi bayar dari orang tua**: unggah bukti transfer. Setelah staf menyetujui, pembayaran SPP tercatat otomatis.
- **Pengumpulan tugas**: siswa mengumpulkan jawaban atau file, tutor memberi nilai, dan rata-rata tugas masuk rapor.
- **Jadwal sesi**: sesi terjadwal, kelas pengganti, dan sesi tambahan. Siswa yang alpa otomatis dikabari ke orang tua.
- **Notifikasi otomatis** (penjadwal tiap 15 menit): pengingat SPP sebelum dan sesudah jatuh tempo, kabar alpa, ringkasan mingguan untuk pimpinan, dan peringatan bila backup gagal. Dikirim lewat email dan/atau WhatsApp API.
- **Kesehatan Sistem**: status backup, database, sesi, login gagal, galat server dan browser, pemakaian AI, serta tombol uji email/WA/AI.
- **Privasi data (UU PDP)**: persetujuan saat pendaftaran, kebijakan privasi, ekspor data siswa, anonimisasi siswa nonaktif, dan daftar data yang melewati masa simpan.
- **PWA**: bisa dipasang di HP seperti aplikasi, dan data terakhir tetap bisa dibaca saat offline.
- **Data dimuat per periode**: yang dimuat hanya 12 bulan terakhir. Data lama bisa dibuka dengan tombol *Muat Arsip Lama*.
- **Backup offsite**: salinan otomatis ke Google Drive (rclone), uji pulih bulanan (`scripts/verify-backup.sh`), dan status backup tampil di aplikasi.

Belum termasuk: **payment gateway** (QRIS/VA otomatis). Fitur ini butuh akun merchant (mis. Midtrans/Xendit). Sementara itu dipakai alur konfirmasi + bukti transfer.

## Fitur v2

**Login & akun**
- Staf (manajemen & tutor) masuk dengan **email + password**. Ada fitur *Lupa password* via email dan undangan akun tutor via email.
- Siswa & orang tua masuk dengan **NIS + PIN 6 digit**. PIN disimpan sebagai hash, jadi admin pun tidak bisa melihatnya; admin cukup menekan *Buat/Reset PIN*.
- Menu **Akun Pengguna** untuk membuat, mengundang, menonaktifkan, dan menghapus akun. Menu **Jejak Aktivitas** mencatat login, login gagal, dan setiap perubahan data.

**Data di server**
- Data tidak lagi disimpan di browser. Semua perangkat melihat data yang sama secara langsung, dan setiap perubahan tersimpan otomatis ke PostgreSQL (lihat penanda *✓ Tersimpan*).
- **Tiap peran hanya menerima data miliknya**, dan aturan ini diperiksa di server:
  - Tutor hanya melihat siswa di kelasnya, tanpa nomor HP atau SPP, dan hanya bisa mengisi presensi, nilai, tugas, dan materi kelasnya.
  - Siswa dan orang tua hanya melihat data anak sendiri dan tidak bisa mengubah apa pun.
- Edit bersamaan aman: kalau dua orang mengubah data yang sama, perubahan yang kedua ditolak dan halaman dimuat ulang, jadi tidak ada data yang tertimpa diam-diam.

**AI (Claude)**
- **Asisten AI** untuk manajemen, misalnya "siapa yang belum bayar SPP?" atau "ringkas keuangan 3 bulan terakhir".
- **Catatan rapor otomatis** dari nilai 6 aspek, untuk tutor dan manajemen.
- **Draf pesan**: pengingat SPP (WA atau email), pengumuman, dan follow-up PSB.
- **Analisis keuangan** bulanan di menu Laporan Keuangan.
- Data yang dikirim ke AI tidak memuat PIN, password, nomor HP, atau email. Pemakaian dibatasi per pengguna per hari dan tercatat di database.

**Keamanan database & server** (detail di [docs/SECURITY.md](docs/SECURITY.md))
- Dua akun database: `hdstar_owner` (khusus migrasi) dan `hdstar_app` (dipakai aplikasi). Akun aplikasi **tidak bisa DROP/ALTER tabel dan tidak bisa mengubah/menghapus jejak audit**.
- PostgreSQL hanya ada di jaringan internal Docker, tidak terbuka ke internet. Aplikasi hanya terbuka di 127.0.0.1 di belakang Nginx + HTTPS.
- Password dan PIN di-hash dengan scrypt, sesi memakai cookie HttpOnly + Secure, ada token CSRF dan cek Origin, header CSP/HSTS, pembatasan percobaan login, dan penguncian akun.
- Backup harian otomatis (`pg_dump`, disimpan 14 hari, bisa dienkripsi GPG).

## Cara pasang di VPS baru

Panduan lengkap langkah demi langkah ada di **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**. Ringkasnya:

```bash
git clone https://github.com/vansmzim-commits/hd-star.git /opt/hdstar
cd /opt/hdstar
sudo bash scripts/install.sh app.hdstar.id email-anda@gmail.com
# buka https://app.hdstar.id → isi KODE SETUP (SETUP_TOKEN di .env) → buat admin
```

Lalu isi `SMTP_*` (Gmail App Password) dan `ANTHROPIC_API_KEY` di `.env`, kemudian jalankan `docker compose up -d`.

**Memindahkan data lama:** login sebagai admin, buka *Pengaturan & Backup*, pilih *Gabungkan Data dari Aplikasi Lama*, lalu pilih backup HD Star Finance atau Course (.json).

## Struktur repo

```
server/                 backend Node.js (tanpa framework; satu dependensi: pg)
  src/server.js         HTTP server, routing API, header keamanan, file statis
  src/auth.js           login email/NIS+PIN, sesi, reset password, undangan, akun
  src/data.js           penyimpanan record + kontrol akses per peran + validasi
  src/perms.js          peta hak akses per peran
  src/finance.js        laporan keuangan resmi (memakai shared/finance-core.js)
  src/notify.js         antrean & penjadwal notifikasi email/WA
  src/files.js          upload bukti/tugas (cek tipe & hak akses)
  src/system.js         galat & status sistem (monitoring)
  src/privacy.js        ekspor & anonimisasi data (UU PDP)
  src/ai.js             integrasi Claude API
  src/mailer.js         SMTP (Gmail) tanpa dependensi
  shared/finance-core.js  mesin hitung keuangan (dipakai server & browser)
  test/                 uji emas keuangan (npm test)
  src/db.js, pgwire.js  akses PostgreSQL + migrasi (driver bawaan untuk uji lokal)
  sql/                  migrasi bernomor (jangan ubah file lama; buat file baru)
  public/               frontend hasil build: index.html, app.<hash>.js/.css, sw.js (jangan edit langsung)
web/                    sumber frontend (handlers.js, course.js, finance.js, api.js, features.js, pwa.js, css, html)
deploy/                 Nginx, skrip pembuatan akun database
scripts/                install, backup, verify-backup, restore, update
tools/build.py          rakit web/ → server/public/ (tanpa script inline, untuk CSP ketat)
tools/test_e2e.py       uji end-to-end (server + PostgreSQL + browser)
docs/                   DEPLOYMENT, SECURITY, REGRESSION-CHECKLIST
arsip/                  file asli & versi offline v1
```

## Pengembangan

```bash
python3 tools/build.py                  # setelah mengubah web/
cd server && npm run check && npm test  # cek sintaks + 19 uji emas keuangan
python3 tools/test_e2e.py               # 164 uji end-to-end (server + PostgreSQL + browser)
```

`test_e2e.py` membutuhkan PostgreSQL lokal (port 55432) dengan role `hdstar_owner` dan `hdstar_app`. Lihat bagian atas file tersebut.
