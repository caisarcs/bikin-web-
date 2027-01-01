'use strict';
const assert = require('node:assert/strict');
const api = require('../game/raft/js/ambient-audio-core.js');
const fs = require('node:fs');
const path = require('node:path');
const startup = fs.readFileSync(path.join(__dirname, '../game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../game/raft/index.html'), 'utf8');
const raft = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
assert.ok(startup.indexOf('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation') < startup.indexOf('./js/raft.js?v=f1181-terrain-heightfield-geology-runtime'), 'audio core loads before renderer');
assert.match(startup, /f1198=ambient-events' \+ '&f1199=spatial-ambient-audio&f1200=gameplay-audio-cues&f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures/);
assert.match(html, /f1198=ambient-events&f1199=spatial-ambient-audio&f1200=gameplay-audio-cues&f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures/);
const startGame = raft.slice(raft.indexOf('function startGame()'), raft.indexOf('// ===== SIMPAN / MUAT GAME ====='));
assert.ok(startGame.indexOf('RAFT_REQUIRE_ONLINE') < startGame.indexOf('RAFT_AMBIENT_AUDIO?.unlock?.()') && startGame.indexOf('RAFT_AMBIENT_AUDIO?.unlock?.()') < startGame.indexOf('started=true'), 'unlock happens after server gate and inside the start gesture');
for (const id of ['gaToggle', 'gaMaster', 'gaAmbience', 'gaEffects', 'gaSoft']) assert.ok(raft.includes('id="' + id + '"'), 'settings control ' + id + ' exists');
assert.match(raft, /function updateAmbientAudio\(now\)/);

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
    lastContext = this;
    this.sampleRate = 22050; this.currentTime = 4; this.state = 'running';
    this.destination = new Node(); this.listener = {
      positionX: new Param(), positionY: new Param(), positionZ: new Param(),
      forwardX: new Param(), forwardY: new Param(), forwardZ: new Param(),
      upX: new Param(), upY: new Param(), upZ: new Param()
    };
    this.nodes = []; this.buffers = [];
  }
  add(node) { this.nodes.push(node); return node; }
  createBuffer(channels, length, sampleRate) { const data = Array.from({ length: channels }, () => new Float32Array(length)); const buffer = { numberOfChannels: channels, length, sampleRate, getChannelData: i => data[i] }; this.buffers.push(buffer); return buffer; }
  createGain() { const n = this.add(new Node()); n.gain = new Param(1); return n; }
  createBiquadFilter() { const n = this.add(new Node()); n.frequency = new Param(); n.Q = new Param(); n.type = 'lowpass'; return n; }
  createDynamicsCompressor() { const n = this.add(new Node()); for (const key of ['threshold','knee','ratio','attack','release']) n[key] = new Param(); return n; }
  createBufferSource() { const n = this.add(new Node()); n.start = () => { n.started = true; }; n.stop = () => { n.stopped = true; }; n.buffer = null; n.loop = false; return n; }
  createPanner() { const n = this.add(new Node()); n.positionX = new Param(); n.positionY = new Param(); n.positionZ = new Param(); return n; }
  createOscillator() { const n = this.add(new Node()); n.frequency = new Param(); n.start = () => { n.started = true; }; n.stop = () => { n.stopped = true; }; return n; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}

assert.deepEqual(api.normalizeSettings({ masterVolume: 140, ambienceVolume: -2 }), {
  enabled: true, masterVolume: 100, ambienceVolume: 0, effectsVolume: 68, softMode: true
});
const nightJungle = api.mixFor({ biome: 'tropical', night: true, rain: .7, wind: 1.2, onLand: true, active: true });
assert.ok(nightJungle.forest > 0 && nightJungle.insects > 0 && nightJungle.rain > 0);
assert.ok(nightJungle.ocean > 0 && nightJungle.wind > 0);
const caveMix = api.mixFor({ biome: 'tropical', inCave: true, night: true, rain: 1, wind: 1, active: true });
assert.equal(caveMix.forest, 0); assert.equal(caveMix.insects, 0); assert.ok(caveMix.cave > 0); assert.ok(caveMix.rain < 0.01 && caveMix.wind < 0.03);
assert.ok(api.mixFor({ active: false, rain: 1, wind: 2 }).ocean === 0);

const saved = new Map();
const storage = { get: key => saved.get(key) || null, set: (key, value) => saved.set(key, value) };
const engine = api.create({ storage, AudioContextCtor: MockAudioContext, coarse: true });
assert.equal(engine.state().unlocked, false);
assert.equal(engine.unlock(), true);
assert.equal(engine.state().unlocked, true);
const mix = engine.update({ now: 1000, gameTime: 15, position: { x: 12, y: 3, z: -4 }, forward: { x: 0, y: 0, z: -1 }, biome: 'mangrove', rain: .6, wind: 1.1, night: true, onLand: true, shorePosition: { x: 22, y: 1, z: -7 }, forestPosition: { x: 8, y: 4, z: 3 }, active: true });
assert.ok(mix && mix.forest > 0 && mix.insects > 0);
assert.equal(engine.state().contextState, 'running');
assert.equal(lastContext.listener.positionX.value, 12);
assert.equal(lastContext.listener.positionZ.value, -4);
const oceanPanner = lastContext.nodes.find(node => node.positionX && node.connections.length);
assert.ok(oceanPanner);
assert.equal(oceanPanner.positionX.value, 22); assert.equal(oceanPanner.positionY.value, 1); assert.equal(oceanPanner.positionZ.value, -7);
assert.ok(lastContext.nodes.some(node => node.frequency && node.type === 'sine'), 'procedural bird chirp is created for night forest ambience');
engine.setMasterVolume(28); engine.setAmbienceVolume(45); engine.setEffectsVolume(52); engine.setSoftMode(true);
const persisted = JSON.parse(saved.get(api.STORAGE_KEY));
assert.equal(persisted.masterVolume, 28); assert.equal(persisted.ambienceVolume, 45); assert.equal(persisted.effectsVolume, 52); assert.equal(persisted.softMode, true);
engine.setEnabled(false); assert.equal(engine.state().enabled, false); assert.equal(engine.update({ now: 1300 }), null);
engine.setEnabled(true); assert.equal(engine.state().enabled, true);
engine.dispose(); assert.equal(engine.state().unlocked, false);
const unsupported = api.create({ storage: { get: () => null, set() {} }, AudioContextCtor: null });
assert.equal(unsupported.unlock(), false);
console.log('RAFT F11.99 spatial ambient audio tests passed');
