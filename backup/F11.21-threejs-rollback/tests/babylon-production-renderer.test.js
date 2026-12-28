'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

class Vector3 {
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  copyFromFloats(x,y,z){return this.set(x,y,z);}
}
class Quaternion {
  constructor(x=0,y=0,z=0,w=1){Object.assign(this,{x,y,z,w});}
  copyFromFloats(x,y,z,w){Object.assign(this,{x,y,z,w});return this;}
}
class Color3 { constructor(r=0,g=0,b=0){Object.assign(this,{r,g,b});} static FromHexString(v){const n=parseInt(v.replace('#',''),16);return new Color3(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255);} }
class Color4 { constructor(r=0,g=0,b=0,a=1){Object.assign(this,{r,g,b,a});} }
class Engine {
  constructor(canvas, antialias, options){this.canvas=canvas;this.antialias=antialias;this.options=options;this.disposed=false;this.resizeCount=0;this._gl={getParameter:()=>4096,MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2};}
  setHardwareScalingLevel(v){this.scaling=v;}
  resize(){this.resizeCount++;}
  dispose(){this.disposed=true;}
  getRenderingCanvas(){return this.canvas;}
}
class Scene {
  constructor(engine){this.engine=engine;this.meshes=[];this.transformNodes=[];this.lights=[];this.renderCount=0;this.useRightHandedSystem=false;this.clearColor=null;this.imageProcessingConfiguration={};}
  render(){this.renderCount++;}
  dispose(){this.disposed=true;}
}
class Node {
  constructor(name,scene){this.name=name;this.scene=scene;this.position=new Vector3();this.scaling=new Vector3(1,1,1);this.rotationQuaternion=new Quaternion();this.isVisible=true;this.parent=null;this.disposed=false;if(scene)scene.transformNodes.push(this);}
  dispose(){this.disposed=true;}
  isDisposed(){return this.disposed;}
}
class Mesh extends Node {
  constructor(name,scene){super(name,scene);this.vertices={};this.indices=[];this.isPickable=false;if(scene)scene.meshes.push(this);}
  setVerticesData(k,a,u,s){this.vertices[k]=Array.from(a);this.updatable=u;this.stride=s;}
  updateVerticesData(k,a){this.vertices[k]=Array.from(a);}
  setIndices(a){this.indices=Array.from(a);}
  refreshBoundingInfo(){}
  thinInstanceSetBuffer(name,buffer,stride,staticBuffer){this.thin={name,buffer,stride,staticBuffer};}
  thinInstanceBufferUpdated(){this.thinUpdated=true;}
  computeWorldMatrix(){}
}
class FreeCamera extends Node {
  constructor(name,pos,scene){super(name,scene);this.position=pos;this.rotation=new Vector3();this.fov=0;this.minZ=.1;this.maxZ=1000;this.target=null;this.scene.activeCamera=this;}
  setTarget(target){this.target=target;}
}
class UniversalCamera extends FreeCamera {}
class BaseMaterial { constructor(name,scene){this.name=name;this.scene=scene;this.disposed=false;} dispose(){this.disposed=true;} }
class PBRMaterial extends BaseMaterial { constructor(...args){super(...args);this.usePhysicalLightFalloff=true;} }
class StandardMaterial extends BaseMaterial {}
class ShaderMaterial extends BaseMaterial { constructor(...args){super(args[0],args[1]);this.args=args;this.uniforms={};} setFloat(k,v){this.uniforms[k]=v;} setVector3(k,v){this.uniforms[k]=v;} setColor3(k,v){this.uniforms[k]=v;} setTexture(k,v){this.uniforms[k]=v;} }
class DynamicTexture extends BaseMaterial {constructor(name,image,scene){super(name,scene);this.image=image;this.wrapU=0;this.wrapV=0;this.drawCount=0;this.updateCount=0;this.context={drawImage:()=>{this.drawCount++;},clearRect(){}};} getContext(){return this.context;} update(){this.updated=true;this.updateCount++;} }
class HemisphericLight {constructor(name,direction,scene){this.name=name;this.direction=direction;this.scene=scene;scene.lights.push(this);this.enabled=true;this.disposed=false;} setEnabled(value){this.enabled=value;} dispose(){this.disposed=true;} }
class DirectionalLight extends HemisphericLight { }
class PointLight extends HemisphericLight { constructor(name,position,scene){super(name,new Vector3(0,1,0),scene);this.position=position;} }
const shadowGenerators=[];
class ShadowGenerator {constructor(size,light){this.size=size;this.light=light;this.casters=[];this.map={refreshRate:0};shadowGenerators.push(this);} addShadowCaster(m){this.casters.push(m);} getShadowMap(){return this.map;} dispose(){this.disposed=true;} }
const reflectionProbes=[];
class ReflectionProbe {constructor(name,size,scene){this.name=name;this.size=size;this.scene=scene;this.position=new Vector3();this.renderList=[];this.refreshRate=0;this.cubeTexture={name:'reflection'};reflectionProbes.push(this);} dispose(){this.disposed=true;} }
Engine.ALWAYS=519; Engine.ALPHA_ADD=1;
let normalComputePasses=0;
const B = {
  Engine, Scene, TransformNode:Node, Mesh, FreeCamera, UniversalCamera, PBRMaterial, StandardMaterial, ShaderMaterial, DynamicTexture,
  HemisphericLight, DirectionalLight, PointLight, ShadowGenerator, ReflectionProbe,
  Vector3, Quaternion, Color3, Color4,
  VertexBuffer:{PositionKind:'position',NormalKind:'normal',UVKind:'uv',ColorKind:'color'},
  Material:{MATERIAL_ALPHABLEND:2},
  Texture:{WRAP_ADDRESSMODE:1,CLAMP_ADDRESSMODE:0,TRILINEAR_SAMPLINGMODE:3},
  Scene,
  Matrix:{Compose:()=>({copyToArray(){}})},
  MeshBuilder:{CreatePlane:(name,opts,scene)=>new Mesh(name,scene),CreateSphere:(name,opts,scene)=>new Mesh(name,scene),CreateLineSystem:(name,opts,scene)=>new Mesh(name,scene)},
  VertexData:{ComputeNormals:(p,i,n)=>{normalComputePasses++;for(let x=0;x<p.length;x++)n[x]=0;if(p.length)n[0]=p[0];}}
};
B.Scene.FOGMODE_EXP2 = 2;
B.Scene.FOGMODE_NONE = 0;
B.RenderTargetTexture={REFRESHRATE_RENDER_ONCE:0,REFRESHRATE_RENDER_ONEVERYFRAME:1};

