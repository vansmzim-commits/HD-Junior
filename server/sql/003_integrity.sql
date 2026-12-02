-- v2.3: integritas data (NIS unik, nomor kuitansi urut, index pencarian).
SET search_path = hdjunior;

-- Penomoran urut (kuitansi per tahun, NIS) yang aman dipakai bersamaan.
CREATE TABLE IF NOT EXISTS counters (
  name   text PRIMARY KEY,
  value  bigint NOT NULL DEFAULT 0
);
GRANT SELECT, INSERT, UPDATE ON counters TO hdjunior_app;

-- NIS unik untuk siswa yang masih ada. Dibuat hanya bila data lama tidak punya NIS kembar
-- (bila ada, server tetap menolak NIS kembar baru; admin perlu merapikan data lama).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM records WHERE collection='siswa' AND deleted_at IS NULL AND coalesce(data->>'nis','')<>''
    GROUP BY upper(data->>'nis') HAVING count(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS records_nis_uq ON records (upper(data->>'nis'))
      WHERE collection='siswa' AND deleted_at IS NULL AND coalesce(data->>'nis','')<>'';
  ELSE
    RAISE NOTICE 'NIS kembar ditemukan; index unik NIS belum dibuat.';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS records_student_idx ON records ((data->>'studentId')) WHERE deleted_at IS NULL AND collection='payments';
CREATE INDEX IF NOT EXISTS records_paymonth_idx ON records ((data->>'month')) WHERE deleted_at IS NULL AND collection='payments';
CREATE INDEX IF NOT EXISTS records_tutor_idx ON records ((data->>'tutorId')) WHERE deleted_at IS NULL AND collection='kelas';
CREATE INDEX IF NOT EXISTS audit_record_idx ON audit_log (collection, record_id, id DESC);
