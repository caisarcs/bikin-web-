# F11.60 — Measured Tree-LOD Optimization

## Runtime diagnostics

Open the browser developer console after the Raft scene is loaded:

```js
RAFT_PERFORMANCE_DIAGNOSTICS.snapshot()
```

The rolling snapshot includes frame timing, CPU frame/render submission, renderer counters, and named stage samples. F11.60 makes tree work separately visible as:

- `treeAssetLod`: GLB tree asset distance/LOD updates.
- `treeChunkLod`: procedural tree chunk and per-tree visibility/LOD updates.
- `treeShake`: active tree-hit shake animation.

Reset the rolling sample window with:

```js
RAFT_PERFORMANCE_DIAGNOSTICS.reset()
```

## Batched instance buffer updates

Each GLB tree record still updates the matrices for the active LOD and clears inactive LOD matrices. Instead of setting `mesh.instanceMatrix.needsUpdate` for every tree record, the attach/update operation adds modified mesh references to a `Set`, then sets `needsUpdate` once for each unique mesh after every record has been written. Rare, individual tree syncs still mark their affected meshes immediately.

This avoids repeatedly bumping the same Three.js buffer attribute version during large bulk updates. It does not merge more draw calls; the existing instanced draw batches are unchanged.

## Squared-distance LOD

Distance-only LOD decisions compare `dx*dx + dy*dy + dz*dz` with the squared threshold. This preserves the original inclusive `<=` boundaries without computing a square root. Frustum visibility uses the same sampled tree world position, so `objectVisible()` does not need to resolve the same Group world position a second time.

## Reproducible CPU microbenchmark

Run from the project root:

```bash
node tools/f1160-performance-kernel-benchmark.js
```

The script compares the prior `Math.hypot` threshold kernel with the squared-distance kernel on the same deterministic point set, checks equal decisions, and prints median timings. It also prints dirty-flag setter-call accounting for a sample batch. The benchmark is intentionally labelled as a CPU microbenchmark; it does not model GPU execution, browser overhead, actual scene draw calls, device thermals, or whole-game FPS.
