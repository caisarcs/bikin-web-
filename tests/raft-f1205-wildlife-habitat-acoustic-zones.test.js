'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const audio = require('../game/raft/js/ambient-audio-core.js');
const canopy = require('../game/raft/js/acoustic-canopy-core.js');
const root = path.join(__dirname, '../game/raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'js/raft.js'), 'utf8');
const pkg = require('../package.json');

assert.deepEqual(Object.keys(audio.ACOUSTIC_ZONE_PROFILES).sort(), ['cave','dense_canopy','light_canopy','open_land','open_water','underwater']);
assert.equal(audio.resolveAcousticZone({ onLand: true, canopyCover: 0.05 }).zone, 'open_land');
assert.equal(audio.resolveAcousticZone({ onLand: true, canopyCover: 0.38 }).zone, 'light_canopy');
assert.equal(audio.resolveAcousticZone({ onLand: true, canopyCover: 0.82 }).zone, 'dense_canopy');
assert.equal(audio.resolveAcousticZone({ onLand: true, canopyCover: 0.82, inCave: true }).zone, 'cave', 'cave zone overrides canopy');
assert.equal(audio.resolveAcousticZone({ onLand: true, canopyCover: 0.82, underwater: true }).zone, 'underwater', 'underwater zone has highest priority');
assert.ok(audio.resolveAcousticZone({ onLand: true, canopyCover: 4 }).occlusion <= 0.92, 'cover and occlusion are clamped');

const open = audio.acousticsFor({ biome: 'lush', onLand: true, canopyCover: 0 });
const light = audio.acousticsFor({ biome: 'lush', onLand: true, canopyCover: 0.38 });
const dense = audio.acousticsFor({ biome: 'lush', onLand: true, canopyCover: 0.82 });
const cave = audio.acousticsFor({ biome: 'lush', inCave: true });
const underwater = audio.acousticsFor({ biome: 'coral', underwater: true });
assert.ok(open.cutoff > light.cutoff && light.cutoff > dense.cutoff, 'canopy density progressively filters high frequencies');
assert.ok(open.rolloff < light.rolloff && light.rolloff < dense.rolloff, 'denser canopy increases propagation rolloff');
assert.ok(open.voiceRangeScale > light.voiceRangeScale && light.voiceRangeScale > dense.voiceRangeScale, 'dense canopy shortens wildlife audible range');
assert.equal(cave.zone, 'cave');
assert.equal(underwater.zone, 'underwater');
assert.equal(underwater.reflection, 0);
assert.ok(audio.mixFor({ biome: 'lush', onLand: true, active: true, wind: 1, rain: 0.7, canopyCover: 0.82 }).wind < audio.mixFor({ biome: 'lush', onLand: true, active: true, wind: 1, rain: 0.7, canopyCover: 0 }).wind, 'dense canopy attenuates wind ambience');
assert.ok(audio.mixFor({ biome: 'lush', onLand: true, active: true, wind: 1, rain: 0.7, canopyCover: 0.82 }).rain < audio.mixFor({ biome: 'lush', onLand: true, active: true, wind: 1, rain: 0.7, canopyCover: 0 }).rain, 'dense canopy attenuates rain ambience');

function tree(x, z, options = {}) {
  return {
    island: 1, hp: options.hp === undefined ? 5 : options.hp, blocked: false, h: options.height || 10,
    generation: { leafDensity: options.leafDensity || 0.92 },
    g: { position: { x, y: 0, z }, scale: { x: 1, z: 1 } },
    chunk: options.chunk || null
  };
}
const a = tree(0, 0), b = tree(4, 0), far = tree(85, 85);
const sampler = canopy.createSampler([a, b, far], { cellSize: 18, searchRadius: 18 });
const underCover = sampler.sample(1, 0, 5);
assert.ok(underCover.cover > 0.22 && underCover.nearby === 2, 'nearby living trees create local canopy cover');
assert.equal(sampler.sample(60, 60, 5).cover, 0, 'distant trees do not occlude this acoustic cell');
assert.equal(sampler.sample(0, 0, 14).cover, 0, 'listener above the crown is not canopy-occluded');
assert.equal(sampler.stats().trees, 3);
a.hp = 0; b.hp = 0;
assert.equal(sampler.sample(1, 0, 5).cover, 0, 'harvested trees immediately stop contributing cover');
const chunked = tree(0, 0, { chunk: { group: { position: { x: 36, z: -18 } } } });
const chunkSampler = canopy.createSampler([chunked]);
assert.ok(chunkSampler.sample(36, -18, 5).cover > 0, 'chunk translation is included in canopy bins');
assert.ok(chunkSampler.sample(NaN, 0, 0).cover === 0, 'invalid sample coordinates fail closed');

assert.ok(raft.includes('RAFT_ACOUSTIC_CANOPY_CORE'));
assert.ok(raft.includes('buildAcousticCanopyGrid(k)'));
assert.ok(raft.includes('RAFT_ACOUSTIC_CANOPY?.sample?.(canopyIsland'));
assert.ok(raft.includes('canopyCover:onLand?acousticCanopySample.cover:0'));
assert.ok(raft.includes('||canopyIsland<0'), 'invalid island identity clears the previous canopy sample');
assert.ok(!/raycast\s*\(/i.test(raft.slice(raft.indexOf('function updateAmbientAudio'), raft.indexOf('function loop('))), 'audio update uses no raycast');
assert.ok(startup.includes('./js/acoustic-canopy-core.js?v=f1205-wildlife-habitat-acoustic-zones'));
assert.ok(startup.indexOf('acoustic-canopy-core.js') < startup.indexOf("'./js/raft.js?v="), 'canopy core loads before raft runtime');
assert.ok(startup.includes('f1205=wildlife-habitat-acoustic-zones'));
assert.ok(html.includes('f1205=wildlife-habitat-acoustic-zones'));
assert.ok(pkg.scripts.test.includes('node tests/raft-f1205-wildlife-habitat-acoustic-zones.test.js && node tests/raft-f1206-acoustic-zone-transitions.test.js && node tests/raft-f1207-acoustic-event-crossfades-doppler.test.js'), 'F12.05 and later audio milestones remain registered in order');

class Param {
  constructor(value = 0) { this.value = value; }
  setTargetAtTime(value) { this.value = value; }
  cancelScheduledValues() {}
  setValueAtTime(value) { this.value = value; }
  linearRampToValueAtTime(value) { this.value = value; }
  exponentialRampToValueAtTime(value) { this.value = value; }
}
class AudioNode {
  constructor() { this.connections = []; this.disconnected = false; }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected = true; }
}
let lastAudioContext = null;
class MockAudioContext {
  constructor() {
    lastAudioContext = this; this.sampleRate = 22050; this.currentTime = 4; this.state = 'running';
    this.destination = new AudioNode(); this.filters = []; this.panners = []; this.oscillators = [];
    this.listener = { positionX: new Param(), positionY: new Param(), positionZ: new Param(), forwardX: new Param(), forwardY: new Param(), forwardZ: new Param(), upX: new Param(), upY: new Param(), upZ: new Param() };
  }
  createBuffer(channels, length, sampleRate) { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { getChannelData: i => data[i], length, sampleRate }; }
  createGain() { const n = new AudioNode(); n.gain = new Param(1); return n; }
  createBiquadFilter() { const n = new AudioNode(); n.frequency = new Param(); n.Q = new Param(); n.type = 'lowpass'; this.filters.push(n); return n; }
  createDynamicsCompressor() { const n = new AudioNode(); for (const k of ['threshold','knee','ratio','attack','release']) n[k] = new Param(); return n; }
  createBufferSource() { const n = new AudioNode(); n.start = () => {}; n.stop = () => {}; n.buffer = null; return n; }
  createPanner() { const n = new AudioNode(); n.positionX = new Param(); n.positionY = new Param(); n.positionZ = new Param(); this.panners.push(n); return n; }
  createOscillator() { const n = new AudioNode(); n.frequency = new Param(); n.start = () => {}; n.stop = () => {}; this.oscillators.push(n); return n; }
  createDelay() { const n = new AudioNode(); n.delayTime = new Param(); return n; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}
const audioEngine = audio.create({ storage: { get: () => null, set() {} }, AudioContextCtor: MockAudioContext, coarse: false });
assert.equal(audioEngine.unlock(), true);
audioEngine.update({ now: 1000, active: true, biome: 'lush', onLand: true, canopyCover: .82, position: { x: 0, y: 0, z: 0 } });
const denseProfile = audio.resolveAcousticZone({ onLand: true, canopyCover: .82 }).profile;
const eventSpec = audio.ecosystemEventProfile('group_growth', { habitat: 'air' });
const beforeCulled = lastAudioContext.oscillators.length;
assert.equal(audioEngine.playEcosystemEvent({ type: 'group_growth', sourceId: 'beyond-canopy-range', habitat: 'air', position: { x: eventSpec.maxDistance * .9, y: 0, z: 0 }, now: 5000 }), false, 'dense canopy culls beyond the adjusted audible range before voice allocation');
assert.equal(lastAudioContext.oscillators.length, beforeCulled);
assert.equal(audioEngine.playEcosystemEvent({ type: 'group_growth', sourceId: 'near-canopy', habitat: 'air', position: { x: 6, y: 0, z: 0 }, now: 7000 }), true);
const wildlifePanner = lastAudioContext.panners.at(-1);
const movingTransmission = audio.resolveMovingSourceAttenuation({ listenerOcclusion: audio.resolveAcousticZone({ onLand: true, canopyCover: .82 }).occlusion, sourceHabitat: 'air' });
assert.ok(Math.abs(wildlifePanner.maxDistance - eventSpec.maxDistance * denseProfile.voiceRange * movingTransmission.rangeScale) < .001, 'spatial wildlife panner uses zone range plus dynamic listener occlusion');
audioEngine.dispose();

console.log('RAFT F12.05 wildlife habitat acoustic zone tests passed');
