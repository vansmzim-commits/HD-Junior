-- v2.5: revisi keuangan (Dana Usaha 20%, cuti berperiode). Tidak menghapus/merombak data.
SET search_path = hdjunior;

-- 1) Siswa berstatus Cuti dari data lama (tanpa periode cuti): buat periode cuti terbuka yang
--    dimulai di bulan berhenti ditagih (bila ada) atau di awal pembukuan — perilaku tagihan tetap sama.
UPDATE records r
   SET data = r.data || jsonb_build_object('cuti', jsonb_build_array(jsonb_build_object(
         'dari', coalesce(nullif(r.data->>'berhentiSpp',''), nullif(f.book,''), to_char(now() AT TIME ZONE 'Asia/Jakarta','YYYY-MM')),
         'dicatat', 'migrasi:006'))),
       version = r.version + 1, updated_at = now(), updated_by = 'migrasi:006'
  FROM (SELECT coalesce((SELECT data->>'bookStart' FROM records WHERE collection='config' AND id='finSettings'), '') AS book) f
 WHERE r.collection = 'siswa' AND r.deleted_at IS NULL AND r.data->>'status' = 'Cuti'
   AND jsonb_typeof(r.data->'cuti') IS DISTINCT FROM 'array';

-- 2) Tarif Dana Usaha & Management Fee per periode. Bulan-bulan yang sudah berjalan memakai tarif lama
--    (Operasional + Growth); Dana Usaha 20% & Management Fee 5% berlaku mulai Desember 2026.
--    Bisa diubah di Pengaturan Keuangan.
UPDATE records
   SET data = data || jsonb_build_object('rateHistory', jsonb_build_array(
         jsonb_build_object('from','2000-01','business', coalesce((data->>'opex')::numeric,15) + coalesce((data->>'growth')::numeric,10), 'mgmt', coalesce((data->>'mgmt')::numeric,5)),
         jsonb_build_object('from','2026-12','business', 20, 'mgmt', 5))),
       version = version + 1, updated_at = now(), updated_by = 'migrasi:006'
 WHERE collection = 'config' AND id = 'finSettings' AND NOT (data ? 'rateHistory')
   AND EXISTS (SELECT 1 FROM records WHERE collection='payments' AND deleted_at IS NULL);
