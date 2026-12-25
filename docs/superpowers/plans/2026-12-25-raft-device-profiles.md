# Raft F2 Device Profiles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Auto, Manual, Performance, and Quality profiles using lightweight device capability signals while preserving F1 settings.

**Architecture:** Pure profile scoring and migration live in `graphics-core.js`; `graphics.js` reads browser/WebGL capabilities from the already-created renderer and maps the selected profile to the existing F1 presets. The existing `rakit_gfx2` key moves from v2 to v3.

**Tech Stack:** Existing vanilla JavaScript, Three.js r128 renderer context, Node built-in test runner style, no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-25-raft-device-profiles-design.md`

## Global Constraints
- Preserve Three.js r128 and all existing F1 graphics behavior.
- Do not add dependencies or benchmark during startup.
- Keep FPS cap separate from graphics presets; do not add VSync.
- Keep the existing `rakit_gfx2`, `rakit_gfx`, and `rakit_k2` keys readable; never delete the legacy keys.
- Existing v2 and legacy settings must migrate to Manual without losing settings.
- Do not modify pages outside Raft, game logic, multiplayer, server, or user data.

## Review Focus
- Missing or invalid browser capability values must fall back safely without throwing.
- A weak available capability must not be averaged away into an unsafe high profile.
- Existing v2 configs must preserve selected preset, FPS, and custom values during migration.
- Choosing a preset while in Auto/Performance/Quality must switch to Manual.
- A renderer without a usable WebGL context must still load with a conservative pointer-based fallback.

---

### Task 1: Pure profile selection and migration

**Files:**
- Modify: `game/raft/js/graphics-core.js`
- Modify: `tests/graphics-core.test.js`

**Interfaces:**
- Produces `PROFILE_IDS`, `PROFILE_LABEL`, `recommendPreset(capabilities)`, and `resolveProfile(profile, autoPreset, manualPreset)`.
- `recommendPreset` returns `{tier, preset, fallback}`. `resolveProfile` returns a valid existing preset id.

- [ ] Add failing tests for tier boundaries, missing/invalid signals, fallbacks, profile mapping, and v2-to-v3 migration.
- [ ] Run `node tests/graphics-core.test.js` and confirm the new cases fail for missing functions/behavior.
- [ ] Implement minimal pure helpers and v3 normalization/migration.
- [ ] Run the unit tests and verify the existing F1 cases remain green after updating version/profile expectations.

### Task 2: Browser capability collection and profile UI

**Files:**
- Modify: `game/raft/js/graphics.js`
- Modify: `tests/browser/f1-test.js`

**Interfaces:**
- `setProfile(id)` validates a profile and applies the active profile.
- `state()` exposes `profile`, active `preset`, `manualPreset`, `autoPreset`, and existing state fields.
- Capability collection uses navigator values and `ctx.R.getContext()` only; no additional WebGL context.

- [ ] Add browser assertions for fresh-install Auto, profile switching, v2 Manual migration, and preset-click-to-Manual behavior.
- [ ] Run available browser checks and confirm the new assertions fail before implementation.
- [ ] Implement attach-time detection, profile resolution, UI buttons, and persistence.
- [ ] Run browser checks again, plus the original F1 suite where the browser harness is available.

### Task 3: Documentation and final verification

**Files:**
- Modify: `game/raft/README.md`, `tests/README.md`, `PROGRESS.md`
- Create: `docs/superpowers/specs/2026-12-25-raft-device-profiles-design.md`
- Create: `docs/superpowers/plans/2026-12-25-raft-device-profiles.md`
- Create: `backup/f2-20261225-raft-device-profiles/`

- [ ] Document profile behavior, persistence v3, fallback, and test limitations.
- [ ] Run the complete available unit/integration/browser/build checks and inspect all output.
- [ ] Compare project file inventory and original ZIP checksum; verify unrelated pages/data stay unchanged.
- [ ] Package the complete project ZIP and verify the archive opens and contains all original entries plus F2 additions.
