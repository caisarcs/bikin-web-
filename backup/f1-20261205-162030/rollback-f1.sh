#!/usr/bin/env bash
# Rollback F1 (fondasi grafis) -> kembali ke kondisi setelah F0.
#   bash backup/f1-<timestamp>/rollback-f1.sh           pulihkan
#   bash backup/f1-<timestamp>/rollback-f1.sh --check   cocokkan kondisi sekarang dengan manifest (tidak mengubah apa pun)
# Setelah ini, rollback F0 (backup/f0-*) bila perlu.
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"; cd "$ROOT" || exit 1
if command -v sha256sum >/dev/null 2>&1; then SHA="sha256sum"; else SHA="shasum -a 256"; fi
hash_of() { $SHA "$1" | awk '{print $1}'; }
verify_tree() { local bad=0 h p
  while read -r h p; do
    if [ ! -f "$p" ]; then echo "  HILANG   $p"; bad=$((bad+1));
    elif [ "$(hash_of "$p")" != "$h" ]; then echo "  BEDA     $p"; bad=$((bad+1)); fi
  done < "$HERE/MANIFEST.sha256"; return $bad; }
if [ "$1" = "--check" ]; then
  echo "Cek pohon proyek terhadap manifest sebelum-F1..."
  verify_tree && echo "COCOK: kondisi sama dengan sebelum F1" || { echo "TIDAK cocok (lihat daftar di atas)"; exit 1; }; exit 0
fi
echo "[1/4] verifikasi salinan backup..."; cd "$HERE/files" || exit 1
for f in $(find . -type f | sed 's|^\./||'); do
  exp=$(awk -v p="$f" '$2==p {print $1}' "$HERE/MANIFEST.sha256")
  [ -n "$exp" ] && [ "$exp" = "$(hash_of "$f")" ] || { echo "backup rusak/tidak ada di manifest: $f"; exit 1; }
done; cd "$ROOT" || exit 1
echo "[2/4] memulihkan file..."
( cd "$HERE/files" && find . -type f | sed 's|^\./||' ) | while read -r f; do mkdir -p "$(dirname "$f")" && cp -p "$HERE/files/$f" "$f" && echo "  pulih  $f"; done
echo "[3/4] menghapus file baru milik F1..."
for f in game/raft/js/graphics-core.js game/raft/js/graphics.js tests/graphics-core.test.js tests/README.md tests/browser/f0-test.js tests/browser/f1-test.js tests/browser/f1-hud.js tests/browser/f1-mini.js; do
  if [ -f "$f" ]; then rm -f "$f" && echo "  hapus  $f"; fi
done; rmdir tests/browser tests 2>/dev/null
echo "[4/4] verifikasi akhir terhadap manifest..."
verify_tree && echo "SELESAI: proyek kembali ke kondisi setelah F0" || { echo "Ada selisih"; exit 1; }