function makeSourceMesh(){
  const geometry={attributes:{position:{array:new Float32Array([0,0,0,1,0,0,0,1,0]),itemSize:3,version:0},normal:{array:new Float32Array([0,0,1,0,0,1,0,0,1]),itemSize:3,version:0},uv:{array:new Float32Array([0,0,1,0,0,1]),itemSize:2,version:0}},index:{array:new Uint16Array([0,1,2])}};
  const material={isMeshStandardMaterial:true,color:{r:.5,g:.4,b:.3},roughness:.8,metalness:.1,opacity:1,transparent:false,side:0,userData:{},map:{image:{width:16,height:16},repeat:{x:1,y:1},offset:{x:0,y:0},wrapS:1000,wrapT:1001,hasAlpha:false},transparent:true,depthTest:false,blending:2};
  const mesh={name:'source-mesh',isMesh:true,geometry,material,position:new Vector3(),quaternion:new Quaternion(),scale:new Vector3(1,1,1),visible:true,castShadow:true,receiveShadow:true,userData:{},children:[],matrixWorld:{decompose(p,q,s){p.set(2,3,4);q.copyFromFloats(0,0,0,1);s.set(1,1,1);}}};
  const scene={children:[mesh],fog:null, traverse(fn){fn(this);for(const x of this.children)fn(x);},updateMatrixWorld(){}};
  const camera={position:new Vector3(0,2,4),fov:72,near:.1,far:700,aspect:1,updateMatrixWorld(){},getWorldPosition(out){return out.set(0,2,4);},getWorldDirection(out){return out.set(0,0,-1);}};
  return {scene,camera,mesh};
}

