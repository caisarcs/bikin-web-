// F11.61 mobile GPU capability budgeting and Mali-friendly conservative fallbacks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = require('../game/raft/js/graphics-core.js');

const unknown = core.mobileGpuBudget({}, true);
assert.equal(unknown.tier, 1, 'unknown mobile capabilities use a conservative balanced budget');
assert.equal(unknown.fallback, true);
assert.equal(unknown.maxNativeScale, 1);
assert.equal(core.mobileGpuBudget({ webgl2: true, fragmentHighp: true }, true).fallback, true, 'API flags alone do not count as measured capacity');

const weak = core.mobileGpuBudget({
  webgl2: false, fragmentHighp: false, maxTextureSize: 2048,
  maxRenderbufferSize: 2048, maxTextureImageUnits: 4,
  deviceMemory: 2, hardwareConcurrency: 2
}, true);
assert.equal(weak.tier, 0);
assert.equal(core.mobileGpuBudget({ webgl2: false, fragmentHighp: true, maxTextureSize: 16384, maxRenderbufferSize: 8192, maxTextureImageUnits: 16, deviceMemory: 8, hardwareConcurrency: 8 }, true).tier, 0, 'WebGL 1 on touch device uses conservative tier');
assert.equal(weak.maxReflectionLevel, 0);
assert.equal(weak.maxShadowQuality, 1);
assert.equal(weak.maxAnisotropy, 1);

const balanced = core.mobileGpuBudget({
  webgl2: true, fragmentHighp: true, maxTextureSize: 4096,
  maxRenderbufferSize: 4096, maxTextureImageUnits: 8,
  deviceMemory: 4, hardwareConcurrency: 4
}, true);
assert.equal(balanced.tier, 1);
assert.equal(balanced.maxReflectionLevel, 1);
assert.equal(balanced.maxShadowQuality, 1);
assert.equal(balanced.pbrTextureSize, 64);

// Representative capability envelope for a modern mid/high mobile GPU (not a claim of device testing).
const maliClass = core.mobileGpuBudget({
  webgl2: true, fragmentHighp: true, maxTextureSize: 16384,
  maxRenderbufferSize: 8192, maxTextureImageUnits: 16,
  maxCombinedTextureImageUnits: 32, deviceMemory: 8,
  hardwareConcurrency: 8, maxAnisotropy: 8
}, true);
assert.equal(maliClass.tier, 3);
assert.equal(maliClass.maxNativeScale, 1);
assert.equal(maliClass.maxAnisotropy, 4);
assert.equal(core.mobileGpuBudget({ webgl2: true, fragmentHighp: true, maxTextureSize: 16384, maxRenderbufferSize: 8192, maxTextureImageUnits: 16, deviceMemory: 8, hardwareConcurrency: 8, maxAnisotropy: 2 }, true).maxAnisotropy, 2, 'anisotropy never exceeds the probed renderer limit');
assert.equal(maliClass.maxShadowQuality, 2, 'touch GPU shadow maps stay capped at 1024');

const extreme = core.resolve({ preset: 'extreme', custom: core.defaultCustom() });
const originalExtreme = Object.assign({}, extreme);
const safeExtreme = core.applyMobileBudget(extreme, maliClass, true);
assert.deepEqual(extreme, originalExtreme, 'effective guardrails do not mutate the saved preset object');
assert.equal(safeExtreme.resolution, 1, 'manual Extreme cannot supersample beyond native DPR on touch GPU');
assert.equal(safeExtreme.ss, 1);
assert.equal(safeExtreme.shadowQuality, 2);
assert.equal(safeExtreme.reflection, 2);
assert.equal(safeExtreme.motionBlur, 0);

const lowEffective = core.applyMobileBudget(extreme, balanced, true);
assert.equal(lowEffective.shadowQuality, 1);
assert.equal(lowEffective.reflection, 1);
assert.equal(lowEffective.motionBlur, 0);
assert.equal(lowEffective.surfaceRelief, 0);
assert.equal(lowEffective.bloom, 1);
const conservativeEffective = core.applyMobileBudget(extreme, weak, true);
assert.equal(conservativeEffective.reflection, 0);
assert.equal(conservativeEffective.bloom, 0);
assert.equal(conservativeEffective.lensFlare, 0);
assert.equal(conservativeEffective.surfaceRelief, 0);

// DPR cap prevents mobile supersampling while respecting a user-selected sub-native scale.
assert.equal(core.devicePixelRatioCap(safeExtreme, 2.75, true, maliClass), 2.75);
assert.equal(core.devicePixelRatioCap(Object.assign({}, safeExtreme, { resolution: .5 }), 2.75, true, maliClass), 1.375);
assert.equal(core.devicePixelRatioCap(extreme, 2.75, false, core.mobileGpuBudget({}, false)), 6.1875);
assert.equal(core.adaptiveFloor(2.75, true, 2.75, maliClass), 2.255);

const dimsBalanced = core.reflectionTargetDimensions(720, 1600, 2, true, balanced);
const dimsHigh = core.reflectionTargetDimensions(720, 1600, 2, true, maliClass);
const dimsOff = core.reflectionTargetDimensions(720, 1600, 2, true, weak);
assert.equal(dimsBalanced.height, 384);
assert.equal(dimsHigh.height, 640);
assert.deepEqual(dimsOff, { width: 0, height: 0 });
assert.ok(dimsHigh.width <= maliClass.reflectionMaxSide && dimsHigh.height <= maliClass.reflectionMaxSide);

// Desktop configuration is unaffected by mobile guardrails.
const desktop = core.mobileGpuBudget({}, false);
assert.equal(desktop.coarse, false);
assert.deepEqual(core.applyMobileBudget(extreme, desktop, false), extreme);

const graphics = fs.readFileSync('game/raft/js/graphics.js', 'utf8');
const boot = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const index = fs.readFileSync('game/raft/index.html', 'utf8');
assert.match(graphics, /MAX_TEXTURE_IMAGE_UNITS/);
assert.match(graphics, /getShaderPrecisionFormat/);
assert.match(graphics, /texStorage2D/);
assert.match(graphics, /Core\.applyMobileBudget/);
assert.match(graphics, /gpuLimited/);
assert.match(graphics, /gpuBudget\.reflectionIntervalMs/);
assert.match(graphics, /gpuBudget\.maxAnisotropy/);
assert.match(graphics, /gpuBudget\.pbrTextureSize/);
assert.match(graphics, /Proteksi GPU mobile/);
assert.match(boot, /graphics-core\.js\?v=f1175-mali-gpu-optimization/);
assert.match(boot, /graphics\.js\?v=f1175-mali-gpu-optimization/);
assert.match(boot, /raft\.js\?v=f1181-terrain-heightfield-geology-runtime/);
assert.match(index, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/);

console.log('raft-f1161-mobile-gpu-compatibility: PASS');
