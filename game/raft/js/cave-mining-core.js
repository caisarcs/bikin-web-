/* Deterministic underground cave layout and server-authoritative mineral mining. */
(function (root, factory) {
  'use strict';
  const world = typeof module === 'object' && module.exports
    ? require('./island-world-core.js')
    : root.RAFT_ISLAND_WORLD;
  const api = factory(world);
  root.RAFT_CAVE_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis, function (IslandWorld) {
  'use strict';
  const ROOM = Object.freeze({ width: 28, depth: 30, height: 10, wall: 0.9, entranceRadius: 3.2 });
  const MINING_HITS = Object.freeze({ beliung: 4, beliungbesi: 3 });
  const MINING_COOLDOWN_MS = 430;
  const plain = value => !!value && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  const finite = (...values) => values.every(Number.isFinite);

  function getCave(island, caveId, seed) {
    if (!IslandWorld || !Number.isSafeInteger(island) || island < 0 || typeof caveId !== 'string') return null;
    const caves = IslandWorld.caveLayout(island, seed === undefined ? IslandWorld.DEFAULT_SEED : seed);
    return caves.find(cave => cave.id === caveId) || null;
  }

  function roomLayout(cave) {
    if (!cave || !finite(cave.x, cave.y, cave.z, cave.angle, cave.depth)) return null;
    const nx = Math.cos(cave.angle), nz = Math.sin(cave.angle);
    const floorY = Number((cave.y - Math.max(22, cave.depth + 18)).toFixed(3));
    const centerX = Number((cave.x - nx * 9).toFixed(3));
    const centerZ = Number((cave.z - nz * 9).toFixed(3));
    // The surface entrance and the ladder landing are deliberately separated.
    // Choose the wall point furthest from both the spawn point and fixed ore spots.
    const entry = Object.freeze({
      x: Number((centerX + nx * 10.8).toFixed(3)),
      y: Number((floorY + 1.65).toFixed(3)),
      z: Number((centerZ + nz * 10.8).toFixed(3))
    });
    const oreOffsets = [[-10,-8],[10,-8],[-10,4],[10,5],[0,11]];
    const exitCandidates = [
      [0,-(ROOM.depth/2-1.8)],[0,ROOM.depth/2-1.8],[-(ROOM.width/2-1.8),0],[ROOM.width/2-1.8,0],
      [-(ROOM.width/2-1.8),-(ROOM.depth/2-1.8)],[(ROOM.width/2-1.8),-(ROOM.depth/2-1.8)],
      [-(ROOM.width/2-1.8),(ROOM.depth/2-1.8)],[(ROOM.width/2-1.8),(ROOM.depth/2-1.8)]
    ];
    const clearance = ([x,z]) => Math.min(
      Math.hypot(x-(entry.x-centerX),z-(entry.z-centerZ)),
      ...oreOffsets.map(([ox,oz])=>Math.hypot(x-ox,z-oz))
    );
    const landing = exitCandidates.reduce((best,point)=>clearance(point)>clearance(best)?point:best,exitCandidates[0]);
    const exitPoint = Object.freeze({
      x: Number((centerX+landing[0]).toFixed(3)),
      y: Number((floorY + .05).toFixed(3)),
      z: Number((centerZ+landing[1]).toFixed(3))
    });
    const exit = Object.freeze({
      x: Number((cave.x + nx * 3.4).toFixed(3)),
      y: Number((cave.y + 1.7).toFixed(3)),
      z: Number((cave.z + nz * 3.4).toFixed(3))
    });
    const shaftRadius = Number(Math.max(1.35, Math.min(2.15, cave.entranceRadius * .17)).toFixed(3));
    return Object.freeze({
      centerX, centerZ, floorY, width: ROOM.width, depth: ROOM.depth, height: ROOM.height, wall: ROOM.wall,
      entry, exit, exitPoint, shaftRadius, nx, nz
    });
  }

  function nodeLayout(island, cave, seed) {
    if (!Number.isSafeInteger(island) || island < 0 || !cave) return Object.freeze([]);
    const room = roomLayout(cave);
    if (!room) return Object.freeze([]);
    // Preserve F11.76 reward IDs per vein so existing saved mining progress
    // never changes the material a player has already been working toward.
    const oreProfiles = {
      'ice-cave': ['bijihbesi', 'bijihbesi', 'bijihtembaga', 'bijihbesi', 'bijihbesi'],
      'stone-cave': ['bijihtembaga', 'bijihbesi', 'bijihtembaga', 'bijihtembaga', 'bijihbesi'],
      'sea-cave': ['bijihtembaga', 'bijihbesi', 'bijihtembaga', 'bijihtembaga', 'bijihbesi']
    };
    const ores = oreProfiles[cave.type] || oreProfiles['stone-cave'];
    const layouts = [
      [-10, -8, ores[0]],
      [10, -8, ores[1]],
      [-10, 4, ores[2]],
      [10, 5, ores[3]],
      [0, 11, ores[4]]
    ];
    return Object.freeze(layouts.map(([dx, dz, itemId], slot) => Object.freeze({
      id: `vein-${slot}`, island, caveId: cave.id, itemId,
      x: Number((room.centerX + dx).toFixed(3)), y: Number((room.floorY + 2.15 + (slot % 2) * .18).toFixed(3)),
      z: Number((room.centerZ + dz).toFixed(3)), hitsRequired: 3 + (slot % 2),
      reward: Object.freeze({ itemId, quantity: 2 + ((island + slot) % 2) })
    })));
  }

  function keyFor(island, caveId, nodeId) { return `${island}:${caveId}:${nodeId}`; }

  function isInsideRoom(island, caveId, x, y, z, seed) {
    if (!finite(x, y, z)) return false;
    const cave = getCave(island, caveId, seed), room = roomLayout(cave);
    if (!room) return false;
    return Math.abs(x - room.centerX) <= room.width / 2 - .4
      && Math.abs(z - room.centerZ) <= room.depth / 2 - .4
      && y >= room.floorY - .1 && y <= room.floorY + room.height - .65;
  }

  function isNearNode(island, caveId, nodeId, x, y, z, range = 5.2, seed) {
    if (!finite(x, y, z, range) || range <= 0) return false;
    const cave = getCave(island, caveId, seed);
    const node = nodeLayout(island, cave, seed).find(row => row.id === nodeId);
    return !!node && Math.hypot(x - node.x, z - node.z) <= range
      && Math.abs(y - node.y) <= 5.5;
  }

  function canExitAt(island, caveId, x, y, z, range = 3.8, seed) {
    if (!finite(x, y, z, range) || range <= 0) return false;
    const room = roomLayout(getCave(island, caveId, seed));
    if (!room) return false;
    const point = room.exitPoint;
    return Math.hypot(x - point.x, z - point.z) <= range && Math.abs(y - point.y) <= 3.2;
  }

  function miningCooldownRemaining(lastAt, now, interval = MINING_COOLDOWN_MS) {
    if (!Number.isFinite(now) || !Number.isFinite(interval) || interval <= 0 || !Number.isFinite(lastAt)) return 0;
    return Math.max(0, interval - Math.max(0, now - lastAt));
  }

  function applyHit(snapshot, island, caveId, nodeId, seed) {
    const current = plain(snapshot) ? snapshot : Object.create(null);
    const cave = getCave(island, caveId, seed);
    const node = nodeLayout(island, cave, seed).find(row => row.id === nodeId);
    if (!node) return { ok: false, reason: 'Urat mineral tidak ditemukan.' };
    const key = keyFor(island, caveId, nodeId), previous = current[key] || { hits: 0, depleted: false };
    if (!Number.isInteger(previous.hits) || previous.hits < 0 || previous.hits >= node.hitsRequired || previous.depleted)
      return { ok: false, reason: 'Urat mineral ini sudah habis digali.' };
    const hits = previous.hits + 1, depleted = hits >= node.hitsRequired;
    return { ok: true, key, update: Object.freeze({ island, caveId, nodeId, hits, depleted, hitsRequired: node.hitsRequired }), reward: depleted ? node.reward : null };
  }

  function validateSnapshot(snapshot) {
    if (snapshot === undefined || snapshot === null) return true;
    if (!plain(snapshot)) return false;
    const entries = Object.entries(snapshot);
    if (entries.length > 100000) return false;
    for (const [key, row] of entries) {
      const match = /^(\d{1,9}):(cave-\d{1,9}-\d{1,3}):(vein-\d{1,2})$/.exec(key);
      if (!match || !plain(row) || !Number.isInteger(row.hits) || row.hits < 1 || row.hits > 4 || typeof row.depleted !== 'boolean') return false;
      const island = Number(match[1]), cave = getCave(island, match[2]), node = nodeLayout(island, cave).find(item => item.id === match[3]);
      if (!node || row.hits > node.hitsRequired || row.depleted !== (row.hits >= node.hitsRequired)) return false;
    }
    return true;
  }

  return Object.freeze({ ROOM, MINING_HITS, MINING_COOLDOWN_MS, getCave, roomLayout, nodeLayout, keyFor,
    isInsideRoom, isNearNode, canExitAt, miningCooldownRemaining, applyHit, validateSnapshot });
});
