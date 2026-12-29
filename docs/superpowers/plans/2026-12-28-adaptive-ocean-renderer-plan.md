# Adaptive Ocean Renderer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the split basic water paths with one quality-aware ocean shader that provides attractive waves, Fresnel, reflections, foam and optional caustics without exceeding mobile budgets.

**Architecture:** A Babylon 9.40 module owns the active water mesh/material and reflection resources. `raft.js` keeps a stable `W` mesh alias and forwards simulation time/weather/camera data; `graphics.js` applies the effective water/reflection tier. The pure settings core remains responsible for validation and migration.

**Tech Stack:** JavaScript, Babylon.js 9.40.0, WebGL shader materials, Babylon render targets, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-28-adaptive-ocean-renderer-design.md`

## Global Constraints

- Continue from F11.56 in place and preserve all prior files/features/assets/dependencies/data/saves.
- Keep Node engine requirement `^22.23.4 || ^24.22.1 || ^26.12.1`.
- Keep Babylon.js runtime 9.40.0; add no runtime dependency.
- Keep water simulation, collision, hook, swimming and item-drift behavior unchanged.
- No reflection target at quality 0; mobile render targets must be capped and refreshed less often than every frame.
- Retain `babylon-ocean.js` even if it remains unused; migrate only the active inline water path.

## Review Focus

- Devices without `MirrorTexture`/render-target support must fall back to analytic reflection and still render water.
- Quality or style values from corrupt/legacy localStorage must clamp to supported enums without breaking startup.
- Weather transitions during render-target refresh must not produce NaN uniforms or trigger per-frame shader recompilation.
- Resizing, changing presets, and disposing/restarting a scene must dispose old targets and textures without leaks.
- Water visual culling/quality changes must not affect buoyancy, swimming, hook collision or server-side item drift.

---

### Task 1: Water quality settings and migration

**Files:**
- Modify: `game/raft/js/graphics-core.js`
- Test: `tests/graphics-core.test.js`
- Test: `tests/device-profiles.test.js`

**Interfaces:**
- Add schema key `waterQuality` as enum `[0,1,2,3]`, default `2`.
- Add `WATER_QUALITY_CAPS`/resolution policy in the graphics core. `resolve(cfg)` must return the effective `waterQuality` without mutating persisted custom values.
- Keep existing `waterStyle`, `reflection`, `renderDistance`, v2/v3 migration semantics.

- [ ] **Step 1: Write failing settings tests** asserting enum clamping, migration defaults, Very Low quality `0`, and coarse Auto effective quality no greater than `1`.
- [ ] **Step 2: Run** `node tests/graphics-core.test.js && node tests/device-profiles.test.js`; confirm the new assertions fail because `waterQuality` is absent.
- [ ] **Step 3: Implement** the schema/default/preset/effective-cap policy in `graphics-core.js` without changing existing key names.
- [ ] **Step 4: Re-run** the two tests; expect all assertions to pass and existing migrations to remain unchanged.

### Task 2: Standalone Babylon water renderer

**Files:**
- Create: `game/raft/js/babylon-water-renderer.js`
- Create: `tests/babylon-water-renderer.test.js`
- Test: `tests/babylon-mobile-water-render.test.js`

**Interfaces:**
- Export `RAFT_BABYLON_WATER.create(B, scene, options) -> WaterRenderer`.
- `WaterRenderer` methods: `setQuality(level)`, `setReflectionQuality(level)`, `setStyle(style)`, `setWeather({rain,wind,cloudCover,night})`, `update({time,camera,centerX,centerZ,raftBounds,sunDirection})`, `stats()`, `dispose()`.
- `stats()` returns `{quality, reflectionMode, targetWidth, targetHeight, foamEnabled}`.

- [ ] **Step 1: Write failing NullEngine/fake-capability tests** for factory creation, 3 styles, weather uniforms, quality budgets, reflection-list exclusion of the water mesh, missing render-target fallback, and disposal.
- [ ] **Step 2: Run** `node tests/babylon-water-renderer.test.js`; expect the new module/API to be missing.
- [ ] **Step 3: Implement** the water module with GPU vertex displacement, two scrolling normal layers, Fresnel, a sky/sun reflection term, foam/caustic quality gates, and bounded `MirrorTexture` render targets. Reflection quality 0 = none, 1 = analytic, 2 = 96px mobile/128px desktop target refreshed every 8/4 frames, 3 = 128px mobile/256px desktop target refreshed every 4/2 frames. Reflection setting 0 always disables reflections.
- [ ] **Step 4: Re-run** the new test; expect resource disposal and quality/fallback assertions to pass.

### Task 3: Migrate the active ocean path in `raft.js`

**Files:**
- Modify: `game/raft/index.html`
- Modify: `game/raft/js/raft.js`
- Test: `tests/babylon-mobile-water-render.test.js`
- Test: `tests/raft-water-step-regression.test.js`
- Test: `tests/babylon-ocean-renderer.test.js`

**Interfaces:**
- Load `babylon-water-renderer.js` before `raft.js`.
- Replace the active inline `W`/`waterMat` construction with `waterRenderer.mesh`; preserve `W` as the active mesh alias used by camera-follow logic and graphics attachment.
- Keep `applyWaterStyle(style, weather)` as a compatibility wrapper that forwards to `waterRenderer.setStyle()` and `setWeather()`.
- Update water once per rendered simulation tick with time, camera position, sun direction, weather and raft bounds; do not upload CPU vertex buffers every frame.

- [ ] **Step 1: Add a failing regression** asserting `raft.js` creates the active surface through `RAFT_BABYLON_WATER` and preserves the `W` camera-follow alias.
- [ ] **Step 2: Run** `node tests/babylon-mobile-water-render.test.js && node tests/raft-water-step-regression.test.js`; confirm the new factory integration assertions fail.
- [ ] **Step 3: Integrate** the new factory and remove only the duplicate active inline water material implementation; keep `babylon-ocean.js` and unrelated files intact.
- [ ] **Step 4: Re-run** mobile water and water-step tests; expect identical water simulation outputs and the new factory path to pass.

### Task 4: Connect graphics controls and adaptive reflection budgets

**Files:**
- Modify: `game/raft/js/graphics.js`
- Modify: `game/raft/js/graphics-core.js`
- Modify: `game/raft/js/raft.js`
- Test: `tests/graphics-core.test.js`
- Test: `tests/babylon-water-renderer.test.js`

**Interfaces:**
- Graphics attachment accepts `waterRenderer` in addition to the existing `water` mesh alias.
- `graphics.js` calls `waterRenderer.setQuality(cur.waterQuality)` and `setReflectionQuality(cur.reflection)` when settings/presets change.
- Remove the unconditional coarse-device reflection disable; resolve it through the water renderer's effective device cap instead.
- Keep `setWaterStyle` available for the current call site until migration is complete.

- [ ] **Step 1: Write failing tests** for mobile reflection selection, no target at Very Low, and custom water quality changes applied immediately.
- [ ] **Step 2: Run** the focused graphics/water tests; confirm the coarse reflection hard-disable violates the expected behavior.
- [ ] **Step 3: Implement** effective quality forwarding and a visible `Kualitas air` control in the existing graphics UI.
- [ ] **Step 4: Re-run** focused tests; expect style/reflection/quality selection to affect renderer state.

### Task 5: Water visual and gameplay verification

**Files:**
- Modify: `tests/babylon-renderfx.test.js` only if shared render hooks changed.
- Modify: `F11.57-CHANGELOG.md` (release workstream documentation).

- [ ] **Step 1: Run** `node tests/babylon-water-renderer.test.js`, `node tests/babylon-mobile-water-render.test.js`, `node tests/raft-water-step-regression.test.js`, `node tests/raft-survival-integration.test.js`, and `node tests/babylon-renderfx.test.js`.
- [ ] **Step 2: Run** `npm test` under an allowed Node version; expect exit code 0.
- [ ] **Step 3: Capture** a desktop and mobile browser scene at the same daytime/weather state; inspect wave animation, sun reflection, Fresnel, raft-edge foam and fallback behavior.
- [ ] **Step 4: Record** actual device/browser, reflection mode/target size, FPS/frame-time samples and any blocked physical Mali coverage; do not claim Mali performance without a device run.
