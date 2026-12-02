# Panduan Pasang HD Junior di VPS Baru

Waktu: ±30–45 menit. Ikuti urutannya.

## 1. Siapkan VPS & domain

- **VPS**: Ubuntu 24.04, minimal 1 vCPU / 2 GB RAM / 25 GB SSD. Contoh penyedia: IDCloudHost, Biznet Gio, DewaWeb, atau DigitalOcean/Vultr region Singapura.
- **Domain/subdomain**: misalnya `app.hdjunior.id`. Di pengelola DNS, buat **A record** `app` yang mengarah ke IP VPS, lalu tunggu 5–30 menit.
- Login ke VPS: `ssh root@IP-VPS`.

## 2. Pengamanan dasar VPS (disarankan)

```bash
adduser hdjunior && usermod -aG sudo hdjunior          # user non-root
# Dari laptop Anda: ssh-copy-id hdjunior@IP-VPS     # login pakai kunci SSH
# Lalu di VPS: matikan login password & root di /etc/ssh/sshd_config:
#   PasswordAuthentication no
#   PermitRootLogin no
sudo systemctl restart ssh
sudo apt install -y unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades
```

## 3. Ambil kode & pasang

```bash
sudo apt install -y git
sudo git clone https://github.com/vansmzim-commits/HD-Junior.git /opt/hdjunior
cd /opt/hdjunior
sudo bash scripts/install.sh app.hdjunior.id email-anda@gmail.com
```

Skrip ini otomatis:
- memasang Docker, Nginx, dan Certbot;
- menyalakan firewall yang hanya membuka port 22, 80, dan 443;
- membuat file `.env` berisi password database acak dan **KODE SETUP** (ditampilkan di layar dan tersimpan di `.env` sebagai `SETUP_TOKEN`);
- menjalankan container `db`, `migrate`, dan `app`;
- memasang Nginx dan sertifikat HTTPS gratis dari Let's Encrypt;
- menjadwalkan backup database setiap hari pukul 02.30 WIB ke `/var/backups/hdjunior`.

**Server yang sudah memakai Caddy** (misalnya untuk n8n): Nginx tidak bisa berjalan karena port 80/443 dipakai Caddy. Matikan Nginx (`systemctl disable --now nginx`), tambahkan isi `deploy/caddy-hdjunior.caddy` ke `/etc/caddy/Caddyfile`, lalu `systemctl reload caddy`. Caddy mengurus HTTPS sendiri, jadi certbot tidak diperlukan.

Kalau repo masih **private**, clone dengan Personal Access Token: `git clone https://<token>@github.com/vansmzim-commits/HD-Junior.git`.

## 4. Buat akun admin pertama

1. Buka `https://app.hdjunior.id`. Halaman **Buat Akun Admin Pertama** akan muncul.
2. Isi KODE SETUP, nama, email, dan password (minimal 10 karakter, berisi huruf dan angka).
3. Setelah berhasil, **matikan kode setup**:
   ```bash
   cd /opt/hdjunior && sudo nano .env      # kosongkan baris SETUP_TOKEN=
   sudo docker compose up -d
   ```
4. (Opsional, untuk demo/latihan) isi **data dummy HD Junior**. Perintah ini menghapus semua data lembaga lalu mengisi data contoh; akun admin tetap ada:
   ```bash
   cd /opt/hdjunior && sudo docker compose exec app node src/cli.js demo-data --ya-hapus-semua
   ```
   Saat siap dipakai sungguhan, ganti atau hapus data contoh lewat menu masing-masing (Data Siswa, Kelas, Pemasukan, dst.).

## 5. Aktifkan email (Gmail)