const bridgePath=path.join(__dirname,'../game/raft/js/babylon-renderer-bridge.js');
const THREE={Vector3,Quaternion,DoubleSide:2,BackSide:1,RepeatWrapping:1000,ClampWrapping:1001,AdditiveBlending:2,sRGBEncoding:3001};
const ctx={window:{BABYLON:B,THREE},BABYLON:B,THREE,console,Float32Array,Uint16Array,Uint32Array,Math,Number,Map,Set,WeakMap,Array,Object,Error};
vm.createContext(ctx);
assert.equal(fs.existsSync(bridgePath),true,'production Babylon renderer bridge must be present');
vm.runInContext(fs.readFileSync(bridgePath,'utf8'),ctx,{filename:bridgePath});
assert.ok(ctx.window.RAFT_BABYLON_RENDERER,'bridge must export production renderer API');
const {scene,camera}=makeSourceMesh();
const canvas={id:'raftScene',style:{},setAttribute(){},addEventListener(){}};
const renderer=ctx.window.RAFT_BABYLON_RENDERER.createRenderer({BABYLON:B,THREE,canvas,coarse:false,pixelRatio:2});
assert.equal(renderer.isBabylonRenderer,true);
assert.ok(renderer.engine instanceof Engine,'Babylon Engine must own the game canvas');
assert.ok(renderer.scene instanceof Scene,'Babylon Scene must own the live scene');
assert.ok(renderer.scene.activeCamera instanceof UniversalCamera,'production renderer must prefer Babylon UniversalCamera for FPS-style controls');
assert.equal(renderer.scene.useRightHandedSystem,true,'Three scene coordinates must be preserved');
const sharedMesh=Object.assign({},scene.children[0],{name:'shared-geometry-mesh',position:new Vector3(5,0,0),children:[],matrixWorld:{decompose(p,q,s){p.set(5,0,0);q.copyFromFloats(0,0,0,1);s.set(1,1,1);}}});
scene.children.push(sharedMesh);
renderer.render(scene,camera);
assert.equal(renderer.scene.renderCount,1,'Babylon Scene.render must draw the production frame');
assert.ok(renderer.meshFor(scene.children[0]) instanceof Mesh,'legacy scene meshes must be translated into Babylon meshes');
assert.deepEqual(renderer.meshFor(scene.children[0]).vertices.position,[0,0,0,1,0,0,0,1,0]);
assert.deepEqual(renderer.meshFor(sharedMesh).vertices.position,[0,0,0,1,0,0,0,1,0],'each Babylon mesh must receive vertex buffers even when source geometry is shared');
assert.deepEqual([renderer.meshFor(scene.children[0]).position.x,renderer.meshFor(scene.children[0]).position.y,renderer.meshFor(scene.children[0]).position.z],[2,3,4]);
const nativeMesh=renderer.meshFor(scene.children[0]);
const sharedMaterialSource=scene.children[0].material;
const sharedMaterialNative=nativeMesh.material;
const sharedTextureNative=sharedMaterialNative.albedoTexture;
assert.ok(nativeMesh.material instanceof PBRMaterial,'legacy MeshStandardMaterial must map to native Babylon PBRMaterial');
assert.ok(sharedTextureNative instanceof DynamicTexture,'legacy canvas textures must be mirrored to Babylon dynamic textures');
assert.equal(sharedTextureNative.wrapU,1,'repeat wrapping on the U axis must be preserved independently');
assert.equal(sharedTextureNative.wrapV,0,'clamp wrapping on the V axis must be preserved independently');
assert.equal(sharedMaterialNative.depthFunction,Engine.ALWAYS,'legacy materials with depthTest=false must always pass Babylon depth testing');
assert.equal(sharedMaterialNative.alphaMode,Engine.ALPHA_ADD,'legacy additive material blending must map to Babylon additive alpha mode');
scene.children[0].geometry.attributes.position.array[0]=7;scene.children[0].geometry.attributes.position.version++;
renderer.render(scene,camera);
assert.equal(nativeMesh.vertices.position[0],7,'dynamic legacy geometry buffer changes must reach Babylon');
assert.equal(renderer.scene.renderCount,2);
scene.children[0].visible=false;renderer.render(scene,camera);assert.equal(nativeMesh.isVisible,false,'source visibility must be preserved');
scene.children.pop();renderer.render(scene,camera);assert.equal(nativeMesh.disposed,false,'a source mesh sharing its material must not dispose that material while another mesh still uses it');
assert.equal(sharedMaterialNative.disposed,false,'shared native material must remain alive while one source mesh still uses it');
assert.equal(sharedTextureNative.disposed,false,'shared texture must remain alive while one source mesh still uses its material');
const replacementTextureSource={image:{width:32,height:32},repeat:{x:1,y:1},offset:{x:0,y:0},hasAlpha:false};
sharedMaterialSource.map=replacementTextureSource;renderer.render(scene,camera);
const replacementTextureNative=sharedMaterialNative.albedoTexture;
assert.notEqual(replacementTextureNative,sharedTextureNative,'changing a legacy material map must replace its Babylon texture');
assert.equal(sharedTextureNative.disposed,true,'replaced Babylon textures must be released instead of leaked');
sharedMaterialSource.map=null;renderer.render(scene,camera);
assert.equal(sharedMaterialNative.albedoTexture,null,'removing a legacy texture map must clear the Babylon material texture');
assert.equal(replacementTextureNative.disposed,true,'removed Babylon textures must be released');
scene.children.length=0;renderer.render(scene,camera);assert.equal(nativeMesh.disposed,true,'removed source nodes must dispose native GPU meshes');
assert.equal(sharedMaterialNative.disposed,true,'native material must be disposed after its last source mesh is removed');
assert.equal(renderer.scene.renderCount,7);
renderer.setPixelRatio(1.25);
assert.equal(renderer.engine.scaling,.8);
renderer.setSize(900,600);
assert.equal(renderer.engine.resizeCount,1);
renderer.setClearColor(0x123456,1);
renderer.render(scene,camera);
assert.equal(renderer.scene.renderCount,8);
const casterSource=makeSourceMesh().mesh;
scene.children.push(casterSource);
const sun={name:'test-sun',isDirectionalLight:true,position:new Vector3(0,10,0),target:{position:new Vector3(0,0,0)},intensity:1,color:{r:1,g:1,b:1},visible:true,castShadow:true,shadow:{mapSize:{x:512},bias:-.0001,normalBias:.02}};
scene.children.push(sun);renderer.render(scene,camera);
assert.equal(renderer.getShadowStats().casters,1,'existing casters must register when the first shadow generator is created');
assert.equal(shadowGenerators.at(-1).map.refreshRate,4,'desktop shadows must refresh on a bounded interval instead of freezing after the initial one-shot update');
renderer.setShadowOptions({enabled:false});assert.equal(renderer.getShadowStats().enabled,false);
renderer.setShadowOptions({enabled:true,size:512,soft:true});
assert.equal(renderer.getShadowStats().casters,1,'casters must be restored after a shadow generator is recreated');
renderer.dispose();
assert.equal(renderer.engine.disposed,true);

