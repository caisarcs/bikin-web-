# Raft Multiplayer QA Name-Form Mode Implementation Plan

> **For agentic workers:** Use the native inline implementation workflow. Steps use checkbox syntax for tracking.

**Goal:** Add an explicit `?qa=1` mode that skips manual display-name entry for QA while preserving the normal server session and join validation.

**Architecture:** Keep the behavior in the existing early multiplayer bootstrap. QA mode generates a validator-compatible temporary display name, sends the same join message as the manual form, retries duplicate-name collisions at most three times before sticking to manual fallback, and requests ordinary world entry after the server's welcome payload. No server or save changes are needed.

**Tech Stack:** Existing browser JavaScript, Node.js built-in `node:test`/`assert` style test scripts, existing project test runner.

**Spec:** `docs/superpowers/specs/2026-12-28-raft-multiplayer-qa-mode-design.md`

## Global Constraints

- Preserve all existing project files, game features, save data, and the current multiplayer protocol.
- Do not add dependencies or change `package-lock.json`.
- Do not weaken server session-cookie, Origin, player-name, capacity, or uniqueness checks.
- `?qa=1` is opt-in only; the normal URL must keep the existing name form.
- The generated name must satisfy the server's existing 2–16 character validator.
- Use the current project style and retain backward compatibility with the early bootstrap and gameplay consumer handoff.

## Review Focus

- Exact `qa=1` query matching; similarly named or malformed query values must not enable QA mode.
- A duplicate generated name must produce a new name, while a non-duplicate server rejection must stop automatic retries.
- Repeated duplicate responses must be bounded and return to manual entry.
- A returning player who receives a welcome payload must also proceed through the existing automatic world-entry handoff.
- A server welcome/error that arrives after gameplay attaches its consumer must not bypass the QA bootstrap or reveal the manual form on the successful path.
- Absence of the QA flag must preserve manual entry and the explicit continue button.

---

### Task 1: QA-only display-name bootstrap

**Files:**
- Modify: `game/raft/js/raft-multiplayer-boot.js`
- Modify: `game/raft/index.html` (bootstrap cache key)
- Modify: `tests/raft-multiplayer-boot.test.js` (cache-key regression)
- Modify: `package.json`
- Create: `tests/raft-multiplayer-qa-mode.test.js`
- Create: `F11.51-CHANGELOG.md`
- Create: `F11.51-VERIFICATION.txt`

**Interfaces:**
- Consumes: existing `window.RAFT_MP_BOOT`, WebSocket `j` and `w` messages, and server-side join validation.
- Produces: the same `window.RAFT_MP_BOOT` interface; no new server API or message type.

- [x] **Step 1: Write the failing behavior test**
  - Add a VM-based test harness with a mocked document and WebSocket.
  - Verify the default flow sends only the initial nameless `j` and reveals the manual name form after `w.need`.
  - Verify exact `?qa=1` auto-sends a syntactically valid QA name, retries once on a duplicate name, and sets `enterRequested` after a welcome payload.
  - Verify a returning player auto-enters, a late response follows the same QA handshake, a non-duplicate error and three repeated collisions reveal a working manual form, and generated names do not overwrite the local manual-name cookie.

- [x] **Step 2: Run the new test and verify RED**
  - Run: `node tests/raft-multiplayer-qa-mode.test.js`
  - Expected: FAIL because the current bootstrap has no `qa=1` automatic-name behavior.

- [x] **Step 3: Implement the minimal QA path**
  - In `raft-multiplayer-boot.js`, enable QA only when `params.get('qa') === '1'`.
  - Handle QA name challenges and join errors before the consumer whether the server response arrives early or late; keep successful welcome messages flowing to gameplay.
  - Change the `raft-multiplayer-boot.js` script cache key in `game/raft/index.html` so deployed browsers load the new bootstrap.
  - Generate a temporary `QA-...` name containing only ASCII letters, digits, and hyphens and fitting the current 2–16 character server validator.
  - Reuse `send({t:'j', n:name})`; do not change the server or bypass the session cookie.
  - Retry only a duplicate-name error and cap automatic attempts at three.
  - On any other error or exhausted retries, expose the existing manual form.
  - When QA mode receives the normal welcome payload, set `enterRequested` so the existing `raft.js` consumer performs the normal automatic entry after initialization.

- [x] **Step 4: Run the focused test and verify GREEN**
  - Run: `node tests/raft-multiplayer-qa-mode.test.js`
  - Expected: PASS for opt-in, default form, bounded retry, server-error fallback, and automatic-entry request.

- [x] **Step 5: Wire the test and verify focused regression tests**
  - Add the new test to `npm test` without changing dependencies.
  - Verify the bootstrap cache key with `node tests/raft-multiplayer-boot.test.js`.
  - Run: `node tests/raft-multiplayer-boot.test.js && node tests/raft-world-entry-regression.test.js && node tests/server-integration.test.js`
  - Expected: all commands exit 0.

- [x] **Step 6: Run the full project test suite**
  - Run: `npm test`
  - Expected: exit 0. If the command runner times out or the aggregate suite fails, report the exact limitation and individually verify affected tests; do not claim a full-suite pass.

- [x] **Step 7: Package and verify the complete F11.51 archive**
  - Preserve every F11.50 archive entry; no baseline file may be removed.
  - Keep `node_modules/`, all `data/` files, backups, site pages, game assets, and unchanged files in the new ZIP.
  - Verify `unzip -t`, baseline-vs-release path comparison, and SHA-256.
  - Record exact test results and environment limitations in `F11.51-VERIFICATION.txt`.
