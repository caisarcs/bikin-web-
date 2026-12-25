# F8 — World & Exploration

Status: implemented; automated tests pass. Browser visual play, public network play, Android/GPU and FPS have not been physically tested.

## What changed

- Added `js/island-world-core.js`, a pure browser/server module with a fixed default seed. It defines the eight story islands plus eight optional exploration islands, nine biome/resource profiles, route order, cache positions and deterministic per-biome cache rewards.
- Added eight exploration islands between and beyond story destinations. Each has its own terrain palette, descriptive discovery note, radius and three supply chests.
- Added deterministic palm-tree placement on every island (79 total tree positions). A tree's `island:slot` identity now always points to the same tree after reload, so saved chopped-tree state does not hide a different randomly placed tree.
- Added 48 persistent island-cache claims. In multiplayer, the server verifies the player's reported island, proximity to that cache, and that the cache has not already been claimed. It chooses the reward, persists the claim, and broadcasts the claim state to everyone.
- Added shared persistence for island discoveries and chopped-tree keys. Other clients can report discovery or tree removals only for their current island; server validation constrains keys to the 16-island map.
- Multiplayer island positions now cover all 16 islands. Traversal follows distance order, prevents distant route jumps, validates reported island position against the host-synchronized sailing distance, and prevents a fresh player from spawning directly onto an arbitrary distant island before travel state exists.
- Upgraded the empty `data/world.json` template to schema 2 (`e` has 48 zero flags). Runtime loading remains compatible with F7/F6 data: absent `e` fields default to unopened chests.

## Files

New: `js/island-world-core.js`, `tests/island-world-core.test.js`, and this document.

Updated: `index.js`, `game/raft/index.html`, `game/raft/js/raft.js`, `game/raft/js/islands.js`, `game/raft/js/multiplayer-security-core.js`, `package.json`, `data/world.json`, `README.txt`, `tests/README.md`, `tests/multiplayer-security-core.test.js`, `tests/server-integration.test.js`, and `PROGRESS.md`.

## Test coverage

- Seed generation, stable routes, biome/radius definitions, 48 cache coordinates/rewards, and deterministic tree layout.
- 16-island server validation, legal route transitions, travel-distance window, story discovery flags, and tree-cut key bounds.
- Two-client WebSocket integration for cache claim, deterministic server reward, duplicate-claim rejection, discovery authorization by current island, and world persistence after server shutdown.
- Full `npm test` regression suite for F0–F8 modules.

## Known limitations

- The eight optional islands use a deterministic default seed rather than a per-save randomized seed; this intentionally keeps every multiplayer client on the same map.
- Island biome identity and chest rewards vary, but the current F8 terrain/resource system does not add fully interactive mineable ore nodes or new underwater resource clusters.
- Inventory/profile updates are still client snapshots as noted in F7. F8 makes chest ownership/rewards and exploration state server-controlled, but it does not close all inventory duplication paths.
- No physical device, Android browser, GPU, FPS or external public-server test was performed. Browser visual interaction remains NOT TESTED.
