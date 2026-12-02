# Checklist Sebelum Rilis

Jalankan otomatis dulu: `python3 tools/build.py && (cd server && npm run check && npm test) && python3 tools/test_e2e.py` (104 uji), lalu cek manual di server uji (staging):

**Login & akun**
- [ ] Setup admin pertama memakai SETUP_TOKEN; percobaan setup kedua ditolak
- [ ] Login staf dengan email; salah password 8 kali membuat akun terkunci
- [ ] Lupa password: email masuk, link berfungsi sekali, link kedaluwarsa ditolak
- [ ] Undangan tutor: email masuk, tutor membuat password, lalu login
- [ ] Login siswa & orang tua dengan NIS + PIN; reset PIN membuat sesi lama keluar
- [ ] Menonaktifkan akun langsung mengeluarkan semua sesi akun itu

- [ ] Login pimpinan dari browser baru meminta kode email; centang "ingat perangkat" lalu login ulang tanpa kode

**Hak akses**
- [ ] Keuangan: menu keuangan saja, tidak bisa tutup buku / kelola akun
- [ ] Admin Akademik: bisa catat SPP, tidak melihat pengeluaran/profit
- [ ] Tutor hanya melihat siswa kelasnya, tanpa menu keuangan
- [ ] Orang tua hanya melihat anak sendiri dan riwayat SPP-nya

**Data**
- [ ] Tambah/edit/hapus siswa, kelas, presensi, nilai, lalu reload: data tetap ada
- [ ] Dua admin mengedit data yang sama: muncul peringatan konflik, data tidak tertimpa

**Keuangan & cetak**
- [ ] Tagihan SPP → Catat Bayar → Bukti; Pemasukan/Pengeluaran; Fee Mengajar; Profit Sharing; Laporan Keuangan (cetak A4)
- [ ] Rapor, sertifikat, kwitansi, dan slip mencetak hanya isi modal

- [ ] Batalkan (void) transaksi: tercoret, tidak terhitung, alasan tercatat
- [ ] Tutup buku bulan lalu → transaksi bulan itu tidak bisa diubah; buka kembali dengan alasan
- [ ] Bayar profit sharing ke founder → menunggu persetujuan pimpinan lain
- [ ] Ubah daftar founder di Pengaturan Keuangan → angka Management Fee/Profit sesuai

**Fitur v2.1**
- [ ] Orang tua kirim konfirmasi bayar + foto bukti → staf setujui → SPP lunas
- [ ] Siswa kumpulkan tugas (file) → tutor nilai → nilai muncul di rapor
- [ ] Tutor catat kelas pengganti; siswa alpa → orang tua menerima email/WA
- [ ] Notifikasi Otomatis: "Jalankan sekarang" mengantrikan pengingat SPP
- [ ] Kesehatan Sistem: tombol uji email, WA, AI berhasil; status backup hijau
- [ ] Privasi Data: ekspor siswa, anonimkan siswa nonaktif
- [ ] Pasang sebagai aplikasi di HP (PWA); matikan internet → data terakhir tetap tampil
- [ ] Konsol browser tidak menampilkan pelanggaran CSP

**v2.3**
- [ ] Tambah siswa tanpa NIS → NIS terisi otomatis; NIS kembar ditolak
- [ ] Tombol WhatsApp membuka chat untuk nomor yang diawali 08
- [ ] Bayar SPP 3 bulan di muka → 3 baris pembayaran; bayar bulan yang sudah lunas → muncul peringatan
- [ ] Kuitansi bernomor KW-tahun-urut; tombol 🕘 menampilkan riwayat perubahan
- [ ] Ekspor Excel siswa / presensi / buku kas terbuka di Excel / Google Sheets
- [ ] Kelas dengan tutor & jam sama → peringatan bentrok

**Lain-lain**
- [ ] Fitur AI: asisten, catatan rapor, draf pengumuman, pengingat SPP, analisis keuangan
- [ ] Email pengingat ke orang tua (bila email orang tua diisi)
- [ ] Gabungkan backup lama (Finance & Course)
- [ ] Tampilan HP (lebar 390 px): menu bawah & "Lainnya"
- [ ] `scripts/backup.sh` menghasilkan file + salinan di Google Drive; `scripts/verify-backup.sh` lulus; `scripts/restore.sh` memulihkan dengan benar
- [ ] `/api/health` menunjukkan db ok, email & AI sesuai konfigurasi