const edgeCanvas={id:'raftEdgeCases',style:{},setAttribute(){},addEventListener(){}};
const edgeRenderer=ctx.window.RAFT_BABYLON_RENDERER.createRenderer({BABYLON:B,THREE,canvas:edgeCanvas,coarse:true,pixelRatio:1});
const parented=makeSourceMesh().mesh;
const hiddenParent={name:'hidden-parent',isGroup:true,visible:false,children:[parented]};
parented.parent=hiddenParent;
const edgeScene={children:[hiddenParent],fog:null,updateMatrixWorld(){},traverse(fn){fn(this);const walk=n=>{fn(n);(n.children||[]).forEach(walk)};this.children.forEach(walk)}};
edgeRenderer.render(edgeScene,camera);
const parentedNative=edgeRenderer.meshFor(parented);
assert.equal(parentedNative.isVisible,false,'a hidden legacy group must hide its Babylon descendants');
hiddenParent.visible=true;edgeRenderer.render(edgeScene,camera);
assert.equal(parentedNative.isVisible,true,'Babylon descendants must reappear when their legacy group becomes visible');
const opaqueSource=makeSourceMesh().mesh;opaqueSource.name='opaque-material-regression';opaqueSource.material={isMeshStandardMaterial:true,color:{r:.7,g:.6,b:.5},roughness:.9,metalness:0,opacity:1,transparent:false,side:0,userData:{}};
edgeScene.children=[opaqueSource];
edgeRenderer.render(edgeScene,camera);
assert.equal(edgeRenderer.meshFor(opaqueSource).material.alpha,1,'opaque materials must synchronize without evaluating an undefined alpha variable');
const transparentBasic=makeSourceMesh().mesh;transparentBasic.name='transparent-basic-material';transparentBasic.material={isMeshBasicMaterial:true,color:{r:1,g:1,b:1},opacity:.55,transparent:true,side:2,userData:{}};
edgeScene.children=[transparentBasic];
edgeRenderer.render(edgeScene,camera);
assert.equal(edgeRenderer.meshFor(transparentBasic).material.transparencyMode,B.Material.MATERIAL_ALPHABLEND,'StandardMaterial transparency must use the shared Babylon Material alpha-blend mode');
edgeScene.children.length=0;edgeRenderer.render(edgeScene,camera);
assert.equal(parentedNative.disposed,true,'removing a legacy parent must remove its native descendants');

