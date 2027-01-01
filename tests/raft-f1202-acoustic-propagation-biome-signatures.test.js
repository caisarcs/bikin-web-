'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../game/raft/js/ambient-audio-core.js');
const root = path.join(__dirname, '../game/raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'js/raft.js'), 'utf8');

const expectedBiomes = ['tropical','lush','mangrove','coral','rocky','cold','wreck','urban','oasis','volcanic','mysterious'];
assert.deepEqual(Object.keys(api.BIOME_SIGNATURES).sort(), expectedBiomes.slice().sort());
const cutoffs = expectedBiomes.map(name => api.acousticsFor({ biome: name }).cutoff);
assert.ok(new Set(cutoffs).size >= 9, 'biomes have distinct acoustic signatures');
for (const biome of expectedBiomes) {
  const sig = api.acousticsFor({ biome });
  assert.ok(sig.layers.ocean > 0 && sig.layers.wind > 0 && sig.layers.forest > 0, biome + ' layer profile');
  assert.ok(Number.isFinite(sig.rolloff) && sig.rolloff >= 1);
}
const clear = api.acousticsFor({ biome: 'tropical' });
const occluded = api.acousticsFor({ biome: 'tropical', occlusion: .72 });
const submerged = api.acousticsFor({ biome: 'tropical', underwater: true });
const cave = api.acousticsFor({ biome: 'rocky', inCave: true });
assert.ok(occluded.cutoff < clear.cutoff && occluded.rolloff > clear.rolloff);
assert.ok(submerged.cutoff < 800 && submerged.reflection === 0);
assert.ok(cave.reflection > clear.reflection);
assert.ok(api.mixFor({ biome: 'volcanic', active: true }).volcanic > api.mixFor({ biome: 'tropical', active: true }).volcanic);

class Param {
  constructor(value = 0) { this.value = value; this.events = []; }
  setTargetAtTime(value, time, constant) { this.value = value; this.events.push(['target', value, time, constant]); }
  cancelScheduledValues() {}
  setValueAtTime(value, time) { this.value = value; this.events.push(['set', value, time]); }
  linearRampToValueAtTime(value, time) { this.value = value; this.events.push(['linear', value, time]); }
  exponentialRampToValueAtTime(value, time) { this.value = value; this.events.push(['exp', value, time]); }
}
class Node {
  constructor() { this.connections = []; this.disconnected = false; }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected = true; }
}
let lastContext = null;
class MockAudioContext {
  constructor() {
    lastContext = this; this.sampleRate = 22050; this.currentTime = 4; this.state = 'running';
    this.destination = new Node(); this.nodes = []; this.panners = []; this.delays = [];
    this.listener = { positionX: new Param(), positionY: new Param(), positionZ: new Param(), forwardX: new Param(), forwardY: new Param(), forwardZ: new Param(), upX: new Param(), upY: new Param(), upZ: new Param() };
  }
  add(node) { this.nodes.push(node); return node; }
  createBuffer(channels, length, sampleRate) { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { getChannelData: i => data[i], length, sampleRate }; }
  createGain() { const n = this.add(new Node()); n.gain = new Param(1); return n; }
  createBiquadFilter() { const n = this.add(new Node()); n.frequency = new Param(); n.Q = new Param(); n.type = 'lowpass'; return n; }
  createDynamicsCompressor() { const n = this.add(new Node()); for (const k of ['threshold','knee','ratio','attack','release']) n[k] = new Param(); return n; }
  createBufferSource() { const n = this.add(new Node()); n.start = () => {}; n.stop = () => {}; n.buffer = null; return n; }
  createPanner() { const n = this.add(new Node()); n.positionX = new Param(); n.positionY = new Param(); n.positionZ = new Param(); this.panners.push(n); return n; }
  createDelay() { const n = this.add(new Node()); n.delayTime = new Param(); this.delays.push(n); return n; }
  createOscillator() { const n = this.add(new Node()); n.frequency = new Param(); n.start = () => {}; n.stop = () => {}; return n; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}
const stored = new Map();
const engine = api.create({ storage: { get: key => stored.get(key) || null, set: (key, value) => stored.set(key, value) }, AudioContextCtor: MockAudioContext, coarse: false });
assert.equal(engine.unlock(), true);
assert.equal(lastContext.delays.length, 1, 'desktop gets one shared early-reflection delay');
engine.update({ now: 1000, active: true, biome: 'mangrove', onLand: true, position: { x: 10, y: 2, z: 20 }, forward: { x: 0, y: 0, z: -1 }, forestPosition: { x: 12, y: 4, z: 18 }, occlusion: .18 });
let state = engine.state();
assert.equal(state.acoustics.biome, 'mangrove');
assert.ok(state.acoustics.cutoff < api.BIOME_SIGNATURES.mangrove.cutoff);
assert.ok(state.acoustics.reflection > 0);
const environmentFilter = lastContext.nodes.find(n => n.type === 'lowpass' && n.Q && n.frequency && n.connections.some(c => c.threshold && c.connections.includes(lastContext.destination)));
assert.ok(environmentFilter, 'global acoustic filter connects to compressor path');
assert.ok(lastContext.panners.length >= 7);
assert.ok(lastContext.panners.some(p => p.connections.includes(lastContext.delays[0])), 'spatial sources feed shared reflection bus');
const underwaterState = { active: true, biome: 'coral', underwater: true, occlusion: .84, position: { x: 11, y: -2, z: 21 } };
engine.update(Object.assign({ now: 1200 }, underwaterState)); // starts the short special-zone debounce
for (let transitionNow = 1380; transitionNow <= 4260; transitionNow += 180) {
  engine.update(Object.assign({ now: transitionNow }, underwaterState));
}
state = engine.state();
assert.equal(state.acoustics.underwater, true);
assert.ok(state.acoustics.cutoff < 800);
assert.ok(state.acoustics.reflection < .001, 'underwater reflection fades smoothly toward zero');
assert.ok(state.mix.underwater > 0 && state.mix.insects < .001, 'underwater ambience rises while insect ambience fades out');
const snapshot = engine.state();
assert.equal(snapshot.acoustics.biome, 'coral');
engine.dispose();
assert.equal(engine.state().unlocked, false);

const coarse = api.create({ storage: { get: () => null, set() {} }, AudioContextCtor: MockAudioContext, coarse: true });
assert.equal(coarse.unlock(), true);
assert.equal(lastContext.delays.length, 0, 'coarse/touch omits reflection delay graph');
coarse.dispose();
assert.ok(startup.includes("./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation"));
assert.match(startup, /f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures/);
assert.match(html, /f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures/);
assert.ok(raft.includes('underwater,occlusion:acousticOcclusion'));
console.log('RAFT F12.02 acoustic propagation and biome signature tests passed');
