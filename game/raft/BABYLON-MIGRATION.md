# F11.17 — Babylon.js migration spike

## Status

The production Raft runtime is **not yet switched**. `game/raft/index.html` still loads the existing local Three.js r128 runtime, because `game/raft/js/raft.js` is tightly coupled to Three.js and a script-tag swap would stop the scene from booting.

This release adds an isolated Babylon.js preview at:

- `/game/raft/babylon-preview.html`

The preview exercises Babylon's browser engine, ArcRotateCamera touch/mouse controls, PBR materials, TransformNode parenting, dynamic scene animation, directional lighting, and ShadowGenerator with a low-cost profile for touch devices. It is a migration/compatibility test scene, not yet the live multiplayer world.

## Why this is a staged migration

The F11.16 game source currently uses roughly 550 `T.*` references across 50+ Three.js API types. The main renderer also depends on custom GLSL sky rendering, dynamic ocean vertex updates, frustum/raycast operations, baked geometries, instancing, sprite billboards, and Three.js-specific matrix/material flags. Babylon uses a different scene graph and mesh/material APIs; its `TransformNode` parenting, `ShaderMaterial` uniform setup, and shadow lists require explicit conversion rather than a drop-in replacement.

## Recommended port order

1. Renderer/scene/camera and resize/context lifecycle.
2. Shared geometry + material factory (`Group`, `Mesh`, geometry builders, materials).
3. Player camera, pointer/touch controls, raycasting and demolition targeting.
4. Ocean/sky/weather shaders and lighting/shadows.
5. Raft/building/item meshes and culling/instancing.
6. Fauna/mob models and animation.
7. HUD/graphics presets, post-processing, device profiles.
8. Browser + physical-device FPS/memory comparison, then remove Three.js only after parity.

## Safety/compatibility rules

- Keep server-authoritative gameplay, world persistence, WebSocket protocol, save formats, and multiplayer logic engine-independent.
- Do not delete the Three.js fallback or vendor library until Babylon renders the full real game and regression tests pass.
- Do not convert world coordinates or gameplay update rates as part of renderer migration.
- The preview uses Babylon's official CDN script as documented by Babylon. It needs internet access; the existing production game remains locally vendored and continues to work offline.

## Documentation used

- Babylon.js basic HTML / Engine + Scene + render loop: https://doc.babylonjs.com/
- Babylon.js ShadowGenerator and mesh render lists: https://doc.babylonjs.com/features/featuresDeepDive/lights/shadows
- Babylon.js ShaderMaterial and uniforms: https://doc.babylonjs.com/features/featuresDeepDive/materials/shaders/shaderMaterial
- Babylon.js TransformNode parenting: https://doc.babylonjs.com/features/featuresDeepDive/mesh/transforms/parent_pivot/transform_node
- Babylon.js thin instances: https://doc.babylonjs.com/features/featuresDeepDive/mesh/copies/thinInstances

## F11.18 — Port bersama sistem gelombang laut

- Mengekstrak `wh(x,z,time,scale)` dan turunan gradien permukaan dari renderer lama menjadi `js/water-wave-core.js`.
- Runtime utama tetap menggunakan formula yang sama lewat helper bersama, sehingga raft flotation, swimming, floating drops, hook, dan underwater checks tidak berubah definisi permukaan.
- `js/babylon-ocean.js` membangun mesh Babylon dari updatable `VertexData`: grid posisi, normal, vertex colors, PBR material, dan procedural moving normal map.
- Babylon preview kini menggunakan ocean mesh dinamis yang mengikuti target kamera, bukan ground plane statis dan ripple-only.
- Update vertex dibatasi tiap tiga frame pada preview untuk mencontoh frekuensi pembaruan permukaan runtime lama.
- Tambahan tes: `water-wave-core.test.js` membandingkan hasil rumus terhadap fungsi legacy dan finite differences; `babylon-ocean-renderer.test.js` memeriksa adapter/buffer/update/disposal melalui test double.
- Peta API renderer 54 jenis / 548 referensi disediakan di `BABYLON-API-MAP.md`.

**Status tetap bertahap:** ini adalah port satu subsistem render air dan ekstraksi matematis bersama, bukan penggantian renderer seluruh game. Babylon preview tetap memakai CDN; runtime produksi masih Three.js r128.
