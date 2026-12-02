#!/usr/bin/env bash
# Pasang HD Junior di VPS Ubuntu baru (jalankan sebagai root di folder repo):
#   bash scripts/install.sh app.hdjunior.id admin@hdjunior.id
# Langkah: Docker, firewall, file .env dengan password acak, Nginx + HTTPS, backup harian.
set -euo pipefail
DOMAIN="${1:-}"; CERT_EMAIL="${2:-}"
cd "$(dirname "$0")/.."
[ "$(id -u)" = 0 ] || { echo "Jalankan sebagai root (sudo)."; exit 1; }
[ -n "$DOMAIN" ] || { echo "Pemakaian: bash scripts/install.sh <domain> <email-untuk-sertifikat>"; exit 1; }

echo "==> Paket sistem"
apt-get update -qq
apt-get install -y -qq ca-certificates curl nginx certbot python3-certbot-nginx ufw openssl cron >/dev/null
if ! command -v docker >/dev/null; then curl -fsSL https://get.docker.com | sh; fi

echo "==> Firewall"
SSH_PORT=$(ss -tlnp 2>/dev/null | awk '/sshd/ {sub(/.*:/,"",$4); print $4; exit}'); SSH_PORT=${SSH_PORT:-22}
if ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow "$SSH_PORT"/tcp >/dev/null; ufw allow 'Nginx Full' >/dev/null
  echo "    ufw sudah aktif: hanya menambah izin SSH ($SSH_PORT) & HTTP/HTTPS, aturan lain tidak diubah."
elif [ -n "$(ls /etc/nginx/sites-enabled 2>/dev/null | grep -v '^default$')" ]; then
  echo "    Server ini sudah menjalankan situs lain → firewall TIDAK diaktifkan otomatis agar layanan lain tidak terputus."
else
  ufw allow "$SSH_PORT"/tcp >/dev/null; ufw allow 'Nginx Full' >/dev/null; ufw --force enable >/dev/null
  echo "    ufw aktif: hanya SSH ($SSH_PORT), HTTP, HTTPS."
fi

echo "==> File .env"
if [ ! -f .env ]; then
  rnd(){ openssl rand -base64 36 | tr -dc 'A-Za-z0-9' | head -c 32; }
  SETUP=$(rnd)
  sed -e "s#^PUBLIC_URL=.*#PUBLIC_URL=https://${DOMAIN}#" \
      -e "s#^DB_SUPER_PASSWORD=.*#DB_SUPER_PASSWORD=$(rnd)#" \
      -e "s#^DB_OWNER_PASSWORD=.*#DB_OWNER_PASSWORD=$(rnd)#" \
      -e "s#^DB_APP_PASSWORD=.*#DB_APP_PASSWORD=$(rnd)#" \
      -e "s#^SETUP_TOKEN=.*#SETUP_TOKEN=${SETUP}#" \
      -e "s#^SMTP_USER=.*#SMTP_USER=#" -e "s#^SMTP_PASS=.*#SMTP_PASS=#" -e "s#^SMTP_FROM=.*#SMTP_FROM=#" \
      .env.example > .env
  chmod 600 .env
  echo "    .env dibuat. KODE SETUP ADMIN: ${SETUP}"
else
  echo "    .env sudah ada, tidak diubah."
fi

# Port lokal app: pakai APP_PORT di .env; bila sudah dipakai program lain, cari port kosong.
APP_PORT=$(grep -E '^APP_PORT=' .env | cut -d= -f2); APP_PORT=${APP_PORT:-3300}
if ss -tln | awk '{print $4}' | grep -qE "[:.]${APP_PORT}$" && ! docker compose ps -q app 2>/dev/null | grep -q .; then
  for p in $(seq 3301 3399); do ss -tln | awk '{print $4}' | grep -qE "[:.]${p}$" || { APP_PORT=$p; break; }; done
  sed -i "s/^APP_PORT=.*/APP_PORT=${APP_PORT}/" .env
  echo "    Port 3300 sudah dipakai, HD Junior memakai port ${APP_PORT}."
fi
export APP_PORT

echo "==> Membangun & menjalankan container"
docker compose up -d --build
for i in $(seq 1 30); do curl -fsS http://127.0.0.1:${APP_PORT:-3300}/api/health >/dev/null 2>&1 && break; sleep 2; done
curl -fsS http://127.0.0.1:${APP_PORT:-3300}/api/health && echo

echo "==> Nginx"
sed "s/127.0.0.1:3300/127.0.0.1:${APP_PORT}/" deploy/hdjunior-proxy.conf > /etc/nginx/snippets/hdjunior-proxy.conf
sed "s/app.hdjunior.id/${DOMAIN}/g" deploy/nginx-hdjunior.conf > /etc/nginx/sites-available/hdjunior
ln -sf /etc/nginx/sites-available/hdjunior /etc/nginx/sites-enabled/hdjunior
# Situs bawaan Nginx hanya dihapus bila server ini belum punya situs lain.
[ -z "$(ls /etc/nginx/sites-enabled | grep -vE '^(default|hdjunior)$')" ] && rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo "==> Sertifikat HTTPS (Let's Encrypt)"
if [ -n "$CERT_EMAIL" ]; then
  certbot --nginx -d "$DOMAIN" -m "$CERT_EMAIL" --agree-tos --redirect -n || echo "!! certbot gagal — pastikan DNS domain sudah mengarah ke IP VPS, lalu ulangi: certbot --nginx -d $DOMAIN"
fi

echo "==> Backup harian 02:30 WIB"
mkdir -p /var/backups/hdjunior && chmod 700 /var/backups/hdjunior
( crontab -l 2>/dev/null | grep -v hdjunior-backup; echo "30 19 * * * cd $(pwd) && bash scripts/backup.sh >> /var/log/hdjunior-backup.log 2>&1 # hdjunior-backup" ) | crontab -

echo
echo "SELESAI. Buka https://${DOMAIN} lalu buat akun admin dengan KODE SETUP di file .env (SETUP_TOKEN)."
echo "Setelah admin dibuat: kosongkan SETUP_TOKEN di .env lalu jalankan: docker compose up -d"
