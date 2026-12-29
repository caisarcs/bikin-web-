// F2 device-profile regression tests; dependency-free.
const assert = require('node:assert/strict');
const core = require('../game/raft/js/graphics-core.js');

assert.deepEqual(core.PROFILE_IDS, ['auto', 'manual', 'performance', 'quality']);
assert.equal(core.PROFILE_LABEL.auto, 'Auto');

// Capability tier scoring and safe fallbacks.
assert.deepEqual(core.recommendPreset({}, true), { tier: 2, preset: 'medium', fallback: true });
assert.deepEqual(core.recommendPreset({}, false), { tier: 3, preset: 'high', fallback: true });
assert.equal(core.recommendPreset({ deviceMemory: 2 }).preset, 'verylow');
assert.equal(core.recommendPreset({ deviceMemory: 4 }).preset, 'low');
assert.equal(core.recommendPreset({ deviceMemory: 8 }).preset, 'medium');
assert.equal(core.recommendPreset({ deviceMemory: 16 }).preset, 'high');
assert.equal(core.recommendPreset({ deviceMemory: 64 }).preset, 'high'); // Auto is capped at High.
assert.deepEqual(core.recommendPreset({ deviceMemory: NaN, hardwareConcurrency: 0, maxTextureSize: -1 }, true), { tier: 2, preset: 'medium', fallback: true });
assert.deepEqual(core.recommendPreset({ deviceMemory: 2, hardwareConcurrency: 2, maxTextureSize: 2048, maxRenderbufferSize: 2048 }), { tier: 0, preset: 'verylow', fallback: false });
assert.deepEqual(core.recommendPreset({ deviceMemory: 4, hardwareConcurrency: 4, maxTextureSize: 4096, maxRenderbufferSize: 4096 }), { tier: 1, preset: 'low', fallback: false });
assert.deepEqual(core.recommendPreset({ deviceMemory: 8, hardwareConcurrency: 6, maxTextureSize: 8192, maxRenderbufferSize: 8192 }), { tier: 2, preset: 'medium', fallback: false });
assert.equal(core.recommendPreset({ hardwareConcurrency: 8, maxTextureSize: 16384 }).preset, 'high');
assert.equal(core.recommendPreset({ deviceMemory: 2, hardwareConcurrency: 8, maxTextureSize: 32768, maxRenderbufferSize: 32768 }).preset, 'medium'); // one weak signal caps the average

// Profile-to-preset mapping.
assert.equal(core.resolveProfile('auto', 'low', 'extreme'), 'low');
assert.equal(core.resolveProfile('manual', 'high', 'extreme'), 'extreme');
assert.equal(core.resolveProfile('performance', 'high', 'extreme'), 'medium');
assert.equal(core.resolveProfile('performance', 'verylow', 'high'), 'verylow');
assert.equal(core.resolveProfile('quality', 'medium', 'low'), 'high');
assert.equal(core.resolveProfile('quality', 'high', 'low'), 'high');
assert.equal(core.resolveProfile('invalid', 'medium', 'low'), 'medium');

// Version 2 saved settings remain untouched but enter Manual.
const oldCustom = { resolution: 2, adaptiveResolution: 0, shadowQuality: 1, exposure: 1.2, colorGrade: 1, reflection: 0, bloom: 2, motionBlur: 1, lensFlare: 0, surfaceRelief: 1 };
const oldV2 = { v: 2, preset: 'custom', fps: 45, custom: oldCustom };
const normalizedOldCustom = { ...oldCustom, colorScheme: 1, fogQuality: 1, cloudQuality: 1, shadowDistance: 1, waterStyle: 2, waterQuality: 2, renderDistance: 180 };
const normalized = core.normalizeConfig(oldV2, false);
assert.deepEqual(normalized, { v: 4, profile: 'manual', preset: 'custom', fps: 45, custom: normalizedOldCustom });
const migratedV2 = core.migrate(k => k === 'rakit_gfx2' ? JSON.stringify(oldV2) : null, true);
assert.equal(migratedV2.source, 'v2');
assert.equal(migratedV2.cfg.profile, 'manual');
assert.deepEqual(migratedV2.cfg.custom, normalizedOldCustom);
assert.equal(core.defaultConfig(true).profile, 'auto');
assert.equal(core.defaultConfig(true).fps, 60, 'perangkat sentuh memakai batas awal 60 FPS');
assert.equal(core.defaultConfig(false).fps, 0, 'desktop tetap bebas FPS secara default');
assert.equal(core.recommendPreset({ deviceMemory: 64, hardwareConcurrency: 16, maxTextureSize: 32768, maxRenderbufferSize: 32768 }, true).preset, 'medium', 'Auto perangkat sentuh tidak memilih preset di atas Medium');
assert.equal(core.defaultConfig(false).profile, 'auto');

console.log('device-profiles: PASS');
