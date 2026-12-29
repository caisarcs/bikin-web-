'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Core = require('../game/raft/js/graphics-core.js');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'game/raft/js/graphics.js'), 'utf8');

const config = Core.defaultConfig(false);
config.profile = 'manual';
config.preset = 'custom';
config.custom = Object.assign({}, Core.defaultCustom(), {
  colorScheme: 3, fogQuality: 2, cloudQuality: 2, colorGrade: 2,
  shadowQuality: 3, shadowDistance: 2, reflection: 0, bloom: 0,
  motionBlur: 0, lensFlare: 0, surfaceRelief: 0
});
const storage = new Map([[Core.KEY, JSON.stringify(config)]]);
const calls = { schemes: [], qualities: [], shadows: [] };
let appendedElements = 0;
const renderer = {
  isBabylonNative: true, domElement: { style: {} },
  shadowMap: { enabled: false, needsUpdate: false, type: 'pcf' },
  setPixelRatio() {}, setSize() {}, setShadowOptions: v => calls.shadows.push(v),
  render() {},
};
const context = {
  console, URL, Blob, performance: { now: () => 100 }, navigator: { deviceMemory: 8, hardwareConcurrency: 8 },
  innerWidth: 800, innerHeight: 600, devicePixelRatio: 1,
  matchMedia: () => ({ matches: false }),
  localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v) },
  document: { body: { appendChild() { appendedElements++; } }, createElement() { return { style: {}, getContext() { return null; } }; }, getElementById() { return null; } },
  setInterval: () => 1, setTimeout: () => 1, clearTimeout() {},
};
context.window = context;
context.window.RAFT = { graphicsCore: Core, register() {} };
vm.createContext(context);
vm.runInContext(source, context, { filename: 'graphics.js' });
const api = context.window.RAFT.graphics;
const atmosphere = {
  setColorScheme: v => calls.schemes.push(v),
  setQuality: v => calls.qualities.push(v),
};
const sun = { intensity: 1, castShadow: false, shadow: { mapSize: { set() {} }, map: null } };
api.attach({
  native: { Vector3: function Vector3() { this.copy = () => {}; } },
  R: renderer,
  S: { traverse() {}, environment: null },
  C: { maxZ: 0 }, sun, atmosphere,
  started: () => false,
});

assert.deepEqual(calls.schemes, ['storm'], 'saved scene palette is applied to the atmosphere controller');
assert.deepEqual(JSON.parse(JSON.stringify(calls.qualities[0])), { fog: 2, clouds: 2, grading: 2, shadows: 2 }, 'fog, clouds and grading quality are applied to the active scene');
assert.equal(calls.shadows[0].distance, 120, 'shadow distance is applied to the Babylon runtime');
assert.equal(api.state().effective.shadowDistanceWorld, 120);
assert.equal(renderer.domElement.style.filter || '', '', 'world color grading must not use a CSS canvas filter');
assert.equal(appendedElements, 0, 'scene color grading must not add a CSS vignette overlay');
assert.match(source, /OPT\('colorScheme'/);
assert.match(source, /OPT\('fogQuality'/);
assert.match(source, /OPT\('cloudQuality'/);
assert.match(source, /OPT\('shadowDistance'/);
assert.doesNotMatch(source, /radial-gradient\(ellipse at center/);
console.log('graphics-atmosphere-settings: active Babylon atmosphere controls, migration-safe scene grading and shadow distance PASS');
