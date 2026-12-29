# Weather Clouds and Shader Loading Implementation Plan

> **For agentic workers:** Use an inline implementation workflow. Steps use checkbox syntax for tracking.

**Goal:** Make clouds respond to the existing weather system on all quality paths and prewarm the current scene's shaders/reflections under a loading screen before gameplay rendering begins.

**Architecture:** Keep the existing sky dome and extend its uniforms/GLSL. Add a preloader module that uses the bundled Three.js r128 `WebGLRenderer.compile`, optionally invokes the graphics module's one-time reflection warmup, validates program diagnostics, and performs one render before starting the existing loop.

**Tech Stack:** JavaScript, GLSL ES 1.00, bundled Three.js r128, existing Node test scripts.

**Spec:** `docs/superpowers/specs/2026-12-29-weather-clouds-shader-loading-design.md`

## Global Constraints
- Keep Three.js r128.
- Preserve the weather profile names and gameplay weather state.
- Keep shader source in `.js` template literals with no interpolation.
- Do not remove existing project files, assets, dependencies, saves, or unrelated pages.
- Do not add runtime network fetches or new dependencies.

## Review Focus
- Mobile/low shader branch must still display clouds with a lower-cost noise function.
- Storm/fog must not wash out the sky or make the horizon indistinguishable from the ocean.
- Shader compile failures must keep the loading UI visible and prevent starting the render loop.
- Reflection warmup must not accidentally run on every frame or bypass the normal gameplay pause/menu gate.
- Preloader failure must be retryable without creating duplicate loops or duplicate event handlers.

---

### Task 1: Weather-responsive sky clouds

**Files:**
- Modify: `game/raft/shaders/sky.js`
- Modify: `game/raft/js/raft.js`
- Create: `tests/raft-weather-clouds.test.js`
- Modify: `package.json`

**Interfaces:**
- Consume current `wea.cv`, `wea.rn`, `wea.fg`, `wea.ws` values and existing `sky.material.uniforms`.
- Produce shader uniforms `rn`, `fg`, `ws`, updated every simulation step.

- [x] Write a failing test asserting desktop and mobile shader branches both calculate clouds and consume rain/fog/wind uniforms.
- [x] Run `node tests/raft-weather-clouds.test.js`; observed the expected initial failure before implementing the weather uniform/cloud path.
- [x] Add lightweight value-noise clouds to the low path and weather-colored, wind-advected cloud layers to the desktop path.
- [x] Wire `rn`, `fg`, and `ws` from the smoothed weather state into sky uniforms.
- [x] Run the focused weather/cloud and shader registry tests; both pass.

### Task 2: Startup shader and reflection preloader

**Files:**
- Create: `game/raft/js/shader-preloader.js`
- Modify: `game/raft/index.html`
- Modify: `game/raft/css/raft.css`
- Modify: `game/raft/js/graphics.js`
- Modify: `game/raft/js/raft.js`
- Create: `tests/raft-shader-preloader.test.js`
- Modify: `package.json`

**Interfaces:**
- `window.RAFT_SHADER_PRELOADER.prepare({ renderer, scene, camera, prewarmReflection, onReady }) -> Promise<boolean>`.
- `window.RAFT_SHADER_PRELOADER.ready` is true only after compile diagnostics and the warmup render succeed.
- `window.RAFT.graphics.prewarm()` performs one forced reflection capture when the selected preset enables reflections; ordinary `fxTick()` remains gated by active gameplay.

- [x] Write failing tests for loading markup, exact script order, compile/diagnostic/render sequencing, retry, and loop gating.
- [x] Run `node tests/raft-shader-preloader.test.js`; observed expected initial failure before adding the preloader module.
- [x] Add the loading overlay and preloader module using the r128 `renderer.compile(scene, camera)` method; no `compileAsync` call.
- [x] Add a one-shot `prewarm()` path to `graphics.js`; keep scheduled capture gated by active gameplay.
- [x] Start the main render loop only through the preloader's successful `onReady` callback; permit keyboard input only after ready.
- [x] Run focused tests, including a retry case where shader diagnostics are initially non-runnable.

### Task 3: Integration and release verification

**Files:**
- Modify: `game/raft/README.md`
- Modify: `game/raft/shaders/README.md`
- Modify: `PROGRESS.md`
- Create: `Catatan/F11-Penyempurnaan/F11.19-WEATHER-CLOUDS-SHADER-LOADING.md`

- [x] Run the complete `npm test` suite (exit 0).
- [x] Run syntax checks for modified JavaScript files (`node --check` on raft.js, graphics.js, shader-preloader.js, and sky.js).
- [x] Verify the F11.18 save/world JSON files are unchanged byte-for-byte.
- [x] Build a full ZIP containing all 877 baseline F11.18 files plus 8 new files; CRC passes and no baseline file is missing.
- [x] Re-extract the ZIP and rerun the complete `npm test` suite from that extraction (exit 0); verify saved world/player JSON remains byte-identical.

## Final Review
- Confirm all five review-focus cases are covered by tests or documented as requiring real-device validation.
- Confirm no `compileAsync` calls were added and the renderer remains r128.
- Confirm the loading screen is below the existing fatal-error screen in z-order.
- Browser/GPU visual and FPS testing remains unverified without a reachable deployment/device session.
- Final read-only self-review: author self-review (no subagent tool available); no Critical or Important code findings found. Real-device shader compile and frame-time remain unverified.
