// Hak akses per peran. Satu-satunya sumber aturan di server; browser menerima salinannya
// (lewat /api/data → me.perms) hanya untuk menyembunyikan menu.
export const STAFF_ROLES = ['pimpinan', 'akademik', 'keuangan', 'tutor'];
export const ROLE_LABEL = { pimpinan: 'Pimpinan', akademik: 'Admin Akademik', keuangan: 'Keuangan', tutor: 'Tutor', siswa: 'Siswa', ortu: 'Orang Tua' };

const P = {
  accounts:    ['pimpinan'],                          // kelola akun staf
  audit:       ['pimpinan'],                          // jejak aktivitas
  system:      ['pimpinan'],                          // kesehatan sistem, uji email/AI
  approve:     ['pimpinan'],                          // setujui pembayaran founder
  closeBooks:  ['pimpinan'],                          // tutup / buka buku bulanan
  finSettings: ['pimpinan'],                          // persentase alokasi & porsi founder
  finance:     ['pimpinan', 'keuangan'],              // menu keuangan lengkap, pengeluaran, void
  billing:     ['pimpinan', 'keuangan', 'akademik'],  // tagihan SPP & catat pembayaran siswa
  academic:    ['pimpinan', 'akademik'],              // siswa, tutor, kelas, nilai, PSB, pengumuman
  pins:        ['pimpinan', 'akademik'],              // buat/reset PIN siswa & ortu
  confirmPay:  ['pimpinan', 'keuangan', 'akademik'],  // verifikasi konfirmasi bayar dari ortu
  notify:      ['pimpinan', 'keuangan', 'akademik'],  // kirim email/WA & lihat log notifikasi
  privacy:     ['pimpinan'],                          // ekspor / anonimkan data siswa (UU PDP)
  aiAssistant: ['pimpinan', 'keuangan', 'akademik'],
  aiFinance:   ['pimpinan', 'keuangan'],
  aiDraft:     ['pimpinan', 'keuangan', 'akademik', 'tutor'],
  aiRapor:     ['pimpinan', 'akademik', 'tutor']
};
export const can = (me, perm) => !!me && (P[perm] || []).includes(me.role);
export const permsOf = role => Object.keys(P).filter(k => P[k].includes(role));
export const rolesWith = perm => P[perm] || [];
