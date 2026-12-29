'use strict';
const assert = require('node:assert/strict');
const water = require('../game/raft/js/babylon-water-renderer.js');
const made = { meshes: [], materials: [], mirrors: [] };
class Vec3 { constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});} }
class Mesh { constructor(name,scene){this.name=name;this.scene=scene;this.position=new Vec3();this.disposed=false;made.meshes.push(this);} dispose(){this.disposed=true;} }
class ShaderMaterial { constructor(name,scene,shader,opts){this.name=name;this.shader=shader;this.opts=opts;this.values={};this.disposed=false;made.materials.push(this);} setFloat(k,v){this.values[k]=v;} setVector3(k,v){this.values[k]=v;} setTexture(k,v){this.values[k]=v;} dispose(){this.disposed=true;} }
class MirrorTexture { constructor(name,size,scene){this.name=name;this.size=size;this.renderList=[];this.disposed=false;made.mirrors.push(this);} dispose(){this.disposed=true;} }
const B={MeshBuilder:{CreateGround(name,opts,scene){const m=new Mesh(name,scene);m.opts=opts;return m;}},ShaderMaterial,MirrorTexture,Vector3:Vec3,Plane:{FromPositionAndNormal:(p,n)=>({p,n})},Mesh:{DOUBLESIDE:2}};
const scene={meshes:[{name:'raft-deck',isEnabled:()=>true,isVisible:true},{name:'water-old',isEnabled:()=>true,isVisible:true},{name:'hud',isEnabled:()=>true,isVisible:true}]};
const camera={globalPosition:new Vec3(0,5,-8)};
const renderer=water.create(B,scene,{coarse:true,baseY:-.22,reflectionMeshes:()=>scene.meshes.filter(m=>m.name==='raft-deck')});
assert.ok(renderer.mesh && renderer.material,'factory creates active mesh/material');
assert.equal(renderer.stats().quality,2);
renderer.setStyle(2); renderer.setWeather({rain:.4,wind:.7,cloudCover:.6,night:0.2});
renderer.update({time:12,camera,sunDirection:new Vec3(.2,.8,.3)});
assert.equal(renderer.material.values.uStyle,2);
assert.equal(renderer.material.values.uRain,.4);
assert.equal(renderer.material.values.uWind,.7);
renderer.setReflectionQuality(0);
assert.equal(renderer.stats().reflectionMode,'off');
assert.equal(made.mirrors.length,0,'reflection off must not allocate target');
renderer.setReflectionQuality(1);
assert.equal(renderer.stats().reflectionMode,'analytic');
renderer.setReflectionQuality(2);
assert.equal(renderer.stats().reflectionMode,'planar');
assert.ok(renderer.stats().targetWidth<=128,'mobile reflection target stays small');
assert.ok(made.mirrors[0].renderList.every(m=>m.name!=='raft-ocean-surface'&&m.name!=='hud'));
renderer.setQuality(3);
assert.equal(renderer.stats().targetWidth,96,'mobile caps reflection target and quality to its device budget');
renderer.setQuality(0);
assert.equal(renderer.stats().foamEnabled,false);
assert.equal(renderer.stats().reflectionMode,'off','zero water quality disposes reflection resources');
renderer.dispose();
assert.ok(renderer.mesh.disposed && renderer.material.disposed && made.mirrors.every(m=>m.disposed));
const noMirrorB={...B,MirrorTexture:undefined};
const fallback=water.create(noMirrorB,{meshes:[]},{coarse:true,reflectionQuality:2});
fallback.setReflectionQuality(2);
assert.equal(fallback.stats().reflectionMode,'analytic','missing render-target support falls back to analytic reflection');
fallback.dispose();
const desktopScene={meshes:[{name:'deck',isEnabled:()=>true,isVisible:true}],customRenderTargets:[],activeCamera:camera};
const desktop=water.create(B,desktopScene,{coarse:false,quality:3,reflectionQuality:2});
assert.equal(desktop.stats().targetWidth,256);
desktop.setQuality(2);
assert.equal(desktop.stats().targetWidth,128,'desktop reflection target is resized when quality changes');
desktop.dispose();
console.log('babylon-water-renderer: quality, weather, analytic/planar reflection budgets, explicit render list and disposal PASS');
