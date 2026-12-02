-- v2.4: integrasi n8n (kunci API & webhook keluar).
SET search_path = hdjunior;

CREATE TABLE IF NOT EXISTS api_keys (
  id            text PRIMARY KEY,
  name          text NOT NULL,
  key_hash      text NOT NULL UNIQUE,      -- SHA-256 dari kunci; kunci asli hanya ditampilkan sekali
  prefix        text NOT NULL,             -- 8 karakter awal untuk dikenali di layar
  scopes        text[] NOT NULL DEFAULT '{}',
  created_by    text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  last_ip       text,
  revoked_at    timestamptz
);
GRANT SELECT, INSERT, UPDATE ON api_keys TO hdjunior_app;

-- Kotak keluar webhook: kabar disimpan dulu, lalu dikirim & diulang bila n8n sedang tidak bisa dihubungi.
CREATE TABLE IF NOT EXISTS webhook_outbox (
  id          bigserial PRIMARY KEY,
  event       text NOT NULL,
  payload     jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  attempts    int NOT NULL DEFAULT 0,
  next_at     timestamptz NOT NULL DEFAULT now(),
  sent_at     timestamptz,
  last_status int,
  last_error  text
);
CREATE INDEX IF NOT EXISTS webhook_outbox_due_idx ON webhook_outbox (next_at) WHERE sent_at IS NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON webhook_outbox TO hdjunior_app;
GRANT USAGE ON SEQUENCE webhook_outbox_id_seq TO hdjunior_app;