const childPointLight={name:'torch-point-light',isPointLight:true,position:new Vector3(1,2,3),color:{r:1,g:.7,b:.4},intensity:.8,visible:true,children:[],matrixWorld:{decompose(p,q,s){p.set(7,8,9);q.copyFromFloats(0,0,0,1);s.set(1,1,1);}}};
const lightParent={name:'torch-group',isGroup:true,visible:false,children:[childPointLight]};
edgeScene.children=[lightParent];edgeRenderer.render(edgeScene,camera);
const nativePointLight=edgeRenderer.scene.lights.find(light=>light.name==='torch-point-light');
assert.ok(nativePointLight,'grouped legacy torch lights must create Babylon point lights');
assert.deepEqual([nativePointLight.position.x,nativePointLight.position.y,nativePointLight.position.z],[7,8,9],'grouped lights must use their world position rather than local position');
assert.equal(nativePointLight.enabled,false,'invisible parent groups must disable their child lights');
childPointLight.distance=7;childPointLight.decay=2;edgeRenderer.render(edgeScene,camera);
assert.equal(nativePointLight.range,7,'legacy point light distance must map to Babylon light range');
lightParent.visible=true;edgeRenderer.render(edgeScene,camera);
assert.equal(nativePointLight.enabled,true,'child lights must re-enable when their parent becomes visible');
const shadowSun={name:'shadow-sun',isDirectionalLight:true,position:new Vector3(0,10,0),target:{position:new Vector3(0,0,0)},intensity:1,color:{r:1,g:1,b:1},visible:true,castShadow:true,shadow:{mapSize:{x:512},bias:-.0001,normalBias:.02}};
const nonShadowMoon={name:'non-shadow-moon',isDirectionalLight:true,position:new Vector3(0,10,0),target:{position:new Vector3(0,0,0)},intensity:0,color:{r:.5,g:.6,b:.8},visible:true,castShadow:false};
edgeScene.children=[shadowSun,nonShadowMoon];edgeRenderer.render(edgeScene,camera);
const nativeSun=edgeRenderer.scene.lights.find(light=>light.name==='shadow-sun');
edgeRenderer.setShadowOptions({enabled:true,size:768,soft:true});
assert.equal(shadowGenerators.at(-1).light,nativeSun,'recreated shadow generator must stay attached to the shadow-casting sun, not a later non-shadow moon');
assert.equal(shadowGenerators.at(-1).map.refreshRate,6,'coarse/mobile shadows must refresh periodically without rendering every frame');
edgeScene.children.length=0;edgeRenderer.render(edgeScene,camera);
assert.equal(nativePointLight.disposed,true,'removing a source light must dispose its Babylon light');
assert.equal(edgeRenderer.getStats().lights,0,'removed source lights must leave no orphan Babylon lights');

