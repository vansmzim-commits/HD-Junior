#!/usr/bin/env bash
# Pulihkan database dari file backup: bash scripts/restore.sh /var/backups/hdjunior/hdjunior-XXXX.sql.gz
# PERINGATAN: seluruh data sekarang diganti isi backup. Backup data sekarang dibuat dulu otomatis.
set -euo pipefail
cd "$(dirname "$0")/.."
F="${1:?Pemakaian: bash scripts/restore.sh <file.sql.gz>}"
[ -f "$F" ] || { echo "File tidak ada: $F"; exit 1; }
read -r -p "Ketik PULIHKAN untuk mengganti seluruh data dengan $F: " ok; [ "$ok" = "PULIHKAN" ] || exit 1
bash scripts/backup.sh
docker compose stop app
docker compose exec -T db psql -U postgres -d hdjunior -v ON_ERROR_STOP=1 -c "DROP SCHEMA IF EXISTS hdjunior CASCADE;"
gunzip -c "$F" | docker compose exec -T db psql -U postgres -d hdjunior -v ON_ERROR_STOP=1 -q
docker compose run --rm migrate
docker compose start app
echo "Pemulihan selesai."
