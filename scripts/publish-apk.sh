#!/usr/bin/env bash
#
# Membangun APK rilis lalu menerbitkannya untuk halaman /unduh di web.
# Dijalankan di komputer pengembang (yang punya Flutter dan kunci rilis), bukan di server.
#
# Pemakaian (dari folder repository):
#   ./scripts/publish-apk.sh [--skip-build] [--lokal | --to user@server[:/folder]]
#
#   (tanpa tujuan)   berkas hanya disiapkan di bimbel-android/build/rilis/
#   --lokal          salin juga ke bimbel-web/public/apk/ untuk mencoba halaman /unduh di komputer ini
#   --to             kirim ke server (bawaan folder: /srv/data/bimbel-reng-kraksaan/apk)
#   --skip-build     pakai APK hasil build terakhir
#
# Variabel lingkungan: API_URL (bawaan https://api-bimbel.bolinggo.org).
# Naikkan "version:" di bimbel-android/pubspec.yaml setiap menerbitkan versi baru.

set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$ROOT/bimbel-android"
API_URL="${API_URL:-https://api-bimbel.bolinggo.org}"
# Sidik jari kunci rilis resmi (docs/DEPLOY.md §6)
SIDIK=0f5d19ca3bef2aa2338be858d06ddf8e37318d8abbe781421e629e8e5f759ca2
BUILD=1
LOKAL=0
TUJUAN=""

ok()  { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --skip-build) BUILD=0 ;;
    --lokal) LOKAL=1 ;;
    --to) [ $# -ge 2 ] || die "--to butuh user@server[:/folder]"; TUJUAN="$2"; shift ;;
    -h|--help) sed -n '2,16p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "Opsi tidak dikenal: $1" ;;
  esac
  shift
done

command -v jq >/dev/null || die "jq belum terpasang (sudo apt install jq)."
VERSI_PUBSPEC=$(sed -n 's/^version: *//p' "$APP/pubspec.yaml" | tr -d '\r ')
VERSI="${VERSI_PUBSPEC%%+*}"
NOMOR="${VERSI_PUBSPEC##*+}"
[[ "$VERSI_PUBSPEC" == *+* && "$NOMOR" =~ ^[0-9]+$ ]] || die "version di pubspec.yaml harus berbentuk X.Y.Z+N."

if [ "$BUILD" -eq 1 ]; then
  (cd "$APP" && flutter build apk --release --split-per-abi --dart-define=API_URL="$API_URL")
fi

# apksigner & aapt dari Android SDK: memastikan APK ditandatangani kunci resmi dan versinya cocok
SDK=$(sed -n 's/^sdk\.dir=//p' "$APP/android/local.properties" 2>/dev/null || true)
SDK="${SDK:-${ANDROID_HOME:-}}"
TOOLS=$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)
[ -n "$TOOLS" ] || die "Android build-tools tidak ditemukan. Atur ANDROID_HOME."

OUT="$APP/build/rilis"
rm -rf "$OUT"
mkdir -p "$OUT"
DAFTAR="[]"
for abi in arm64-v8a armeabi-v7a; do
  asal="$APP/build/app/outputs/flutter-apk/app-$abi-release.apk"
  [ -f "$asal" ] || die "$asal tidak ada. Jalankan tanpa --skip-build."
  "$TOOLS/apksigner" verify --print-certs "$asal" | grep -qi "SHA-256 digest: $SIDIK" \
    || die "$abi: tidak ditandatangani kunci rilis resmi."
  "$TOOLS/aapt" dump badging "$asal" | grep -q "versionName='$VERSI'" \
    || die "$abi: versi APK bukan $VERSI. Build ulang tanpa --skip-build."
  nama="bimbel-reng-kraksaan-$VERSI-$NOMOR-$abi.apk"
  cp "$asal" "$OUT/$nama"
  DAFTAR=$(jq -c --arg n "$nama" --arg a "$abi" --argjson u "$(stat -c %s "$asal")" \
    --arg h "$(sha256sum "$asal" | cut -d' ' -f1)" \
    '. + [{nama: $n, arsitektur: $a, ukuran: $u, sha256: $h, utama: ($a == "arm64-v8a")}]' <<<"$DAFTAR")
done
jq -n --arg v "$VERSI" --argjson b "$NOMOR" --arg t "$(date -Iseconds)" --argjson f "$DAFTAR" \
  '{versi: $v, build: $b, tanggal: $t, berkas: $f}' > "$OUT/aplikasi.json"
ok "Versi $VERSI (build $NOMOR) disiapkan di $OUT"

if [ "$LOKAL" -eq 1 ]; then
  mkdir -p "$ROOT/bimbel-web/public/apk"
  cp "$OUT"/* "$ROOT/bimbel-web/public/apk/"
  ok "Disalin ke bimbel-web/public/apk/ (buka /unduh di npm run dev)"
fi

if [ -n "$TUJUAN" ]; then
  [[ "$TUJUAN" == *:* ]] || TUJUAN="$TUJUAN:/srv/data/bimbel-reng-kraksaan/apk"
  # Keterangan dikirim terakhir agar halaman tidak menunjuk APK yang belum selesai terkirim
  rsync -t --chmod=F644 "$OUT"/*.apk "$TUJUAN/"
  rsync -t --chmod=F644 "$OUT/aplikasi.json" "$TUJUAN/"
  ok "Terkirim ke $TUJUAN"
fi
