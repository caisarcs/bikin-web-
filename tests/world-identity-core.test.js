'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Identity = require('../game/raft/js/world-identity-core.js');
const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const bootstrap = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const generatorSource = fs.readFileSync(path.join(root, 'game/raft/js/open-world-generator-core.js'), 'utf8');
const raftSource = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('0123456789abcdef0123456789abcdef', 'hex');
  if (size === 4) return Buffer.from('12345678', 'hex');
  throw new Error('unexpected random byte request');
} });
const blank = { v: 2, rev: 0, w: null, s: null, e: [0, 0, false], deaths: [] };
const generated = Identity.resolveWorldIdentity({ stored: undefined, rawWorld: blank, hasSaveFile: true,
  cryptoImpl: makeCrypto(), now: 1760000000000 });
assert.deepEqual({ id: generated.id, seed: generated.seed, createdAt: generated.createdAt, source: generated.source },
  { id: '0123456789abcdef0123456789abcdef', seed: 0x12345678, createdAt: 1760000000000, source: 'generated' },
  'blank packaged template receives a new persistent identity');
assert.equal(generated.version, 16, 'new F11.94 worlds use the server-authoritative tree interaction schema');
assert.equal(generated.plantVersion, 2, 'new identities retain the F11.93 plantVersion marker');
assert.equal(generated.treeInteractionVersion, 2, 'new identities include F11.94 tree interaction metadata');
assert.equal(generated.biomeBlendVersion, 2, 'new identities include the F11.91 biomeBlendVersion marker');
assert.equal(generated.biomeBlendVersion, 2, 'new worlds preserve F11.91 spatial biome blending');
assert.equal(generated.treeVersion, 2, 'new worlds retain F11.92 tree generation');
assert.equal(generated.jungleVersion, 2, 'new worlds retain dense jungle v2');
assert.equal(generated.mountainVersion, 2, 'new worlds retain mountain/rocky terrain v2');
assert.equal(generated.swampVersion, 2, 'new worlds retain the mangrove wetland layer v2');
assert.equal(generated.volcanoVersion, 2, 'new worlds opt into the volcanic island layer v2');
assert.equal(generated.shapeVersion, 2, 'new worlds retain shape generation v2');
assert.equal(generated.terrainVersion, 2, 'new worlds retain terrain heightfield v2');
assert.equal(generated.coastVersion, 2, 'new worlds retain the F11.82 beach/coast profile');
assert.equal(generated.geologyVersion, 2, 'new worlds retain the F11.83 stratigraphic geology profile');
assert.equal(generated.biomeVersion, 2, 'new worlds retain F11.84 biome architecture v2');
assert.equal(generated.tropicalVersion, 2, 'new worlds opt into F11.85 tropical biome v2');
assert.equal(Identity.isValidIdentity(generated), true);
const savedF1181 = Identity.normalizeIdentity({ version: 3, id: 'saved-f1181-world-0001', seed: 0x12345678, shapeVersion: 2, terrainVersion: 2, createdAt: 1760000000000, source: 'generated' });
assert.equal(savedF1181.version, 3, 'stored F11.81 identity remains valid and is not migrated');
assert.equal(savedF1181.coastVersion, undefined, 'F11.81 save does not silently opt into F11.82 coasts');

const savedF1180 = Identity.normalizeIdentity({ version: 2, id: 'saved-f1180-world-0001', seed: 0x12345678,
  shapeVersion: 2, createdAt: 1760000000000, source: 'generated' });
assert.equal(savedF1180.version, 2, 'stored F11.80 world schema remains valid');
assert.equal(savedF1180.shapeVersion, 2);
assert.equal(savedF1180.terrainVersion, undefined, 'F11.80 worlds do not silently opt into F11.81 terrain');

assert.equal(Identity.resolveWorldIdentity({ stored: generated, rawWorld: blank, hasSaveFile: true, cryptoImpl: makeCrypto() }).id, generated.id,
  'stored identity wins over template migration detection');
