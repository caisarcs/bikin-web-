'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../game/raft/js/ambient-audio-core.js');
const root = path.join(__dirname, '../game/raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'js/raft.js'), 'utf8');
const pkg = require('../package.json');

assert.equal(typeof api.resolveAcousticDirection, 'function');
assert.equal(typeof api.resolveTerrainEdgeDiffraction, 'function');

const listener = { x: 0, y: 0, z: 0 };
const forward = { x: 0, y: 0, z: -1 };
const front = api.resolveAcousticDirection(listener, { x: 0, y: 0, z: -12 }, forward);
const rear = api.resolveAcousticDirection(listener, { x: 0, y: 0, z: 12 }, forward);
const right = api.resolveAcousticDirection(listener, { x: 12, y: 0, z: 0 }, forward);
assert.equal(front.valid, true);
assert.ok(front.frontDot > .99 && Math.abs(front.azimuth) < .001, 'front source has zero relative azimuth');
assert.ok(rear.frontDot < -.99 && Math.abs(Math.abs(rear.azimuth) - Math.PI) < .001, 'rear source is resolved behind listener');
assert.ok(Math.abs(right.azimuth - Math.PI / 2) < .001, 'right-side source resolves positive azimuth');
assert.ok(Math.abs(front.distance - 12) < .001);
assert.equal(api.resolveAcousticDirection(listener, { x: NaN, y: 0, z: 1 }, forward).valid, false);

const neutral = api.resolveTerrainEdgeDiffraction({ distance: 24, listenerY: 2, sourceY: 2, samples: [] });
assert.equal(neutral.available, false);
assert.equal(neutral.gainScale, 1);
const flat = api.resolveTerrainEdgeDiffraction({ distance: 30, listenerY: 2, sourceY: 2,
  samples: [{ t: .26, terrainY: 1 }, { t: .5, terrainY: 1.1 }, { t: .74, terrainY: 1.05 }] });
assert.equal(flat.edgeStrength, 0, 'terrain below the acoustic line does not create a false obstruction');
assert.equal(flat.gainScale, 1);
const ridge = api.resolveTerrainEdgeDiffraction({ distance: 30, listenerY: 2, sourceY: 2,
  samples: [{ t: .26, terrainY: 2.4 }, { t: .5, terrainY: 6.4 }, { t: .74, terrainY: 2.3 }] });
assert.equal(ridge.available, true);
assert.ok(ridge.edgeStrength > .7, 'a prominent mid-path ridge is detected');
assert.ok(ridge.gainScale < 1 && ridge.gainScale >= .8, 'ridge applies bounded partial gain loss');
assert.ok(ridge.cutoffScale < 1 && ridge.cutoffScale >= .66, 'diffraction favors lower frequencies');
assert.ok(ridge.rangeScale < 1 && ridge.rangeScale >= .88, 'ridge adds a modest range reduction');
assert.ok(ridge.rolloffAdd > 0 && ridge.rolloffAdd <= .12);
const malformed = api.resolveTerrainEdgeDiffraction({ distance: Infinity, listenerY: NaN, sourceY: 1,
  samples: [{ t: NaN, terrainY: Infinity }] });
assert.equal(malformed.available, false);

const open = api.resolveMovingSourceAttenuation({ listenerOcclusion: 0, sourceCanopyCover: 0,
  listenerPosition: listener, sourcePosition: { x: 0, y: 0, z: -12 }, listenerForward: forward });
const blocked = api.resolveMovingSourceAttenuation({ listenerOcclusion: 0, sourceCanopyCover: 0,
  listenerPosition: listener, sourcePosition: { x: 0, y: 0, z: -12 }, listenerForward: forward,
  terrainProfile: { distance: 30, listenerY: 2, sourceY: 2,
    samples: [{ t: .26, terrainY: 2.4 }, { t: .5, terrainY: 6.4 }, { t: .74, terrainY: 2.3 }] } });
assert.equal(open.gainScale, 1);
assert.ok(blocked.gainScale < open.gainScale, 'terrain-edge diffraction participates in source transmission');
assert.ok(blocked.cutoffScale < open.cutoffScale);
assert.ok(blocked.rangeScale < open.rangeScale);
assert.equal(blocked.direction.frontDot, open.direction.frontDot, 'source direction is independent of ridge attenuation');
const underwaterLegacy = api.resolveMovingSourceAttenuation({ sourceHabitat: 'underwater', listenerUnderwater: false });
assert.equal(underwaterLegacy.gainScale, .26, 'legacy air/underwater mismatch remains unchanged without terrain profile');

class Param {
  constructor(value = 0) { this.value = value; this.events = []; }
  setTargetAtTime(value, time, constant) { this.value = value; this.events.push(['target', value, time, constant]); }
  cancelScheduledValues(time) { this.events.push(['cancel', time]); }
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
    this.destination = new Node(); this.nodes = []; this.oscillators = []; this.panners = []; this.gains = [];
    this.listener = { positionX: new Param(), positionY: new Param(), positionZ: new Param(),
      forwardX: new Param(), forwardY: new Param(), forwardZ: new Param(),
      upX: new Param(), upY: new Param(), upZ: new Param() };
  }
  add(node) { this.nodes.push(node); return node; }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { getChannelData: i => data[i], length, sampleRate };
  }
  createGain() { const n = this.add(new Node()); n.gain = new Param(1); this.gains.push(n); return n; }
  createBiquadFilter() { const n = this.add(new Node()); n.frequency = new Param(); n.Q = new Param(); n.type = 'lowpass'; return n; }
  createDynamicsCompressor() { const n = this.add(new Node()); for (const k of ['threshold','knee','ratio','attack','release']) n[k] = new Param(); return n; }
  createBufferSource() { const n = this.add(new Node()); n.start = () => {}; n.stop = () => {}; n.buffer = null; return n; }
  createPanner() { const n = this.add(new Node()); n.positionX = new Param(); n.positionY = new Param(); n.positionZ = new Param(); this.panners.push(n); return n; }
  createDelay() { const n = this.add(new Node()); n.delayTime = new Param(); return n; }
  createOscillator() { const n = this.add(new Node()); n.frequency = new Param(); n.start = () => {}; n.stop = () => {}; this.oscillators.push(n); return n; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}
