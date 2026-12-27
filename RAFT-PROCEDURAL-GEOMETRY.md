# Raft Survival — Procedural Geometry (F11.18)

## Scope

F11.18 replaces the primitive island terrain silhouette and repeated placeholder vegetation with deterministic procedural meshes. It keeps Three.js r128, existing island identity/story props, tree harvesting keys, flora gathering slots, island placement/collision assumptions, server authority, save formats, multiplayer messages, and PBR/atmosphere systems intact.

## Runtime module

`game/raft/js/procedural-geometry.js` is loaded after `atmosphere-core.js` and before `raft.js`. It is a dependency-free IIFE/CommonJS module exposed as `window.RAFT_PROCEDURAL_GEOMETRY` and `module.exports` for tests.

The module uses only APIs present in the bundled Three.js r128 build (`BufferGeometry`, `Float32BufferAttribute`, `Matrix4`, `Quaternion`, `Vector3`, `MeshStandardMaterial`, `CylinderGeometry`, `IcosahedronGeometry`, `ConeGeometry`, etc.). It does not use modern Three.js add-ons or WebGPU-only methods.

## Geometry systems

### Island terrain

`islandTerrain(THREE, options)` returns a group containing:

- A triangulated radial top surface with multiple concentric rings and deterministic, low-amplitude fBm relief.
- A tapered multi-ring cliff skirt with independently shaded strata and irregular coastal outline.
- Vertex color blending between biome sand/soil and grass palettes.
- UVs, vertex normals, and bounding volumes for every mesh so PBR albedo/normal/roughness maps can be sampled correctly.

Terrain parameters are clamped. Surface relief stays close to the original gameplay ground plane at Y≈1.6; it is intentionally visual detail rather than a physics/collision rewrite.

### Rock scatter

`createRockField(THREE, options)` produces a deterministic field of irregular low-poly boulders, with per-rock transform and vertex tint, merged into one mesh/draw call per island. Count, radius, scale, and seed are bounded. Coarse pointer devices use a smaller count and lower icosahedron detail.

### Biome-aware trees

`createTree(THREE, options)` creates separate trunk and canopy meshes with vertex colors and UVs. Tree silhouettes are selected by biome:

- Tropical / oasis: curved palm trunk, radial fronds, leaflets, and coconuts.
- Mangrove: prop roots, branching stems, and canopy clumps.
- Lush / coral / urban: branching broadleaf trunk and irregular layered canopy.
- Cold: tiered conifer form.
- Rocky / wreck: sparse dry scrub form.

Tree height, trunk lean, branch positions, canopy placement, and coloration are seeded. The existing island/slot key (`island:slot`) and harvesting health/sync behavior are unchanged.

### Procedural flora

`createFlora(THREE, options)` provides dedicated silhouettes for all current flora types: grass, flower, fern, aloe, poison, cactus, mangrove, coral, rami, and iceflower. Stems and foliage are merged into one vertex-colored mesh per plant to reduce draw calls. Existing flora type, island index, slot index, gathering rewards, poison marker, and hydrate/pending behavior are preserved.

## PBR and lighting

The geometry supplies position, normal, color, and UV attributes. It uses shared PBR materials already available from `pbr-materials.js`; no new texture dependency or external download is introduced. Vegetation and rock surfaces use rough non-metallic categories. Tree/plant vertex colors preserve biome and species variation while PBR maps add surface response.

## Quality/performance behavior

- Fine quality: 48 terrain radial segments, 8 terrain rings, more rocks, higher-detail foliage geometry, full frond/branch counts.
- Coarse pointer devices: 28 terrain segments, 5 rings, fewer rocks and lower-detail tree/flora geometry; vegetation shadow casting is disabled while receiving shadows remains enabled.
- Rock scatter is merged to one mesh per island; flora is one mesh per specimen; trees use two meshes per specimen.
- Placement and shape are deterministic from the island seed and slot, so clients produce the same procedural visuals.

## Compatibility and preserved gameplay

No island route, radius, identity, biome pool, story landmark, tree cut key, flora gather key, server validation, save schema, or inventory reward was changed. `raft.js` keeps a primitive fallback when the procedural module is absent, allowing the legacy scene to start rather than failing on a missing optional script.

The existing collision model still treats island land as a simple radial region with a near-flat walkable height. This update changes render geometry only. Accurate per-triangle collision, erosion simulation, caves, and runtime mesh deformation are not part of F11.18.

## Geometry budget sample

A deterministic Node build of all 16 islands using the bundled Three.js r128 implementation generated approximately:

- Coarse quality: 331,834 vertices across about 631 mesh objects, including terrain, rocks, trees and flora (the meshes count includes two meshes per tree).
- Fine quality: 1,110,328 vertices across the same mesh-object count.

In the same container run, geometry construction took about 0.21 s coarse and 0.36 s fine. These are CPU-side construction measurements in Node, **not** in-game frame times, GPU timings, or Mali benchmarks. Only islands inside the existing visibility window are drawn; the complete world geometry is prepared up front as before.

## Tests

`tests/procedural-geometry.test.js` uses the exact bundled Three.js r128 vendor build and checks deterministic seeds, noise bounds, terrain profile, all biome tree archetypes, all ten flora types, rock scatter batching, UV/color/normal attribute completeness, finite vertices, quality density, complete 16-island coarse/fine vertex budgets, and script load order (18 checks).

Run `npm test` from the project root for the full Raft and non-Raft regression suite.