const waterSource=makeSourceMesh().mesh;
waterSource.name='test-water';waterSource.position.set(50,1,50);
const reflectionNeighbor=makeSourceMesh().mesh;reflectionNeighbor.name='reflection-neighbor';
edgeScene.children=[waterSource,reflectionNeighbor];
edgeRenderer.setReflectionProbe({enabled:true,water:waterSource,strength:.6,size:64});
edgeRenderer.render(edgeScene,camera);
const nativeWater=edgeRenderer.meshFor(waterSource);
const probe=reflectionProbes.at(-1) || null;
assert.ok(nativeWater.material.reflectionTexture,'water material must receive the Babylon reflection target');
assert.deepEqual([edgeRenderer.getStats().meshes,edgeRenderer.getStats().lights],[2,0]);
assert.deepEqual([probe.position.x,probe.position.y,probe.position.z],[2,3.22,4],'reflection probe must follow the water world position, not its local position');
assert.equal(probe.renderList.includes(edgeRenderer.meshFor(waterSource)),false,'water must be excluded from its own reflection render list');
assert.equal(probe.renderList.includes(edgeRenderer.meshFor(reflectionNeighbor)),true,'visible world geometry must participate in water reflections');
assert.equal(probe.refreshRate,240,'coarse/mobile water reflections must use a periodic refresh interval instead of rendering only once');
const desktopReflectionCanvas={id:'raftDesktopReflection',style:{},setAttribute(){},addEventListener(){}};
const desktopReflectionRenderer=ctx.window.RAFT_BABYLON_RENDERER.createRenderer({BABYLON:B,THREE,canvas:desktopReflectionCanvas,coarse:false,pixelRatio:1});
const desktopWater=makeSourceMesh().mesh;
const desktopScene={children:[desktopWater],fog:null,updateMatrixWorld(){},traverse(fn){fn(this);fn(desktopWater);}};
desktopReflectionRenderer.setReflectionProbe({enabled:true,water:desktopWater,size:64});
desktopReflectionRenderer.render(desktopScene,camera);
assert.equal(reflectionProbes.at(-1).refreshRate,120,'desktop water reflections must use a lower-cost periodic refresh interval');
desktopReflectionRenderer.dispose();

