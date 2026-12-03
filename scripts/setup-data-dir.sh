#!/usr/bin/env bash
#
# Memindahkan folder upload dan backup ke /srv/data/bimbel-reng-kraksaan (di luar folder kode).
#
#   private/{materials,payment-proofs,payroll-proofs,refund-proofs}   berkas privat    → UPLOAD_PRIVATE_PATH
#   public/general                                                    gambar website   → UPLOAD_PUBLIC_PATH
#   backups                                                           arsip backup     → BACKUP_PATH
#   apk                                                               APK Android untuk halaman /unduh (scripts/publish-apk.sh)
#
# Sumber salinan = lokasi yang sedang dipakai menurut .env (mis. /srv/data/bimbel lama), atau storage/app bila
# belum diatur. Isinya DISALIN lebih dulu, lalu folder lama diganti namanya (*.dipindah-TANGGAL), tidak dihapus.
# Aplikasi masuk mode pemeliharaan selama penyalinan. Aman diulang.
#
# Pemakaian (di server, dari folder repository):
#   ./scripts/setup-data-dir.sh [--dry-run]
#
# Variabel lingkungan: DATA_DIR (bawaan /srv/data/bimbel-reng-kraksaan), APP_DIR, WEB_GROUP (bawaan www-data),
#                      PHP_FPM_SVC (terdeteksi dari versi PHP), PHP_BIN.

set -Eeuo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
DATA_DIR="${DATA_DIR:-/srv/data/bimbel-reng-kraksaan}"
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
  -h|--help) sed -n '2,19p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
  "") ;;
  *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
esac

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m! %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
run()  { if [ "$DRY_RUN" -eq 1 ]; then printf '   [dry-run] %s\n' "$*"; else "$@"; fi; }

DOWN=0
bring_up() { if [ "$DOWN" -eq 1 ]; then (cd "$API_DIR" && "$PHP_BIN" artisan up >/dev/null) && DOWN=0 || warn "Jalankan manual: php artisan up"; fi; }
trap bring_up EXIT
trap 'die "Gagal di baris $LINENO. Folder lama tidak dihapus; periksa pesan di atas lalu jalankan ulang."' ERR

# nama => folder lama (relatif ke bimbel-api) ; urutannya: kunci env
declare -A NEW=( [private]="$DATA_DIR/private" [public]="$DATA_DIR/public" [backups]="$DATA_DIR/backups" )
declare -A OLD=()   # diisi setelah .env diperiksa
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
# Lokasi yang sedang dipakai aplikasi: nilai di .env, atau bawaan storage/app
for n in "${NAMES[@]}"; do
  current=$(grep -E "^${KEY[$n]}=" "$ENV_FILE" | tail -1 | cut -d= -f2- | tr -d "\"'\r" || true)
  OLD[$n]="${current:-$API_DIR/storage/app/$n}"
  OLD[$n]="${OLD[$n]%/}"
  printf '   %-8s %s → %s\n' "$n" "${OLD[$n]}" "${NEW[$n]}"
done
ok "Aplikasi: $APP_DIR → data: $DATA_DIR"

step "2/6 Membuat folder tujuan"
run $SUDO mkdir -p "$DATA_DIR"
for n in "${NAMES[@]}"; do run $SUDO mkdir -p "${NEW[$n]}"; done
# Subfolder dibuat sekarang agar langsung berizin benar (buatan aplikasi hanya bisa dibuka www-data)
SUBDIRS=("${NEW[private]}"/{materials,payment-proofs,payroll-proofs,refund-proofs} "${NEW[public]}/general")
for d in "${SUBDIRS[@]}"; do run $SUDO mkdir -p "$d"; done
run $SUDO mkdir -p "$DATA_DIR/apk"
apply_perms() {
  # Pemilik: pengguna ini; grup: web server. setgid agar berkas baru ikut grup web server.
  run $SUDO chown "$USER:$WEB_GROUP" "$DATA_DIR" "${NEW[@]}"
  run $SUDO chmod 2775 "$DATA_DIR"
  run $SUDO chmod 2770 "${NEW[private]}" "${NEW[backups]}"   # backup & berkas privat: tanpa akses 'other'
  run $SUDO chmod 2775 "${NEW[public]}"
  run $SUDO chown "$USER:$WEB_GROUP" "${SUBDIRS[@]}"
  run $SUDO chmod 2770 "${SUBDIRS[@]:0:4}"
  run $SUDO chmod 2775 "${SUBDIRS[4]}"
  run $SUDO chown "$USER:$WEB_GROUP" "$DATA_DIR/apk"
  run $SUDO chmod 2775 "$DATA_DIR/apk"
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
if [ "$DRY_RUN" -eq 0 ]; then
  (cd "$API_DIR" && "$PHP_BIN" artisan down --retry=60 >/dev/null) && DOWN=1 && ok "Mode pemeliharaan aktif"
fi
count_files() { $SUDO find "$1" -type f | wc -l; }
for n in "${NAMES[@]}"; do
  old="${OLD[$n]}"; new="${NEW[$n]}"
  if [ "$old" = "$new" ]; then ok "$n: sudah di $new"; continue; fi
  if [ -L "$old" ]; then die "$old berupa symlink. Atur ${KEY[$n]} di .env ke folder aslinya, lalu jalankan ulang."; fi
  if ! $SUDO test -d "$old"; then warn "$n: $old tidak ada; tidak ada yang disalin."; continue; fi
  a=$(count_files "$old")
  if [ "$a" -eq 0 ]; then ok "$n: folder lama kosong"; continue; fi
  printf '%s: %s → %s (%s berkas, %s)\n' "$n" "$old" "$new" "$a" "$($SUDO du -sh "$old" | cut -f1)"
  # Berkas buatan aplikasi dimiliki www-data dan bisa tertutup bagi pengguna ini, karena itu memakai sudo
  run $SUDO rsync -a --chown="$USER:$WEB_GROUP" "$old"/ "$new"/
  # Hitung ulang agar tidak ada berkas yang tertinggal sebelum folder lama disingkirkan.
  if [ "$DRY_RUN" -eq 0 ]; then
    b=$(count_files "$new")
    [ "$b" -ge "$a" ] || die "$n: jumlah berkas tujuan ($b) kurang dari sumber ($a). Dibatalkan."
    ok "$n: $a berkas tersalin"
    # Grup web server harus bisa menulis/mengganti; folder privat tidak boleh terbuka untuk 'other'.
    $SUDO find "$new" -type d -exec chmod g+rwxs {} +
    $SUDO find "$new" -type f -exec chmod g+rw {} +
    if [ "$n" = "public" ]; then $SUDO chmod -R o+rX "$new"; else $SUDO chmod -R o-rwx "$new"; fi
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

bring_up

for n in "${NAMES[@]}"; do
  old="${OLD[$n]}"
  if [ "$old" != "${NEW[$n]}" ] && $SUDO test -d "$old"; then
    $SUDO mv "$old" "$old.dipindah-$STAMP"
    # .gitignore milik repository ikut pindah; kembalikan agar git status tetap bersih (update-*.sh menolak bila tidak)
    if git -C "$APP_DIR" ls-files --error-unmatch "$old/.gitignore" >/dev/null 2>&1; then
      git -C "$APP_DIR" checkout -q -- "$old/.gitignore"
    fi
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
