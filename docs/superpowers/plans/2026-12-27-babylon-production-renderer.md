# Babylon.js Production Renderer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Babylon.js Engine/Scene the active renderer for the live Raft game while preserving gameplay, network, persistence, controls, and all pre-existing files.

**Architecture:** A Babylon-backed renderer bridge consumes the existing Three-style scene descriptors and creates/synchronizes native Babylon meshes, materials, textures, lights, camera, fog, shadows, and reflection targets. Three.js remains only as a temporary CPU-side builder/math API; its WebGLRenderer is removed from production execution.

**Tech Stack:** Browser JavaScript, Node.js tests, Babylon.js UMD 9.40.0, Three.js r128 as compatibility-only scene descriptor API.

**Spec:** `docs/superpowers/specs/2026-12-27-babylon-production-renderer-design.md`

## Global Constraints

- Preserve all files from F11.19; add or modify only, never delete.
- Preserve `data/world.json`, `data/players.json`, all other data files, `package-lock.json`, and existing save formats byte-for-byte.
- Babylon Engine is the normal live renderer; Three WebGLRenderer may only be instantiated in the explicit/emergency fallback branch when Babylon is unavailable or manually forced.
- Keep server-authoritative gameplay, WebSocket protocol, player/world state, timestep, and coordinates unchanged.
- Pin Babylon to the stable 9.40.0 CDN URL. Local vendoring is preferred, but current build egress prevents downloading its binary; disclose the internet dependency and keep the Three recovery fallback until a verified local bundle is available.
- Keep the previous version and backup assets included in the release ZIP.

## Review Focus

- Parent object visibility changes while child meshes remain allocated: descendants must hide and reappear correctly.
- Dynamic water/particle geometry mutates its Three BufferAttribute arrays: Babylon buffers must update without leaking or going stale.
- Transparent, double-sided, vertex-coloured and texture-backed materials: alpha/blending and texture orientation must not silently change.
- Context loss/restoration and resize on mobile: renderer must recover safely and not create duplicate loops/listeners.
- Scene meshes created/removed during gameplay: native Babylon nodes, materials, textures, and shadow lists must not leak or remain visible after removal.

---

### Task 1: Pin Babylon runtime and establish production bridge bootstrap

**Files:**
- No local Babylon bundle is available in this environment; use the pinned CDN URL and document internet requirement
- Create: `game/raft/js/babylon-renderer-bridge.js`
- Modify: `game/raft/index.html`
- Create: `tests/babylon-production-renderer.test.js`
- Modify: `package.json`

**Interfaces:**
- Produces `window.RAFT_BABYLON_RENDERER.createRenderer({ BABYLON, THREE, canvas, coarse, pixelRatio })` with `domElement`, `engine`, `scene`, `camera`, `setSize`, `setPixelRatio`, `setClearColor`, `render(scene, camera)`, and `dispose()`.
- Produces `renderer.engine`, `renderer.scene`, `renderer.isBabylonRenderer === true`, and `renderer.dispose()`.

- [x] Write failing tests asserting the pinned Babylon script loads before the bridge and the production page creates a Babylon renderer with a recovery fallback.
- [x] Run `node tests/babylon-production-renderer.test.js`; expected bootstrap assertions failed before implementation.
- [x] Resolve and verify the pinned Babylon.js 9.40.0 browser runtime URL via Firecrawl/CDNJS. Local vendoring was attempted but cannot be completed because this build environment has no outbound DNS/network; ruling: use the version-pinned CDN URL for F11.20, document that internet is required, and retain the emergency Three fallback.
- [x] Implement renderer bootstrap with canvas ownership, hardware scaling, resize, context-loss observables, clear colour, and disposal.
- [x] Run focused bridge tests; renderer, geometry/material sync, lights, shadows/reflections, context lifecycle, and production wiring tests pass.

### Task 2: Synchronize the Three-compatible model graph into Babylon-native objects

**Files:**
- Modify: `game/raft/js/babylon-renderer-bridge.js`
- Extend: `tests/babylon-production-renderer.test.js`

**Interfaces:**
- `Renderer.render(threeScene, threeCamera)` synchronizes one frame and calls the Babylon `Scene.render()` exactly once.
- The private scene synchronizer tracks node identity, parent visibility, mesh creation/removal, and native resource caches. `renderer.meshFor(threeObject)` returns the native Babylon mesh where one exists.

- [x] Add failing tests for groups, transforms, visibility, disposal/removal, shared geometry, and per-frame render count.
- [x] Verify the tests fail before the bridge synchronization fixes.
- [x] Implement world-matrix synchronization, mesh/group handling, geometry conversion from position/normal/uv/color/index buffers, dynamic buffer updates, and node removal.
- [x] Add handlers for `LineSegments`, `Points`, `Sprite`, and `InstancedMesh`; preserve material arrays and mesh visibility.
- [x] Run focused bridge tests and the full suite.

