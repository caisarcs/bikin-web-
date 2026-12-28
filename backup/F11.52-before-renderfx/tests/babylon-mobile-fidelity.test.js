'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const raft = read('game/raft/js/raft.js');
const runtime = read('game/raft/js/babylon-native-runtime.js');
const graphics = read('game/raft/js/graphics.js');
const core = require('../game/raft/js/graphics-core.js');

// Mobile water must animate on the GPU, not upload a new CPU vertex buffer each frame.
assert.match(raft, /coarseWaterWaveMaterial|mobileWaterWaveMaterial/, 'mobile path has a dedicated wave shader material');
assert.match(raft, /uWaveTime/, 'water shader exposes a time uniform');
assert.match(raft, /uWaterWeather/, 'mobile water shader receives weather darkening through uniforms');
assert.match(raft, /if\(COARSE\)\{if\(mobileWaterWaveMaterial\)mobileWaterWaveMaterial\.setFloat\('uWaterWeather',sg\)\}/, 'mobile weather never writes StandardMaterial-only color properties');
assert.match(raft, /\.setFloat\(['"]uWaveTime['"]/, 'water shader time is advanced during gameplay');
assert.match(raft, /waterVertexSource=`precision mediump float;[\s\S]*?waterFragmentSource=`precision mediump float;/, 'wave time uniform precision matches in both shader stages');
assert.match(raft, /subdivisions:\s*(?:COARSE\s*\?\s*)?(?:48|56|64)/, 'water plane has enough tessellation for subtle vertex waves');

// The fishing line must remain legible against both sea and raft, including while idle.
assert.match(raft, /CylinderGeometry\(\.02,\.02,1,8\)/, 'hook rope uses a visible, low-poly line radius');
assert.match(raft, /MeshBasicMaterial\(\{color:0x[fF][0-9a-fA-F]{5}/, 'hook rope uses a bright unlit material');
assert.match(raft, /m\.castShadow=false/, 'rope does not spend shadow-map work');
assert.match(raft, /drawRope\(hand,\.1\)/, 'rope is drawn while hook is held and idle');

// Mobile shadows are enabled at low quality and restricted to nearby casters.
assert.match(graphics, /coarse\(\)\s*\?\s*\(cur\.shadowQuality\s*>\s*0\s*\?\s*Core\.SHADOW\[1\]/, 'touch profile enables 512px low-quality shadows');
assert.match(graphics, /activeShadowSetting/, 'reported shadow state follows the mobile override');
assert.match(runtime, /shadowCasterDistance/, 'shadow casters are filtered by distance');
assert.match(runtime, /shadowCasterLimit/, 'mobile shadow list has a hard cap');

// Sharpness can exceed 1x when the frame budget allows it, then scale down adaptively.
assert.equal(core.devicePixelRatioCap(core.resolve({preset:'extreme',custom:core.defaultCustom()}), 2, true), 1.25);
assert.equal(core.adaptiveFloor(1.25, true), .8);
assert.match(runtime, /coarse\s*\?\s*1\.25\s*:\s*2\.25/, 'native renderer accepts adaptive mobile resolution up to 1.25x');

console.log('babylon-mobile-fidelity: animated mobile water, visible hook rope, selective shadows and adaptive sharpness PASS');
