# Babylon.js Production Renderer — Design

## Intent

Switch the live Raft game's GPU rendering from Three.js `WebGLRenderer` to Babylon.js `Engine` + `Scene`, while preserving the existing authoritative simulation, player controls, item/building/fauna models, HUD, persistence formats, WebSocket messages, and non-Raft website pages.

## Current state and evidence

- Baseline F11.19 loaded local Three.js r128 and created `THREE.WebGLRenderer` in the production page. F11.20 now selects Babylon Engine + Scene as the primary renderer.
- The game source uses 548 `T.*` references across 54 Three.js API types. Model/gameplay construction is interwoven with its scene graph, so rewriting every system at once would be unnecessarily risky.
- `game/raft/js/graphics.js` still exposes the legacy settings surface; F11.20 routes production shadows/reflections to Babylon while preserving the Three-only fallback path.
- F11.19 already contains Babylon ocean and first-person camera prototypes, but neither drives the live game.

## Approaches considered

1. Rewrite all 303 KB of `raft.js` and every model builder directly against Babylon. This is the cleanest end state, but it requires simultaneous changes across hundreds of constructors and gameplay/rendering boundaries and has a high regression risk.
2. Keep Three.js `WebGLRenderer` and overlay Babylon for selected elements. Rejected because Babylon would not become the production renderer.
3. **Use a Babylon production renderer bridge with a Three-compatible scene-construction layer.** Babylon owns the canvas, GPU engine, render scene, materials, lights, shadows, camera, reflection targets, and frame rendering. Existing Three objects remain temporary CPU-side model/scene descriptors and are synchronized into native Babylon objects. The legacy Three renderer is not instantiated on the successful Babylon path; it is created only as an explicit/emergency fallback when Babylon cannot be loaded or is explicitly forced. This is the selected migration path because it makes Babylon the live renderer without rewriting server-authoritative gameplay and every existing model in one step.

## Architecture

- Pin the Babylon.js 9.40.0 UMD distribution to an immutable versioned CDN URL. Local vendoring is preferred when a verified binary can be obtained; the build environment's outbound DNS/network was blocked, so F11.20 currently requires internet for the Babylon path and retains a Three fallback.
- Add `game/raft/js/babylon-renderer-bridge.js`, exposing a renderer compatible with the limited `R` surface consumed by `raft.js` and `graphics.js`.
- The bridge creates one Babylon `Engine`, one Babylon `Scene`, a live first-person camera, GPU material/texture/geometry caches, and synchronizes the legacy scene graph into native Babylon objects before drawing.
- Existing `THREE` remains temporarily as a CPU-side builder/math API. `THREE.WebGLRenderer` is prohibited on the normal Babylon path but may be instantiated in the isolated emergency fallback branch. The bridge supports the live source inventory: mesh/group, dynamic buffer geometry, standard/basic/shader materials, canvas textures, lines/points/sprites, instancing, camera, fog, lights, and shadows.
- Port `graphics.js` to Babylon-native shadow and reflection controls while retaining the existing quality presets, adaptive resolution, overlay post effects, and settings UI. Dynamic render targets use bounded frame intervals: 4/6 frame shadows and 120/240 frame water reflections for desktop/coarse devices.
- Keep world coordinates, timestep, item/animal authority, save JSON shapes, player persistence, and WebSocket payloads unchanged.
- Keep all existing project files and backups. Do not edit or rewrite `data/world.json` or `data/players.json` as part of migration.

## Goals

- Live `/game/raft/` canvas is created and rendered by `BABYLON.Engine`.
- Babylon Engine/Scene owns rendering whenever the pinned runtime loads successfully; the game keeps one existing RAF loop. No Three render loop, CubeCamera, or shadow renderer runs on that normal path.
- Existing scene content is represented in Babylon with correct transforms, visibility, materials, alpha, textures, lights, fog, and shadows.
- Resize, context loss/restoration, graphics quality controls, and cleanup are safe.
- Existing non-renderer tests remain green; new tests cover bridge contracts and production script wiring.

## Non-goals for this release

- Remove Three.js CPU-side geometry/math constructors entirely.
- Change the authoritative server simulation, world generation, save migration, multiplayer protocol, controls, or gameplay balance.
- Claim physical-device FPS parity without running on the user's Infinix/Mali hardware.

## Anti-goals

- Do not silently fall back: if Babylon fails to load, expose a diagnostic and use the preserved emergency Three renderer so the player is not left with a blank game. The active backend is exposed through `window.RAFT_RENDERER_STATUS`.
- No removal of old files, backups, data, or unrelated pages.
- No silent save rewrites or changes to item/player/world state.
- No use of an unpinned nightly Babylon CDN in production.

## Build-time ruling

The execution container could not resolve external hosts or download the Babylon binary. A Firecrawl/browser retrieval confirmed the pinned `babylonjs@9.40.0` CDN asset URL, but the full binary could not be persisted into the project archive. F11.20 therefore uses the version-pinned CDN URL and explicitly documents the internet dependency; a locally hosted copy is a follow-up release task, not an implied completion.

## Verification strategy

- TDD for adapter contracts, native Babylon node synchronization, renderer setup, and graphics integration.
- Full `npm test`, Babylon-focused tests, JavaScript syntax checks, HTML/script-asset checks, and archive checksum comparison.
- HTTP smoke test with `RAFT_DATA_DIR` pointed to a temporary directory.
- Browser/WebGL checks where the runtime supports GPU initialization. If headless EGL/SwiftShader is unavailable, report that limitation and do not claim visual or FPS validation.
