'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const audioApi = require('../game/raft/js/ambient-audio-core.js');
const fauna = require('../game/raft/js/fauna-database.js');
const root = path.join(__dirname, '../game/raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'js/raft.js'), 'utf8');

assert.equal(fauna.validateDatabase(), true);
assert.deepEqual(Object.keys(audioApi.FAUNA_CALL_PROFILES).sort(), Object.keys(fauna.SPECIES).sort(), 'all catalogued fauna have a species-specific sound signature');
for (const [id, species] of Object.entries(fauna.SPECIES)) {
  const day = audioApi.faunaCallProfile(id, { activity: species.activity, dayPhase: .5, habitat: species.habitat, biomes: species.biomes, biome: species.biomes[0], groupCount: species.group[1] });
  assert.ok(day && day.duration >= .06 && day.duration <= .6, id + ' has a bounded call envelope');
  assert.ok(day.maxDistance >= 10 && day.maxDistance <= 48, id + ' has bounded spatial range');
  assert.ok(day.intervalMs >= 10000, id + ' has a non-spam call interval');
}
assert.notEqual(audioApi.faunaCallProfile('parrot').from, audioApi.faunaCallProfile('seagull').from, 'bird species are not one generic cue');
assert.notEqual(audioApi.faunaCallProfile('shark').from, audioApi.faunaCallProfile('reef_fish').from, 'marine species have distinct signatures');
assert.equal(audioApi.faunaCallProfile('octopus', { activity: 'night', dayPhase: .5 }).active, false);
assert.equal(audioApi.faunaCallProfile('octopus', { activity: 'night', dayPhase: .9 }).active, true);
assert.equal(audioApi.faunaCallProfile('deer', { activity: 'day', dayPhase: .9 }).active, false);
assert.equal(audioApi.faunaCallProfile('deer', { activity: 'day', dayPhase: .5 }).active, true);
assert.equal(audioApi.faunaCallProfile('rabbit', { activity: 'dawn-dusk', dayPhase: .5 }).active, false);
assert.equal(audioApi.faunaCallProfile('rabbit', { activity: 'dawn-dusk', dayPhase: .2 }).active, true);
assert.equal(audioApi.faunaCallProfile('missing-species'), null);
const solo = audioApi.faunaCallProfile('parrot', { groupCount: 1 });
const flock = audioApi.faunaCallProfile('parrot', { groupCount: 6 });
assert.ok(flock.groupGain > solo.groupGain && flock.intervalMs < solo.intervalMs, 'group calls are slightly fuller and more frequent');
assert.equal(audioApi.faunaCallProfile('parrot', { biome: 'cold', biomes: ['tropical'] }).biomeMatch, false);

const clientMetadata = fauna.clientMetadata();
assert.deepEqual(clientMetadata.parrot.biomes, fauna.SPECIES.parrot.biomes);
assert.deepEqual(clientMetadata.parrot.group, fauna.SPECIES.parrot.group);
assert.ok(Object.isFrozen(clientMetadata.parrot.biomes) && Object.isFrozen(clientMetadata.parrot.group));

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
const stored = new Map();
const engine = audioApi.create({ storage: { get: key => stored.get(key) || null, set: (key, value) => stored.set(key, value) }, AudioContextCtor: MockAudioContext, coarse: false });
assert.equal(engine.unlock(), true);
engine.update({ now: 1000, active: true, position: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 }, biome: 'tropical' });
assert.equal(engine.playFaunaCall({ species: 'octopus', sourceId: 'octopus-night', position: { x: 6, y: -3, z: 0 }, now: 1100, dayPhase: .5, activity: 'night', habitat: 'underwater' }), false, 'nocturnal fauna stay quiet during daytime');
assert.equal(engine.playFaunaCall({ species: 'unknown', sourceId: 'unknown', position: { x: 6, y: 0, z: 0 }, now: 1200, dayPhase: .5 }), false);
assert.equal(engine.playFaunaCall({ species: 'seagull', sourceId: 'far-gull', position: { x: 80, y: 6, z: 0 }, now: 1300, dayPhase: .5, activity: 'day', habitat: 'air' }), false, 'distant wildlife is culled before allocating an audio voice');
let played = false;
for (let now = 1500; now <= 9000 && !played; now += 400) {
  played = engine.playFaunaCall({ species: 'parrot', sourceId: 'island:3:mob:102', position: { x: 9, y: 5, z: -4 }, now, dayPhase: .48, activity: 'day', habitat: 'air', style: 'shy', biome: 'tropical', biomes: ['tropical','lush'], groupCount: 3 });
}
assert.equal(played, true, 'scheduled in-range wildlife call eventually plays');
assert.ok(lastContext.oscillators.length > 0, 'species profile creates a procedural oscillator voice');
const wildlifePanner = lastContext.panners.find(p => p.positionX && p.positionX.value === 9 && p.positionY.value === 5 && p.positionZ.value === -4);
assert.ok(wildlifePanner, 'wildlife cue is spatially anchored to the animal world position');
const playedCount = lastContext.oscillators.length;
assert.equal(engine.playFaunaCall({ species: 'parrot', sourceId: 'island:3:mob:102', position: { x: 9, y: 5, z: -4 }, now: 9200, dayPhase: .48, activity: 'day', habitat: 'air', style: 'shy', biome: 'tropical', biomes: ['tropical'], groupCount: 3 }), false, 'per-animal interval suppresses repeated calls');
assert.equal(lastContext.oscillators.length, playedCount, 'cooldown does not allocate another oscillator');
engine.dispose();

assert.ok(raft.includes('playFaunaCall?.({species:a[1]'), 'fauna runtime calls the species-aware API');
assert.ok(raft.includes("sourceId:'island:'+m.i+':mob:'"), 'each animal has an independent stable call identity');
assert.ok(raft.includes('dayPhase:tod') && raft.includes('groupCount:faunaGroupCounts[a[1]]'), 'time of day and alive group size drive wildlife scheduling');
assert.ok(startup.includes('ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.match(startup, /f1202=acoustic-propagation-biome-signatures&f1203=spatial-wildlife-audio-behaviour/);
assert.match(html, /f1202=acoustic-propagation-biome-signatures&f1203=spatial-wildlife-audio-behaviour/);
console.log('RAFT F12.03 spatial wildlife audio tests passed');
