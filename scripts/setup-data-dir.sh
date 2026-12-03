#!/usr/bin/env bash
#
# Memindahkan folder upload dan backup ke /srv/data/bimbel (di luar folder kode), seperti proyek lain di server.
#
#   /srv/data/bimbel/private   berkas materi & bukti transfer (disk privat)   → UPLOAD_PRIVATE_PATH
#   /srv/data/bimbel/public    gambar website (banner, logo, artikel)         → UPLOAD_PUBLIC_PATH
#   /srv/data/bimbel/backups   arsip backup & pemulihan                       → BACKUP_PATH
#
# Aman diulang. Isi lama di storage/app/{private,public,backups} DISALIN lebih dulu, lalu folder lama
# diganti namanya (*.dipindah-TANGGAL), tidak dihapus. Hapus manual setelah Anda yakin.
#
# Pemakaian (di server, dari folder repository):
#   ./scripts/setup-data-dir.sh [--dry-run]
#
# Variabel lingkungan: DATA_DIR (bawaan /srv/data/bimbel), APP_DIR, WEB_GROUP (bawaan www-data),
#                      PHP_FPM_SVC (terdeteksi dari versi PHP), PHP_BIN.

set -Eeuo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
DATA_DIR="${DATA_DIR:-/srv/data/bimbel}"
WEB_GROUP="${WEB_GROUP:-www-data}"
SUDO="${SUDO-sudo}"   # SUDO="" untuk dijalankan sebagai root atau saat pengujian
PHP_BIN="${PHP_BIN:-php}"
PHP_FPM_SVC="${PHP_FPM_SVC:-php$("$PHP_BIN" -r 'echo PHP_MAJOR_VERSION . "." . PHP_MINOR_VERSION;' 2>/dev/null || echo 8.5)-fpm}"
API_DIR="$APP_DIR/bimbel-api"
ENV_FILE="$API_DIR/.env"
STAMP=$(date +%Y%m%d%H%M%S)
DRY_RUN=0

case "${1:-}" in
  --dry-run) DRY_RUN=1 ;;
  -h|--help) sed -n '2,17p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
  "") ;;
  *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
esac

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m! %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
run()  { if [ "$DRY_RUN" -eq 1 ]; then printf '   [dry-run] %s\n' "$*"; else "$@"; fi; }

trap 'die "Gagal di baris $LINENO. Folder lama tidak dihapus; periksa pesan di atas lalu jalankan ulang."' ERR

# nama => folder lama (relatif ke bimbel-api) ; urutannya: kunci env
declare -A NEW=( [private]="$DATA_DIR/private" [public]="$DATA_DIR/public" [backups]="$DATA_DIR/backups" )
declare -A OLD=( [private]="$API_DIR/storage/app/private" [public]="$API_DIR/storage/app/public" [backups]="$API_DIR/storage/app/backups" )
declare -A KEY=( [private]=UPLOAD_PRIVATE_PATH [public]=UPLOAD_PUBLIC_PATH [backups]=BACKUP_PATH )
NAMES=(private public backups)

step "1/6 Pemeriksaan awal"
[ -f "$ENV_FILE" ] || die "$ENV_FILE belum ada."
command -v rsync >/dev/null || die "rsync belum terpasang (sudo apt install rsync)."
getent group "$WEB_GROUP" >/dev/null || die "Grup $WEB_GROUP tidak ada. Atur WEB_GROUP."
[ -d "$(dirname "$DATA_DIR")" ] || die "$(dirname "$DATA_DIR") tidak ada."
if [ "$DRY_RUN" -eq 0 ] && [ -f "$API_DIR/storage/framework/restore.lock" ]; then
  die "Sedang ada pemulihan backup berjalan. Tunggu selesai."
fi
ok "Aplikasi: $APP_DIR → data: $DATA_DIR"

step "2/6 Membuat folder tujuan"
run $SUDO mkdir -p "$DATA_DIR"
for n in "${NAMES[@]}"; do run $SUDO mkdir -p "${NEW[$n]}"; done
apply_perms() {
  # Pemilik: pengguna ini; grup: web server. setgid agar berkas baru ikut grup web server.
  run $SUDO chown "$USER:$WEB_GROUP" "$DATA_DIR" "${NEW[@]}"
  run $SUDO chmod 2775 "$DATA_DIR"
  run $SUDO chmod 2770 "${NEW[private]}" "${NEW[backups]}"   # backup & berkas privat: tanpa akses 'other'
  run $SUDO chmod 2775 "${NEW[public]}"
}
apply_perms
ok "Folder siap"

step "3/6 Memeriksa filesystem"
# Pemulihan backup memakai rename antar folder; harus satu filesystem agar atomik.
dev_of() { stat -c %d "$1" 2>/dev/null || echo "?"; }
if [ "$DRY_RUN" -eq 0 ]; then
  d0=$(dev_of "${NEW[private]}")
  for n in public backups; do
    [ "$(dev_of "${NEW[$n]}")" = "$d0" ] || die "${NEW[$n]} berada di filesystem berbeda dari ${NEW[private]}. Pemulihan backup butuh satu filesystem."
  done
  ok "Satu filesystem"
