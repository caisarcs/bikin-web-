'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../game/raft/js/ambient-audio-core.js');
const root = path.join(__dirname, '../game/raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'js/raft.js'), 'utf8');

assert.ok(startup.includes('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.match(startup, /f1199=spatial-ambient-audio&f1200=gameplay-audio-cues&f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures/);
assert.match(html, /f1199=spatial-ambient-audio&f1200=gameplay-audio-cues&f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures/);
assert.ok(startup.indexOf('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation') < startup.indexOf('./js/raft.js?v='));
for (const token of [
  "playCue?.('hook_cast'", "playCue?.('hook_splash'", "'hook_pickup':'hook_reel'",
  "playCue('water_entry'", "playCue('swim'", "'footstep_'+surface", "playCue('boat_creak'", "playFaunaCall?.({species:a[1]"
]) assert.ok(raft.includes(token), 'runtime gameplay cue integration: ' + token);
for (const id of ['gaToggle', 'gaMaster', 'gaAmbience', 'gaEffects', 'gaSoft']) assert.ok(raft.includes('id="' + id + '"'));
assert.ok(raft.includes('setEffectsVolume(effects.value)'));
assert.ok(raft.includes("playFaunaCall?.({species:a[1]"));

class Param {
  constructor(value = 0) { this.value = value; this.events = []; }
  setTargetAtTime(value, time, constant) { this.value = value; this.events.push(['target', value, time, constant]); }
  setValueAtTime(value, time) { this.value = value; this.events.push(['set', value, time]); }
  linearRampToValueAtTime(value, time) { this.value = value; this.events.push(['linear', value, time]); }
  exponentialRampToValueAtTime(value, time) { this.value = value; this.events.push(['exp', value, time]); }
  cancelScheduledValues() {}
}
class Node {
  constructor() { this.connections = []; this.disconnected = false; }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected = true; }
}
let lastContext = null;
class MockAudioContext {
  constructor() {
    lastContext = this; this.sampleRate = 22050; this.currentTime = 3; this.state = 'running';
    this.destination = new Node();
    this.listener = {
      positionX: new Param(), positionY: new Param(), positionZ: new Param(),
      forwardX: new Param(), forwardY: new Param(), forwardZ: new Param(),
      upX: new Param(), upY: new Param(), upZ: new Param()
    };
    this.nodes = []; this.oscillators = []; this.panners = []; this.buffers = [];
  }
  add(node) { this.nodes.push(node); return node; }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    const buffer = { numberOfChannels: channels, length, sampleRate, getChannelData: i => data[i] };
    this.buffers.push(buffer); return buffer;
  }
  createGain() { const node = this.add(new Node()); node.gain = new Param(1); return node; }
  createBiquadFilter() { const node = this.add(new Node()); node.frequency = new Param(); node.Q = new Param(); node.type = 'lowpass'; return node; }
  createDynamicsCompressor() { const node = this.add(new Node()); for (const key of ['threshold', 'knee', 'ratio', 'attack', 'release']) node[key] = new Param(); return node; }
  createBufferSource() { const node = this.add(new Node()); node.start = () => {}; node.stop = () => {}; node.buffer = null; node.loop = false; return node; }
  createPanner() {
    const node = this.add(new Node());
    node.positionX = new Param(); node.positionY = new Param(); node.positionZ = new Param();
    this.panners.push(node); return node;
  }
  createOscillator() {
    const node = this.add(new Node()); node.frequency = new Param(); node.start = () => { node.started = true; };
    node.stop = () => { node.stopped = true; }; this.oscillators.push(node); return node;
  }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}

assert.equal(api.CUE_SPECS.footstep_wood.cooldown, 250);
assert.ok(Object.keys(api.CUE_SPECS).length >= 12);
assert.deepEqual(api.normalizeSettings({ effectsVolume: 140 }), {
  enabled: true, masterVolume: 62, ambienceVolume: 72, effectsVolume: 100, softMode: true
});

const saved = new Map();
const storage = { get: key => saved.get(key) || null, set: (key, value) => saved.set(key, value) };
const engine = api.create({ storage, AudioContextCtor: MockAudioContext, coarse: true });
assert.equal(engine.unlock(), true);
assert.equal(engine.update({ now: 1000, active: true, biome: 'tropical', position: { x: 4, y: 1, z: 9 } }).forest > 0, true);
assert.equal(engine.playCue('unknown_cue', { now: 1010 }), false);
assert.equal(engine.playCue('footstep_wood', { now: 1100, position: { x: 7, y: 0, z: 8 } }), true);
assert.equal(engine.playCue('footstep_wood', { now: 1200 }), false, 'same source is rate-limited');
assert.equal(lastContext.panners.at(-1).panningModel, 'equalpower');
assert.equal(lastContext.panners.at(-1).positionX.value, 7);
assert.equal(lastContext.panners.at(-1).positionZ.value, 8);
lastContext.oscillators.at(-1).onended();
assert.equal(engine.state().activeCueCount, 0);

const sequence = [
  'footstep_sand', 'footstep_grass', 'footstep_stone', 'swim', 'water_entry',
  'hook_cast', 'hook_splash', 'hook_reel', 'hook_pickup', 'fauna_call', 'boat_creak'
];
let cueNow = 1500;
for (const name of sequence) {
  assert.equal(engine.playCue(name, { now: cueNow, position: { x: cueNow / 100, y: 1, z: -3 }, sourceId: name }), true, name + ' cue starts');
  const voice = lastContext.oscillators.at(-1);
  assert.equal(voice.started, true);
  assert.equal(voice.stopped, true);
  assert.ok(voice.frequency.events.length >= 2);
  voice.onended();
  cueNow += 260;
}
assert.equal(engine.state().activeCueCount, 0);
engine.setEffectsVolume(41);
assert.equal(engine.state().effectsVolume, 41);
assert.equal(JSON.parse(saved.get(api.STORAGE_KEY)).effectsVolume, 41);
engine.update({ now: cueNow + 100, active: false, paused: true, biome: 'tropical' });
assert.equal(engine.playCue('hook_cast', { now: cueNow + 120 }), false, 'paused game blocks gameplay cues');
engine.update({ now: cueNow + 240, active: true, biome: 'tropical' });
engine.setEffectsVolume(0);
assert.equal(engine.playCue('hook_cast', { now: cueNow + 300 }), false, 'zero effect volume blocks cue creation');
engine.setEffectsVolume(60);
engine.setEnabled(false);
assert.equal(engine.playCue('hook_cast', { now: cueNow + 400 }), false, 'global audio toggle blocks cues');
engine.setEnabled(true);
engine.dispose();
assert.equal(engine.state().unlocked, false);

const unsupported = api.create({ storage: { get: () => null, set() {} }, AudioContextCtor: null });
assert.equal(unsupported.unlock(), false);
assert.equal(unsupported.playCue('hook_cast'), false);
console.log('RAFT F12.00 gameplay audio cue tests passed');
