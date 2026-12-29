'use strict';
const assert = require('node:assert/strict');
const collision = require('../game/raft/js/island-collision-core.js');

const house = { x: 5, z: -3, hx: 2, hz: 1.5, yaw: Math.PI / 4 };
const inside = collision.resolveCircleAgainstObb(5, -3, house, .34);
assert.ok(inside, 'player inside a building collider is pushed outside');
const outside = collision.resolveCircleAgainstObb(20, 20, house, .34);
assert.equal(outside, null, 'player far from the building is unaffected');
const edge = collision.resolveCircleAgainstObb(5 + Math.cos(Math.PI / 4) * 2.5, -3 - Math.sin(Math.PI / 4) * 2.5, house, .34);
assert.equal(edge, null, 'player outside the rotated collider is not moved');
const many = collision.resolveAgainstMany(5, -3, [house, { x: 8, z: -3, hx: .7, hz: .7, yaw: 0 }], .34, 3);
assert.ok(many.collisions >= 1, 'multiple structure colliders are resolved');
assert.ok(Number.isFinite(many.x) && Number.isFinite(many.z), 'collision resolution remains finite');
assert.equal(collision.resolveCircleAgainstObb(NaN, 0, house), null, 'invalid position safely ignored');
console.log('island-structure-collision: PASS (rotated houses, ruins, multiple colliders, invalid input)');
