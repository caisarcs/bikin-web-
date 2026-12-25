# F5 Design — Audit & Stabilization

## Intent
Stabilize the F4 Raft project before adding larger survival systems. The audience is the same player on PC and Android; platform-specific controls/render quality remain separate from gameplay rules. This milestone focuses on preserving state and rejecting malformed network input, not feature expansion.

## Goals
- Ensure world-state changes that are included in multiplayer snapshots actually trigger broadcasts.
- Ensure incoming host snapshots are authoritative for fields they contain, while still supporting older snapshots that omit dynamic building state.
- Validate raft and player persistence payloads before accepting them, including rejecting unexpected root, prop, and fence fields.
- Isolate and test the player profile projection sent periodically and on page hide.
- Ensure WebSocket client frames conform to the text-only protocol and are bounded in memory.
- Make timed disk writes atomic and make shutdown wait unnecessary for writes to finish.
- Add focused regression tests and document unresolved security work for F7.

## Non-goals
- No new gameplay features (survival, crafting, islands, NPCs, PvP) in F5.
- No rewrite of the manual WebSocket transport or migration to a new networking library.
- No changes to non-Raft website pages, Catur, or the Three.js r128 baseline.
- No claims of Android GPU/FPS or remote browser UI coverage without a real device/staging URL.

## Approaches
1. **Targeted hardening in the existing architecture (chosen):** add small pure helpers for world snapshots, validation, and WebSocket frame parsing; keep Express, JSON save files, and the existing transport. This gives testable boundaries with minimal dependency churn.
2. Full networking rewrite using a maintained WebSocket package: stronger long-term option, but adds dependency and protocol migration risk outside the stabilization scope.
3. Broad backend/authority rewrite: most complete, but folds F7 security and gameplay authority into F5 and is unnecessarily risky before basic regressions are fixed.

## Decisions
- `world-state-core.js` will define a deterministic signature over exactly the state included in `W` snapshots and a non-mutating merge rule: incoming fields win; existing local values are fallback only when an incoming field is absent.
- `player-state-core.js` will project and detach only the seven persistent player fields from the full local save.
- `server-validation-core.js` will strictly validate the F4 build catalog type IDs, raft geometry bounds, dynamic prop records, and the player snapshot shape used by `pers()`.
- `websocket-frame-core.js` will parse bounded client-to-server text/control frames; clients must mask frames, reserved bits/opcodes and malformed fragment sequences are rejected, control frames follow RFC limits, and text messages remain capped at `MAXF`.
- `index.js` will use synchronous temp-file write + rename for the two small JSON persistence files; shutdown clears pending timers and completes flush before exit.
- Monster attack validation using weapon IDs and server-derived damage/range remains an F7 security item; F5 will record it explicitly rather than pretend the system is cheat-proof.

## Constraints
- Preserve all existing files and the F4 backup; do not replace or delete `public/` or `game/catur/`.
- Keep Express 5.3.x, existing package-lock, and Three.js r128. No new runtime dependencies.
- Keep multiplayer message types compatible with F4 clients unless rejecting malformed frames/payloads.
- Test every behavior change with a regression test before production code.

## Acceptance criteria
- Mutations to chest, crops, cooking, research, smelting, drying, or other included prop fields change the snapshot signature.
- Explicit incoming dynamic fields override local state; absent legacy fields can be backfilled from local state without mutation.
- Invalid building/fence/floor/player snapshots are rejected; valid F4 snapshot shapes continue to pass.
- Invalid WebSocket frames (unmasked, RSV bits, invalid opcodes, malformed fragments/control frames, oversized frames) are rejected; valid masked text, fragmented text, ping/pong and close frames parse correctly.
- Atomic persistence survives a simulated shutdown immediately after a save request; tests cover write failure and temp-file cleanup.
- Existing F4 test suite continues to pass.
