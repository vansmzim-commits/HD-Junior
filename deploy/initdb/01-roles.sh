#!/bin/sh
# Dijalankan otomatis SEKALI oleh image postgres saat volume database masih kosong.
# Membuat 2 akun: pemilik skema (untuk migrasi) dan akun aplikasi (hak minimum).
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
CREATE ROLE hdstar_owner LOGIN PASSWORD '${DB_OWNER_PASSWORD}';
CREATE ROLE hdstar_app LOGIN PASSWORD '${DB_APP_PASSWORD}' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE hdstar OWNER hdstar_owner;
REVOKE ALL ON DATABASE hdstar FROM PUBLIC;
GRANT CONNECT ON DATABASE hdstar TO hdstar_app;
SQL
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname hdstar <<SQL
REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO hdstar_owner;
SQL
