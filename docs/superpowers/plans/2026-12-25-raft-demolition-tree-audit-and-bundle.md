# Raft Demolition, Tree Controls, Audit and Complete Bundle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Add safe demolition, repair tree-chop controls, preserve all relevant save/multiplayer state, audit/fix reproducible defects, and ship a complete project archive.

**Architecture:** Keep the existing monolithic gameplay implementation and add a small pure helper for demolition rules. Track runtime mesh references for placed objects without serializing Three.js instances. Keep the existing Express/Three.js/WebSocket stack.

**Tech Stack:** Node.js, Express 5, Three.js r128, browser JavaScript, Node assert tests.

**Spec:** `docs/superpowers/specs/2026-12-25-raft-demolition-tree-controls-design.md`

## Global Constraints
- Preserve non-Raft website pages, assets, and the Catur game.
- Keep Three.js r128 and the existing runtime dependency set.
- `F` remains attack; `H` is tree chop; separate mobile tree-chop button.
- The demolition mode is opt-in, does not dismantle foundation cells, and refunds build cost.
- Runtime mesh references must not enter JSON save data or multiplayer payloads.
- Never include test-account/player save data in the release archive.

## Review Focus
- Missing weapon selection export across IIFE scope: a chop attempt must not throw.
- Mobile/desktop action collision: attack remains attack and chop is independent.
- Invalid/non-removable target and range: no building or foundation may be removed.
- Save/load and multiplayer: demolished records must disappear from serialized world state; runtime references must be rebuilt after load.
- Stateful objects: chest contents survive demolition; active jobs/crops cannot silently disappear.

---

### Task 1: Regression tests and demolition rules

**Files:**
- Create: `tests/raft-tree-controls.test.js`
- Create: `tests/raft-demolition.test.js`
- Create: `game/raft/js/demolition-core.js`
- Modify: `package.json`

**Interfaces:** `RAFT_DEMOLITION.isRemovableType(type)` and `RAFT_DEMOLITION.refundFor(type, catalog)`.

- [ ] Write tests for removable types, protected foundations, valid build-cost refund, invalid indices, scope-safe weapon accessor, attack/chop control separation, and demolition-mode integration.
- [ ] Run the two new tests and confirm the expected RED failures.
- [ ] Implement the pure helper and the minimal code needed for the tests to pass.
- [ ] Add the tests to `npm test` and run them.

### Task 2: Tree control and weapon access

**Files:**
- Modify: `game/raft/js/raft.js`
- Modify: `game/raft/index.html`
- Modify: `game/raft/css/raft.css`

**Interfaces:** `window.RAFT_COMBAT.currentWeapon()` and `window.RAFT_COMBAT.hasWeapon(id)`.

- [ ] Export the current weapon from the combat IIFE without exposing mutable internal arrays.
- [ ] Change tree chop to use the accessor; move the keyboard control from conflicting `F` to `H`.
- [ ] Add an independent mobile 🪓 button; keep `#ma` assigned only to attack.
- [ ] Update the help text and chop prompt.
- [ ] Run tree-control tests and the full existing test suite.

### Task 3: Safe demolition and runtime mesh tracking

**Files:**
- Modify: `game/raft/js/raft.js`
- Modify: `game/raft/index.html` only if an additional visible control is required.
- Modify: `game/raft/css/raft.css` only if required for the control.

- [ ] Add explicit demolition-mode toggle in the build panel and `X` keyboard shortcut.
- [ ] Keep ghost placement disabled while demolition mode is active.
- [ ] Track prop, fence, and upper-floor meshes during placement and restore; clear floor map on world reset.
- [ ] Raycast the crosshair against placed objects within range; protect foundation cells.
- [ ] Remove associated runtime record/mesh and clean door/sorter/station references.
- [ ] Refund build materials; return chest contents; block dismantling active jobs/crops.
- [ ] Keep the existing `saveData` serialized schema free of mesh references.
- [ ] Add integration assertions and run save/load, torch, tree, and full test suites.

### Task 4: Full project package and verification

**Files:**
- Create: `data/players.json`
- Create: `data/world.json`
- Create: `data/README.md`
- Modify: `PROGRESS.md`

- [ ] Copy `node_modules` from the available matching F2 bundle only after checking lockfile compatibility.
- [ ] Create clean data templates without test users or personal save files.
- [ ] Audit JavaScript syntax, package dependencies, HTTP pages, WebSocket handshake, tests, and ZIP integrity.
- [ ] Compare non-Raft public/Catur assets against the F3 baseline and ensure they are unchanged.
- [ ] Create ZIP and SHA-256 file; record exact file count, archive size, test results, and limitations in progress notes.

## Execution notes
The source project has no Git metadata, so a Git worktree/branch cannot be created. Work from a copied F3 baseline and retain the original archives as rollback points. No subagent-dispatch interface is available in this runtime; perform an independent final self-review and report that limitation.
