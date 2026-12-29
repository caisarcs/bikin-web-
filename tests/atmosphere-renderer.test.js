'use strict';
const assert = require('node:assert/strict');
const B = require('../game/raft/assets/vendor/babylon.js');
const Core = require('../game/raft/js/atmosphere-core.js');
const Atmosphere = require('../game/raft/js/atmosphere-renderer.js');

const engine = new B.NullEngine({renderWidth:64,renderHeight:64,textureSize:64});
const scene = new B.Scene(engine);
scene.fog = { color: new B.Color3(.4,.5,.6), density: .01 };
const skyMaterial = { uniforms: { hz: { value: new B.Color3() }, zn: { value: new B.Color3() } } };
const hemi = new B.HemisphericLight('test-hemi', new B.Vector3(0,1,0), scene);
const sun = new B.DirectionalLight('test-sun', new B.Vector3(0,-1,0), scene);
const cloudCalls = [];
const renderEffects = { setCloudQuality(level) { cloudCalls.push(level); }, stats() { return { cloudSteps: cloudCalls.at(-1) === 2 ? 6 : cloudCalls.at(-1) === 1 ? 3 : 0 }; } };
let createdShells = 0;
const atmosphere = Atmosphere.create(B, scene, { skyMaterial, hemi, sun, renderEffects, coarse:false, createCloudShell(){ createdShells++; } });

const noon = Core.resolveEnvironment({timeOfDay:.5,weather:{cv:.1,rn:0,fg:0},biome:'reef',sunDirection:{x:0,y:1,z:0},colorScheme:'tropical'});
atmosphere.setEnvironment(noon);
atmosphere.update({time:12,cameraPosition:new B.Vector3(1,2,3)});
assert.ok(Math.abs(scene.fog.density - noon.fogDensity) < 1e-8, 'normal fog quality uses normalized atmospheric density');
assert.ok(Math.abs(scene.fog.color.r - noon.fogColor[0]) < 1e-8, 'fog color matches atmosphere palette');
assert.ok(Math.abs(skyMaterial.uniforms.hz.value.r - noon.horizon[0]) < 1e-8, 'horizon uniform follows resolved palette');
assert.ok(Math.abs(skyMaterial.uniforms.zn.value.b - noon.skyTop[2]) < 1e-8, 'zenith uniform follows resolved palette');
assert.ok(hemi.intensity > .1, 'hemisphere fill is synchronized');
assert.ok(scene.imageProcessingConfiguration.colorCurvesEnabled, 'scene-level color curves are enabled for grading');
assert.ok(scene.imageProcessingConfiguration.colorCurves instanceof B.ColorCurves, 'uses Babylon scene color curves, not DOM filters');

atmosphere.setColorScheme('sunset');
atmosphere.setEnvironment(Core.resolveEnvironment({timeOfDay:.75,weather:'Cerah',biome:'tropical',colorScheme:'sunset'}));
atmosphere.update({time:45});
assert.equal(atmosphere.stats().colorScheme, 'sunset');
assert.ok(scene.imageProcessingConfiguration.colorCurves.globalSaturation > 0, 'sunset scheme changes the active image processing curves');

atmosphere.setQuality({fog:0,clouds:0,grading:0,shadows:1});
atmosphere.update({time:46});
assert.equal(atmosphere.stats().quality.fog, 0);
assert.equal(atmosphere.stats().quality.clouds, 0);
assert.equal(atmosphere.stats().quality.grading, 0);
assert.equal(cloudCalls.at(-1), 0, 'quality zero disables existing cloud shell');
assert.ok(scene.fog.density <= .003, 'minimal fog does not obscure nearby gameplay');
assert.equal(createdShells, 0, 'adapter must reuse existing cloud controller and never create another shell');
assert.equal(atmosphere.stats().cloudShellsCreated, 0);

atmosphere.setQuality({fog:2,clouds:2,grading:2,shadows:2});
assert.deepEqual(atmosphere.stats().quality, {fog:2,clouds:2,grading:2,shadows:2});
atmosphere.dispose();
assert.equal(scene.isDisposed, false, 'adapter disposal must not dispose the shared scene');
assert.equal(skyMaterial.disposed, undefined, 'adapter disposal must not dispose shared sky material');

const fallbackScene = { fog: { color: new B.Color3(.2,.3,.4), density:.01 } };
const fallback = Atmosphere.create(B, fallbackScene, { coarse:true });
fallback.setEnvironment(Core.resolveEnvironment({timeOfDay:.2,weather:'Badai'}));
fallback.setQuality({fog:2,clouds:2,grading:2,shadows:2});
fallback.update({time:1});
assert.equal(fallback.stats().quality.fog, 1, 'coarse fog quality is capped');
assert.equal(fallback.stats().quality.clouds, 1, 'coarse cloud quality is capped');
assert.equal(fallback.stats().quality.grading, 1, 'coarse grading complexity is capped');
assert.ok(Number.isFinite(fallbackScene.fog.density), 'missing image processing support must leave a valid fog fallback');
fallback.dispose();

scene.dispose();
engine.dispose();
console.log('atmosphere-renderer: Babylon NullEngine fog/sky/grading/quality/fallback/disposal PASS');
