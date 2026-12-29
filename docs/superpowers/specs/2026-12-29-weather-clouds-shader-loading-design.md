# Weather-Driven Clouds and Shader Loading Design

## Intent
Add visible weather-responsive clouds across desktop and touch rendering paths, and move first-use shader/reflection work behind a loading screen so gameplay starts after the current scene's primary GPU work is prepared.

## Goals
- Cloud coverage, color, contrast, and movement respond to the existing Clear, Cloudy, Rain, Storm, and Fog weather state.
- Keep a lightweight cloud-noise path for touch devices; do not remove clouds on the low-quality shader path.
- Show a real loading overlay while shader programs and the first render are prepared.
- When the selected graphics preset uses environment reflections, perform the initial six-face cubemap capture before the overlay closes and compile the environment-mapped material variant.
- Do not start the gameplay render loop until prewarming finishes successfully.
- Preserve Three.js r128 and all existing gameplay/save/network behavior.

## Non-goals
- No change to the weather schedule or multiplayer authority of weather values.
- No volumetric cloud system, external cloud textures, network fetches, or dependency additions.
- No promise of a fixed FPS; this only moves first-use shader and reflection work out of the first gameplay moments.

## Constraints
- GLSL remains in `game/raft/shaders/sky.js` template literals and registers through `window.RAFT_SHADERS`.
- Shader variation remains preprocessor/uniform driven; no `${...}` interpolation.
- Three.js remains the bundled r128 runtime.
- Keep all pre-existing files and data; only additive changes and scoped edits are allowed.

## Approach
1. Extend the existing sky shader with weather uniforms (`rn`, `fg`, `ws`) and two cloud paths: low-cost value noise for `RAFT_SKY_LOW`, and the existing FBM cloud path for desktop. Both paths use cloud coverage, wind, rain, and fog to set shape, drift, and cloud lighting.
2. Add a small preloader module and DOM overlay. It waits for the overlay to paint, warms the current reflection cubemap when reflections are enabled, calls `WebGLRenderer.compile(scene, camera)`, checks r128 program diagnostics, and performs one hidden first render. Only then does it mark ready and start the main render loop.
3. Keep the existing reflection capture gate for normal gameplay. A dedicated `prewarm()` entry point bypasses that gate only for the one startup capture.

## Failure behavior
- A reflection warmup failure is non-fatal: continue without claiming that reflections are prewarmed, and preserve the graphics module's existing warning path.
- A required shader compile/render failure keeps the loading overlay visible, logs the full error through the existing error logger, and exposes a retry action. The gameplay render loop does not start behind an unusable shader state.
- If the preloader script is absent, preserve the legacy render-loop startup as a defensive fallback.

## Verification
- Tests cover both GLSL quality branches and weather-uniform wiring.
- Tests cover preloader stage ordering, diagnostic failure, retry behavior, and render-loop gating.
- Run the complete `npm test` suite and verify ZIP integrity plus exact preservation of all baseline archive entries and save data.
- Browser/GPU performance measurements are reported separately; a passing Node suite is not device FPS proof.
