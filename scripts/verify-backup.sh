#!/usr/bin/env bash
# Uji pemulihan backup TANPA menyentuh data asli: backup terbaru dipulihkan ke container
# PostgreSQL sementara, lalu jumlah record dihitung. Jalankan sebulan sekali.
#   bash scripts/verify-backup.sh [file.sql.gz]
set -euo pipefail
cd "$(dirname "$0")/.."
F="${1:-$(ls -t /var/backups/hdjunior/hdjunior-*.sql.gz 2>/dev/null | head -1)}"
[ -f "$F" ] || { echo "Tidak ada file backup (.sql.gz). Backup terenkripsi: dekripsi dulu dengan gpg -d."; exit 1; }
NAME=hdjunior-verify-$$
docker run -d --rm --name "$NAME" -e POSTGRES_PASSWORD=verify postgres:17-alpine >/dev/null
trap 'docker rm -f "$NAME" >/dev/null 2>&1' EXIT
for i in $(seq 1 30); do docker exec "$NAME" pg_isready -U postgres >/dev/null 2>&1 && break; sleep 1; done
docker exec "$NAME" psql -U postgres -qc "CREATE ROLE hdjunior_owner; CREATE ROLE hdjunior_app;" >/dev/null
gunzip -c "$F" | docker exec -i "$NAME" psql -U postgres -q -v ON_ERROR_STOP=1 >/dev/null
echo "Backup $F berhasil dipulihkan ke database uji. Isi:"
docker exec "$NAME" psql -U postgres -c "SELECT collection, count(*) FROM hdjunior.records WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 1;"
docker exec "$NAME" psql -U postgres -Atc "SELECT 'Migrasi terakhir: '||max(name) FROM hdjunior.schema_migrations;"
