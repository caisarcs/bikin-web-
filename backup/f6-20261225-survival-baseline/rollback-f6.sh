#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BACKUP="$ROOT/backup/f6-20261225-survival-baseline"
cd "$ROOT"
while IFS= read -r line; do
  rel="${line#*  }"
  mkdir -p "$(dirname "$rel")"
  cp -p "$BACKUP/$rel" "$rel"
done < <(sed 's/^[0-9a-f]*  //' "$BACKUP/manifest.sha256")
rm -f game/raft/js/survival-core.js tests/survival-core.test.js tests/raft-survival-integration.test.js
echo "F6 rollback restored tracked baseline files."
