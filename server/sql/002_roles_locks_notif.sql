-- HD Junior v2.1: peran terpisah, tutup buku, 2FA email, notifikasi, file, monitoring.
SET search_path = hdjunior;

-- Peran staf: pimpinan (semua + persetujuan), akademik, keuangan, tutor.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
UPDATE users SET role = 'pimpinan' WHERE role = 'admin';
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('pimpinan','akademik','keuangan','tutor'));

-- Koleksi baru: konfirmasi pembayaran dari orang tua & pengumpulan tugas siswa.
ALTER TABLE records DROP CONSTRAINT IF EXISTS records_collection_check;
ALTER TABLE records ADD CONSTRAINT records_collection_check CHECK (collection IN
  ('config','tutor','kelas','siswa','presensi','nilai','tugas','pengumuman','materi','pendaftar','payments','expenses','konfirmasi','pengumpulan'));
CREATE INDEX IF NOT EXISTS records_siswa_idx ON records ((data->>'siswaId')) WHERE deleted_at IS NULL;

-- Tutup buku bulanan.
CREATE TABLE period_locks (
  month      text PRIMARY KEY CHECK (month ~ '^\d{4}-\d{2}$'),
  locked_at  timestamptz NOT NULL DEFAULT now(),
  locked_by  text NOT NULL,
  note       text
);

-- Verifikasi dua langkah (kode via email) & perangkat tepercaya.
CREATE TABLE login_challenges (
  id_hash     text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash   text NOT NULL,
  remember    boolean NOT NULL DEFAULT false,
  attempts    int NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE trusted_devices (
  token_hash  text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_agent  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL
);

-- Antrian & log notifikasi (WA / email). dedupe_key mencegah pesan ganda.
CREATE TABLE notifications (
  id          bigserial PRIMARY KEY,
  dedupe_key  text UNIQUE,
  kind        text NOT NULL,
  channel     text NOT NULL CHECK (channel IN ('wa','email')),
  target      text NOT NULL,
  siswa_id    text,
  subject     text,
  body        text NOT NULL,
  status      text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed','skipped')),
  error       text,
  attempts    int NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  sent_at     timestamptz
);
CREATE INDEX notifications_status_idx ON notifications (status, created_at);

-- File unggahan (bukti transfer, jawaban tugas). Isi file disimpan di volume, bukan di DB.
CREATE TABLE files (
  id          text PRIMARY KEY,
  owner_kind  text NOT NULL,
  owner_id    text NOT NULL,
  siswa_id    text,
  purpose     text NOT NULL CHECK (purpose IN ('bukti_bayar','tugas')),
  name        text,
  mime        text NOT NULL,
  size        int NOT NULL,
  sha256      text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz
);

-- Monitoring: galat server/browser & status sistem (mis. hasil backup terakhir).
CREATE TABLE system_errors (
  id          bigserial PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  source      text NOT NULL CHECK (source IN ('server','client')),
  message     text NOT NULL,
  detail      text,
  path        text,
  user_label  text,
  resolved_at timestamptz
);
CREATE INDEX system_errors_open_idx ON system_errors (at DESC) WHERE resolved_at IS NULL;
CREATE TABLE system_status (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hdjunior_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, DELETE ON period_locks TO hdjunior_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON login_challenges, trusted_devices, notifications, files, system_status TO hdjunior_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON system_errors TO hdjunior_app';
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA hdjunior TO hdjunior_app';
  END IF;
END $$;
