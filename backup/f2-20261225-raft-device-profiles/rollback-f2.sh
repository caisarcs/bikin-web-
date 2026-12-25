#!/usr/bin/env bash
# Rollback F2 -> kondisi tepat setelah F1.
#   bash backup/f2-20261225-raft-device-profiles/rollback-f2.sh --check
#   bash backup/f2-20261225-raft-device-profiles/rollback-f2.sh
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
cd "$ROOT" || exit 1
if command -v sha256sum >/dev/null 2>&1; then SHA="sha256sum"; else SHA="shasum -a 256"; fi
hash_of() { $SHA "$1" | awk '{print $1}'; }
verify_tree() {
  local bad=0 expected path
  while read -r expected path; do
    [ -n "$path" ] || continue
    if [ ! -f "$path" ]; then echo "  HILANG   $path"; bad=$((bad+1));
    elif [ "$(hash_of "$path")" != "$expected" ]; then echo "  BEDA     $path"; bad=$((bad+1)); fi
  done < "$HERE/MANIFEST.sha256"
  return "$bad"
}
if [ "${1:-}" = "--check" ]; then
  echo "Cek file sumber terhadap checkpoint sebelum F2..."
  verify_tree && echo "COCOK: sumber sama dengan kondisi sebelum F2" || { echo "TIDAK cocok (lihat daftar di atas)"; exit 1; }
  exit 0
fi

echo "[1/4] Verifikasi snapshot..."
while read -r expected path; do
  [ -n "$path" ] || continue
  if [ ! -f "$HERE/$path" ] || [ "$(hash_of "$HERE/$path")" != "$expected" ]; then
    echo "Snapshot rusak/hilang: $path"; exit 1
  fi
done < "$HERE/MANIFEST.sha256"

echo "[2/4] Pulihkan file F1..."
while read -r expected path; do
  [ -n "$path" ] || continue
  mkdir -p "$(dirname "$path")"
  cp -p "$HERE/$path" "$path"
  echo "  pulih  $path"
done < "$HERE/MANIFEST.sha256"

echo "[3/4] Hapus file baru F2..."
for path in \
  tests/device-profiles.test.js \
  docs/superpowers/specs/2026-12-25-raft-device-profiles-design.md \
  docs/superpowers/plans/2026-12-25-raft-device-profiles.md; do
  if [ -f "$path" ]; then rm -f "$path"; echo "  hapus  $path"; fi
done
rmdir docs/superpowers/specs docs/superpowers/plans docs/superpowers docs 2>/dev/null || true

echo "[4/4] Verifikasi hasil pemulihan..."
verify_tree && echo "SELESAI: proyek kembali ke kondisi tepat setelah F1" || { echo "Ada selisih"; exit 1; }