1. Pakai akun Gmail lembaga, misalnya `hdjunior.course@gmail.com`, lalu aktifkan **Verifikasi 2 Langkah**.
2. Buka https://myaccount.google.com/apppasswords dan buat App Password dengan nama "HD Junior". Simpan 16 huruf yang muncul.
3. Isi bagian ini di `.env`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=hdjunior.course@gmail.com
   SMTP_PASS=abcdefghijklmnop
   SMTP_FROM=hdjunior.course@gmail.com
   ```
4. Jalankan `sudo docker compose up -d`. Status email bisa dicek di *Pengaturan & Backup* → bagian Keamanan.

Batas Gmail sekitar 500 email per hari, sudah cukup untuk undangan, reset password, dan pengingat SPP.

## 6. Aktifkan AI (Claude)

**Pakai OpenRouter:** buat key di https://openrouter.ai/keys (isi credits), lalu jalankan `bash scripts/wizard.sh` dan tempel key `sk-or-...` saat ditanya. Model bawaan `anthropic/claude-sonnet-5` (ubah lewat `OPENROUTER_MODEL`).

**Atau langsung Anthropic:**

1. Buat akun di https://console.anthropic.com, isi saldo (billing), lalu buat **API key**.
2. Di `.env`, isi `ANTHROPIC_API_KEY=sk-ant-...`. Ubah juga `AI_DAILY_LIMIT` (batas pemakaian per pengguna per hari) bila perlu.
3. Jalankan `sudo docker compose up -d`. Menu **Asisten AI** dan tombol ✨ akan muncul.

Biaya mengikuti pemakaian. Rekap pemakaian per pengguna tercatat di tabel `hdjunior.ai_usage`.

## 7. Peran & verifikasi 2 langkah

- Admin pertama otomatis menjadi **Pimpinan**. Buat akun lain di menu **Akun Pengguna**: *Pimpinan* (founder/pemilik), *Keuangan* (bendahara), *Admin Akademik* (TU), dan *Tutor* (dari Data Tutor).
- Jika ada pembayaran ke founder, buat **minimal dua akun Pimpinan**. Pembayaran ke founder akan menunggu persetujuan pimpinan lain. Dengan hanya satu pimpinan, pembayaran disetujui otomatis.
- Verifikasi 2 langkah (`REQUIRE_2FA=true` di `.env`) aktif begitu email SMTP berfungsi. Kode dikirim ke email staf saat login dari perangkat baru.

## 8. WhatsApp API (opsional)

1. Daftar di penyedia WA API lokal, misalnya **Fonnte** (fonnte.com), lalu hubungkan nomor WA lembaga dan salin **token**-nya.
2. Isi di `.env`:
   ```
   WA_PROVIDER=fonnte
   WA_TOKEN=token-dari-fonnte
   WA_BASE_URL=https://api.fonnte.com
   ```
3. Jalankan `sudo docker compose up -d`, buka **Kesehatan Sistem**, lalu tekan **Kirim WA uji**.
4. Atur jadwal pengingat di menu **Notifikasi Otomatis**: berapa hari sebelum/sesudah jatuh tempo SPP, kabar alpa, ringkasan mingguan, dan kanal (email/WA).

Tanpa WA API, tombol WhatsApp tetap membuka WA di perangkat untuk dikirim manual.

## 9. Backup ke luar VPS (Google Drive) & uji pulih

```bash
sudo apt install -y rclone
sudo rclone config            # buat remote bernama "gdrive" (tipe: drive), ikuti petunjuknya
sudo crontab -e               # di baris hdjunior-backup, tambahkan di depan "bash scripts/backup.sh":
                              #   RCLONE_REMOTE=gdrive:HDJuniorBackup
