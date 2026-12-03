#!/usr/bin/env bash
#
# Memperbarui web (bimbel-web) saja di server: tarik kode terbaru lalu build.
# Tanpa backup, migrasi, composer, atau mode pemeliharaan. Bila pembaruan memuat perubahan
# bimbel-api, skrip berhenti sebelum menarik kode; pakai scripts/update-server.sh.
#
# Web lama tetap melayani selama build, dan baru diganti setelah build berhasil.
#
# Pemakaian (di server, sebagai pengguna admin yang memiliki folder aplikasi):
#   ./scripts/update-web.sh [--dry-run]
#
# Variabel lingkungan (opsional): APP_DIR (bawaan: folder induk skrip ini).

set -Eeuo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
WEB_DIR="$APP_DIR/bimbel-web"
DRY_RUN=0

case "${1:-}" in
  --dry-run) DRY_RUN=1 ;;
  -h|--help) sed -n '2,12p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
  "") ;;
  *) echo "Opsi tidak dikenal: $1 (pakai --help)" >&2; exit 2 ;;
esac

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

trap 'die "Gagal di baris $LINENO. Web lama tetap dipakai; perbaiki penyebabnya lalu jalankan ulang."' ERR

# Semua perintah dalam satu blok: bash membacanya utuh sebelum git mengganti berkas skrip ini.
main() {
  step "1/3 Pemeriksaan awal"
  command -v git >/dev/null || die "git belum terpasang."
  command -v npm >/dev/null || die "npm belum terpasang."
  [ -f "$WEB_DIR/.env" ] || die "$WEB_DIR/.env belum ada (isi VITE_API_URL, lihat docs/SERVER-SETUP.md bagian C4)."
  cd "$APP_DIR"
  if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
    git status --short --untracked-files=no
    die "Ada perubahan lokal yang belum di-commit di server. Simpan atau buang dulu."
  fi
  ok "Prasyarat terpenuhi"

  step "2/3 Mengambil kode terbaru"
  git fetch --quiet
  local ubah_api
  ubah_api=$(git diff --name-only 'HEAD...@{u}' -- bimbel-api)
  if [ -n "$ubah_api" ]; then
    printf '%s\n' "$ubah_api" | head -10
    die "Pembaruan ini juga mengubah API. Jalankan ./scripts/update-server.sh."
  fi
  git --no-pager log --oneline 'HEAD..@{u}'
  if [ "$DRY_RUN" -eq 1 ]; then
    ok "--dry-run: tidak ada yang diubah"
    return
  fi
  git merge --ff-only --quiet '@{u}'
  ok "Kode: $(git rev-parse --short HEAD)"

  step "3/3 Build web"
  cd "$WEB_DIR"
  npm ci
  rm -rf dist.baru
  npm run build -- --outDir dist.baru --emptyOutDir
  [ -f dist.baru/index.html ] || die "Hasil build tidak lengkap (index.html tidak ada)."
  chmod -R a+rX dist.baru   # harus bisa dibaca Nginx
  rm -rf dist.lama
  if [ -d dist ]; then mv dist dist.lama; fi
  mv dist.baru dist
  ok "Web diperbarui. Buka situs lalu muat ulang halaman."
  if [ -d dist.lama ]; then
    echo "Kembali ke versi sebelumnya bila perlu: cd $WEB_DIR && rm -rf dist && mv dist.lama dist"
  fi
}

main; exit 0
