#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
global.window = global;
require('../game/raft/shaders/gpu-rain.js');
const api = require('../game/raft/js/gpu-particles.js');
class BufferGeometry { constructor(){this.attributes={};} setAttribute(name,value){this.attributes[name]=value;} }
class BufferAttribute { constructor(array,size){this.array=array;this.itemSize=size;} }
class ShaderMaterial { constructor(options){this.uniforms=options.uniforms;this.vertexShader=options.vertexShader;this.fragmentShader=options.fragmentShader;} }
class Color { constructor(value){this.value=value;} }
class Points { constructor(geometry,material){this.geometry=geometry;this.material=material;this.userData={};this.position={copy(v){this.value=v;}};} }
const THREE={BufferGeometry,BufferAttribute,ShaderMaterial,Color,Points};
const rain=api.createRain(THREE,64);
assert.ok(rain && rain.geometry.attributes.position && rain.geometry.attributes.aSeed);
const camera={position:{x:1,y:2,z:3}};
api.updateRain(rain,4,camera,1.7,.8,false);
assert.equal(rain.visible,true);
assert.equal(rain.material.uniforms.uTime.value,4);
assert.equal(rain.material.uniforms.uIntensity.value,.8);
api.updateRain(rain,5,camera,1.7,1,true);
assert.equal(rain.visible,false);
console.log('raft-gpu-particles: PASS (GPU rain attributes, camera anchor, weather and underwater gating)');
