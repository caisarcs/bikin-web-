#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE="$(cd "$(dirname "$0")" && pwd)/original"
for file in \
  package.json package-lock.json index.js PROGRESS.md tests/README.md tests/persistence-core.test.js tests/server-integration.test.js \
  game/raft/js/raft.js game/raft/js/persistence-core.js; do
  mkdir -p "$ROOT/$(dirname "$file")"
  cp "$BASE/$file" "$ROOT/$file"
done
rm -f "$ROOT/tests/raft-global-scope.test.js" "$ROOT/tests/server-data-integrity.test.js" \
  "$ROOT/BAGIAN-1-AUDIT-STABILISASI.md"
printf 'Rollback Bagian 1 selesai. data/ dan node_modules/ tidak disentuh.\n'
