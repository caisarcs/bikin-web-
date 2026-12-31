# F11.58 — Open World Optimization

## Purpose
F11.58 reduces avoidable render and CPU work as the procedural archipelago grows. It does not change authoritative simulation or delete world content. It combines existing distance/frustum LOD with adaptive scheduling and larger visibility units.

## Adaptive render budget
`game/raft/js/render-lod-core.js` exports `budget(tier, coarse)` and the render-LOD instance exposes the same function. The result is an immutable policy snapshot:

| Tier | Tree chunk LOD | GLB tree LOD | Island stream | Loaded islands | Tree detail ratio | Shadow LOD |
|---|---:|---:|---:|---:|---:|---:|
| Quality | 360 ms | 240 ms | 760 ms | 40 | 0.56 | 620 ms |
| Balanced | 520 ms | 360 ms | 940 ms | 36 | 0.48 | 820 ms |
| Performance | 760 ms | 540 ms | 1250 ms | 28 | 0.36 | 1100 ms |

Coarse/touch devices clamp tree chunk cadence to at least 560 ms, GLB tree cadence to at least 420 ms, stream cadence to at least 1050 ms, and shadow LOD cadence to at least 900 ms. Their island caps are at most 32 in Quality/Balanced and 24 in Performance. Values are scheduler policies, not measured FPS targets.

## Chunk visibility
Procedural trees are already placed in deterministic chunk groups. F11.58 first tests the chunk center/radius using `RLOD.pointVisible()` plus the active render-distance limit. A rejected chunk sets `group.visible = false` and skips every tree's individual LOD check. A visible chunk continues using the previous per-tree high/low silhouette and harvest-state wiring.

`window.RAFT_WORLD_RENDER_STATS` exposes:
- active tier and timestamp;
- total, visible, and culled chunk counts;
- number of per-tree checks and visual changes;
- active procedural/GLB tree LOD update intervals.

## GLB tree instances
Three.js r128 does not provide a reliable automatic instance-wide bound for the tree batches used by this project. F11.58 clones each GLB part geometry and assigns a conservative sphere centered at `(0, 5, 0)` with radius `island.R + 18`. That sphere covers the island's local tree placements and canopy height. The instance batch can then participate in renderer frustum culling. Its bound is preserved when the asset forest finishes attaching.

When an island group is hidden by open-world distance/frustum logic, its GLB tree LOD records are not traversed. When that island becomes visible again, the normal adaptive asset-LOD update resumes.

## Streaming budget
`RAFT_OPEN_WORLD_STREAMING.create()` now exposes:
- `setBudget({ intervalMs, maxLoaded, maxAddPerTick })`;
- `budgetState()`.

Input ranges are clamped: 250–5000 ms interval, 8–64 loaded islands, and 1–3 island creations per update. The game runtime uses a creation cap of one island per update. Reducing the loaded cap only disposes distant procedural visual islands; stable island IDs and server-owned harvest/persistence state remain authoritative and are not reset.

## Compatibility
- No change to tree/flora harvest slot ordering or IDs.
- No change to the world generator, seed, island coordinates, collision/terrain queries, fauna, inventory, save schemas, or multiplayer protocols.
- No new npm dependency; Three.js r128 remains the renderer.
- Existing unrelated site pages and assets are retained in the full ZIP.

## Verification limits
Automated tests cover tier budgets, stream clamping, tree chunk visibility wiring, compatibility, and existing world/gameplay regressions. They do not measure actual draw calls on a physical GPU or establish final visual quality. The current environment did not run the complete aggregate `npm test` command to completion within its time limit, but all 97 test scripts passed individually. The final resource-disposal edits were followed by reruns of the nine directly affected tree/render/streaming tests and server integration; all passed. No phone benchmark was run.
