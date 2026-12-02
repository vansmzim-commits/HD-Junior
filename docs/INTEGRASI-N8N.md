# Integrasi HD Star ↔ n8n

Semua alamat integrasi ada di `https://hdstar.pilarmas.online/api/integrasi/…` dan memakai **kunci API** di header `x-api-key` (tanpa login/cookie).

## 1. Buat kunci API
1. Login sebagai **Pimpinan** → menu **Integrasi n8n** → **+ Buat Kunci**.
2. Centang hak yang perlu: `lead`, `ringkasan`, `tunggakan`. Sebaiknya satu kunci per workflow/keperluan.
3. Salin kunci (`hds_…`) — **hanya ditampilkan sekali**. Di server yang disimpan hanya hash-nya.
4. Di n8n: *Credentials → New → Header Auth*, Name = `x-api-key`, Value = kunci tadi.

Kunci bisa dicabut kapan saja dari halaman yang sama (langsung tidak berlaku). Batas: 120 permintaan/menit per kunci. Kunci API **tidak** bisa dipakai untuk alamat lain di aplikasi.

## 2. Lead dari chat WA → PSB
`POST /api/integrasi/lead` (hak `lead`)

```json
{ "nama": "Bunda Rara", "wa": "081234567890", "program": "Kids", "sumber": "Konektor", "catatan": "tanya jadwal Sabtu", "ortu": "Rara" }
```
Wajib: `nama`, `wa`. Nomor dirapikan ke format 62. Nomor yang sama dalam 30 hari (dan belum Diterima/Batal) **tidak dibuat ganda** — catatannya ditambahkan ke lead lama.
Balasan: `{ "ok": true, "id": "D…", "duplikat": false }`. Lead muncul di menu **Pendaftaran (PSB)** dengan status *Baru*.

## 3. Ringkasan harian (laporan jam 21.00 & KPI)
`GET /api/integrasi/ringkasan?tanggal=YYYY-MM-DD` (hak `ringkasan`, tanggal opsional = hari ini WIB)

Isi: `siswa` (aktif, cuti, baru hari ini/bulan ini), `pemasukanHariIni` (total, jumlah transaksi, per jenis), `pengeluaranHariIni`, `sppBulanIni` (ditagih, lunas, belumLunas, piutang, tertagih, persenTertagih), `lead` (hari ini, bulan ini, diterima), `presensiHariIni`, `kas` (saldo, kas masuk bulan ini), `profitBulanIni`. Angka dihitung mesin keuangan yang sama dengan layar aplikasi.

## 4. Tunggakan SPP (pengingat lewat Konektor)
`GET /api/integrasi/spp-tunggakan` (hak `tunggakan`) — 12 bulan terakhir, atau `?bulan=YYYY-MM` untuk satu bulan.

```json
{ "jumlahSiswa": 5, "totalTunggakan": 925000, "tanpaNomorWa": 2,
  "siswa": [ { "nis": "HDS-2603", "nama": "…", "kelas": "…", "ortu": "…", "wa": "62812…", "emailOrtu": null,
               "totalTunggakan": 185000, "bulan": [ { "bulan": "2026-10", "tagihan": 185000, "dibayar": 0, "sisa": 185000 } ] } ] }
```
Siswa dengan `wa: null` perlu dilengkapi nomornya di Data Siswa.

## 5. Kabar keluar (webhook) → Telegram & dashboard
Isi di `/opt/hdstar/.env`, lalu `docker compose up -d`:
```
N8N_WEBHOOK_URL=https://n8n.pilarmas.online/webhook/hd-event
N8N_WEBHOOK_SECRET=<rahasia acak, mis. hasil: openssl rand -hex 24>
```
Kabar dikirim sebagai `POST` JSON:
```json
{ "id": 12, "event": "pembayaran.spp", "at": "2026-11-13T08:00:00.000Z", "sumber": "hdstar", "lembaga": "HD Star English Course", "data": { … } }
```
| event | kapan | isi `data` |
|---|---|---|
| `siswa.baru` | siswa ditambahkan | nis, nama, status, level, kelas, tutor, spp, diskon, tanggalMasuk |
| `pembayaran.spp` | SPP dicatat | kuitansi, nominal, metode, tanggal, bulan, siswa{nis,nama,kelas}, lunas, sisa, dicatatOleh |
| `pembayaran.baru` | pendaftaran/modul/lainnya dicatat | kuitansi, jenis, nominal, metode, tanggal, siswa |
| `lead.baru` | lead baru masuk lewat API | nama, program, sumber, tanggal |
| `tes` | tombol *Kirim kabar uji* | pesan |

Header: `x-hd-event`, `x-hd-delivery` (id unik — pakai untuk mencegah proses ganda), dan `x-hd-signature: sha256=<HMAC-SHA256(body, N8N_WEBHOOK_SECRET)>`.
Bila n8n sedang mati, kabar disimpan dan **dikirim ulang otomatis** (1, 5, 15, 60 menit, … sampai 8 kali). Status & tombol *Kirim ulang* ada di menu **Integrasi n8n**.

Contoh cek tanda tangan di node *Code* n8n:
```js
const crypto = require('crypto');
const raw = JSON.stringify($json.body);           // aktifkan "Raw Body" di node Webhook untuk hasil paling tepat
const sig = 'sha256=' + crypto.createHmac('sha256', $env.HD_WEBHOOK_SECRET).update(raw).digest('hex');
if (sig !== $json.headers['x-hd-signature']) throw new Error('Tanda tangan tidak cocok');
return $input.all();
```

## 6. WhatsApp
WA API di aplikasi ini **tidak dipakai**: pesan ke orang tua dikirim lewat Konektor dari n8n, pesan internal lewat bot Telegram. Status "WhatsApp API belum diatur" di Kesehatan Sistem adalah normal.
