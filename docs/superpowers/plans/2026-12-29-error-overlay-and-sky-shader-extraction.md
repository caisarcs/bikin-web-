# Raft Error Overlay and Sky Shader Extraction Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Show a blocking, readable on-screen diagnostic immediately when a runtime error is captured, and move the existing sky GLSL out of `js/raft.js` into a synchronously loaded registry file.

**Architecture:** Extend the current browser logger so every new `error` record updates a full-screen accessible error layer while warnings remain in the normal diagnostic log. Extract the sky's high- and low-quality GLSL into `shaders/sky.js`, register both sources on `window.RAFT_SHADERS`, and select the quality path with `ShaderMaterial.defines`.

**Tech Stack:** Node.js tests, browser JavaScript, HTML/CSS, Three.js r128, GLSL ES 1.0.

**Spec:** User-provided error-screen and shader-file requirements in the conversation dated 2026-12-29.

## Global Constraints

- Keep Three.js r128; do not migrate or add another renderer.
- Do not remove any existing project files, assets, features, dependencies, config, save data, or backups.
- Load shader `.js` synchronously with a script tag before `js/raft.js`; no startup fetch.
- Shader source must be pure GLSL within template literals, with no `${...}` interpolation.
- Shader variants must use `#define` values supplied through `ShaderMaterial.defines`.
- Keep the exported `.glsl` migration path source-compatible.

## Review Focus

- `console.warn` and informational events must not trigger the blocking error screen.
- Errors captured before the logger UI mounts must still appear once the UI is ready.
- Previously stored historical errors must not reopen the screen on a fresh page load.
- The low-end and desktop sky quality paths must both remain represented in one GLSL program.
- Missing shader registration must fail visibly through the same error UI.

---

### Task 1: Immediate error screen

**Files:**
- Modify: `game/raft/js/error-logger.js`
- Modify: `game/raft/css/raft.css`
- Test: `tests/raft-error-logger.test.js`

**Interfaces:**
- Keep `RAFT_ERROR_LOGGER.record(level, type, message, stack, source)` as the single capture entry point.
- New `error` records show/update the blocking screen; `warn` and `info` only update the log panel.
- Screen actions: open full log, dismiss until another error, reload page.

- [x] Add failing tests for error screen visibility, warning non-visibility, update on later errors, and dismiss action.
- [x] Run the focused logger test and verify it fails for the missing UI behavior.
- [x] Implement the overlay with safe `textContent` rendering, stack details, mobile-safe layout, and an accessible alert-dialog role.
- [x] Run focused and full project tests.

### Task 2: Sky shader registry extraction

**Files:**
- Create: `game/raft/shaders/sky.js`
- Modify: `game/raft/index.html`
- Modify: `game/raft/js/raft.js`
- Modify: `game/raft/shaders/README.md`
- Create: `tests/raft-shader-registry.test.js`
- Modify: `package.json`

**Interfaces:**
- `window.RAFT_SHADERS['sky.vert']` contains the vertex GLSL.
- `window.RAFT_SHADERS['sky.frag']` contains the shared low/high fragment GLSL.
- `RAFT_SKY_LOW` and `FBN` are set through `ShaderMaterial.defines`.

- [x] Add failing tests for registry keys, interpolation-free template literals, define-based variants, and script order.
- [x] Run the focused shader test and verify it fails because the registry file is missing.
- [x] Extract the two existing sky variants without changing their formulas; use GLSL preprocessor branches and `FBN` instead of JavaScript interpolation.
- [x] Load `shaders/sky.js` before `js/raft.js` and construct the material from the registry.
- [x] Update the shader README with the now-completed extraction and the future `.glsl` move procedure.
- [x] Run focused and full project tests; verify the final ZIP from a fresh extraction.

## Completion Checks

- [x] All project tests pass from the extracted final archive.
- [x] ZIP CRC is valid and every entry from the input archive remains present.
- [x] `THREE.REVISION` remains `128`.
- [x] No visual/browser/device performance claim unless actually tested in that environment.
