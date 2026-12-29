# Raft Survival island model assets

The following original 3D assets are included in this folder and are used as source geometry for the first five island variants:

- `tropical-island-with-palm-trees.glb` — Mint, Tropical Island With Palm Trees.
- `crescent-shaped-island.glb` — Mint, Crescent Shaped Island.

Source collection: https://mint.gg/free-3d-island-models
Model pages: https://mint.gg/free-3d-models/tropical-island-with-palm-trees and https://mint.gg/free-3d-models/crescent-shaped-island
License stated by the source collection: CC0 1.0 Universal. The assets may be reused and modified under CC0 terms.

Raft uses its own ocean renderer. The imported GLB water mesh is deliberately skipped; terrain, side/cliff and plant meshes are retained. Raft's existing procedural biome resources, tree/rock/flora placement, fauna, landmarks and collision systems remain active and are aligned to the imported terrain height maps.

The same two source assets are transformed into five separate terrain variants at runtime. The asset files are not duplicated five times in the archive.
