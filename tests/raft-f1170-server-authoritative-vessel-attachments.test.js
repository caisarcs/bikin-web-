'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const Coordinates = require('../game/raft/js/vessel-coordinate-core.js');
const Attachment = require('../game/raft/js/vessel-attachment-core.js');
const ItemDrops = require('../game/raft/js/item-drop-core.js');
const DeathCore = require('../game/raft/js/death-core.js');
const THREE = require('../game/raft/assets/vendor/three.r128.min.js');

const raft = { cells: ['0,0', '1,0', '0,1', '1,1'] };
const center = Attachment.centerFromCells(raft.cells);
assert.deepEqual(center, { x: 1.5, z: 1.5 }, 'center uses the same 3-unit raft-cell grid as the vessel root');
assert.equal(Attachment.isInsideDeck(1.5, 1.5, raft.cells), true, 'raft center is inside deck footprint');
assert.equal(Attachment.isInsideDeck(40, 40, raft.cells), false, 'distant coordinates are outside the deck');
assert.equal(Attachment.centerFromCells(['bad']), null, 'malformed raft cells are rejected');

function pointOnDeck(heading, localX = .75, localZ = -.5, y = 2.5) {
  return Coordinates.localToWorld({ x: localX, y, z: localZ }, { x: center.x, y: 0, z: center.z, heading });
}
function matrixPoint(heading, localX, localZ, y = 2.5) {
  const object = new THREE.Object3D();
  object.position.set(center.x, 0, center.z);
  object.rotation.y = -heading;
  object.updateMatrixWorld(true);
  const value = new THREE.Vector3(localX, y, localZ).applyMatrix4(object.matrixWorld);
  return { x: value.x, y: value.y, z: value.z };
}

const source0 = pointOnDeck(0);
const attachment0 = Attachment.createAttachment(raft, 0, source0);
assert.ok(attachment0, 'server can attach a world position that lies over the deck');
assert.equal(attachment0.type, 'vessel');
assert.equal(attachment0.version, 1);
assert.ok(Math.abs(attachment0.x - (center.x + .75)) < 1e-9);
assert.ok(Math.abs(attachment0.z - (center.z - .5)) < 1e-9);
const projected0 = Attachment.projectAttachment(attachment0, raft, 0);
assert.ok(Math.hypot(projected0.x - source0.x, projected0.y - source0.y, projected0.z - source0.z) < .002,
  'attachment round-trips to its original world position');

const quarterTurn = Math.PI / 2;
const projectedTurn = Attachment.projectAttachment(attachment0, raft, quarterTurn);
const expectedTurn = matrixPoint(quarterTurn, .75, -.5);
assert.ok(Math.hypot(projectedTurn.x - expectedTurn.x, projectedTurn.y - expectedTurn.y, projectedTurn.z - expectedTurn.z) < 1e-9,
  'stored local attachment follows the Three.js r128 vessel matrix after heading changes');
const sourceQuarterTurn = pointOnDeck(quarterTurn);
const attachmentQuarterTurn = Attachment.createAttachment(raft, quarterTurn, sourceQuarterTurn);
assert.ok(attachmentQuarterTurn, 'server attachment creation respects non-zero heading');
assert.ok(Math.abs(attachmentQuarterTurn.x - attachment0.x) < .002
  && Math.abs(attachmentQuarterTurn.z - attachment0.z) < .002,
  'same deck-local point has stable coordinates at different headings');
assert.equal(Attachment.createAttachment(raft, 0, { x: center.x + 7, y: 2.5, z: center.z + 7 }), null,
  'server rejects positions outside the deck');
assert.equal(Attachment.createAttachment(raft, 0, { x: center.x, y: .1, z: center.z }), null,
  'server rejects positions below the deck surface');
assert.equal(Attachment.createAttachment(raft, 0, { x: center.x, y: 19, z: center.z }), null,
  'server rejects positions above the vessel attachment ceiling');
assert.equal(Attachment.validAttachment({ ...attachment0, extra: true }), false,
  'attachment schema rejects unexpected keys');
assert.equal(Attachment.validAttachment({ ...attachment0, x: Infinity }), false,
  'attachment schema rejects non-finite coordinates');
assert.equal(Attachment.validAttachment({ ...attachment0, version: 2 }), false,
  'unsupported attachment schema versions are rejected');

const now = 1_800_000_000_000;
const attachedItem = ItemDrops.createDrops('kayu', 2,
  { ...source0, island: -1, floating: true, attachment: attachment0, vx: 1, vz: 1 }, now)[0];
