# Atmosphere, Lighting, and Color Design

## Intent

Make sky, clouds, fog, sun, ambient light, shadows, and color grading read as one coherent tropical survival environment that changes naturally with day/night and weather, while keeping the rendering cost controllable.

## Current state found in F11.56

- `babylon-renderfx.js` already creates a low-step volumetric cloud shell and applies a Rayleigh/Mie scattering helper to the sky material. Its cloud integration updates on a frame cadence.
- `raft.js` owns the day/night and weather lighting values, but scene fog is an exponential fog with a mostly fixed base configuration.
- `graphics.js` applies color grading using CSS contrast/saturation filters and overlay canvases, not a consistent scene-level color transform.
- Shadow map quality is configurable, but mobile forces a small shadow map when any shadow quality above zero is selected. Shadow caster lists are bounded by distance and count in the Babylon runtime.
- Existing graphics config has `exposure`, `colorGrade`, `shadowQuality`; additional fog/cloud/shadow-distance controls are not yet fully represented in the settings schema.

## Goals

1. Centralize atmosphere inputs so time of day, weather, biome, sun direction, fog, cloud illumination, and water lighting remain synchronized.
2. Improve sky gradients, sun glow, cloud shape/lighting, distance fog, and underwater/near-water color transitions.
3. Replace CSS-only grading with a renderer-level color transform that is applied consistently to 3D objects, water, clouds, and fog.
4. Improve shadow stability and quality through camera-following bounds, texel snapping, distance controls, selected casters, and colored ambient fill.
5. Expose practical visual controls while ensuring selected settings have a measurable effect in the active renderer.

## Non-goals

- Physically exact atmospheric simulation or real-time multiple-scattering integration.
- Colored shadow maps requiring several extra full scene renders on mobile.
- Heavy bloom, motion blur, or volumetric light shafts enabled by default on Mali devices.

## Approaches considered

1. CSS filters and overlay effects: minimal implementation but does not grade fog/cloud/water coherently; rejected.
2. Full-screen multi-pass postprocessing and high-step volumetrics at every quality: visually strong but too expensive on mobile; rejected as default.
3. Unified scene-level atmosphere with quality-gated postprocess (chosen): one shared atmosphere state drives sky/cloud/fog/water/light; scene-level image processing/color curves are used first, and optional bounded postprocess is enabled only at higher quality.

## Design

Create `game/raft/js/atmosphere-renderer.js` as the owner of atmosphere state and renderer-level color settings. API:

- `RAFT_ATMOSPHERE.create(B, scene, options) -> AtmosphereRenderer`
- `AtmosphereRenderer.setEnvironment({ timeOfDay, weather, biome, sunDirection })`.
- `AtmosphereRenderer.setQuality({ fog, clouds, grading, shadows })`.
- `AtmosphereRenderer.setColorScheme(name)` with `realistic`, `tropical`, `sunset`, and `storm` choices.
- `AtmosphereRenderer.update(frame)`.
- `AtmosphereRenderer.stats()`.
- `AtmosphereRenderer.dispose()`.

Keep `raft.js` as the authoritative source of simulation time/weather, but pass a single normalized state object to atmosphere and water modules. `graphics.js` remains the settings facade and applies the effective tier. Color schemes must alter scene-level color processing or shader uniforms, not DOM CSS filters. Preserve the current setting migration and map the old `colorGrade` strength setting into the new color scheme with a safe default.

Fog quality values are `0=minimal horizon fade`, `1=normal exponential fog`, and `2=high-quality exponential fog with weather/biome color blending`; all must preserve near-field visibility. Cloud quality values are `0=procedural sky haze/no volumetric cloud shell`, `1=existing 3-step mobile shell`, and `2=existing 6-step desktop shell`. Shadow-distance values are `0=36 world units`, `1=64 world units`, and `2=120 world units`; coarse devices cap the effective distance at 42 units. Fog should use the same sky/horizon color and update at a low frequency (not every draw call). Shadow controls should bound the shadow camera volume around the player, snap its center to shadow texels, and refresh only on movement/light changes. Use hemi/ambient fill tint for subtle colored-shadow appearance rather than multiple shadow-map passes on mobile. Volumetric clouds keep step counts bounded by quality and update sun/coverage uniforms at a cadence.

## Acceptance criteria

- Tests prove day/night/weather inputs produce deterministic normalized sky/fog/light values and no NaN/Infinity.
- Tests prove all four color schemes change renderer state and legacy configs still migrate.
- Tests prove mobile fog/cloud/shadow quality values enforce caps and do not allocate desktop render targets.
- Tests prove shadow center snapping is stable under sub-texel movement and updates after a threshold move.
- Tests prove cloud shader compilation fallback leaves a valid sky and scene.
- Visual QA covers clear noon, sunset, overcast/storm, and night; compare water/sky/fog color continuity.
