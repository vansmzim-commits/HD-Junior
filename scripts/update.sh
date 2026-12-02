#!/usr/bin/env bash
# Perbarui aplikasi ke versi terbaru di GitHub: bash scripts/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/backup.sh
git pull --ff-only
docker compose up -d --build
APP_PORT=$(grep -E "^APP_PORT=" .env | cut -d= -f2); sleep 5; curl -fsS http://127.0.0.1:${APP_PORT:-3300}/api/health && echo && echo "Update selesai."
