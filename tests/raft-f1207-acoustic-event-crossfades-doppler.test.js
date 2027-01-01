'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../game/raft/js/ambient-audio-core.js');
const root = path.join(__dirname, '../game/raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const pkg = require('../package.json');

assert.equal(typeof api.createAcousticMotionTracker, 'function');
assert.equal(typeof api.wildlifeCrossfadeKey, 'function');
assert.equal(api.wildlifeCrossfadeKey('island:4:mob:92', 'parrot'), 'wildlife:island:4:species:parrot');
assert.equal(api.wildlifeCrossfadeKey('local:source', 'deer'), 'wildlife:local:source');

// Doppler direction is derived from relative radial velocity, with a strict small pitch cap.
const approaching = api.createAcousticMotionTracker({ soundSpeed: 180, maxShift: .055, smoothing: .9 });
approaching.updateListener({ x: 0, y: 0, z: 0 }, 1000);
approaching.sampleSource('bird', { x: 10, y: 0, z: 0 }, 1000);
const approach = approaching.sampleSource('bird', { x: 7, y: 0, z: 0 }, 2000);
assert.ok(approach.radialSpeed < 0, 'a source approaching the listener has negative radial velocity');
assert.ok(approach.pitchScale > 1, 'approaching source raises pitch');
assert.ok(approach.pitchScale <= 1.055, 'approach shift is bounded');

const receding = api.createAcousticMotionTracker({ soundSpeed: 180, maxShift: .055, smoothing: .9 });
receding.updateListener({ x: 0, y: 0, z: 0 }, 1000);
receding.sampleSource('bird', { x: 10, y: 0, z: 0 }, 1000);
const retreat = receding.sampleSource('bird', { x: 13, y: 0, z: 0 }, 2000);
assert.ok(retreat.radialSpeed > 0, 'a receding source has positive radial velocity');
assert.ok(retreat.pitchScale < 1, 'receding source lowers pitch');
assert.ok(retreat.pitchScale >= .945, 'recession shift is bounded');

const listenerApproach = api.createAcousticMotionTracker({ smoothing: .9 });
listenerApproach.updateListener({ x: 0, y: 0, z: 0 }, 1000);
listenerApproach.sampleSource('static-tree', { x: 10, y: 0, z: 0 }, 1000);
listenerApproach.updateListener({ x: 2, y: 0, z: 0 }, 2000);
const listenerClosing = listenerApproach.sampleSource('static-tree', { x: 10, y: 0, z: 0 }, 2000);
assert.ok(listenerClosing.pitchScale > 1, 'listener moving toward a stationary source raises pitch');
assert.equal(approaching.sampleSource('bad', { x: NaN, y: 0, z: 0 }, 2100).valid, false, 'invalid coordinates fail closed');
approaching.sampleSource('old-source', { x: 5, y: 0, z: 0 }, 2100);
approaching.sampleSource('new-source', { x: 6, y: 0, z: 0 }, 2200);
assert.ok(approaching.state().sourceCount <= 96, 'motion history has a strict source cap');
approaching.reset();
assert.equal(approaching.state().sourceCount, 0, 'reset clears source history');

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
  createBufferSource() { const n = this.add(new Node()); n.start = () => {}; n.stop = (...args) => { n.stopCalls = (n.stopCalls || []).concat([args]); }; n.buffer = null; return n; }
  createPanner() { const n = this.add(new Node()); n.positionX = new Param(); n.positionY = new Param(); n.positionZ = new Param(); this.panners.push(n); return n; }
  createDelay() { const n = this.add(new Node()); n.delayTime = new Param(); return n; }
  createOscillator() {
    const n = this.add(new Node()); n.frequency = new Param(); n.start = (...args) => { n.startCalls = (n.startCalls || []).concat([args]); };
    n.stop = (...args) => { n.stopCalls = (n.stopCalls || []).concat([args]); }; this.oscillators.push(n); return n;
  }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}
