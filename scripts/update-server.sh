#!/usr/bin/env bash
#
# Memperbarui aplikasi di server yang sudah berjalan: tarik kode terbaru, backup,
# migrasi database, cache konfigurasi, build web, lalu muat ulang PHP-FPM.
# Urutan mengikuti docs/SERVER-SETUP.md bagian F dan docs/DEPLOY.md.
#
# Pemakaian (di server, sebagai pengguna admin yang memiliki folder aplikasi):
#   ./scripts/update-server.sh [opsi]
#
# Opsi:
#   --skip-backup   lewati backup sebelum migrasi (tidak disarankan)
#   --skip-web      lewati build frontend (hanya API)
#   --dry-run       tampilkan migration yang tertunda lalu berhenti; tidak mengubah apa pun
#   -y, --yes       jangan minta konfirmasi sebelum migrasi
#   -h, --help      tampilkan bantuan ini
#
# Variabel lingkungan (opsional):
#   APP_DIR      folder repository di server (bawaan: folder induk skrip ini)
#   PHP_FPM_SVC  nama layanan PHP-FPM (bawaan: terdeteksi dari versi PHP, mis. php8.5-fpm)
#   PHP_BIN      perintah PHP (bawaan: php)

set -Eeuo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
PHP_BIN="${PHP_BIN:-php}"
# Nama layanan mengikuti versi PHP CLI yang aktif (8.5 → php8.5-fpm)
PHP_FPM_SVC="${PHP_FPM_SVC:-php$("$PHP_BIN" -r 'echo PHP_MAJOR_VERSION . "." . PHP_MINOR_VERSION;' 2>/dev/null || echo 8.5)-fpm}"

SKIP_BACKUP=0
SKIP_WEB=0
DRY_RUN=0
ASSUME_YES=0

for arg in "$@"; do
  case "$arg" in
    --skip-backup) SKIP_BACKUP=1 ;;
    --skip-web)    SKIP_WEB=1 ;;
    --dry-run)     DRY_RUN=1 ;;
    -y|--yes)      ASSUME_YES=1 ;;
    -h|--help)     sed -n '2,22p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Opsi tidak dikenal: $arg (pakai --help)" >&2; exit 2 ;;
  esac
done

API_DIR="$APP_DIR/bimbel-api"
WEB_DIR="$APP_DIR/bimbel-web"
STARTED_AT=$(date +%s)

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m! %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

trap 'die "Gagal di baris $LINENO. Perbaiki penyebabnya lalu jalankan ulang; langkah yang sudah selesai aman diulang. Bila migrasi sempat jalan, pulihkan dari backup dengan: php artisan backup:restore --list"' ERR

# ---------------------------------------------------------------- 1. Pemeriksaan awal
step "1/8 Pemeriksaan awal"

[ -d "$API_DIR" ] || die "Folder $API_DIR tidak ditemukan. Atur APP_DIR."
[ -f "$API_DIR/.env" ] || die "$API_DIR/.env belum ada. Ini server baru? Ikuti docs/SERVER-SETUP.md bagian C3."
command -v git >/dev/null      || die "git belum terpasang."
command -v composer >/dev/null || die "composer belum terpasang."
command -v "$PHP_BIN" >/dev/null || die "PHP tidak ditemukan ($PHP_BIN)."
if [ "$SKIP_WEB" -eq 0 ]; then
  command -v npm >/dev/null || die "npm belum terpasang (atau pakai --skip-web)."
fi

grep -qE '^APP_ENV=production' "$API_DIR/.env" || warn "APP_ENV bukan 'production' di .env."
grep -qE '^APP_DEBUG=false'    "$API_DIR/.env" || warn "APP_DEBUG bukan 'false' di .env."

cd "$APP_DIR"
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  git status --short --untracked-files=no
  die "Ada perubahan lokal yang belum di-commit di server. Simpan atau buang dulu agar git pull tidak bentrok."
fi
ok "Prasyarat terpenuhi"

# ---------------------------------------------------------------- 2. Kode terbaru
step "2/8 Mengambil kode terbaru"
BEFORE=$(git rev-parse --short HEAD)
git pull --ff-only
AFTER=$(git rev-parse --short HEAD)
if [ "$BEFORE" = "$AFTER" ]; then
  ok "Sudah terbaru ($AFTER)"
else
  ok "Diperbarui $BEFORE → $AFTER"
  git --no-pager log --oneline "$BEFORE..$AFTER"
fi

# ---------------------------------------------------------------- 3. Dependensi API
step "3/8 Memasang dependensi API"
cd "$API_DIR"
composer install --no-dev --optimize-autoloader --no-interaction
ok "Composer selesai"