const engine = api.create({ storage: { get: () => null, set() {} }, AudioContextCtor: MockAudioContext, coarse: true });
assert.equal(engine.unlock(), true);
engine.update({ now: 1000, active: true, biome: 'tropical', position: listener, forward, canopyCover: 0 });
const eventProfile = api.ecosystemEventProfile('group_growth', { habitat: 'land' });
assert.equal(engine.playCue('ecosystem_event', { sourceId: 'ridge-test', now: 1100, cooldownMs: 0,
  position: { x: 0, y: 2, z: -12 }, ecosystemProfile: eventProfile,
  terrainProfile: { distance: 30, listenerY: 2, sourceY: 2,
    samples: [{ t: .26, terrainY: 2.4 }, { t: .5, terrainY: 6.4 }, { t: .74, terrainY: 2.3 }] } }), true);
const panner = lastContext.panners.at(-1);
assert.ok(panner && panner.positionZ.value === -12, 'spatial panner still receives the source world direction');
const propagation = lastContext.gains.find(node => node.connections.some(next => lastContext.gains.includes(next)) && node.gain.events.some(e => e[0] === 'set'));
assert.ok(propagation && propagation.gain.value < 1, 'the live audio graph applies terrain diffraction to propagation gain');
engine.dispose();
assert.equal(engine.state().activeCueCount, 0);

assert.ok(runtime.includes('sampleFaunaAcousticTerrainPath'), 'runtime samples a terrain path for nearby fauna sources');
assert.ok(runtime.includes('IWC.terrainHeight(index,x,z)'), 'terrain profile uses cached heightfield query rather than mesh raycasts');
assert.ok(runtime.includes('faunaCanopyAudioBudget=faunaCanopySampleDue?8:0'), 'terrain path work shares the existing eight-source/360ms budget');
assert.ok(runtime.includes('terrainProfile:sourceCanopyAudio?.terrainProfile') && runtime.includes('terrainProfile:sourceMeta.terrainProfile'), 'terrain profiles reach fauna calls and ecosystem events');
assert.ok(startup.includes('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation&f1209=acoustic-source-direction-terrain-edge-diffraction'), 'audio core itself receives the F12.09 cache token');
assert.ok(startup.includes('&f1209=acoustic-source-direction-terrain-edge-diffraction'));
assert.ok(html.includes('&f1209=acoustic-source-direction-terrain-edge-diffraction'));
assert.ok(startup.indexOf('ambient-audio-core.js') < startup.indexOf("'./js/raft.js?v="), 'audio core remains before runtime');
assert.ok(pkg.scripts.test.includes('node tests/raft-f1209-acoustic-source-direction-terrain-edge-diffraction.test.js'));
console.log('RAFT F12.09 acoustic source direction and terrain edge diffraction tests passed');
