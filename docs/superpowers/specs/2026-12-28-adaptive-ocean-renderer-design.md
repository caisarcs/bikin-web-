# Adaptive Ocean Renderer Design

## Intent

Give Raft Survival a distinctive, attractive ocean inspired by the visual language of E-LITE Minecraft Java shaders: clear deep-blue water, sunlight reflections, animated wave normals, Fresnel highlights, foam and subtle underwater light patterns. Recreate the visual principles, not E-LITE shader source, assets, or copyrighted code.

## Current state found in F11.56

- The active ocean is created inline in `game/raft/js/raft.js`; the separately present `babylon-ocean.js` is not loaded by `index.html` and is not the active path.
- Coarse/mobile water uses a GPU vertex-displacement `ShaderMaterial` with two wave bands and a narrow procedural highlight. It does not perform a true scene reflection or refraction pass.
- The desktop path uses a repeating canvas texture with static lines and a `StandardMaterial` specular highlight.
- `graphics.js` still forces `reflection=0` on coarse/touch devices even if the setting is selected. The graphics menu already exposes `waterStyle` and `reflection`; water quality is not separately configurable.
- `graphics-core.js` already has adaptive resolution and preset selection. Preserve its configuration migration behavior.

## Goals

1. Replace the split mobile/desktop ocean look with one coherent water renderer and quality-dependent features.
2. Add moving dual-scale normal detail, view-angle Fresnel, a sky/sun reflection component, wave-crest/raft-edge foam, and optional low-cost caustic patterns.
3. Add actual bounded reflection rendering where supported: desktop uses a limited render target and explicit reflection list; mobile uses a small, low-frequency target or analytic sky reflection when render-target cost is too high.
4. Keep water deformation and normal animation GPU-side; avoid per-frame CPU geometry uploads.
5. Expose water quality and reflection quality through the existing graphics settings without forcing users into a hidden/advanced mode.
6. Keep water visual-only: no change to swimming, buoyancy, hook collision, item drift, world authority, or save data.

## Non-goals

- Bit-for-bit reproduction of E-LITE or distribution of its shader code/assets.
- Full path tracing, ray tracing, or unrestricted full-resolution screen-space reflections.
- Using the `babylon-ocean.js` module just because it exists; the active inline path must be migrated deliberately and the unused file retained for compatibility/history.

## Approaches considered

1. Full-resolution planar reflection on every device: highest fidelity but excessive extra scene rendering and memory bandwidth on mobile; rejected.
2. Analytic reflection only: cheapest and robust but reflects only the sky/sun, not nearby raft geometry; insufficient as the sole high-quality path.
3. Hybrid adaptive reflection (chosen): explicit limited reflection list and bounded render target on desktop; low-resolution/low-frequency planar reflection on capable mobile; analytic sky/Fresnel fallback on the lowest tier. This best balances fidelity and Mali-class performance.

## Design

Create `game/raft/js/babylon-water-renderer.js`, loaded before `raft.js`, as the single active water-rendering module. It owns water mesh/material, wave shader, reflection target(s), optional foam/caustic uniforms, resize/disposal, and diagnostics. The public API is:

- `RAFT_BABYLON_WATER.create(B, scene, options) -> WaterRenderer`
- `WaterRenderer.setQuality(level)` where `level` is 0..3.
- `WaterRenderer.setReflectionQuality(level)` where `level` is 0..2 and `0` is always off.
- `WaterRenderer.setStyle(style)` where existing style values 0..2 remain valid.
- `WaterRenderer.setWeather({ rain, wind, cloudCover, night })`.
- `WaterRenderer.update({ time, camera, raftBounds, sunDirection })`.
- `WaterRenderer.stats() -> { quality, reflectionMode, targetWidth, targetHeight, foamEnabled }`.
- `WaterRenderer.dispose()`.

The scene reflection list must be explicit, exclude the water surface and transient UI, and be updated when raft/island render groups change. Reflection targets refresh at a configurable cadence, not every frame. Quality 0 has no render target; quality 1 uses analytic sky/Fresnel only; quality 2 uses a small target with infrequent refresh; quality 3 uses a larger target with a limited render list. Device capability detection may lower the effective quality, but may never silently promote it beyond the selected preset.

Add `waterQuality` to `graphics-core.js` with a bounded enum and safe migration default. Existing `waterStyle`, `reflection`, and preset data remain supported. Do not make `Very Low` create a render target. Mobile Auto/Performance must use a budgeted fallback and must not unconditionally disable every reflection component.

## Acceptance criteria

- Tests prove the water factory builds with and without render-target support, disposes all resources, and never includes itself in its reflection list.
- Tests prove every style changes the active material/shader uniforms and weather changes wave/foam inputs without rebuilding shaders every frame.
- Tests prove water vertex animation has no per-frame CPU vertex-buffer uploads.
- Tests prove quality 0 creates no reflection target; quality 1 uses analytic reflection; qualities 2 and 3 use bounded targets with different dimensions/cadences.
- Gameplay integration tests prove hook, pickup drift, swimming, buoyancy, and island streaming behavior is unchanged.
- Visual QA must show reflective blue water with moving highlights at desktop and supported mobile profiles. Report unsupported devices as fallback, not as a pass.
