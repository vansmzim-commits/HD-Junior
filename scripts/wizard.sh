#!/usr/bin/env bash
# Asisten setup HD Junior: buat akun Pimpinan, matikan kode setup, isi email Gmail & AI.
# Jalankan di VPS:  bash /opt/hdjunior/scripts/wizard.sh
# Cukup jawab pertanyaan. Tekan Enter untuk memakai nilai di [kurung] atau melewati.
set -uo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || { echo "File .env belum ada. Jalankan scripts/install.sh dulu."; exit 1; }
DEF_EMAIL="${1:-vansmz.im@gmail.com}"

get_env(){ grep -E "^$1=" .env | head -1 | cut -d= -f2-; }
set_env(){ # nilai aman untuk karakter apa pun
  K="$1" V="$2" awk 'BEGIN{k=ENVIRON["K"]; v=ENVIRON["V"]; done=0}
    $0 ~ "^"k"=" {print k"="v; done=1; next} {print}
    END{if(!done) print k"="v}' .env > .env.tmp && cat .env.tmp > .env && rm -f .env.tmp
}
api(){ # api METHOD PATH JSON-dari-env  → dijalankan di dalam container app
  docker compose exec -T -e M="$1" -e P="$2" -e B="${3:-}" app node -e '
    const o={method:process.env.M,headers:{"Content-Type":"application/json"}};
    if(process.env.B) o.body=process.env.B;
    fetch("http://127.0.0.1:3300"+process.env.P,o).then(async r=>{console.log(await r.text())}).catch(e=>console.log(JSON.stringify({ok:false,message:e.message})));'
}
json(){ docker compose exec -T -e N="$1" -e E="$2" -e W="$3" -e T="$4" app node -e 'console.log(JSON.stringify({name:process.env.N,email:process.env.E,password:process.env.W,token:process.env.T}))'; }
ok(){ echo "  ✓ $*"; }

echo
echo "=========== ASISTEN SETUP HD JUNIOR ==========="

# ---------- 1. Akun Pimpinan ----------
STATUS=$(api GET /api/setup/status)
if echo "$STATUS" | grep -q '"needsSetup":true'; then
  echo
  echo "1) Membuat akun PIMPINAN (admin utama)"
  read -rp "   Nama lengkap [Pimpinan HD Junior]: " NAMA; NAMA=${NAMA:-Pimpinan HD Junior}
  read -rp "   Email login [$DEF_EMAIL]: " EMAIL; EMAIL=${EMAIL:-$DEF_EMAIL}
  while true; do
    echo "   Password: minimal 10 karakter, ada huruf & angka (tidak terlihat saat diketik)"
    read -rsp "   Password      : " PW1; echo
    read -rsp "   Ulangi password: " PW2; echo
    [ "$PW1" = "$PW2" ] || { echo "   ✗ Password tidak sama, ulangi."; continue; }
    R=$(api POST /api/setup "$(json "$NAMA" "$EMAIL" "$PW1" "$(get_env SETUP_TOKEN)")")
    if echo "$R" | grep -q '"ok":true'; then ok "Akun Pimpinan dibuat: $EMAIL"; break; fi
    echo "   ✗ $(echo "$R" | sed -n 's/.*"message":"\([^"]*\)".*/\1/p')"
    echo "$R" | grep -q 'ALREADY_SETUP\|SETUP_DISABLED' && break
  done
  unset PW1 PW2
else
  echo; ok "Akun Pimpinan sudah ada."
fi
set_env SETUP_TOKEN ""; ok "Kode setup dimatikan."

# ---------- 2. Email Gmail ----------
echo
echo "2) Email Gmail untuk mengirim undangan, reset password, kode login, pengingat SPP"
echo "   Butuh APP PASSWORD (16 huruf), bukan password Gmail biasa."
echo "   Cara: buka https://myaccount.google.com/apppasswords (login $DEF_EMAIL),"
echo "         ketik nama 'HD Junior', klik Buat, salin 16 hurufnya."
CUR=$(get_env SMTP_USER)
read -rp "   Alamat Gmail pengirim [${CUR:-$DEF_EMAIL}]: " GM; GM=${GM:-${CUR:-$DEF_EMAIL}}
read -rsp "   App Password 16 huruf (Enter = lewati dulu): " AP; echo
AP=$(echo "$AP" | tr -d ' ')
if [ -n "$AP" ]; then
  set_env SMTP_HOST smtp.gmail.com; set_env SMTP_PORT 465
  set_env SMTP_USER "$GM"; set_env SMTP_PASS "$AP"; set_env SMTP_FROM "$GM"
  ok "Email disimpan."
else
  echo "   - dilewati (bisa diulang nanti dengan menjalankan asisten ini lagi)"
fi
unset AP

# ---------- 3. AI ----------
echo
echo "3) AI. Pakai kunci OpenRouter (sk-or-...) atau Anthropic (sk-ant-...)."
echo "   OpenRouter: https://openrouter.ai/keys → Create Key (pastikan ada saldo/credits)."
read -rsp "   API key (Enter = lewati dulu): " AK; echo
AK=$(echo "$AK" | tr -d ' ')
case "$AK" in
  sk-or-*) set_env OPENROUTER_API_KEY "$AK"; set_env ANTHROPIC_API_KEY ""; ok "Kunci OpenRouter disimpan." ;;
  sk-ant-*) set_env ANTHROPIC_API_KEY "$AK"; ok "Kunci Anthropic disimpan." ;;
  "") echo "   - dilewati" ;;
  *) set_env OPENROUTER_API_KEY "$AK"; set_env ANTHROPIC_API_KEY ""; ok "Kunci disimpan sebagai OpenRouter." ;;
esac
unset AK

chmod 600 .env

# ---------- 4. Terapkan ----------
echo
echo "4) Menerapkan pengaturan..."
docker compose up -d >/dev/null 2>&1
for i in $(seq 1 20); do H=$(curl -fsS "http://127.0.0.1:$(get_env APP_PORT)/api/health" 2>/dev/null) && break; sleep 2; done
echo "$H" | grep -q '"ok":true' && ok "Aplikasi berjalan" || echo "  ✗ Aplikasi belum merespons: docker compose logs app"
echo "$H" | grep -q '"email":true' && ok "Email aktif" || echo "  - Email belum aktif"
echo "$H" | grep -q '"ai":true'    && ok "AI aktif"    || echo "  - AI belum aktif"
echo
echo "SELESAI. Buka $(get_env PUBLIC_URL) dan login dengan email Pimpinan."
echo "Di menu Kesehatan Sistem, tekan 'Kirim email uji' dan 'Tes AI' untuk memastikan."