const stored = new Map();
const engine = api.create({ storage: { get: k => stored.get(k) || null, set: (k, v) => stored.set(k, v) }, AudioContextCtor: MockAudioContext, coarse: false });
assert.equal(engine.unlock(), true);
engine.update({ now: 1000, active: true, biome: 'tropical', position: { x: 0, y: 0, z: 0 } });
engine.update({ now: 2000, active: true, biome: 'tropical', position: { x: 1.5, y: 0, z: 0 } });
const profile = api.ecosystemEventProfile('group_growth', { habitat: 'land' });
assert.equal(engine.playCue('ecosystem_event', { sourceId: 'test-source-a', now: 2100, cooldownMs: 0, position: { x: 12, y: 0, z: 0 }, ecosystemProfile: profile, crossfadeKey: 'wildlife:island:2:species:parrot', dopplerScale: 1.055 }), true);
const firstOsc = lastContext.oscillators.at(-1);
const firstGain = lastContext.gains.at(-1);
assert.ok(firstOsc.frequency.events[0][1] > profile.from, 'Doppler scale is applied to the event oscillator pitch');
assert.equal(engine.playCue('ecosystem_event', { sourceId: 'test-source-b', now: 2250, cooldownMs: 0, position: { x: 11, y: 0, z: 0 }, ecosystemProfile: profile, crossfadeKey: 'wildlife:island:2:species:parrot', dopplerScale: .945 }), true);
const secondOsc = lastContext.oscillators.at(-1);
const secondGain = lastContext.gains.at(-1);
assert.equal(firstOsc.stopCalls.length, 2, 'previous voice receives an earlier fade-out stop time');
assert.ok(firstGain.gain.events.some(e => e[0] === 'linear' && e[1] === .0001), 'previous voice fades out through gain automation');
assert.ok(secondGain.gain.events.some(e => e[0] === 'linear' && e[2] <= 4.12), 'new voice fades in instead of hard starting');
assert.equal(engine.state().activeCueCount, 2, 'crossfade keeps both sides only during the bounded overlap');
assert.equal(engine.state().activeCrossfadeCount, 1, 'one active group crossfade is tracked');
firstOsc.onended();
assert.equal(engine.state().activeCueCount, 1, 'ended old voice is cleaned up');
assert.equal(engine.state().activeCrossfadeCount, 1, 'old voice cleanup does not remove the replacement mapping');
engine.dispose();
assert.equal(engine.state().activeCueCount, 0);
assert.equal(engine.state().activeCrossfadeCount, 0);
assert.equal(engine.state().motion.sourceCount, 0);

// Runtime fauna snapshots feed motion history even while a call is cooling down,
// so an active voice follows the authoritative world-space mob position.
const faunaEngine = api.create({ storage: { get: () => null, set() {} }, AudioContextCtor: MockAudioContext, coarse: true });
assert.equal(faunaEngine.unlock(), true);
faunaEngine.update({ now: 1000, active: true, biome: 'tropical', position: { x: 0, y: 0, z: 0 } });
faunaEngine.update({ now: 1100, active: true, biome: 'tropical', position: { x: 2, y: 0, z: 0 } });
let faunaPlayedAt = null;
for (let now = 1200; now <= 9000 && faunaPlayedAt === null; now += 500) {
  faunaEngine.update({ now, active: true, biome: 'tropical', position: { x: 2 + (now - 1100) * .001, y: 0, z: 0 } });
  const ok = faunaEngine.playFaunaCall({ species: 'parrot', sourceId: 'island:2:mob:77', position: { x: 20, y: 2, z: 0 }, now,
    dayPhase: .5, activity: 'day', habitat: 'air', biome: 'tropical', biomes: ['tropical'], groupCount: 2 });
  if (ok) faunaPlayedAt = now;
}
assert.notEqual(faunaPlayedAt, null, 'fauna scheduler eventually emits after deterministic stagger');
const movingVoice = lastContext.oscillators.at(-1);
const movingPanner = lastContext.panners.at(-1);
assert.ok(movingVoice.frequency.events[0][1] > api.FAUNA_CALL_PROFILES.parrot.from * .95, 'listener radial motion affects the real fauna cue pitch');
faunaEngine.playFaunaCall({ species: 'parrot', sourceId: 'island:2:mob:77', position: { x: 19.4, y: 2, z: 0 }, now: faunaPlayedAt + 140,
  dayPhase: .5, activity: 'day', habitat: 'air', biome: 'tropical', biomes: ['tropical'], groupCount: 2 });
assert.equal(movingPanner.positionX.value, 19.4, 'active fauna cue panner follows newer server snapshot coordinates');
faunaEngine.dispose();
assert.equal(faunaEngine.state().motion.sourceCount, 0, 'dispose clears motion samples on coarse devices too');

assert.ok(startup.includes('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.ok(startup.includes('&f1207=acoustic-event-crossfades-doppler'), 'F12.07 token remains in runtime cache history');
assert.ok(startup.includes('&f1207=acoustic-event-crossfades-doppler'));
assert.ok(html.includes('&f1207=acoustic-event-crossfades-doppler'));
assert.ok(startup.indexOf('ambient-audio-core.js') < startup.indexOf("'./js/raft.js?v="), 'audio core loads before runtime');
assert.ok(pkg.scripts.test.includes('node tests/raft-f1207-acoustic-event-crossfades-doppler.test.js'), 'F12.07 regression remains registered after F12.08');
console.log('RAFT F12.07 acoustic event crossfades and Doppler tests passed');
