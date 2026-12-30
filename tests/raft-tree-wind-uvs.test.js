#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const foliage = require('../game/raft/js/foliage-core.js');
const treeRenderer = require('../game/raft/js/tree.js');

for (const canopy of [foliage.createPalmCanopy(9, 1234), foliage.createBranchingCanopy(9, 6789, 'mangrove')]) {
  assert.equal(canopy.branchUvs.length, canopy.branchPositions.length / 3 * 2, 'branch UV count must match vertices');
  assert.equal(canopy.leafUvs.length, canopy.leafPositions.length / 3 * 2, 'leaf UV count must match vertices');
}
let compiled = null;
const material = {
  clone() { return { userData: {}, customProgramCacheKey() { return 'base'; } }; }
};
const wind = treeRenderer.windMaterial({}, material, { amplitude: .08, frequency: .8 });
const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>\n' };
wind.onBeforeCompile(shader);
compiled = shader.vertexShader;
assert.match(compiled, /raftTreeWindTime/);
assert.match(compiled, /raftTreeAnchor/);
assert.match(compiled, /transformed\.x \+= raftTreeBend/);
treeRenderer.updateWind(3.5, 1.4, .8);
assert.equal(treeRenderer.getMaterialCount() > 0, true);
console.log('raft-tree-wind-uvs: PASS (branch/leaf UVs and instanced vertex-shader wind)');
