# F11.57 Island Geography Core

## Shared generator API

`game/raft/js/open-world-generator-core.js` exports the added pure deterministic APIs:

- `waterwayLayout(index, seed)` — river centerline points, widths, depth metadata, flow speed, source, and mouth.
- `riverSample(index, x, z, seed)` / `isRiver(...)` — nearest generated river-segment distance queries.
- `naturalLakeLayout(index, seed)` — inland freshwater/marsh/glacial basin definitions.
- `caveLayout(index, seed)` — cave-mouth position, outward-facing angle, entrance radius, and recess depth.
- `coastProfile(index, angle, seed)` — cliff/cove/tidal-pool/beach classification and bounded cliff score.
- `biomeTransitionLayout(index, seed)` / `biomeTransition(index, x, z, seed)` — low-strength local secondary-biome tint zones.
- `riverSurfaceHeight(index, x, z, seed)` — stable visible water surface sample along a river.

All layouts are derived from the same world seed and island ID. Their caches are bounded. Invalid indices/coordinates return empty or neutral results rather than unbounded generation.

## Rendering integration

`game/raft/js/raft.js` attaches river strips, inland water circles, cave-mouth arches/recesses, shoreline palettes, and biome-tint patches from the shared layout. The features are attached through `mk(...)`, so both catalogue and procedurally streamed islands use the same path.

River water strips and natural inland lakes are intentionally visual-only surfaces just above the existing terrain sample. This keeps terrain collision, flora positions, tree harvest slots, and water authority unchanged. The legacy Menara Radio crater lake continues to use `lakeInfo()` unchanged.

## Legacy placement preservation

The generator retains the F11.56 tree and flora layout fingerprint for all 16 catalogue islands:

`cb13226528cc60f22cc117a2b1e6f2b06d646decec16a2d25e3065da5d9f18bc`

Natural lakes are selected only where existing tree and forage placements have sufficient clearance. Tree and flora ground heights remain sampled from the base terrain function, preserving their prior layout data.

## Scope boundaries

Cave mouths are currently visual landmarks and do not yet provide traversable cave rooms, loot, enemies, or dungeon progression. Rivers do not yet implement swimming, current forces, fishing hotspots, or water-resource simulation. Those can be introduced later as separately tested gameplay systems without changing the legacy world-save contracts.
