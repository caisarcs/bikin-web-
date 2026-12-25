# F5 Audit & Stabilization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix reproducible F4 state-sync and persistence defects, validate player/world payloads, and harden the manual WebSocket frame parser without expanding gameplay scope.

**Architecture:** Keep the current Express server and manual WebSocket transport. Introduce small pure CommonJS helpers for world-state signature/merge, payload validation, WebSocket frame parsing and atomic persistence, then wire them into the existing browser/server code.

**Tech Stack:** Node.js built-ins, Express 5.3.x, browser JS, Three.js r128, `node:test`/assert-style existing test convention.

**Spec:** `docs/superpowers/specs/2026-12-25-f5-stabilization-design.md`

## Global Constraints
- Preserve F4 source and keep the original archive as rollback.
- No changes to `public/` or `game/catur/`.
- No new runtime dependencies; retain `package-lock.json` and Three.js r128.
- Keep F4-compatible valid message shapes.
- Add tests before every behavior change.

## Review Focus
- Chest/process updates must trigger a world broadcast; the same fields must not be overwritten by stale local data on receive.
- A valid F4 save/world payload must remain accepted while malformed object types, coordinates, counts, and player keys are rejected.
- Text WebSocket fragmentation with interleaved ping/pong must work; malformed continuation, unmasked, reserved-bit, and oversized frames must close cleanly.
- A shutdown immediately after `save()` must not lose recent world/player data or leave a partial JSON file.
- Legacy save snapshots without newer dynamic fields must not erase existing locally known state.

---

### Task 1: World snapshot signature and authority rules

**Files:**
- Create: `game/raft/js/world-state-core.js`
- Create: `tests/world-state-core.test.js`
- Modify: `game/raft/index.html`
- Modify: `game/raft/js/raft.js`
- Modify: `package.json`

**Interfaces:**
- `RAFT_WORLD_STATE.signature(snapshot, gear)` returns deterministic JSON string.
- `RAFT_WORLD_STATE.mergeMissingProps(incomingProps, existingProps)` returns cloned incoming props with only absent dynamic fields backfilled from matching existing props.

- [x] Add tests proving dynamic property changes alter signature, object key order does not cause unnecessary changes, incoming state wins, and legacy missing fields are backfilled without mutation.
- [x] Run new test and observe expected failure.
- [x] Implement helper and load it before `raft.js`.
- [x] Change `hs()` to sign `wsn()` including the actual dynamic state sent over the wire.
- [x] Change `applyWorld()` to use incoming-as-authoritative merge semantics.
- [x] Run test and full `npm test`.

### Task 2: Strict world/player validation and deterministic persistence

**Files:**
- Create: `game/raft/js/server-validation-core.js`
- Create: `game/raft/js/persistence-core.js`
- Create: `tests/server-validation-core.test.js`
- Create: `tests/persistence-core.test.js`
- Modify: `index.js`
- Modify: `package.json`

**Interfaces:**
- `RAFT_SERVER_VALIDATION.isRaft(value)` validates raft cells, props, fences, floors, dynamic station state, and serializable size.
- `RAFT_SERVER_VALIDATION.isPlayerState(value)` validates only the fields emitted by client `pers()`.
- `RAFT_PERSISTENCE.writeJsonAtomic(directory, filename, value, fsImpl=fs)` writes UTF-8 JSON to a temp file and renames atomically; throws on failure and cleans its temp file.

- [x] Add test cases for valid F4 snapshots, malformed/unknown `t`, invalid cell/fence/floor coordinates, oversized arrays, invalid storage counts, valid and invalid `pers()` snapshots.
- [x] Add temp-directory tests for correct JSON, atomic replacement, and temp-file cleanup on a simulated failure.
- [x] Run these tests and observe expected failures.
- [x] Replace shallow `okRaft()` and weak `P` handling with strict helper calls.
- [x] Use atomic persistence for players/world; clear pending timer and flush synchronously before process exit on SIGINT/SIGTERM.
- [x] Run targeted and full tests; smoke HTTP and persistence after server restart.

### Task 3: WebSocket frame parser hardening

**Files:**
- Create: `game/raft/js/websocket-frame-core.js`
- Create: `tests/websocket-frame-core.test.js`
- Modify: `index.js`
- Modify: `package.json`

**Interfaces:**
- `RAFT_WEBSOCKET.consume(buffer, state, maxBytes)` returns `{ frames, rest, error }`; valid frames produce typed `text`, `ping`, `pong`, and `close` events.
- The parser owns fragmentation state, validates masking/RSV/opcode/control-frame lengths and rejects messages over the configured bound.

- [x] Write tests for masked short/extended text, fragmented text, interleaved ping, pong, close, partial input, and invalid/unmasked/RSV/opcode/control/fragmentation/oversize cases.
- [x] Run test and observe expected failure.
- [x] Implement parser with no new dependencies.
- [x] Wire it into `onData()`; echo ping payload in pong and close with valid close handling.
- [x] Run tests and full HTTP/WebSocket smoke with two clients.

### Task 4: Full F5 verification, review, and package

**Files:**
- Modify: `PROGRESS.md`
- Modify: `README.txt`
- Modify: `tests/README.md`

- [x] Run full `npm test`, syntax checks for all project JS outside node_modules, and `npm ls --depth=0`.
- [x] Compare `public/`, `game/catur/`, and Three.js vendor assets to F4 baseline; require no unintended changes.
- [x] Smoke HTTP routes, real WebSocket join/world sync, invalid payload rejection, and shutdown/restart persistence.
- [x] Self-review all changed code and tests; document F7 security debt and browser/Android coverage limitations.
- [x] Create complete F5 ZIP with existing `node_modules` and clean empty data templates; verify zip integrity and SHA-256.