const legacy = Identity.resolveWorldIdentity({ stored: undefined,
  rawWorld: { v: 2, rev: 3, w: { props: [] }, s: { D: 30 }, e: [0], deaths: [] },
  hasSaveFile: true, cryptoImpl: makeCrypto() });
assert.equal(legacy.seed, Identity.LEGACY_DEFAULT_SEED, 'legacy save preserves F8 layouts and harvest positions');
assert.equal(legacy.source, 'legacy-default');
assert.equal(legacy.version, 1, 'legacy worlds retain the previous identity schema');
assert.equal(Identity.resolveWorldIdentity({ rawWorld: {}, hasSaveFile: false, cryptoImpl: makeCrypto() }).id, generated.id,
  'a missing save starts a generated world');
assert.throws(() => Identity.resolveWorldIdentity({ stored: { version: 1, id: 'bad', seed: -1, createdAt: 1, source: 'generated' },
  rawWorld: blank, hasSaveFile: true, cryptoImpl: makeCrypto() }), /Identitas dunia tersimpan tidak valid/);
assert.equal(Identity.isEmptyWorldTemplate({ ...blank, fauna: { islands: [{ id: 1 }] } }), false,
  'non-empty ecosystem state is treated as an existing world, not a blank template');

// Load generator after installing a mock world identity, matching index.js and browser bootstrap order.
globalThis.RAFT_WORLD_IDENTITY = generated;
const generatorPath = require.resolve('../game/raft/js/open-world-generator-core.js');
delete require.cache[generatorPath];
const World = require(generatorPath);
assert.equal(World.DEFAULT_SEED, generated.seed, 'generator defaults follow persisted world seed');
assert.equal(World.SHAPE_VERSION, 2, 'generator reads the saved v2 shape selection');
assert.equal(World.TERRAIN_VERSION, 2, 'generator enables v2 terrain for F11.82 new worlds');
assert.equal(World.COAST_VERSION, 2, 'generator enables F11.82 coast/beach system');
assert.equal(World.BEACH_VERSION, 2, 'generator enables F11.82 beach surface');
assert.equal(World.GEOLOGY_VERSION, 2, 'generator enables F11.83 geology layers and mineral prospect zones');
assert.equal(World.BIOME_VERSION, 2, 'generator retains F11.84 biome architecture for v7 worlds');
assert.equal(World.TROPICAL_VERSION, 2, 'generator enables F11.85 tropical biome content');
assert.equal(World.MOUNTAIN_VERSION, 2, 'generator retains F11.87 mountain content on new worlds');
assert.equal(World.MANGROVE_SWAMP_VERSION, 2, 'generator retains F11.88 mangrove wetland content on v11 worlds');
assert.equal(World.VOLCANIC_VERSION, 2, 'generator enables F11.89 volcanic content on v15 worlds');
assert.equal(World.RARE_ISLAND_VERSION, 2, 'generator retains F11.90 rare islands on v15 worlds');
assert.equal(World.BIOME_BLEND_VERSION, 2, 'generator retains F11.91 ecotones on v15 worlds');
assert.equal(World.TREE_GENERATION_VERSION, 2, 'generator retains F11.92 tree generation on v15 worlds');
assert.equal(World.PLANT_GROUND_COVER_VERSION, 2, 'generator enables F11.93 plant/ground cover');
assert.equal(World.islandIdentity(0).swampVersion, 2, 'island identity carries the wetland version');
assert.equal(World.islandIdentity(0).volcanoVersion, 2, 'island identity carries the volcanic version');
assert.equal(World.islandIdentity(0).rareVersion, 2, 'island identity carries the rare-island version');
assert.equal(World.islandIdentity(0).biomeBlendVersion, 2, 'island identity carries the ecotone version');
assert.equal(World.islandIdentity(0).treeVersion, 2, 'island identity carries the tree version');
assert.equal(World.islandIdentity(0).plantVersion, 2, 'island identity carries the plant version');
assert.equal(World.islandIdentity(0).treeInteractionVersion, 2, 'island identity carries tree interaction version');
assert.equal(World.islandIdentity(0).mountainVersion, 2, 'island identity carries the mountain terrain version');
assert.equal(World.WORLD_ID, generated.id, 'generator exposes the persistent world ID');
const island = World.islandIdentity(0);
assert.ok(island && island.id === `${generated.id}:island:${World.getIsland(0).id}`);
assert.equal(World.islandIdentity(0).seed, island.seed, 'island identity seed is deterministic');
assert.equal(World.islandIdentity(0).coastVersion, 2, 'island identity carries coast generation version');
assert.equal(World.islandIdentity(0).geologyVersion, 2, 'island identity carries geology generation version');
assert.equal(World.islandIdentity(0).biomeVersion, 2, 'island identity carries biome architecture version');
assert.equal(World.islandIdentity(0).tropicalVersion, 2, 'island identity carries tropical biome version');
assert.notEqual(World.islandIdentity(0, generated.seed + 1).seed, island.seed, 'a different world seed produces a different island identity seed');
assert.equal(World.islandIdentity(-1), null, 'invalid island indices have no identity');
assert.match(generatorSource, /configuredIdentity[\s\S]*DEFAULT_SEED/);
// Re-evaluate the generator under the legacy migration identity; old saves must retain F8.
globalThis.RAFT_WORLD_IDENTITY = legacy;
delete require.cache[generatorPath];
const LegacyWorld = require(generatorPath);
assert.equal(LegacyWorld.DEFAULT_SEED, 0x5a17f8, 'legacy save generator keeps its original F8 seed');
assert.equal(LegacyWorld.SHAPE_VERSION, 1, 'legacy worlds retain the F11.79 coastline formula');
assert.equal(LegacyWorld.TERRAIN_VERSION, 1, 'legacy worlds retain the original terrain sampler');
assert.equal(LegacyWorld.COAST_VERSION, 1, 'legacy worlds retain the legacy shoreline');
assert.equal(LegacyWorld.GEOLOGY_VERSION, 1, 'legacy worlds retain the original geology profile');
assert.equal(LegacyWorld.BIOME_VERSION, 1, 'legacy worlds retain the original biome behavior');
assert.equal(LegacyWorld.TROPICAL_VERSION, 1, 'legacy worlds do not activate F11.85 tropical content');
assert.equal(LegacyWorld.MOUNTAIN_VERSION, 1, 'legacy worlds do not activate F11.87 mountain content');
assert.equal(LegacyWorld.MANGROVE_SWAMP_VERSION, 1, 'legacy worlds do not activate F11.88 wetland content');
assert.equal(LegacyWorld.VOLCANIC_VERSION, 1, 'legacy worlds do not activate F11.89 volcanic content');
assert.equal(LegacyWorld.PLANT_GROUND_COVER_VERSION, 1, 'legacy worlds do not activate F11.93 decorative ground cover');
assert.equal(LegacyWorld.WORLD_ID, 'legacy-default-5a17f8', 'legacy save receives a stable migration identity');
assert.match(raftSource, /serverIdentity\.id!==localIdentity\.id\|\|serverIdentity\.seed!==localIdentity\.seed/, 'client checks server world identity before joining');
assert.match(server, /globalThis\.RAFT_WORLD_IDENTITY = worldIdentity/);
assert.ok(server.includes("if (rawWorld.worldIdentity == null) writeJsonAtomic(DATA, 'world.json', { ...rawWorld, worldIdentity });"),
  'fresh and migrated identity is persisted atomically during startup');
assert.match(server, /app\.get\('\/api\/raft\/world\/identity'/);
assert.match(server, /worldIdentity: world\.worldIdentity/);
assert.match(bootstrap, /await api\('\/api\/raft\/world\/identity'\)/);
assert.ok(bootstrap.indexOf("await api('/api/raft/world/identity')") < bootstrap.indexOf('for (let i = 0; i < gameScripts.length; i++) await loadOne'),
  'browser fetches identity before generator evaluation');
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover/);
console.log('world-identity-core: PASS (fresh seed creation, legacy migration, persistence validation, generator binding, island IDs, authenticated bootstrap)');
