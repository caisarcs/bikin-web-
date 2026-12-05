#!/usr/bin/env bash
# Rollback F0 (struktur game/raft) -> kembali ke kondisi sebelum F0.
#   bash backup/f0-<timestamp>/rollback-f0.sh           pulihkan
#   bash backup/f0-<timestamp>/rollback-f0.sh --check   hanya cocokkan kondisi sekarang dengan manifest (tidak mengubah apa pun)
# Bila F1 sudah dikerjakan, jalankan rollback F1 (backup/f1-*) LEBIH DULU.
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
cd "$ROOT" || exit 1
if command -v sha256sum >/dev/null 2>&1; then SHA="sha256sum"; else SHA="shasum -a 256"; fi
hash_of() { $SHA "$1" | awk '{print $1}'; }

verify_tree() {
  local bad=0 h p
  while read -r h p; do
    if [ ! -f "$p" ]; then echo "  HILANG   $p"; bad=$((bad+1));
    elif [ "$(hash_of "$p")" != "$h" ]; then echo "  BEDA     $p"; bad=$((bad+1)); fi
  done < "$HERE/MANIFEST.sha256"
  return $bad
}

if [ "$1" = "--check" ]; then
  echo "Cek pohon proyek terhadap manifest sebelum-F0..."
  verify_tree && echo "COCOK: kondisi sama dengan sebelum F0" || { echo "TIDAK cocok (lihat daftar di atas)"; exit 1; }
  exit 0
fi

echo "[1/4] verifikasi salinan backup..."
cd "$HERE/files" || exit 1
for f in $(find . -type f | sed 's|^\./||'); do
  exp=$(awk -v p="$f" '$2==p {print $1}' "$HERE/MANIFEST.sha256")
  [ -n "$exp" ] && [ "$exp" = "$(hash_of "$f")" ] || { echo "backup rusak/tidak ada di manifest: $f"; exit 1; }
done
cd "$ROOT" || exit 1

echo "[2/4] memulihkan file asli..."
( cd "$HERE/files" && find . -type f | sed 's|^\./||' ) | while read -r f; do
  mkdir -p "$(dirname "$f")" && cp -p "$HERE/files/$f" "$f" && echo "  pulih  $f"
done

echo "[3/4] menghapus file baru milik F0..."
for f in game/raft/index.html game/raft/css/raft.css game/raft/shaders/README.md game/raft/README.md; do
  if [ -f "$f" ]; then rm -f "$f" && echo "  hapus  $f"; fi
done
rmdir game/raft/css game/raft/shaders 2>/dev/null

echo "[4/4] verifikasi akhir terhadap manifest..."
verify_tree && echo "SELESAI: proyek kembali ke kondisi sebelum F0" || { echo "Ada selisih (mungkin F1 belum di-rollback)"; exit 1; }
