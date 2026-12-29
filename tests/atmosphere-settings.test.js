'use strict';
const assert = require('node:assert/strict');
const Core = require('../game/raft/js/graphics-core.js');
const GRADE_NAMES = ['realistic','tropical','sunset','storm'];

assert.deepEqual(Core.COLOR_SCHEMES, GRADE_NAMES, 'four scene color schemes are exposed in a stable UI order');
assert.equal(Core.shadowDistanceWorld(0, false), 36);
assert.equal(Core.shadowDistanceWorld(1, false), 64);
assert.equal(Core.shadowDistanceWorld(2, false), 120);
assert.equal(Core.shadowDistanceWorld(0, true), 36);
assert.equal(Core.shadowDistanceWorld(1, true), 42, 'coarse devices cap shadow distance to 42 world units');
assert.equal(Core.shadowDistanceWorld(2, true), 42, 'coarse devices never exceed the shadow distance cap');

const mobile = Core.effectiveAtmosphereSettings({colorScheme:2,fogQuality:2,cloudQuality:2,colorGrade:2,shadowQuality:4,shadowDistance:2}, true);
assert.deepEqual(mobile, {colorScheme:'sunset',fog:1,clouds:1,grading:1,shadows:1,shadowDistance:42});
const desktop = Core.effectiveAtmosphereSettings({colorScheme:3,fogQuality:2,cloudQuality:2,colorGrade:2,shadowQuality:4,shadowDistance:2}, false);
assert.deepEqual(desktop, {colorScheme:'storm',fog:2,clouds:2,grading:2,shadows:2,shadowDistance:120});

const oldV3 = {v:3,profile:'manual',preset:'custom',fps:45,custom:{resolution:1.5,adaptiveResolution:1,shadowQuality:3,exposure:1.1,colorGrade:2,reflection:1,bloom:1,motionBlur:0,lensFlare:1,surfaceRelief:1,waterStyle:2,waterQuality:2,renderDistance:180}};
const migrated = Core.normalizeConfig(oldV3,false);
assert.equal(migrated.v,4);
assert.equal(migrated.custom.colorScheme,2, 'legacy grade 2 migrates to the closest high-intensity warm scheme');
assert.equal(migrated.custom.fogQuality,1);
assert.equal(migrated.custom.cloudQuality,1);
assert.equal(migrated.custom.shadowDistance,1);
assert.equal(migrated.custom.exposure,1.1, 'legacy exposure survives schema migration');
assert.equal(migrated.custom.waterStyle,2, 'legacy water style survives schema migration');
assert.equal(migrated.profile,'manual');

const newConfig = Core.defaultConfig(true);
assert.equal(newConfig.v,4);
assert.ok(Core.SCHEMA.some(setting=>setting.key==='colorScheme'));
assert.ok(Core.SCHEMA.some(setting=>setting.key==='fogQuality'));
assert.ok(Core.SCHEMA.some(setting=>setting.key==='cloudQuality'));
assert.ok(Core.SCHEMA.some(setting=>setting.key==='shadowDistance'));
assert.equal(Core.clampSetting('colorScheme',9),1);
assert.equal(Core.clampSetting('fogQuality',-1),1);
assert.equal(Core.clampSetting('cloudQuality',Infinity),1);
assert.equal(Core.clampSetting('shadowDistance',2),2);

const stored = new Map([['rakit_gfx2',JSON.stringify(oldV3)]]);
const result = Core.migrate(key=>stored.get(key)||null,true);
assert.equal(result.source,'v3');
assert.equal(result.cfg.v,4);
assert.equal(result.cfg.custom.colorScheme,2);

const v4 = Core.defaultConfig(false);
const v4Read = Core.migrate(key=>key==='rakit_gfx2'?JSON.stringify(v4):null,false);
assert.equal(v4Read.source,'v4');
assert.deepEqual(v4Read.cfg,v4);

console.log('atmosphere-settings: v4 schema migration, color schemes and mobile atmosphere caps PASS');
