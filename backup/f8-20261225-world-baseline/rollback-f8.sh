#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE="$ROOT/backup/f8-20261225-world-baseline/root"
for file in index.js package.json README.txt PROGRESS.md game/raft/index.html game/raft/js/raft.js game/raft/js/islands.js game/raft/js/multiplayer-security-core.js tests/README.md tests/multiplayer-security-core.test.js tests/server-integration.test.js; do
  mkdir -p "$ROOT/$(dirname "$file")"
  cp -a "$BASE/$file" "$ROOT/$file"
done
rm -f "$ROOT/game/raft/js/island-world-core.js" "$ROOT/game/raft/F8-WORLD-EXPLORATION.md" "$ROOT/tests/island-world-core.test.js"
echo "Rollback source F8 ke F7 selesai. Folder data/ sengaja tidak disentuh; cadangkan dan migrasikan data secara manual bila diperlukan."
