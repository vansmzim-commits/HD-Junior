#!/bin/sh
# Dijalankan otomatis SEKALI oleh image postgres saat volume database masih kosong.
# Membuat 2 akun: pemilik skema (untuk migrasi) dan akun aplikasi (hak minimum).
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
CREATE ROLE hdjunior_owner LOGIN PASSWORD '${DB_OWNER_PASSWORD}';
CREATE ROLE hdjunior_app LOGIN PASSWORD '${DB_APP_PASSWORD}' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE hdjunior OWNER hdjunior_owner;
REVOKE ALL ON DATABASE hdjunior FROM PUBLIC;
GRANT CONNECT ON DATABASE hdjunior TO hdjunior_app;
SQL
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname hdjunior <<SQL
REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO hdjunior_owner;
SQL
