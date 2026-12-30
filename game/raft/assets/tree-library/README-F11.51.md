# Tree Library Integration — F11.51

The files in this directory come from the tree asset archive supplied for Raft Survival. The game uses the 25 GLB files (5 species × 5 variants) and their embedded PBR/foliage textures. All models expose LOD0, LOD1 and LOD2.

Species: kelapa, pisang, mangga, beringin and bambu.

Runtime integration is implemented by `game/raft/js/tree-asset-forest.js`. It parses the required glTF 2.0 binary chunks and creates Three.js r128 `InstancedMesh` batches for each model, LOD and material. It does not require `GLTFLoader`, a new npm dependency, Babylon.js, or network-hosted models.

The original tree anchor objects remain in the scene as the stable identity for cutting, multiplayer state and collision/gameplay interaction. The GLB visual batches are attached asynchronously after all selected models for an island have loaded; the earlier procedural renderer remains visible as fallback until then.

Forest-biome additions are appended after the original F11.50 tree slots, preserving the earlier slot position/species sequence. Extra forest trees are seeded into clustered patches, while the original slot IDs and harvest records stay intact.

Texture maps are embedded in each GLB. The separate `textures/` folder and source metadata are preserved for inspection and future conversions. Three.js remains the sole runtime renderer.
