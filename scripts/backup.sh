#!/usr/bin/env bash
# Backup database & file unggahan HD Junior. Simpan 14 hari di VPS + (opsional) salin ke Google Drive.
#   BACKUP_GPG_RECIPIENT=email   → backup dienkripsi GPG (kunci publik penerima harus sudah diimpor)
#   RCLONE_REMOTE=gdrive:HDJuniorBackup → salin ke luar VPS dengan rclone (lihat docs/DEPLOYMENT.md)
# Status hasil backup dicatat ke aplikasi (menu Kesehatan Sistem); bila gagal, pimpinan diberi email.
set -uo pipefail
cd "$(dirname "$0")/.."
DIR="${BACKUP_DIR:-/var/backups/hdjunior}"; KEEP="${BACKUP_KEEP_DAYS:-14}"
mkdir -p "$DIR"; chmod 700 "$DIR"; umask 077
TS=$(date +%Y%m%d-%H%M%S)
report(){ docker compose exec -T app node src/cli.js backup-status "$1" "$2" >/dev/null 2>&1 || true; }
fail(){ echo "$(date '+%F %T') BACKUP GAGAL: $1"; report fail "$1"; exit 1; }

OUT="$DIR/hdjunior-$TS.sql.gz"
docker compose exec -T db pg_dump -U postgres -d hdjunior --schema=hdjunior --format=plain | gzip -9 > "$OUT" || fail "pg_dump gagal"
[ -s "$OUT" ] || { rm -f "$OUT"; fail "file backup kosong"; }
gunzip -t "$OUT" || fail "file backup rusak"
FILES="$DIR/hdjunior-uploads-$TS.tar.gz"
docker compose exec -T app tar -C /data -czf - uploads 2>/dev/null > "$FILES" || rm -f "$FILES"
if [ -n "${BACKUP_GPG_RECIPIENT:-}" ]; then
  for f in "$OUT" "$FILES"; do [ -f "$f" ] && { gpg --batch --yes --trust-model always -r "$BACKUP_GPG_RECIPIENT" -o "$f.gpg" -e "$f" && rm -f "$f" || fail "enkripsi GPG gagal"; }; done
  OUT="$OUT.gpg"
fi
if [ -n "${RCLONE_REMOTE:-}" ]; then
  rclone copy "$DIR" "$RCLONE_REMOTE" --include "hdjunior-*$TS*" --quiet || fail "upload ke $RCLONE_REMOTE gagal"
  rclone delete "$RCLONE_REMOTE" --min-age "${BACKUP_REMOTE_KEEP_DAYS:-60}d" --quiet || true
fi
find "$DIR" -name 'hdjunior-*' -mtime +"$KEEP" -delete
SIZE=$(du -h "$OUT" | cut -f1)
report ok "$(basename "$OUT") $SIZE${RCLONE_REMOTE:+ → $RCLONE_REMOTE}"
echo "$(date '+%F %T') backup OK: $OUT ($SIZE)${RCLONE_REMOTE:+ + salinan di $RCLONE_REMOTE}"
