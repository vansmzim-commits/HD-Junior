# Keamanan HD Junior

## Ringkasan kontrol

| Area | Kontrol | Lokasi |
|---|---|---|
| Password staf | scrypt (N=32768, salt acak 16 byte). Minimal 10 karakter, berisi huruf & angka, menolak password umum dan password yang memuat nama email | `server/src/security.js` |
| PIN siswa/ortu | 6 digit acak dari `crypto.randomInt`, disimpan hanya sebagai hash scrypt, ditampilkan sekali ke admin | `auth.js → resetStudentPins` |
| Sesi | Token acak 32 byte, hanya SHA-256-nya yang disimpan di DB. Cookie `HttpOnly; Secure; SameSite=Lax`. Masa berlaku 7 hari (staf) / 30 hari (siswa/ortu). Ganti password, nonaktifkan akun, atau reset PIN langsung mencabut semua sesi | `auth.js` |
| Verifikasi 2 langkah | Pimpinan/Keuangan/Admin Akademik: kode 6 digit via email (berlaku 10 menit, maks. 5 percobaan) saat login dari perangkat baru. Perangkat tepercaya disimpan 30 hari (cookie `hd_dev`, hash di DB) dan dicabut saat ganti/reset password. Atur dengan `REQUIRE_2FA` | `auth.js`, tabel `login_challenges`, `trusted_devices` |
| Peran | 6 peran dengan peta hak akses tunggal. Server menolak (403) semua aksi di luar hak peran; perubahan peran mencabut sesi lama; pimpinan terakhir tidak bisa dihapus/diturunkan | `perms.js`, `auth.js` |
| CSRF | Token per sesi (header `X-CSRF-Token`) + cek header `Origin` untuk semua permintaan yang mengubah data | `server.js → handleApi` |
| Brute force | Per IP: maks. 30 percobaan gagal per 15 menit. Per akun/NIS: maks. 10. Akun staf terkunci 15 menit setelah 8 kali salah; PIN terkunci 15 menit setelah 6 kali salah. Nginx menambah `limit_req` di `/api/auth/` | `auth.js`, `deploy/nginx-hdjunior.conf` |
| Enumerasi akun | "Lupa password" selalu memberi jawaban sama. Verifikasi hash tetap dijalankan walau akun tidak ada, supaya waktu respons tidak membocorkan informasi | `auth.js` |
| Otorisasi | Setiap peran hanya menerima data miliknya (snapshot difilter di server). Setiap perubahan diperiksa per record di server: tutor hanya bisa menulis presensi/nilai/tugas/materi kelasnya; siswa/ortu hanya baca | `data.js` |
| Kontrol keuangan | Transaksi tidak bisa dihapus, hanya **dibatalkan (void)** dengan alasan. **Tutup buku** mengunci bulan (HTTP 423 untuk perubahan); buka kembali hanya pimpinan + alasan. **Maker-checker** untuk pembayaran ke founder: status persetujuan ditentukan server, pencatat tidak bisa menyetujui sendiri. Laporan resmi dihitung di server dengan `finance-core.js` yang sama dengan browser | `data.js`, `finance.js`, `shared/finance-core.js` |
| Integritas relasi | NIS unik (index unik + kunci di server), nomor kuitansi urut dari tabel `counters`, cek keberadaan kelas/tutor/siswa yang dirujuk, penghapusan data yang masih dipakai ditolak (409), void final, koreksi nominal hanya peran keuangan dengan catatan nilai lama → baru di audit | `data.js`, `sql/003_integrity.sql` |
| Integritas data | Versi per record (optimistic locking) mencegah edit bersamaan saling menimpa. Semua perubahan satu sinkronisasi berjalan dalam **satu transaksi** | `data.js → applyChanges` |
| Validasi | Bentuk dan nilai per koleksi divalidasi (nominal > 0, tanggal, nilai 0–100, dst.), ukuran record dibatasi 200 KB dan body 8 MB | `data.js → validate` |
| Database | Role `hdjunior_app` hanya punya SELECT/INSERT/UPDATE/DELETE pada tabel aplikasi; **tidak punya DDL dan tidak bisa UPDATE/DELETE audit_log**. Migrasi berjalan di container terpisah dengan `hdjunior_owner`. Skema `public` dikunci. Autentikasi SCRAM-SHA-256 | `sql/001_init.sql`, `deploy/initdb/` |
| Jaringan | PostgreSQL hanya di jaringan Docker `internal` (tanpa port ke host). App hanya terbuka di `127.0.0.1` di belakang Nginx + HTTPS. Firewall hanya membuka 22/80/443 | `docker-compose.yml`, `scripts/install.sh` |
| Container | Non-root (`USER node`), filesystem read-only, `cap_drop: ALL`, `no-new-privileges`, batas memori | `Dockerfile`, `docker-compose.yml` |
| Header HTTP | CSP ketat: `script-src 'self'` **tanpa `unsafe-inline`** (handler di HTML diubah saat build menjadi `data-on-*` dan dijalankan oleh `web/handlers.js` tanpa `eval`), `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy | `server.js` |
| XSS | Semua data ditampilkan lewat `esc()`. Teks AI di-escape dulu sebelum diformat. Link materi/tugas disaring dari skema `javascript:`/`data:` | `web/` |
| Upload file | Maks. 3 MB, tipe diperiksa dari isi file (magic bytes: JPG/PNG/WEBP/PDF), nama acak, disimpan di volume terpisah dengan mode 0600, diunduh hanya oleh pemilik/staf berwenang dengan `Content-Disposition` dan `nosniff` | `files.js` |
| Privasi (UU PDP) | Persetujuan tercatat saat pendaftaran, kebijakan privasi di aplikasi, ekspor data per siswa, anonimisasi siswa nonaktif (menghapus PIN, file, dan data pribadi), daftar data yang melewati masa simpan | `privacy.js`, menu *Privasi Data* |
| Monitoring | Galat server (500) & galat browser dicatat di `system_errors`, status backup dari skrip backup, halaman *Kesehatan Sistem*, endpoint `/api/health` untuk pemantau uptime | `system.js` |
| Jejak audit | Login, login gagal, penguncian, perubahan akun, reset PIN, email, pertanyaan AI, dan setiap tambah/ubah/hapus data dicatat beserta IP | `audit.js`, menu *Jejak Aktivitas* |
| Rahasia | Semua kunci dan password ada di `.env` (chmod 600, di-`.gitignore`). App hanya menerima variabel yang dibutuhkannya, tidak termasuk password pemilik DB. Kunci AI tidak pernah dikirim ke browser | `docker-compose.yml` |
| Privasi AI | Konteks untuk AI tidak memuat PIN, password, nomor HP, atau email. Ada batas pemakaian harian per pengguna | `ai.js` |
| Backup | `pg_dump` + arsip upload harian, folder `chmod 700`, simpan 14 hari, opsi enkripsi GPG, salinan offsite via rclone, status dilaporkan ke aplikasi, uji pulih dengan `verify-backup.sh` | `scripts/backup.sh`, `scripts/verify-backup.sh` |

## Catatan & keterbatasan yang diketahui

- Pembatas percobaan login disimpan di memori proses, sehingga reset saat app di-restart. Penguncian akun di database tetap berlaku.
- 2FA memakai email. Kalau email staf diretas, 2FA ikut lemah. Pastikan email pimpinan sendiri memakai verifikasi 2 langkah Google.
- Service worker menyimpan salinan data terakhir di perangkat agar bisa dibaca offline. Salinan ini dihapus saat logout, jadi gunakan *Keluar* di perangkat bersama.
- Belum ada payment gateway; bukti transfer diperiksa manusia.

## Prosedur

1. **Jangan pernah** commit `.env`, file backup, atau dump database ke GitHub.
2. Ganti password database bila `.env` pernah bocor: ubah password di Postgres (`ALTER ROLE ... PASSWORD`) dan di `.env`, lalu `docker compose up -d`.
3. Setelah setup admin, **kosongkan `SETUP_TOKEN`**.
4. Nonaktifkan akun staf yang keluar dari lembaga (menu Akun Pengguna). Semua sesinya langsung dicabut.
5. Periksa *Jejak Aktivitas* secara berkala untuk "Login gagal" dan "Akun terkunci".
6. Uji pemulihan backup sebulan sekali: `sudo bash scripts/verify-backup.sh`.
7. Cek menu *Kesehatan Sistem* seminggu sekali (backup, galat, login gagal).
8. Tutup buku setiap awal bulan setelah semua transaksi bulan lalu lengkap.
