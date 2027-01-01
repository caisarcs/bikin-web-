'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const audioApi = require('../game/raft/js/ambient-audio-core.js');
const root = path.join(__dirname, '../game/raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'js/raft.js'), 'utf8');
const pkg = require('../package.json');

assert.deepEqual(Object.keys(audioApi.ECOSYSTEM_EVENT_PROFILES).sort(), ['dawn_chorus','dusk_chorus','group_decline','group_growth']);
for (const event of Object.keys(audioApi.ECOSYSTEM_EVENT_PROFILES)) {
  const profile = audioApi.ecosystemEventProfile(event, { habitat: 'land' });
  assert.ok(profile.duration >= .07 && profile.duration <= .48, event + ' has a bounded envelope');
  assert.ok(profile.level > 0 && profile.level <= .03, event + ' stays below the wildlife event loudness cap');
  assert.ok(profile.maxDistance >= 10 && profile.maxDistance <= 35, event + ' has a bounded audible radius');
  assert.ok(profile.cooldownMs >= 14000, event + ' has a long anti-spam cooldown');
}
assert.equal(audioApi.ecosystemEventProfile('invalid'), null);
assert.notEqual(audioApi.ecosystemEventProfile('group_growth', { habitat: 'air' }).from, audioApi.ecosystemEventProfile('group_growth', { habitat: 'underwater' }).from);
assert.ok(audioApi.ecosystemEventProfile('dawn_chorus', { habitat: 'underwater' }).cutoff < audioApi.ecosystemEventProfile('dawn_chorus', { habitat: 'air' }).cutoff);
assert.ok(audioApi.ecosystemEventProfile('group_growth', { habitat: 'air', coarse: true }).maxDistance < audioApi.ecosystemEventProfile('group_growth', { habitat: 'air' }).maxDistance);

const observer = audioApi.createFaunaEventObserver();
const parrot = { position: { x: 8, y: 5, z: -3 }, distance: 11, habitat: 'air', activity: 'day', biome: 'tropical' };
assert.equal(observer.observe({ island: 3, counts: { parrot: 3 }, nearest: { parrot }, period: 'night', now: 1000 }), null, 'first snapshot only establishes a baseline');
assert.equal(observer.observe({ island: 3, counts: { parrot: 3 }, nearest: { parrot }, period: 'night', now: 1200 }), null, 'unchanged population emits no event');
const growth = observer.observe({ island: 3, counts: { parrot: 4 }, nearest: { parrot }, period: 'night', now: 1500 });
assert.equal(growth.type, 'group_growth');
assert.equal(growth.species, 'parrot');
assert.equal(growth.sourceId, 'island:3:species:parrot');
assert.deepEqual(growth.position, parrot.position);
assert.equal(growth.magnitude, 1);
const decline = observer.observe({ island: 3, counts: { parrot: 3 }, nearest: { parrot }, period: 'night', now: 1800 });
assert.equal(decline.type, 'group_decline');
const dawn = observer.observe({ island: 3, counts: { parrot: 3 }, nearest: { parrot }, period: 'day', now: 2100 });
assert.equal(dawn.type, 'dawn_chorus');
const dusk = observer.observe({ island: 3, counts: { parrot: 3 }, nearest: { parrot: { ...parrot, activity: 'night' } }, period: 'night', now: 2400 });
assert.equal(dusk.type, 'dusk_chorus');
assert.equal(observer.observe({ island: 3, counts: { parrot: 4 }, nearest: { parrot: { ...parrot, distance: 48 } }, period: 'night', now: 2700 }), null, 'distant population changes remain silent');
assert.equal(observer.observe({ island: 3, counts: { parrot: 5 }, nearest: { parrot }, period: 'night', now: 9000 }), null, 'stale island snapshots rebaseline without false events');
assert.equal(observer.size(), 1);
observer.reset(3);
assert.equal(observer.size(), 0);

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
    this.destination = new Node(); this.nodes = []; this.oscillators = []; this.panners = [];
    this.listener = { positionX: new Param(), positionY: new Param(), positionZ: new Param(), forwardX: new Param(), forwardY: new Param(), forwardZ: new Param(), upX: new Param(), upY: new Param(), upZ: new Param() };
  }
  add(node) { this.nodes.push(node); return node; }
  createBuffer(channels, length, sampleRate) { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { getChannelData: i => data[i], length, sampleRate }; }
  createGain() { const node = this.add(new Node()); node.gain = new Param(1); return node; }
  createBiquadFilter() { const node = this.add(new Node()); node.frequency = new Param(); node.Q = new Param(); node.type = 'lowpass'; return node; }
  createDynamicsCompressor() { const node = this.add(new Node()); for (const key of ['threshold','knee','ratio','attack','release']) node[key] = new Param(); return node; }
  createBufferSource() { const node = this.add(new Node()); node.start = () => {}; node.stop = () => {}; node.buffer = null; return node; }
  createPanner() { const node = this.add(new Node()); node.positionX = new Param(); node.positionY = new Param(); node.positionZ = new Param(); this.panners.push(node); return node; }
  createDelay() { const node = this.add(new Node()); node.delayTime = new Param(); return node; }
  createOscillator() { const node = this.add(new Node()); node.frequency = new Param(); node.start = () => {}; node.stop = () => {}; this.oscillators.push(node); return node; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}
