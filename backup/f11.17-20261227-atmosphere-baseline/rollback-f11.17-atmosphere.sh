#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE="$ROOT/backup/f11.17-20261227-atmosphere-baseline/files"
while IFS= read -r -d '' src; do rel="${src#"$BASE"/}"; mkdir -p "$ROOT/$(dirname "$rel")"; cp -a "$src" "$ROOT/$rel"; done < <(find "$BASE" -type f -print0)
rm -f "$ROOT/game/raft/js/atmosphere-core.js" "$ROOT/tests/atmosphere-core.test.js" "$ROOT/tests/raft-atmosphere-integration.test.js" "$ROOT/game/raft/ATMOSPHERIC-SCATTERING.md"
echo 'Rollback F11.17 selesai; data dunia dan node_modules tidak disentuh.'
