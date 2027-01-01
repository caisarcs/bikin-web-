'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../game/raft/js/ambient-audio-core.js');
const root = path.join(__dirname, '..', 'game', 'raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'js/raft.js'), 'utf8');
const pkg = require('../package.json');

assert.equal(typeof api.resolveMovingSourceAttenuation, 'function');

const open = api.resolveMovingSourceAttenuation({ listenerOcclusion: 0, sourceCanopyCover: 0 });
assert.equal(open.gainScale, 1, 'open air has no additional source attenuation');
assert.equal(open.cutoffScale, 1, 'open air preserves source cutoff');

const dense = api.resolveMovingSourceAttenuation({
  listenerOcclusion: .36, sourceCanopyCover: .86, sourceZone: 'dense_canopy'
});
assert.ok(dense.sourceOcclusion > .5, 'dense canopy contributes source-side occlusion');
assert.ok(dense.combinedOcclusion > .35, 'listener and source occlusion combine');
assert.ok(dense.gainScale < open.gainScale, 'dense source canopy reduces transmitted gain');
assert.ok(dense.cutoffScale < open.cutoffScale, 'dense source canopy rolls off high frequencies');
assert.ok(dense.rangeScale < open.rangeScale, 'dense source canopy slightly limits audible range');
assert.ok(dense.gainScale >= .48 && dense.gainScale <= 1, 'canopy attenuation remains bounded');

const waterMismatch = api.resolveMovingSourceAttenuation({ sourceHabitat: 'underwater', listenerUnderwater: false });
assert.equal(waterMismatch.mediumMismatch, true);
assert.equal(waterMismatch.gainScale, .26, 'underwater/air mismatch preserves conservative legacy gain');
assert.equal(waterMismatch.rangeScale, .58, 'underwater/air mismatch limits range');
const caveBoundary = api.resolveMovingSourceAttenuation({ sourceZone: 'cave', listenerCave: false });
assert.equal(caveBoundary.caveMismatch, true, 'cave boundary adds a distinct obstruction term');
assert.ok(caveBoundary.cutoffScale < open.cutoffScale, 'cave boundary attenuates high frequencies');
assert.ok(caveBoundary.gainScale > .4, 'cave boundary does not hard-mute a plausible opening');
const invalid = api.resolveMovingSourceAttenuation({ sourceCanopyCover: Infinity, listenerOcclusion: NaN });
assert.ok(Number.isFinite(invalid.gainScale) && invalid.gainScale >= 0 && invalid.gainScale <= 1);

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
  createOscillator() {
    const n = this.add(new Node()); n.frequency = new Param(); n.start = () => {}; n.stop = (...args) => { n.stopCalls = (n.stopCalls || []).concat([args]); };
    this.oscillators.push(n); return n;
  }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}

const engine = api.create({ storage: { get: () => null, set() {} }, AudioContextCtor: MockAudioContext, coarse: true });
assert.equal(engine.unlock(), true);
engine.update({ now: 1000, active: true, biome: 'tropical', position: { x: 0, y: 0, z: 0 }, canopyCover: 0 });
engine.update({ now: 1100, active: true, biome: 'tropical', position: { x: 2, y: 0, z: 0 }, canopyCover: 0 });
let playedAt = null;
for (let now = 1200; now <= 9000 && playedAt === null; now += 500) {
  engine.update({ now, active: true, biome: 'tropical', position: { x: 2 + (now - 1100) * .001, y: 0, z: 0 }, canopyCover: 0 });
  if (engine.playFaunaCall({ species: 'parrot', sourceId: 'island:3:mob:81', position: { x: 20, y: 2, z: 0 }, now,
    dayPhase: .5, activity: 'day', habitat: 'air', biome: 'tropical', biomes: ['tropical'], groupCount: 2,
    sourceCanopyCover: 0, sourceZone: 'open_land' })) playedAt = now;
}
assert.notEqual(playedAt, null, 'nearby fauna voice is scheduled after stagger');
const panner = lastContext.panners.at(-1);
assert.ok(panner, 'fauna cue uses a spatial panner');
const propagationNode = lastContext.gains.find(node => node.connections.length && lastContext.gains.includes(node.connections[0]) && node.gain.events.some(e => e[0] === 'set'));
assert.ok(propagationNode, 'wildlife voice has a dedicated propagation gain stage');
const initialTransmission = propagationNode.gain.value;

// A newer authoritative snapshot moves the source under dense canopy while its short cue is active.
engine.playFaunaCall({ species: 'parrot', sourceId: 'island:3:mob:81', position: { x: 19.2, y: 2, z: 0 }, now: playedAt + 140,
  dayPhase: .5, activity: 'day', habitat: 'air', biome: 'tropical', biomes: ['tropical'], groupCount: 2,
  sourceCanopyCover: .88, sourceZone: 'dense_canopy' });
assert.equal(panner.positionX.value, 19.2, 'active panner follows the newer world-space source position');
engine.update({ now: playedAt + 260, active: true, biome: 'tropical', position: { x: 3, y: 0, z: 0 }, canopyCover: .22 });
assert.ok(propagationNode.gain.value < initialTransmission, 'active voice transmission is smoothly reduced by source canopy');
assert.ok(propagationNode.gain.events.some(e => e[0] === 'target'), 'propagation attenuation uses smoothed AudioParam automation');
assert.ok(panner.maxDistance < api.FAUNA_CALL_PROFILES.parrot.maxDistance, 'source and listener occlusion constrain panner range');
assert.ok(engine.state().activeCueCount <= 6, 'dynamic propagation does not exceed the existing voice cap');
engine.dispose();
assert.equal(engine.state().activeCueCount, 0, 'dispose cleans active source voices');

assert.ok(runtime.includes('faunaCanopyAudioSampleAt') && runtime.includes('faunaCanopyAudioBudget=faunaCanopySampleDue?8:0'), 'runtime rate-limits source canopy sampling to eight fauna per 360 ms window');
assert.ok(runtime.includes('sourceCanopyCover:sourceCanopyAudio?.cover') && runtime.includes('sourceCanopyCover:sourceMeta.sourceCanopyCover'), 'runtime feeds source canopy cover into wildlife calls and ecosystem events');
assert.ok(startup.includes('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.ok(startup.includes('&f1208=acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.ok(html.includes('&f1208=acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.ok(startup.indexOf('ambient-audio-core.js') < startup.indexOf("'./js/raft.js?v="), 'audio core remains loaded before runtime');
assert.ok(pkg.scripts.test.includes('node tests/raft-f1208-acoustic-occlusion-dynamics-moving-source-attenuation.test.js'));
console.log('RAFT F12.08 acoustic occlusion dynamics and moving source attenuation tests passed');