const shaderSource=makeSourceMesh().mesh;
shaderSource.isShaderSky=true;shaderSource.geometry.type='SphereGeometry';
shaderSource.material={isShaderMaterial:true,vertexShader:'void main(){gl_Position=projectionMatrix * modelViewMatrix * vec4(position, 1.0);}',fragmentShader:'void main(){gl_FragColor=vec4(1.0);}',uniforms:{time:{value:.5},sunDirection:{value:new Vector3(0,1,0)}}};
edgeScene.children=[shaderSource];edgeScene.fog={density:.025,color:{r:.2,g:.3,b:.4}};
edgeRenderer.render(edgeScene,camera);
const shaderNative=edgeRenderer.meshFor(shaderSource);
assert.ok(shaderNative.material instanceof ShaderMaterial,'legacy sky shaders must become Babylon ShaderMaterial instances');
assert.match(shaderNative.material.args[2].vertexSource,/worldViewProjection\s\*\svec4/,'Three projection/modelView shader matrices must be translated to Babylon worldViewProjection');
assert.equal(shaderNative.material.uniforms.time,.5,'scalar sky shader uniforms must be synchronized');
assert.deepEqual([shaderNative.material.uniforms.sunDirection.x,shaderNative.material.uniforms.sunDirection.y,shaderNative.material.uniforms.sunDirection.z],[0,1,0]);
const imageSource=makeSourceMesh().mesh;imageSource.name='image-texture-regression';const imageElement={width:32,height:16,naturalWidth:32,naturalHeight:16};const imageMap={image:imageElement,repeat:{x:1,y:1},offset:{x:0,y:0},wrapS:1000,wrapT:1001,hasAlpha:false,version:0};imageSource.material={isMeshStandardMaterial:true,color:{r:1,g:1,b:1},roughness:.8,metalness:0,opacity:1,transparent:false,side:0,userData:{},map:imageMap};edgeScene.children=[imageSource];edgeRenderer.render(edgeScene,camera);const imageTexture=edgeRenderer.meshFor(imageSource).material.albedoTexture;assert.ok(imageTexture instanceof DynamicTexture);assert.equal(imageTexture.drawCount,1,'HTMLImageElement texture content must be copied into the Babylon dynamic canvas');assert.equal(imageTexture.updateCount,1,'newly copied image texture must be uploaded to the GPU');imageMap.version++;edgeRenderer.render(edgeScene,camera);assert.equal(imageTexture.drawCount,2,'changed source image texture versions must refresh Babylon image contents');assert.equal(imageTexture.updateCount,2,'changed source image texture versions must upload again');
const canvasSource=makeSourceMesh().mesh;canvasSource.name='canvas-texture-regression';const canvasElement={width:64,height:64,getContext(){return {}}};const canvasMap={image:canvasElement,repeat:{x:1,y:1},offset:{x:0,y:0},wrapS:1000,wrapT:1000,hasAlpha:false,version:0};canvasSource.material={isMeshStandardMaterial:true,color:{r:1,g:1,b:1},roughness:.8,metalness:0,opacity:1,transparent:false,side:0,userData:{},map:canvasMap};edgeScene.children=[canvasSource];edgeRenderer.render(edgeScene,camera);const canvasTexture=edgeRenderer.meshFor(canvasSource).material.albedoTexture;assert.equal(canvasTexture.image,canvasElement,'CanvasTexture must remain attached to its source canvas');assert.equal(canvasTexture.drawCount,0,'existing canvas textures must not be copied as image elements');const firstCanvasUpload=canvasTexture.updateCount;canvasMap.version++;edgeRenderer.render(edgeScene,camera);assert.equal(canvasTexture.updateCount,firstCanvasUpload+1,'canvas texture version changes must refresh the Babylon GPU texture');
assert.equal(edgeRenderer.scene.fogMode,B.Scene.FOGMODE_EXP2,'legacy exponential fog must map to Babylon exponential fog');
assert.equal(edgeRenderer.scene.fogDensity,.025);
assert.deepEqual([edgeRenderer.camera.target.x,edgeRenderer.camera.target.y,edgeRenderer.camera.target.z],[0,2,3],'legacy camera direction must synchronize to the Babylon FPS camera');

const mappedSource=makeSourceMesh().mesh;
const textureSource=()=>({image:{width:8,height:8},repeat:{x:1,y:1},offset:{x:0,y:0},hasAlpha:true});
mappedSource.material.emissiveMap=textureSource();
mappedSource.material.alphaMap=textureSource();
mappedSource.material.aoMap=textureSource();
mappedSource.material.roughnessMap=textureSource();
edgeScene.children=[mappedSource];edgeScene.fog=null;edgeRenderer.render(edgeScene,camera);
const mappedNative=edgeRenderer.meshFor(mappedSource).material;
assert.equal(mappedNative.usePhysicalLightFalloff,false,'PBR conversion must match legacy Three light falloff instead of changing every torch to inverse-square falloff');
assert.ok(mappedNative.emissiveTexture instanceof DynamicTexture,'PBR emissive maps must be connected instead of ignored');
assert.ok(mappedNative.opacityTexture instanceof DynamicTexture,'opacity maps must be connected to Babylon alpha');
assert.ok(mappedNative.ambientTexture instanceof DynamicTexture,'ambient occlusion maps must be connected to Babylon');
assert.ok(mappedNative.metallicTexture instanceof DynamicTexture,'roughness maps must be mapped to Babylon metallic/roughness texture');
assert.equal(mappedNative.useRoughnessFromMetallicTextureGreen,true,'roughness texture channel must be read as roughness');