# ---------------------------------------------------------------- 4. Migration tertunda
step "4/8 Memeriksa migration yang tertunda"
# Config ter-cache lama bisa menunjuk nilai .env usang; bersihkan dulu agar status akurat.
"$PHP_BIN" artisan config:clear >/dev/null
PENDING=$("$PHP_BIN" artisan migrate:status --pending 2>/dev/null | grep -c 'Pending' || true)
if [ "$PENDING" -eq 0 ]; then
  ok "Tidak ada migration baru"
else
  warn "$PENDING migration akan dijalankan:"
  "$PHP_BIN" artisan migrate:status --pending
fi

if [ "$DRY_RUN" -eq 1 ]; then
  warn "--dry-run: berhenti di sini. Kode & dependensi sudah diperbarui; migrasi, cache, dan build belum dijalankan."
  exit 0
fi

# ---------------------------------------------------------------- 5. Backup
step "5/8 Backup sebelum migrasi"
if [ "$SKIP_BACKUP" -eq 1 ]; then
  warn "Backup dilewati (--skip-backup)."
else
  "$PHP_BIN" artisan backup:run --note="sebelum update $AFTER"
  ok "Backup dibuat. Salin keluar server secara berkala."
fi

# ---------------------------------------------------------------- 6. Migrasi + cache
step "6/8 Migrasi database dan cache"
if [ "$PENDING" -gt 0 ] && [ "$ASSUME_YES" -eq 0 ]; then
  read -r -p "Jalankan $PENDING migration sekarang? [y/N] " reply
  case "$reply" in y|Y|yes|YES) ;; *) die "Dibatalkan oleh pengguna sebelum migrasi." ;; esac
fi
"$PHP_BIN" artisan migrate --force
"$PHP_BIN" artisan storage:link 2>/dev/null || true
"$PHP_BIN" artisan config:cache
"$PHP_BIN" artisan route:cache
ok "Migrasi dan cache selesai"

# Tulis ulang izin agar web server (www-data) tetap bisa menulis log, cache, dan backup.
if getent group www-data >/dev/null 2>&1; then
  chgrp -R www-data storage bootstrap/cache 2>/dev/null || warn "Tidak bisa mengubah grup storage; jalankan: sudo chown -R \$USER:www-data storage bootstrap/cache"
  chmod -R ug+rwX storage bootstrap/cache 2>/dev/null || true
fi

# ---------------------------------------------------------------- 7. Frontend
step "7/8 Build frontend"
if [ "$SKIP_WEB" -eq 1 ]; then
  warn "Build web dilewati (--skip-web)."
else
  cd "$WEB_DIR"
  [ -f .env ] || die "$WEB_DIR/.env belum ada (isi VITE_API_URL, lihat docs/SERVER-SETUP.md bagian C4)."
  npm ci
  npm run build
  ok "Build web selesai (dist/)"
fi

# ---------------------------------------------------------------- 8. Muat ulang + cek
step "8/8 Memuat ulang PHP-FPM dan memeriksa aplikasi"
if systemctl list-unit-files "$PHP_FPM_SVC.service" >/dev/null 2>&1 && systemctl cat "$PHP_FPM_SVC" >/dev/null 2>&1; then
  sudo systemctl reload "$PHP_FPM_SVC" && ok "$PHP_FPM_SVC dimuat ulang" || warn "Gagal memuat ulang $PHP_FPM_SVC; jalankan manual: sudo systemctl reload $PHP_FPM_SVC"
else
  warn "Layanan $PHP_FPM_SVC tidak ditemukan. Atur PHP_FPM_SVC lalu muat ulang PHP-FPM secara manual."
fi

APP_URL=$(grep -E '^APP_URL=' "$API_DIR/.env" | head -1 | cut -d= -f2- | tr -d '"' || true)
if [ -n "${APP_URL:-}" ] && command -v curl >/dev/null; then
  if curl -fsS -o /dev/null --max-time 15 "$APP_URL/up"; then
    ok "Pemeriksaan kesehatan lulus: $APP_URL/up"
  else
    warn "Pemeriksaan $APP_URL/up gagal. Cek: tail -n 50 $API_DIR/storage/logs/laravel.log"
  fi
fi

ELAPSED=$(( $(date +%s) - STARTED_AT ))
printf '\n\033[1;32mSelesai dalam %ss.\033[0m Cek manual di browser: login, menu Backup & Pemulihan, lalu satu halaman keuangan.\n' "$ELAPSED"