const engine = audioApi.create({ storage: { get: () => null, set() {} }, AudioContextCtor: MockAudioContext, coarse: false });
assert.equal(engine.unlock(), true);
engine.update({ now: 1000, active: true, position: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 }, biome: 'tropical' });
assert.equal(engine.playEcosystemEvent({ type: 'unknown', sourceId: 'bad', position: { x: 2, y: 0, z: 0 }, now: 10000 }), false);
assert.equal(engine.playEcosystemEvent({ type: 'group_growth', sourceId: 'far', habitat: 'air', position: { x: 80, y: 0, z: 0 }, now: 10000 }), false, 'distance culling happens before allocation');
assert.equal(engine.playEcosystemEvent({ type: 'group_growth', sourceId: 'near:parrot', species: 'parrot', habitat: 'air', position: { x: 7, y: 5, z: -3 }, now: 10000, magnitude: 2 }), true);
assert.ok(lastContext.oscillators.length > 0, 'ecosystem event uses a short procedural oscillator');
assert.ok(lastContext.panners.some(p => p.positionX && p.positionX.value === 7 && p.positionY.value === 5 && p.positionZ.value === -3), 'ecosystem cue is anchored to the event world position');
const oscillatorCount = lastContext.oscillators.length;
assert.equal(engine.playEcosystemEvent({ type: 'group_growth', sourceId: 'near:parrot', habitat: 'air', position: { x: 7, y: 5, z: -3 }, now: 11000 }), false, 'same group event respects event cooldown');
assert.equal(engine.playEcosystemEvent({ type: 'group_decline', sourceId: 'other', habitat: 'land', position: { x: 5, y: 0, z: 0 }, now: 12000 }), false, 'global event limiter prevents overlapping ecosystem bursts');
assert.equal(lastContext.oscillators.length, oscillatorCount);
assert.equal(engine.playEcosystemEvent({ type: 'group_decline', sourceId: 'other', habitat: 'land', position: { x: 5, y: 0, z: 0 }, now: 14000 }), true, 'event director accepts a later distinct event');
engine.update({ now: 14500, active: true, paused: true, position: { x: 0, y: 0, z: 0 } });
assert.equal(engine.playEcosystemEvent({ type: 'dusk_chorus', sourceId: 'paused', habitat: 'air', position: { x: 2, y: 0, z: 0 }, now: 20000 }), false, 'paused game cannot emit ecosystem sounds');
engine.dispose();
assert.equal(engine.state().unlocked, false);

assert.ok(raft.includes('createFaunaEventObserver?.()'), 'runtime creates one bounded snapshot observer');
assert.ok(raft.includes('faunaAudioObserver.observe({island:m.i,counts:faunaGroupCounts,nearest:faunaNearest'), 'server fauna snapshots drive ecological event detection');
assert.ok(raft.includes('playEcosystemEvent?.({...event,sourceCanopyCover:sourceMeta.sourceCanopyCover,sourceZone:sourceMeta.sourceZone,terrainProfile:sourceMeta.terrainProfile})'), 'observed events preserve event data and include sampled source-side acoustics when available');
assert.ok(startup.includes('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.match(startup, /f1203=spatial-wildlife-audio-behaviour&f1204=wildlife-ecosystem-acoustic-events/);
assert.match(html, /f1203=spatial-wildlife-audio-behaviour&f1204=wildlife-ecosystem-acoustic-events/);
assert.ok(pkg.scripts.test.includes('node tests/raft-f1204-wildlife-ecosystem-acoustic-events.test.js'), 'F12.04 regression remains registered in the complete test chain');
console.log('RAFT F12.04 wildlife ecosystem acoustic event tests passed');
