'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const vendor = fs.readFileSync(path.join(root, 'game/raft/assets/vendor/babylon.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
function canvas(){return {width:64,height:64,clientWidth:64,clientHeight:64,style:{},addEventListener(){},removeEventListener(){},setAttribute(){},getContext(){return null;}};}
const context={console,navigator:{userAgent:'Raft Babylon 9.40 native renderer API audit'},document:{createElement:canvas,addEventListener(){},removeEventListener(){},documentElement:{style:{}}},URL,Blob,performance,setTimeout,clearTimeout,requestAnimationFrame(){return 1;},cancelAnimationFrame(){},addEventListener(){},removeEventListener(){},innerWidth:64,innerHeight:64,devicePixelRatio:1};
context.window=context;context.self=context;vm.createContext(context);
vm.runInContext(vendor,context,{filename:'babylon.js',timeout:30000});
const B=context.BABYLON;
assert.equal(B.Engine.Version,'9.40.0');
B.Engine=class extends B.NullEngine{constructor(c){super({renderWidth:64,renderHeight:64,textureSize:64});this.canvas=c;}getRenderingCanvas(){return this.canvas;}};
vm.runInContext(runtime,context,{filename:'babylon-native-runtime.js',timeout:30000});
const renderer=context.RAFT_BABYLON_NATIVE.createRenderer({BABYLON:B,canvas:canvas(),coarse:true,pixelRatio:1});
const N=context.RAFT_BABYLON_NATIVE.getApi();

// Babylon light color API: lights use diffuse Color3, never Three.js `color`.
const hemi=new N.HemisphereLight(0xcfe6ff,0x1d4a66,.75);
assert.ok(hemi.diffuse instanceof B.Color3,'HemisphereLight exposes diffuse Color3');
assert.equal(hemi.color,undefined,'HemisphereLight does not expose Three.js color');
const hemiTarget=new N.Color(.12,.34,.56);
hemi.diffuse.copyFrom(hemiTarget);
assert.deepEqual([hemi.diffuse.r,hemi.diffuse.g,hemi.diffuse.b],[.12,.34,.56]);

const sun=new N.DirectionalLight(0xfff0d0,1.6);
assert.ok(sun.diffuse instanceof B.Color3,'DirectionalLight exposes diffuse Color3');
assert.equal(sun.color,undefined,'DirectionalLight does not expose Three.js color');
sun.diffuse.copyFromFloats(1,.57,.3);
assert.ok(Math.abs(sun.diffuse.r-1)<1e-8&&Math.abs(sun.diffuse.g-.57)<1e-8&&Math.abs(sun.diffuse.b-.3)<1e-8,'directional sunlight color must update through native diffuse Color3');
assert.ok(raft.includes('hemi.diffuse.copyFrom(U.hz.value)'),'frame loop must sync hemispheric diffuse color');
assert.ok(raft.includes('sun.diffuse.copyFromFloats(1,.92-.35*dsk,.8-.5*dsk)'),'frame loop must sync directional diffuse color');
assert.doesNotMatch(raft,/\b(?:sun|moon|hemi)\.color\b/,'active gameplay code must not use Three.js color property on Babylon lights');

// Material color aliases are intentionally supported by the compatibility layer.
const pbr=new N.MeshStandardMaterial({color:0xffffff,roughness:.8});
assert.ok(pbr.color instanceof B.Color3,'PBR material exposes its explicit compatibility color alias');
pbr.color.setRGB(.2,.3,.4);
assert.ok(Math.abs(pbr.albedoColor.r-.2)<1e-8&&Math.abs(pbr.albedoColor.g-.3)<1e-8&&Math.abs(pbr.albedoColor.b-.4)<1e-8,'PBR color alias must update native albedoColor');
const basic=new N.MeshBasicMaterial({color:0xffffff});
basic.color.setRGB(.4,.5,.6);
assert.ok(Math.abs(basic.diffuseColor.r-.4)<1e-8&&Math.abs(basic.diffuseColor.g-.5)<1e-8&&Math.abs(basic.diffuseColor.b-.6)<1e-8,'basic material color alias must update native diffuseColor');
pbr.color.copyFrom(N.Color(0xff3030));
assert.ok(Math.abs(pbr.albedoColor.r-1)<1e-8&&Math.abs(pbr.albedoColor.g-48/255)<1e-8&&Math.abs(pbr.albedoColor.b-48/255)<1e-8,'hex material color must be converted before copying into native Color3');
assert.ok(raft.includes('gm.color.copyFrom(N.Color('),'build placement ghost must convert hex into native Color3');
assert.doesNotMatch(raft,/(?:S\.fog\.color|gm\.color)\.set\(0x/i,'active runtime must not pass a single hex integer to Babylon Color3.set(r,g,b)');

// Fog is a native Color3-backed scene adapter, not BABYLON.Scene.fog.color.
const fog=renderer.scene.fog;
assert.ok(fog.color instanceof B.Color3,'fog adapter exposes Babylon Color3');
fog.color.copyFrom(N.Color(0x0a2a5e)).multiplyScalar(.5);
assert.ok(fog.color.r>=0&&fog.color.r<=1&&fog.color.g>=0&&fog.color.g<=1&&fog.color.b>=0&&fog.color.b<=1,'hex fog conversion must produce normalized Babylon RGB values');
assert.ok(raft.includes('S.fog.color.copyFrom(N.Color(0x0a2a5e))'),'underwater fog must convert hex explicitly before writing native Color3');
renderer.scene.fog={color:new N.Color(.2,.3,.4),density:.025};
assert.ok(Math.abs(renderer.scene.fog.color.r-.2)<1e-8&&Math.abs(renderer.scene.fog.density-.025)<1e-8,'fog setter must copy native color and density');

// Camera API and local transform parenting used by the first-person held arm.
const camera=renderer.camera;
assert.equal(typeof camera.rotation.set,'function');
assert.equal(typeof camera.getWorldDirection,'function');
assert.equal(typeof camera.updateMatrixWorld,'function');
assert.equal(typeof camera.lookAt,'function');
camera.position.set(2,3,4);
camera.rotation.set(.1,.2,0);
camera.updateMatrixWorld(true);
const forward=camera.getWorldDirection(new N.Vector3());
assert.ok(Number.isFinite(forward.x)&&Number.isFinite(forward.y)&&Number.isFinite(forward.z),'camera world direction must be finite');
const arm=new N.Group();
arm.position.set(.1,-.2,-.4);
arm.parent=camera;
camera.computeWorldMatrix(true);arm.computeWorldMatrix(true);
assert.equal(arm.parent,camera,'held arm transform must be parented to camera using Babylon native hierarchy');
assert.ok(arm.getAbsolutePosition().asArray().every(Number.isFinite),'camera-parented arm must have a finite world transform');

assert.match(html,/raft\.js\?v=f1156-world-space-hook-rope-ocean-glint-honey-deck/,'release must invalidate cached gameplay script');
renderer.dispose();
console.log('babylon-hemi-light-sync: Babylon 9.40 NullEngine light, material, fog, camera and transform API audit PASS');
