#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SNAP="$ROOT/backup/f11.16-20261227-pbr-baseline/original"
cd "$ROOT"
while IFS= read -r -d '' file; do rel="${file#"$SNAP"/}"; mkdir -p "$(dirname "$ROOT/$rel")"; cp -p "$file" "$ROOT/$rel"; done < <(find "$SNAP" -type f -print0)
rm -f game/raft/js/pbr-materials.js game/raft/PBR-MATERIALS.md tests/pbr-materials.test.js
printf '%s\n' 'Rollback F11.16 PBR selesai; semua file baseline dipulihkan.'
