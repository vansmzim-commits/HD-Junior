-- HD Junior — skema awal
-- Dijalankan otomatis oleh server saat start (lihat src/migrate.js) memakai akun pemilik database.
-- Aplikasi berjalan dengan role terbatas `hdjunior_app` (lihat bagian GRANT di bawah).

CREATE SCHEMA IF NOT EXISTS hdjunior;
SET search_path = hdjunior;

-- Akun staf (manajemen & tutor): login email + password.
CREATE TABLE users (
  id               text PRIMARY KEY,
  email            text NOT NULL,
  name             text NOT NULL,
  role             text NOT NULL CHECK (role IN ('admin','tutor')),
  tutor_id         text,                       -- relasi ke record tutor (untuk role tutor)
  password_hash    text,                       -- NULL = undangan belum diterima
  must_change_password boolean NOT NULL DEFAULT false,
  active           boolean NOT NULL DEFAULT true,
  failed_attempts  int NOT NULL DEFAULT 0,
  locked_until     timestamptz,
  session_version  int NOT NULL DEFAULT 1,
  last_login_at    timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email));
CREATE UNIQUE INDEX users_tutor_uq ON users (tutor_id) WHERE tutor_id IS NOT NULL;

-- PIN siswa & orang tua disimpan sebagai hash (tidak pernah dikirim ke browser).
CREATE TABLE student_credentials (
  siswa_id         text PRIMARY KEY,
  pin_siswa_hash   text,
  pin_ortu_hash    text,
  failed_attempts  int NOT NULL DEFAULT 0,
  locked_until     timestamptz,
  session_version  int NOT NULL DEFAULT 1,
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- Sesi login: hanya hash token yang disimpan.
CREATE TABLE sessions (
  token_hash       text PRIMARY KEY,
  kind             text NOT NULL CHECK (kind IN ('staff','siswa','ortu')),
  subject_id       text NOT NULL,              -- users.id atau siswa_id
  session_version  int NOT NULL,
  ip               text,
  user_agent       text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  last_seen_at     timestamptz NOT NULL DEFAULT now(),
  expires_at       timestamptz NOT NULL,
  revoked_at       timestamptz
);
CREATE INDEX sessions_subject_idx ON sessions (kind, subject_id) WHERE revoked_at IS NULL;

-- Token sekali pakai untuk reset password & undangan akun.
CREATE TABLE auth_tokens (
  token_hash       text PRIMARY KEY,
  user_id          text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose          text NOT NULL CHECK (purpose IN ('reset','invite')),
  expires_at       timestamptz NOT NULL,
  used_at          timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- Data aplikasi (siswa, kelas, presensi, nilai, keuangan, dst.) sebagai record JSON
-- per koleksi, dengan versi untuk mencegah tulis-timpa antar pengguna.
CREATE TABLE records (
  collection       text NOT NULL,
  id               text NOT NULL,
  data             jsonb NOT NULL,
  version          int NOT NULL DEFAULT 1,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  updated_by       text,
  deleted_at       timestamptz,
  PRIMARY KEY (collection, id),
  CHECK (collection IN ('config','tutor','kelas','siswa','presensi','nilai','tugas','pengumuman','materi','pendaftar','payments','expenses')),
  CHECK (length(id) BETWEEN 1 AND 80)
);
CREATE INDEX records_live_idx ON records (collection) WHERE deleted_at IS NULL;
CREATE INDEX records_kelas_idx ON records ((data->>'kelasId')) WHERE deleted_at IS NULL;

-- Jejak audit: hanya boleh ditambah (role aplikasi tidak punya hak UPDATE/DELETE).
CREATE TABLE audit_log (
  id               bigserial PRIMARY KEY,
  at               timestamptz NOT NULL DEFAULT now(),
  actor_kind       text,
  actor_id         text,
  actor_label      text,
  action           text NOT NULL,
  collection       text,
  record_id        text,
  detail           jsonb,
  ip               text
);
CREATE INDEX audit_at_idx ON audit_log (at DESC);

-- Pemakaian AI (untuk batas harian & biaya).
CREATE TABLE ai_usage (
  id               bigserial PRIMARY KEY,
  at               timestamptz NOT NULL DEFAULT now(),
  user_id          text NOT NULL,
  feature          text NOT NULL,
  input_tokens     int NOT NULL DEFAULT 0,
  output_tokens    int NOT NULL DEFAULT 0,
  ok               boolean NOT NULL DEFAULT true
);
CREATE INDEX ai_usage_user_day_idx ON ai_usage (user_id, at);

-- Hak akses role aplikasi (dibuat oleh deploy/initdb). Prinsip hak minimum:
-- tidak boleh DDL, tidak boleh mengubah/menghapus jejak audit.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hdjunior_app') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA hdjunior TO hdjunior_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON users, student_credentials, sessions, auth_tokens, records, ai_usage TO hdjunior_app';
    EXECUTE 'GRANT SELECT, INSERT ON audit_log TO hdjunior_app';
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA hdjunior TO hdjunior_app';
  END IF;
END $$;
