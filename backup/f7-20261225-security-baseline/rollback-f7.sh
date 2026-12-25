#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE="$ROOT/backup/f7-20261225-security-baseline"
for file in index.js package.json PROGRESS.md game/raft/js/raft.js tests/server-integration.test.js; do
  mkdir -p "$ROOT/$(dirname "$file")"
  cp "$BASE/$file" "$ROOT/$file"
done
rm -f "$ROOT/game/raft/js/multiplayer-security-core.js" "$ROOT/tests/multiplayer-security-core.test.js" "$ROOT/game/raft/F7-MULTIPLAYER-SECURITY.md"
printf '%s\n' 'Rollback F7 selesai. Folder data/ dan node_modules/ tidak diubah.'
