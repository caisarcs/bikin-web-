#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BACKUP="$ROOT/backup/f5-20261225-stabilization-baseline"
cd "$ROOT"
(cd "$BACKUP" && sha256sum -c manifest.sha256)
for f in README.txt game/raft/README.md game/raft/index.html game/raft/js/raft.js index.js package.json tests/README.md; do
  mkdir -p "$(dirname "$f")"
  cp -a "$BACKUP/$f" "$f"
done
rm -f "docs/superpowers/plans/2026-12-25-f5-stabilization.md"
rm -f "docs/superpowers/specs/2026-12-25-f5-stabilization-design.md"
rm -f "game/raft/js/persistence-core.js"
rm -f "game/raft/js/player-state-core.js"
rm -f "game/raft/js/server-validation-core.js"
rm -f "game/raft/js/websocket-frame-core.js"
rm -f "game/raft/js/world-state-core.js"
rm -f "tests/persistence-core.test.js"
rm -f "tests/player-state-core.test.js"
rm -f "tests/server-integration.test.js"
rm -f "tests/server-validation-core.test.js"
rm -f "tests/websocket-frame-core.test.js"
rm -f "tests/world-state-core.test.js"
echo "F5 rollback selesai; source kembali ke baseline F4. Data/ dan node_modules/ tidak diubah."
