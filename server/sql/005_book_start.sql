-- v2.4.1: awal pembukuan. Data lama (aplikasi Finance) tidak punya bulan mulai tagih, sehingga semua
-- siswa ikut "ditagih" di bulan-bulan sebelum sistem dipakai. Untuk data yang sudah ada, awal pembukuan
-- diisi otomatis dengan bulan SPP pertama yang benar-benar dicatat. Bisa diubah di Pengaturan Keuangan.
SET search_path = hdjunior;
UPDATE records r
   SET data = r.data || jsonb_build_object('bookStart', s.m), version = r.version + 1, updated_at = now(), updated_by = 'migrasi:005'
  FROM (SELECT min(data->>'month') AS m FROM records
         WHERE collection = 'payments' AND deleted_at IS NULL AND data->>'type' = 'SPP'
           AND NOT (data ? 'void') AND (data->>'month') ~ '^\d{4}-\d{2}$') s
 WHERE r.collection = 'config' AND r.id = 'finSettings' AND s.m IS NOT NULL
   AND coalesce(r.data->>'bookStart', '') = '';