sudo RCLONE_REMOTE=gdrive:HDJuniorBackup bash scripts/backup.sh   # uji sekali
```

- Opsional enkripsi: impor kunci publik GPG, lalu tambahkan `BACKUP_GPG_RECIPIENT=email` di baris crontab yang sama.
- Hasil setiap backup (berhasil atau gagal) tampil di **Kesehatan Sistem**. Pimpinan juga mendapat email bila backup gagal atau tidak berjalan lebih dari 36 jam.
- **Uji pulih sebulan sekali**: `sudo bash scripts/verify-backup.sh`. Skrip ini memulihkan backup terbaru ke database sementara, tanpa menyentuh data asli.

## 10. Pemantauan

- Daftar gratis di **UptimeRobot** (uptimerobot.com) dan pantau `https://app.hdjunior.id/api/health` (keyword `"ok":true`) tiap 5 menit, dengan notifikasi ke email/Telegram.
- Menu **Kesehatan Sistem** menampilkan galat server dan browser, login gagal, sesi aktif, dan pemakaian AI.

## 11. Verifikasi di server uji (sebelum dipakai)

Sebaiknya pasang dulu di subdomain uji, misalnya `uji.hdjunior.id`, lalu:
1. Buat admin, lalu tekan **Kirim email uji**, **Tes AI**, dan **Kirim WA uji** di Kesehatan Sistem. Ketiganya harus berhasil.
2. Impor backup data lama, lalu cocokkan angka Laporan Keuangan beberapa bulan dengan aplikasi lama.
3. Jalankan `scripts/backup.sh` dan `scripts/verify-backup.sh`.
4. Ikuti [REGRESSION-CHECKLIST.md](REGRESSION-CHECKLIST.md), lalu pasang di domain utama.

## 12. Pindahkan data lama

1. Login sebagai admin, buka **Pengaturan & Backup**, lalu pilih **Gabungkan Data dari Aplikasi Lama**.
2. Pilih `HD_Junior_Finance_Backup.json` (dari HD Junior Finance) dan/atau `hdjunior-backup-….json` (dari HD Junior Course atau versi offline v1).
3. Lengkapi NIS, level, kelas, dan data orang tua di Data Siswa.
4. Buat **PIN** siswa dan orang tua dengan tombol 🔑 di Data Siswa, lalu kirim via WhatsApp.
5. Buat **akun tutor** (email) di Data Tutor atau menu Akun Pengguna.

## 13. Operasional harian

| Kebutuhan | Perintah (di `/opt/hdjunior`) |
|---|---|
| Lihat status | `sudo docker compose ps` dan `curl -s 127.0.0.1:3300/api/health` |
| Lihat log | `sudo docker compose logs -f app` |
| Backup manual | `sudo bash scripts/backup.sh` |
| Uji pulih backup | `sudo bash scripts/verify-backup.sh` |
| Pulihkan backup | `sudo bash scripts/restore.sh /var/backups/hdjunior/hdjunior-YYYYMMDD-HHMMSS.sql.gz` |
| Update versi baru | `sudo bash scripts/update.sh` (otomatis backup dulu) |
| Restart | `sudo docker compose restart app` |

Backup yang hanya ada di VPS ikut hilang kalau VPS rusak, jadi pastikan salinan Google Drive (bagian 9) aktif.

## 14. Pemecahan masalah

- **Halaman tidak terbuka**: cek DNS dengan `ping app.hdjunior.id`, cek Nginx dengan `sudo nginx -t`, lalu cek container dengan `sudo docker compose ps`.
- **"Sesi berakhir" terus-menerus**: pastikan situs dibuka lewat **https**, karena cookie Secure tidak berfungsi di http.
- **Email tidak terkirim**: pastikan App Password benar dan Verifikasi 2 Langkah aktif, lalu lihat `docker compose logs app | grep mail`.
- **Kode verifikasi tidak datang**: cek folder spam, lalu tekan *Kirim email uji* di Kesehatan Sistem. Dalam keadaan darurat, set `REQUIRE_2FA=false` lalu `docker compose up -d`.
- **WA gagal**: cek token dan pastikan nomor di dashboard Fonnte masih terhubung.
- **AI galat 401**: API key salah atau saldo Anthropic habis.
- **Lupa password admin satu-satunya**: gunakan *Lupa password* (butuh email aktif). Kalau email belum aktif, admin lain bisa membuat link reset di menu Akun Pengguna.