const pointValues=new Float32Array([1,2,3,4,5,6]);
const pointSource={name:'particle-cloud',isPoints:true,geometry:{attributes:{position:{array:pointValues,itemSize:3,version:0}}},material:{isPointsMaterial:true,color:{r:1,g:1,b:1},size:.13,opacity:.85,transparent:true,depthTest:true,depthWrite:true},position:new Vector3(),quaternion:new Quaternion(),scale:new Vector3(1,1,1),visible:true,children:[],userData:{}};
edgeScene.children=[pointSource];edgeRenderer.render(edgeScene,camera);
const pointNative=edgeRenderer.meshFor(pointSource),pointBuffer=pointNative.thin.buffer;
assert.equal(pointNative.thinInstanceCount,2,'a particle cloud must expose the number of points as Babylon thin instances');
pointValues[0]=9;pointSource.geometry.attributes.position.version++;
edgeRenderer.render(edgeScene,camera);
assert.equal(pointNative.thin.buffer,pointBuffer,'dynamic particle positions must reuse their Babylon matrix buffer');
assert.equal(pointNative.thinUpdated,true,'dynamic particle positions must notify Babylon that the reusable buffer changed');
assert.equal(pointBuffer[12],9,'dynamic particle positions must reach the existing GPU buffer');

const instancedSource=makeSourceMesh().mesh;
const instanceMatrix=new Float32Array(16);instanceMatrix[0]=instanceMatrix[5]=instanceMatrix[10]=instanceMatrix[15]=1;
instancedSource.isInstancedMesh=true;instancedSource.instanceMatrix={array:instanceMatrix,version:0};instancedSource.count=1;
edgeScene.children=[instancedSource];edgeRenderer.render(edgeScene,camera);
const instancedNative=edgeRenderer.meshFor(instancedSource),instanceBuffer=instancedNative.thin.buffer;
instanceMatrix[12]=4;instancedSource.instanceMatrix.version++;
edgeRenderer.render(edgeScene,camera);
assert.equal(instancedNative.thin.buffer,instanceBuffer,'dynamic instanced meshes must reuse their Babylon matrix buffer');
assert.equal(instancedNative.thinUpdated,true,'dynamic instance matrices must notify Babylon when updated');
assert.equal(instanceBuffer[12],4,'updated instance transforms must reach Babylon');
const dynamicNoNormal=makeSourceMesh().mesh;
delete dynamicNoNormal.geometry.attributes.normal;
edgeScene.children=[dynamicNoNormal];
const computeBefore=normalComputePasses;
edgeRenderer.render(edgeScene,camera);
const dynamicNoNormalNative=edgeRenderer.meshFor(dynamicNoNormal);
assert.equal(normalComputePasses,computeBefore+1,'missing normals must be generated for new source geometry');
dynamicNoNormal.geometry.attributes.position.array[0]=4;
dynamicNoNormal.geometry.attributes.position.version++;
edgeRenderer.render(edgeScene,camera);
assert.equal(normalComputePasses,computeBefore+2,'generated normals must be recomputed when dynamic positions change');
assert.equal(dynamicNoNormalNative.vertices.normal[0],4,'recomputed normals must be uploaded to Babylon when source positions change');
edgeRenderer.dispose();

const html=fs.readFileSync(path.join(__dirname,'../game/raft/index.html'),'utf8');
const raftSource=fs.readFileSync(path.join(__dirname,'../game/raft/js/raft.js'),'utf8');
const graphicsSource=fs.readFileSync(path.join(__dirname,'../game/raft/js/graphics.js'),'utf8');
const babylonTag=html.indexOf('babylonjs/9.40.0/babylon.min.js');
const bridgeTag=html.indexOf('babylon-renderer-bridge.js');
const raftTag=html.indexOf('./js/raft.js');
assert.ok(babylonTag>=0 && bridgeTag>babylonTag && raftTag>bridgeTag,'pinned Babylon runtime and bridge must load before the production Raft entry point');
assert.ok(raftSource.includes('RAFT_BABYLON_RENDERER.createRenderer'),'production Raft renderer must instantiate the Babylon bridge by default');
assert.ok(raftSource.indexOf('document.body.prepend(R.domElement)') < raftSource.indexOf('R.setSize(innerWidth,innerHeight)'),'production canvas must be attached to the document before Babylon measures and sizes it');
assert.ok(raftSource.includes('RAFT_FORCE_THREE_RENDERER===true'),'Three WebGL renderer may only be requested as an explicit recovery override or fallback');
assert.ok(graphicsSource.includes('R.isBabylonRenderer') && graphicsSource.includes('R.setReflectionProbe'),'graphics must route reflections through Babylon on the production renderer');
console.log('Babylon production renderer tests passed.');