### Task 3: Port material, texture, shader, camera, fog, lights, and shadows

**Files:**
- Modify: `game/raft/js/babylon-renderer-bridge.js`
- Extend: `tests/babylon-production-renderer.test.js`

**Interfaces:**
- Material conversion supports standard/basic/shader material descriptors, alpha, side/culling, vertex colours, emissive, roughness/metalness, and texture maps.
- Renderer camera synchronizes the legacy camera position/direction/projection into a Babylon UniversalCamera.
- Scene settings synchronize Three FogExp2, hemisphere/directional/point lights, exposure, and shadow generator render lists.

- [x] Add failing tests for PBR/basic/opaque/transparency material paths, canvas/image textures, sky shader uniform updates, fog, camera direction, light properties, shadow caster lists, and context restore.
- [x] Implement cached Babylon materials and textures; update only when source descriptors change.
- [x] Translate the legacy sky shader's Three matrix names to Babylon's `worldViewProjection` and bind declared uniforms.
- [x] Synchronize camera, lights, fog, tone mapping/exposure, cast/receive shadows, and resize/context lifecycle.
- [x] Focused renderer feature tests and full suite run after final code changes (record actual results in release manifest).

### Task 4: Replace graphics reflection/shadow backend with Babylon-native controls

**Files:**
- Modify: `game/raft/js/graphics.js`
- Modify: `game/raft/js/babylon-renderer-bridge.js`
- Extend: `tests/babylon-production-renderer.test.js`

**Interfaces:**
- `renderer.setShadowOptions({ enabled, size, soft, bias, normalBias })` updates the native Babylon ShadowGenerator.
- `renderer.setReflectionProbe({ enabled, water, strength, size })` manages a Babylon ReflectionProbe with bounded refresh and a filtered render list.
- Existing `RAFT.graphics` public methods and settings UI remain stable.

- [x] Add failing tests asserting the old CubeCamera/RenderTarget path is not invoked when `isBabylonRenderer` is true.
- [x] Implement native shadow controls and reflection-probe lifecycle, and preserve the existing overlay bloom/motion-blur/lens-flare settings where supported.
- [x] Reflection probes exclude the ocean surface and helper point/line objects; use mobile-safe resolution/update rate.
- [x] Run graphics-focused tests and full suite; regressions fixed for shadow caster selection, one-shot shadow/reflection refresh, and material/texture alpha handling.

### Task 5: Switch the production Raft entry point to Babylon and isolate the emergency Three fallback

**Files:**
- Modify: `game/raft/index.html`
- Modify: `game/raft/js/raft.js`
- Modify: `game/raft/js/graphics.js`
- Modify: `tests/raft-online-only-render-fix.test.js`
- Modify: `tests/three-fallback.test.js`
- Modify: `tests/babylon-preview.test.js`

**Interfaces:**
- Live Raft page creates Babylon-backed `R` and scene bridge at the former renderer bootstrap.
- Existing `T`, game scene descriptor `S`, camera descriptor `C`, game loop, and graphics settings interface remain compatible.

- [x] Add failing production wiring tests proving `R` is Babylon-backed and the existing render loop remains single-owner; the Three WebGLRenderer constructor remains isolated to the emergency fallback branch.
- [x] Integrate bridge before `raft.js`; retain Three CPU-side compatibility API and a clearly identified emergency renderer fallback.
- [x] Preserve context-loss diagnostics and renderer backend status.
- [x] Run full suite, source syntax checks, HTML asset reference validation, and static scan; real GPU rendering remains unverified in this EGL-limited environment.

### Task 6: Full regression audit, smoke test, and F11.20 packaging

**Files:**
- Modify: `game/raft/BABYLON-MIGRATION.md`
- Modify: `game/raft/BABYLON-API-MAP.md`
- Modify: `game/raft/README.md`
- Create: `RELEASE-F11.20.txt`
- Create: `MANIFEST-F11.20.sha256`
- Extend: `tests/babylon-production-renderer.test.js`

- [x] Re-run `npm test`, `npm run test:babylon`, and `npm run audit:babylon` with fresh output logs.
- [x] Run syntax checks for all project JavaScript files and check every production script/asset reference.
- [x] Start the server with a temporary `RAFT_DATA_DIR`, verify the live Raft page and Babylon assets return HTTP 200, then shut it down and confirm no project save file changed.
- [x] Review renderer lifecycle, resource cleanup, visibility propagation, dynamic geometry, transparency, shadow/reflection cost, and multiplayer/gameplay separation.
- [x] Package the entire project (including `node_modules/`, backups, all old files, data, saves, and new code) without deleting prior content.
- [x] Verify ZIP integrity and compare file manifests against F11.19; confirm no old file disappeared and critical saves/configs remain byte-identical.