fi

step "4/6 Menyalin isi lama"
for n in "${NAMES[@]}"; do
  old="${OLD[$n]}"; new="${NEW[$n]}"
  if [ -L "$old" ]; then warn "$old sudah berupa symlink; dilewati."; continue; fi
  if [ ! -d "$old" ] || [ -z "$(ls -A "$old" 2>/dev/null)" ]; then
    [ -d "$old" ] && ok "$n: folder lama kosong"; continue
  fi
  printf '%s: %s → %s (%s)\n' "$n" "$old" "$new" "$(du -sh "$old" | cut -f1)"
  run rsync -a --chown="$USER:$WEB_GROUP" "$old"/ "$new"/
  # Hitung ulang agar tidak ada berkas yang tertinggal sebelum folder lama disingkirkan.
  if [ "$DRY_RUN" -eq 0 ]; then
    a=$(find "$old" -type f | wc -l); b=$(find "$new" -type f | wc -l)
    [ "$b" -ge "$a" ] || die "$n: jumlah berkas tujuan ($b) kurang dari sumber ($a). Dibatalkan."
    ok "$n: $a berkas tersalin"
    # Grup web server harus bisa menulis/mengganti; folder privat tidak boleh terbuka untuk 'other'.
    find "$new" -type d -exec chmod g+rwxs {} +
    find "$new" -type f -exec chmod g+rw {} +
    [ "$n" = "public" ] || chmod -R o-rwx "$new"
  fi
done
# rsync -a menyalin mode folder lama ke folder tujuan; tetapkan ulang mode folder tingkat atas.
apply_perms

step "5/6 Memperbarui .env"
set_env() {  # set_env KUNCI NILAI : ganti baris (juga yang di-komentari) atau tambahkan
  local k="$1" v="$2"
  if grep -qE "^#?\s*${k}=" "$ENV_FILE"; then
    run sed -i -E "s|^#?\s*${k}=.*|${k}=${v}|" "$ENV_FILE"
  else
    [ "$DRY_RUN" -eq 1 ] && printf '   [dry-run] tambah %s=%s\n' "$k" "$v" || printf '%s=%s\n' "$k" "$v" >> "$ENV_FILE"
  fi
}
run cp -p "$ENV_FILE" "$ENV_FILE.sebelum-data-dir-$STAMP"
for n in "${NAMES[@]}"; do set_env "${KEY[$n]}" "${NEW[$n]}"; done
ok ".env diperbarui (salinan: .env.sebelum-data-dir-$STAMP)"

step "6/6 Menerapkan"
if [ "$DRY_RUN" -eq 1 ]; then
  warn "--dry-run: tidak ada yang diubah. Jalankan tanpa opsi untuk menerapkan."
  exit 0
fi
cd "$API_DIR"
"$PHP_BIN" artisan config:clear >/dev/null
"$PHP_BIN" artisan storage:link --force
"$PHP_BIN" artisan config:cache
"$PHP_BIN" artisan route:cache

for n in "${NAMES[@]}"; do
  old="${OLD[$n]}"
  if [ -d "$old" ] && [ ! -L "$old" ]; then
    mv "$old" "$old.dipindah-$STAMP"
    warn "Folder lama disingkirkan: $old.dipindah-$STAMP (hapus manual setelah yakin)."
  fi
done

if systemctl cat "$PHP_FPM_SVC" >/dev/null 2>&1; then
  $SUDO systemctl reload "$PHP_FPM_SVC" && ok "$PHP_FPM_SVC dimuat ulang" || warn "Muat ulang manual: sudo systemctl reload $PHP_FPM_SVC"
else
  warn "Layanan $PHP_FPM_SVC tidak ditemukan; muat ulang PHP-FPM manual."
fi

# Pengecekan tulis oleh grup web server (PHP-FPM berjalan sebagai www-data); dilewati bila SUDO kosong
for n in "${NAMES[@]}"; do
  if [ -n "$SUDO" ]; then
    $SUDO -u "$WEB_GROUP" test -w "${NEW[$n]}" 2>/dev/null && ok "${NEW[$n]} bisa ditulis $WEB_GROUP" || warn "${NEW[$n]} TIDAK bisa ditulis $WEB_GROUP; periksa izin /srv/data."
  fi
done

cat <<EOF

Selesai. Periksa manual:
  1. Menu Backup & Pemulihan: buat backup baru → berkas muncul di ${NEW[backups]}.
  2. Buka satu materi privat dan satu gambar website; unduh satu PDF invoice (logo tampil).
  3. Jadwalkan penyalinan ${NEW[backups]} ke disk lain (lihat docs/SERVER-SETUP.md bagian F, rsync).
  4. Bila semua normal, hapus folder lama *.dipindah-$STAMP.
EOF
