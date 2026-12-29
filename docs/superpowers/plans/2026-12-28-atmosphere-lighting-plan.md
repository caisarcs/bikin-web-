# Atmosphere, Lighting, and Color Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify sky scattering, clouds, fog, day/night lighting, shadows, and color grading so the environment looks coherent and all graphics controls affect the active Babylon renderer.

**Architecture:** A pure atmosphere core computes stable environment values; a Babylon scene adapter applies fog, image processing/color scheme and cloud/shadow quality. `raft.js` remains the authoritative source for time/weather and passes one normalized environment state to rendering modules.

**Tech Stack:** JavaScript, Babylon.js 9.40.0, shader materials, scene image-processing configuration, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-28-atmosphere-lighting-design.md`

## Global Constraints

- Continue from F11.56 in place; preserve every existing feature, file, asset, dependency, config and save.
- Keep Node engine requirement `^22.23.4 || ^24.22.1 || ^26.12.1` and Babylon.js 9.40.0.
- Reuse the existing Rayleigh/Mie and volumetric-cloud path; do not create duplicate sky/cloud shells.
- Do not rely on CSS canvas overlays for world color grading.
- Keep heavy postprocessing and high-step volumetrics disabled on low mobile tiers.
- Do not modify authoritative time, weather, damage, survival, or save logic.

## Review Focus

- Midnight, sunrise, sunset, storm, overcast and clear weather must all produce finite deterministic colors and intensities.
- Devices without postprocess, image-processing or shader support must keep a valid scene and sky fallback.
- Fog must not hide near gameplay-critical interactables or make islands pop visibly at LOD boundaries.
- Shadow map refresh must not happen every frame during stationary play; moving sun/camera thresholds must eventually update it.
- Legacy graphics settings and custom values must survive migration without being silently discarded.

---

### Task 1: Pure atmosphere state and color-scheme core

**Files:**
- Create: `game/raft/js/atmosphere-core.js`
- Create: `tests/atmosphere-core.test.js`
- Modify: `game/raft/index.html`

**Interfaces:**
- Export `RAFT_ATMOSPHERE_CORE.resolveEnvironment(input) -> EnvironmentState`.
- Input: `{ timeOfDay, weather, biome, sunDirection }`.
- Output includes finite `{ skyTop, horizon, fogColor, fogDensity, sunIntensity, hemiIntensity, cloudCoverage, shadowTint }` plus normalized `colorScheme`.
- Export `resolveColorScheme(name)` for `realistic`, `tropical`, `sunset`, and `storm`.

- [x] **Step 1: Write failing tests** for midnight/noon/sunset, rain/cloud cover, known biome palette, scheme separation, clamping and NaN/Infinity handling.
- [x] **Step 2: Run** `node tests/atmosphere-core.test.js`; expect the module to be missing.
- [x] **Step 3: Implement** pure deterministic math with no Babylon/DOM dependency.
- [x] **Step 4: Re-run** the test; expect each scenario to return finite normalized values.

### Task 2: Babylon atmosphere renderer module

**Files:**
- Create: `game/raft/js/atmosphere-renderer.js`
- Create: `tests/atmosphere-renderer.test.js`
- Modify: `game/raft/index.html`

**Interfaces:**
- Export `RAFT_ATMOSPHERE.create(B, scene, options) -> AtmosphereRenderer`.
- Methods: `setEnvironment(state)`, `setQuality({fog,clouds,grading,shadows})`, `setColorScheme(name)`, `update(frame)`, `stats()`, `dispose()`.
- `options` accepts existing `skyMaterial`, `sun`, `hemi`, and existing render-effects controller so no second cloud shell is created.

- [x] **Step 1: Write failing Babylon NullEngine tests** for fog updates, sky uniform updates, image-processing/color-curve changes, quality fallbacks, and disposal.
- [x] **Step 2: Run** `node tests/atmosphere-renderer.test.js`; expect the new API to be missing.
- [x] **Step 3: Implement** one renderer controller that updates scene fog, sky/scattering uniforms, scene-level grading, and ambient light. Extend the current render-effects integration to accept the same sun/coverage state instead of creating additional cloud meshes.
- [x] **Step 4: Re-run** the test; expect scheme/fog/quality state to update and unsupported postprocess to fall back cleanly.

### Task 3: Connect day/night and weather simulation to atmosphere state

**Files:**
- Modify: `game/raft/js/raft.js`
- Modify: `game/raft/js/babylon-renderfx.js`
- Test: `tests/babylon-renderfx.test.js`
- Test: `tests/babylon-hemi-light-sync.test.js`
- Test: `tests/raft-world-visual-regression.test.js`

**Interfaces:**
- Add a single helper `getAtmosphereFrame(time, weather, biome, sunDirection) -> EnvironmentState` in `raft.js` or a pure integration helper.
- Call `atmosphere.setEnvironment(state)` and `atmosphere.update({time, cameraPosition})` at a bounded cadence after current time/weather simulation updates.
- Extend render-effects update input to accept normalized cloud coverage and sun lighting without breaking `renderFx.createRope()` or `renderFx.stats()`.

- [x] **Step 1: Write failing integration assertions** proving clear/sunset/storm state is forwarded to scene fog, sky and clouds and does not modify world time/weather values.
- [x] **Step 2: Run** the three focused tests; confirm forwarding assertions fail.
- [x] **Step 3: Connect** the normalized state to scene fog, sky/cloud shading and existing sun/hemi values.
- [x] **Step 4: Re-run** focused tests; expect environment rendering to follow simulation state.

### Task 4: Replace CSS color grading and expose real controls

**Files:**
- Modify: `game/raft/js/graphics-core.js`
- Modify: `game/raft/js/graphics.js`
- Modify: `game/raft/js/raft.js`
- Test: `tests/graphics-core.test.js`
- Test: `tests/device-profiles.test.js`
- Test: `tests/atmosphere-renderer.test.js`

**Interfaces:**
- Add `colorScheme` enum `[realistic,tropical,sunset,storm]`, `fogQuality` enum `[0,1,2]`, `cloudQuality` enum `[0,1,2]`, and `shadowDistance` enum `[0,1,2]` to graphics schema. Fog 0/1/2 = minimal/normal/high; cloud 0/1/2 = haze/3-step/6-step; shadow distance 0/1/2 = 36/64/120 world units, coarse cap 42. Preserve safe migration defaults.
- `graphics.js` sends these resolved settings to `atmosphere.setQuality()` and `setColorScheme()`.
- Remove use of CSS `GRADE` filters for actual scene grading; retain only non-world UI styling if needed.

- [x] **Step 1: Write failing config/UI tests** for all four schemes, fog/cloud/shadow caps and legacy config preservation.
- [x] **Step 2: Run** focused settings/renderer tests; expect missing config keys and unsupported effects.
- [x] **Step 3: Implement** settings migration and connect UI changes to real renderer state.
- [x] **Step 4: Re-run** tests; expect each control to produce the documented effective setting.

### Task 5: Shadow stability and atmosphere QA

**Files:**
- Modify: `game/raft/js/babylon-native-runtime.js`
- Test: `tests/babylon-native-runtime.test.js`
- Test: `tests/babylon-sun-light-matrix-compat.test.js`
- Test: `tests/babylon-hemi-light-sync.test.js`

- [x] **Step 1: Add a failing test** for shadow-distance cap, snapped shadow center and cadence without per-frame shadow refresh.
- [x] **Step 2: Run** the focused Babylon tests; confirm missing settings/cadence assertion fails.
- [x] **Step 3: Implement** configurable shadow distance and update thresholds while preserving caster limits and stable matrix behavior.
- [ ] **Step 4: Run** all atmosphere/Babylon tests plus `npm test` under a supported Node version. Focused atmosphere/Babylon suites pass; aggregate `npm test` did not finish within the 300-second limit, and the available Node runtime is below the declared engine range.
- [ ] **Step 5: Capture** noon, sunset, overcast/storm and night visuals; record desktop/mobile coverage and measured frame-time rather than claiming unsupported device results. Browser navigation to localhost was blocked, and no reachable staging URL or physical device was available.
