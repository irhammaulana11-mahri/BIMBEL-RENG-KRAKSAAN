#!/usr/bin/env bash
#
# Memindahkan SEMUA data (database + berkas upload) dari server lama ke server baru
# memakai fitur backup aplikasi. Dua tahap, dijalankan di dua mesin berbeda:
#
#   Server LAMA:  ./scripts/migrate-data.sh export [--no-files] [--to pengguna@host[:folder]]
#   Server BARU:  ./scripts/migrate-data.sh import /path/backup-....zip [--no-files] [-y]
#
# Server baru harus sudah terpasang sampai migrasi (docs/SERVER-SETUP.md bagian C):
# kode, .env, `php artisan migrate --force`, PostgreSQL client >= 16.10.
#
# Yang ikut pindah : seluruh tabel aplikasi, berkas materi (privat), gambar website.
# Yang TIDAK pindah: file .env (rahasia, isi manual), token login (pengguna masuk lagi),
#                    riwayat/jadwal backup, kunci rilis Android.
#
# Opsi export:
#   --no-files          hanya database
#   --to tujuan         salin arsip + checksum ke server baru lewat scp
# Opsi import:
#   --no-files          pulihkan database saja
#   -y, --yes           jawab PULIHKAN otomatis (tanpa konfirmasi; hati-hati)
#
# Variabel lingkungan: APP_DIR, PHP_FPM_SVC (terdeteksi dari versi PHP), PHP_BIN.

set -Eeuo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
PHP_BIN="${PHP_BIN:-php}"
PHP_FPM_SVC="${PHP_FPM_SVC:-php$("$PHP_BIN" -r 'echo PHP_MAJOR_VERSION . "." . PHP_MINOR_VERSION;' 2>/dev/null || echo 8.5)-fpm}"
API_DIR="$APP_DIR/bimbel-api"

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m! %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
usage() { sed -n '2,26p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

trap 'die "Gagal di baris $LINENO. Tidak ada data yang diubah sebelum langkah pemulihan; setelah itu pemulihan membuat backup pengaman otomatis (php artisan backup:restore --list)."' ERR

require_app() {
  [ -d "$API_DIR" ] || die "Folder $API_DIR tidak ditemukan. Atur APP_DIR."
  [ -f "$API_DIR/.env" ] || die "$API_DIR/.env belum ada. Selesaikan docs/SERVER-SETUP.md bagian C3 dulu."
  command -v "$PHP_BIN" >/dev/null || die "PHP tidak ditemukan ($PHP_BIN)."
}

sha_of() { sha256sum "$1" | cut -d' ' -f1; }

# ======================================================================= EXPORT
do_export() {
  local with_files=1 target=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --no-files) with_files=0 ;;
      --to) shift; target="${1:-}"; [ -n "$target" ] || die "--to butuh tujuan, mis. admin@192.168.1.20:/home/admin" ;;
      *) die "Opsi export tidak dikenal: $1" ;;
    esac
    shift
  done

  step "1/3 Membuat backup di server lama"
  require_app
  cd "$API_DIR"
  local args=(--note="pindah server $(date +%F)")
  [ "$with_files" -eq 0 ] && args+=(--no-files)
  local out zip
  out=$("$PHP_BIN" artisan backup:run "${args[@]}")
  printf '%s\n' "$out"
  zip=$(printf '%s\n' "$out" | sed -n 's/^.*Backup selesai: \(.*\.zip\) (.*$/\1/p' | tail -1)
  [ -n "$zip" ] && [ -f "$zip" ] || die "Tidak bisa menentukan berkas backup dari keluaran di atas."
  ok "Arsip: $zip"

  step "2/3 Menghitung checksum"
  local sum_file="$zip.sha256"
  printf '%s  %s\n' "$(sha_of "$zip")" "$(basename "$zip")" > "$sum_file"
  ok "$(cat "$sum_file")"

  step "3/3 Menyalin ke server baru"
  if [ -n "$target" ]; then
    command -v scp >/dev/null || die "scp tidak tersedia."
    scp -p "$zip" "$sum_file" "$target"
    ok "Disalin ke $target"
    printf '\nSelanjutnya, di SERVER BARU:\n  ./scripts/migrate-data.sh import <folder-tujuan>/%s\n' "$(basename "$zip")"
  else
    warn "Tanpa --to: salin sendiri kedua berkas ini ke server baru (scp, flashdisk, dsb.):"
    printf '  %s\n  %s\n' "$zip" "$sum_file"
    printf '\nSelanjutnya, di SERVER BARU:\n  ./scripts/migrate-data.sh import /path/ke/%s\n' "$(basename "$zip")"
  fi
  warn "Selama transisi, hentikan input data di server lama agar tidak ada perubahan yang tertinggal."
}