assert.ok(attachedItem, 'deck drop can be created');
assert.equal(attachedItem.floating, false, 'deck-attached drop is not treated as drifting ocean loot');
assert.deepEqual(attachedItem.attachment, attachment0, 'attachment coordinates are persisted with item drop');
assert.equal('vx' in attachedItem, false, 'attached drops do not receive ocean current velocity');
assert.equal(ItemDrops.validDrop(attachedItem, now), true, 'attached item drop passes save validation');
assert.equal(ItemDrops.validDrop({ ...attachedItem, island: 0 }, now), false, 'attached item drop cannot claim an island-local frame');
assert.equal(ItemDrops.validDrop({ ...attachedItem, floating: true }, now), false, 'attached item drop cannot also be floating');
assert.equal(ItemDrops.validDrop({ ...attachedItem, attachment: { ...attachment0, x: NaN } }, now), false,
  'malformed attachment is rejected by item drop validation');
const resolvedItem = Attachment.resolveDrop(attachedItem, raft, quarterTurn);
assert.ok(Math.hypot(resolvedItem.x - expectedTurn.x, resolvedItem.y - expectedTurn.y, resolvedItem.z - expectedTurn.z) < 1e-9,
  'item drop snapshot is projected from persisted vessel-local coordinates');
const ordinary = { id: 'ordinary', x: 1, y: 2, z: 3 };
assert.deepEqual(Attachment.resolveDrop(ordinary, raft, quarterTurn), ordinary,
  'ordinary world-space drops remain unchanged');
assert.equal(Attachment.resolveDrop({ ...attachedItem, attachment: { bad: true } }, raft, 0), null,
  'corrupt attachment cannot be projected');

const deathDrop = DeathCore.createDrop({ id: 'death_drop_70', owner: 'Penyintas', items: { kayu: 3 },
  x: source0.x, y: source0.y, z: source0.z, island: -1, attachment: attachment0, now });
assert.ok(deathDrop, 'death crate can be created on the vessel deck');
assert.equal(DeathCore.validDrop(deathDrop, now + 100), true, 'attached death crate passes persistence validation');
assert.deepEqual(DeathCore.expireDrops([deathDrop], now + 100)[0].attachment, attachment0,
  'death crate attachment survives snapshot normalization');
assert.equal(DeathCore.createDrop({ id: 'death_drop_71', items: { kayu: 1 }, x: 0, y: 2, z: 0,
  island: 2, attachment: attachment0, now }), null, 'death crate cannot mix vessel and island frames');
assert.equal(DeathCore.validDrop({ ...deathDrop, attachment: { ...attachment0, z: NaN } }, now), false,
  'malformed death crate attachment is rejected');

const server = read('index.js');
const client = read('game/raft/js/raft.js');
const worldLayer = read('game/raft/js/f10.2-world.js');
const startup = read('game/raft/js/startup-auth.js');
const packageJson = JSON.parse(read('package.json'));
assert.match(server, /function playerDropPosition\(c\)[\s\S]*?VesselAttachment\.createAttachment\(world\.w, world\.s\?\.H \|\| 0, position\)/,
  'server derives attachments from its current raft and server-held heading');
assert.match(server, /function resolveVesselDrop\(drop\)[\s\S]*?VesselAttachment\.resolveDrop/,
  'server reprojects vessel-attached drops for clients');
assert.match(server, /const dropPosition = playerDropPosition\(c\)[\s\S]*?attachment: dropPosition\.attachment/,
  'death crate creation uses server-computed player drop position');
assert.doesNotMatch(server.match(/function handleItemTransaction[\s\S]*?\n}\n/)?.[0] || '', /attachment:\s*request\.attachment/,
  'item transaction does not copy client-provided attachment data');
assert.match(server, /const storedDrop = world\.deaths\.find[\s\S]*?const drop = resolveVesselDrop\(storedDrop\)[\s\S]*?Math\.hypot\(drop\.x - c\.x, drop\.z - c\.z\)/,
  'death crate claims check the currently projected world position');
assert.match(server, /t: 'GS', drops/,
  'server periodically synchronizes heading-projected death crate snapshots');
assert.match(client, /case 'GS':[\s\S]*?RAFT_DEATH_UI\?\.syncServerDrops/,
  'client accepts server-projected death crate updates');
assert.match(client, /existing\.attachment=a[\s\S]*?vesselLocalToWorldPoint\(a\)/,
  'item drop visuals follow vessel-local coordinates');
assert.match(worldLayer, /drop\.attachment\?\.type==='vessel'[\s\S]*?RAFT_VESSEL_FRAME\?\.toWorld/,
  'death crate visuals project vessel-local attachments through the active frame');
assert.match(worldLayer, /function persistenceSignature\([\s\S]*?delete stable\.x[\s\S]*?function persist\(/,
  'periodic heading updates avoid redundant localStorage writes for stable attachments');
assert.match(startup, /vessel-attachment-core\.js\?v=f1170-server-authoritative-vessel-attachments/,
  'browser loads attachment validation core before gameplay modules');
assert.ok(packageJson.scripts.test.includes('raft-f1170-server-authoritative-vessel-attachments.test.js'),
  'F11.70 regression test is registered in npm test');

console.log('raft-f1170-server-authoritative-vessel-attachments: PASS (42 assertions; server-owned validation, local-frame projection, persistence, item/death drops, multiplayer sync, Three.js r128 parity)');
