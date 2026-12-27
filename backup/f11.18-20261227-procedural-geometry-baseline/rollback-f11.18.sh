#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE="$(cd "$(dirname "$0")" && pwd)/files"
cp "$BASE/package.json" "$ROOT/package.json"
cp "$BASE/PROGRESS.md" "$ROOT/PROGRESS.md"
cp "$BASE/game/raft/index.html" "$ROOT/game/raft/index.html"
cp "$BASE/game/raft/js/raft.js" "$ROOT/game/raft/js/raft.js"
echo 'Restored F11.17 baseline files. New procedural-geometry module/test are retained as unused files.'