# ======================================================================= IMPORT
do_import() {
  local zip="" restore_args=() assume_yes=0
  while [ $# -gt 0 ]; do
    case "$1" in
      --no-files) restore_args+=(--no-files) ;;
      -y|--yes) assume_yes=1 ;;
      -*) die "Opsi import tidak dikenal: $1" ;;
      *) [ -z "$zip" ] || die "Hanya satu berkas arsip yang boleh diberikan."; zip="$1" ;;
    esac
    shift
  done
  [ -n "$zip" ] || { usage; die "Berikan path berkas backup .zip."; }
  [ -f "$zip" ] || die "Berkas tidak ditemukan: $zip"
  zip=$(readlink -f "$zip")

  step "1/6 Pemeriksaan awal di server baru"
  require_app
  command -v psql >/dev/null || die "psql belum terpasang (sudo apt install postgresql-client (versi sama dengan server database))."
  command -v pg_restore >/dev/null || die "pg_restore belum terpasang."
  warn "Seluruh data di server ini akan DIGANTI dengan isi arsip. Server baru seharusnya masih kosong."

  step "2/6 Memeriksa keutuhan arsip"
  local sum_file="$zip.sha256"
  if [ -f "$sum_file" ]; then
    local expected actual
    expected=$(cut -d' ' -f1 "$sum_file")
    actual=$(sha_of "$zip")
    [ "$expected" = "$actual" ] || die "Checksum TIDAK cocok (arsip rusak atau terpotong saat disalin). Salin ulang dari server lama."
    ok "Checksum cocok"
  else
    warn "Berkas $sum_file tidak ada; checksum tidak diperiksa (aplikasi tetap memverifikasi isi arsip)."
  fi

  step "3/6 Menyiapkan skema database"
  cd "$API_DIR"
  "$PHP_BIN" artisan config:clear >/dev/null
  # Pemulihan memakai tabel riwayat backup, jadi skema harus sudah ada.
  "$PHP_BIN" artisan migrate --force
  ok "Skema siap"

  step "4/6 Memulihkan data (interaktif)"
  if [ "$assume_yes" -eq 1 ]; then
    warn "-y: konfirmasi PULIHKAN dijawab otomatis."
    printf 'PULIHKAN\n' | "$PHP_BIN" artisan backup:restore "$zip" "${restore_args[@]}"
  else
    echo "Aplikasi akan menampilkan hasil pemeriksaan lalu meminta Anda mengetik PULIHKAN."
    "$PHP_BIN" artisan backup:restore "$zip" "${restore_args[@]}"
  fi

  step "5/6 Menyesuaikan dengan kode server baru"
  # Backup dari server lama mungkin lebih tua daripada kode di server baru.
  "$PHP_BIN" artisan migrate --force
  "$PHP_BIN" artisan storage:link 2>/dev/null || true
  "$PHP_BIN" artisan config:cache
  "$PHP_BIN" artisan route:cache
  if getent group www-data >/dev/null 2>&1; then
    chgrp -R www-data storage bootstrap/cache 2>/dev/null || warn "Jalankan manual: sudo chown -R \$USER:www-data $API_DIR/storage $API_DIR/bootstrap/cache"
    chmod -R ug+rwX storage bootstrap/cache 2>/dev/null || true
  fi
  ok "Selesai"

  step "6/6 Memuat ulang PHP-FPM dan memeriksa aplikasi"
  if systemctl cat "$PHP_FPM_SVC" >/dev/null 2>&1; then
    sudo systemctl reload "$PHP_FPM_SVC" && ok "$PHP_FPM_SVC dimuat ulang" || warn "Muat ulang manual: sudo systemctl reload $PHP_FPM_SVC"
  else
    warn "Layanan $PHP_FPM_SVC tidak ditemukan; atur PHP_FPM_SVC lalu muat ulang PHP-FPM manual."
  fi
  local app_url
  app_url=$(grep -E '^APP_URL=' "$API_DIR/.env" | head -1 | cut -d= -f2- | tr -d '"' || true)
  if [ -n "${app_url:-}" ] && command -v curl >/dev/null; then
    curl -fsS -o /dev/null --max-time 15 "$app_url/up" && ok "Pemeriksaan kesehatan lulus: $app_url/up" || warn "Pemeriksaan $app_url/up gagal; lihat storage/logs/laravel.log"
  fi

  cat <<'EOF'

Pemindahan data selesai. Periksa secara manual:
  1. Login dengan akun LAMA (token login tidak ikut pindah; semua pengguna harus masuk lagi).
  2. Buka satu siswa, satu tagihan, satu materi (berkas privat) dan satu gambar website.
  3. Menu Pengaturan > Backup & Pemulihan: buat backup baru dan Verifikasi; pasang cron schedule:run.
  4. .env server baru: APP_URL, CORS_ALLOWED_ORIGINS, FINANCE_APPROVAL_MODE, ANTHROPIC_API_KEY disalin sesuai server lama.
  5. Bila alamat API berubah: bangun ulang web (VITE_API_URL) dan APK Android (--dart-define=API_URL=...).
  6. Setelah yakin, matikan server lama dan simpan arsip backup di tempat aman.
EOF
}

# ======================================================================= MAIN
cmd="${1:-}"
[ $# -gt 0 ] && shift
case "$cmd" in
  export) do_export "$@" ;;
  import) do_import "$@" ;;
  -h|--help|help|"") usage ;;
  *) usage; die "Perintah tidak dikenal: $cmd" ;;
esac
