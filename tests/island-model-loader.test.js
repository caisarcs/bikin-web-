'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');
const root = path.join(__dirname, '..');
const assetDir = path.join(root, 'game/raft/assets/islands');
const maps = require('../game/raft/js/island-model-heightmaps.js');
const world = require('../game/raft/js/island-world-core.js');
require('../game/raft/js/island-model-loader.js');

class Group {
  constructor() {
    this.children = []; this.userData = {}; this.position = { x:0, y:0, z:0, fromArray(v){[this.x,this.y,this.z]=v;} };
    this.quaternion = { fromArray(v){this.value=v;} };
    this.scale = { x:1, y:1, z:1, fromArray(v){[this.x,this.y,this.z]=v;}, setScalar(v){this.x=this.y=this.z=v;} };
  }
  add(child) { this.children.push(child); }
  traverse(fn) { fn(this); for (const child of this.children) child.traverse ? child.traverse(fn) : fn(child); }
}
class BufferGeometry {
  constructor(){this.attributes={};}
  setAttribute(k,v){this.attributes[k]=v;}
  setIndex(v){this.index=v;}
  computeVertexNormals(){this.normalsComputed=true;}
  computeBoundingBox(){this.boundingBoxComputed=true;}
  computeBoundingSphere(){this.boundingSphereComputed=true;}
}
class MeshStandardMaterial { constructor(options){Object.assign(this,options);this.options=options;} }
class Color {
  constructor(...args){this.value=args.length===1?args[0]:args;}
  multiply(other){this.multipliedBy=other.value;return this;}
}
class Mesh {
  constructor(geometry,material){this.geometry=geometry;this.material=material;this.children=[];this.userData={};this.isMesh=true;}
  traverse(fn){fn(this);for(const child of this.children)child.traverse?.(fn);}
}
class TextureLoader { load(_url,onLoad){queueMicrotask(()=>onLoad({isTexture:true}));} }
const T={Group,BufferGeometry,BufferAttribute:class{constructor(array,itemSize){this.array=array;this.itemSize=itemSize;this.count=array.length/itemSize;}},MeshStandardMaterial,Color,Mesh,TextureLoader,
  sRGBEncoding:3001,LinearMipmapLinearFilter:1008,LinearFilter:1006,RepeatWrapping:1000,ClampToEdgeWrapping:1001,DoubleSide:2,FrontSide:0};

(async()=>{
  const server=http.createServer((req,res)=>{
    const name=decodeURIComponent(req.url.split('/').pop());
    if(!['tropical-island-with-palm-trees.glb','crescent-shaped-island.glb'].includes(name)){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':'model/gltf-binary','Cache-Control':'public,max-age=3600'});
    fs.createReadStream(path.join(assetDir,name)).pipe(res);
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  try {
    const base=`http://127.0.0.1:${server.address().port}/assets/`;
    for(const spec of maps){
      const specIndex=maps.indexOf(spec);
      const scale=world.radii()[specIndex]/spec.maxRadius;
      const lake=specIndex===0?world.lakeInfo(0):null;
      const group=await globalThis.RAFT_GLTF_ISLAND_LOADER.load(base+spec.source,spec.id,T,{modelScale:scale,seaLevel:spec.seaLevel,lake:lake?{modelScale:scale,seaLevel:spec.seaLevel,surfaceY:lake.surfaceY,floorDepth:.6}:undefined});
      assert.equal(group.children.length,2,`${spec.id} memuat Terrain dan Side; Water serta Plants gabungan non-interaktif dilewati`);
      assert.deepEqual(group.children.map(child=>child.name),['Terrain','Side']);
      const meshes=[];group.traverse(object=>{if(object.isMesh)meshes.push(object)});
      assert.equal(meshes.length,2,`${spec.id} hanya memiliki terrain dan cliff aktif`);
      assert.ok(meshes.every(mesh=>mesh.geometry.normalsComputed&&mesh.geometry.boundingSphereComputed),`${spec.id} geometry siap render`);
      assert.ok(meshes.every(mesh=>mesh.material instanceof MeshStandardMaterial),`${spec.id} material PBR terpasang`);
      if(spec.id==='radio-rocky'){
        const terrain=meshes.find(mesh=>mesh.name==='Terrain');
        assert.ok(terrain.geometry.userData.raftLakeCut.deformedVertices>0, 'permukaan pusat terrain diturunkan untuk membentuk basin danau');
        assert.ok(terrain.geometry.userData.raftLakeCut.outerRadius>terrain.geometry.userData.raftLakeCut.innerRadius, 'basin memiliki transisi tepi yang halus');
        assert.ok(Math.abs(terrain.geometry.userData.raftLakeCut.floorY-(spec.seaLevel+.4/scale))<1e-8, 'dasar danau berada di bawah air pada skala dunia yang tepat');
        assert.ok(terrain.geometry.index.array.length>0, 'mesh terrain tetap utuh tanpa segitiga bolong');
        assert.ok(terrain.geometry.attributes.position.needsUpdate, 'posisi vertex yang diturunkan ditandai untuk GPU');
      }
    }
    console.log('island-model-loader: PASS (GLB parser/PBR; central lake basin; static merged plants and built-in water skipped)');
  } finally { server.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
