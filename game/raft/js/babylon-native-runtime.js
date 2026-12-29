/* Raft Babylon-native scene runtime.
 * All rendered scene objects are Babylon.js Engine/Scene/Mesh/Material/Texture
 * instances. Small geometry-builder helpers keep the gameplay model factories
 * compact while translating every buffer directly into Babylon VertexData.
 */
(function (root) {
  'use strict';

  const VERSION = '2.0.0-native';
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
  let state = null;

  function patchMath(B) {
    // Babylon 9.x exposes multiplication as an instance method
    // (left.multiplyToRef(right, result)). Some compatibility call sites
    // still use the former static shape B.Matrix.MultiplyToRef(...).
    // Bridge that shape to the native Babylon method without changing the
    // underlying Matrix implementation or allocating another result matrix.
    if (B.Matrix && typeof B.Matrix.MultiplyToRef !== 'function') {
      Object.defineProperty(B.Matrix, 'MultiplyToRef', {
        configurable: true,
        writable: true,
        value(left, right, result) {
          if (!left || typeof left.multiplyToRef !== 'function') {
            throw new TypeError('Matrix.MultiplyToRef expects a Babylon Matrix as its first argument');
          }
          left.multiplyToRef(right, result);
          return result;
        }
      });
    }

    const vp = B.Vector3.prototype;
    const define = (proto, key, descriptor) => {
      if (!Object.getOwnPropertyDescriptor(proto, key)) Object.defineProperty(proto, key, descriptor);
    };
    define(vp, 'copy', { value(v) { this.copyFrom(v); return this; } });
    define(vp, 'sub', { value(v) { this.subtractInPlace(v); return this; } });
    define(vp, 'multiplyScalar', { value(v) { this.scaleInPlace(v); return this; } });
    define(vp, 'divideScalar', { value(v) { if (v) this.scaleInPlace(1 / v); return this; } });
    define(vp, 'negate', { value() { return new B.Vector3(-this.x,-this.y,-this.z); } });
    define(vp, 'project', { value(camera) { const m=camera.getTransformationMatrix(); const out=B.Vector3.TransformCoordinates(this, m); return this.copyFrom(out); } });
    define(vp, 'addScaledVector', { value(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; } });
    define(vp, 'lengthSq', { value() { return this.x * this.x + this.y * this.y + this.z * this.z; } });
    // Babylon Vector3 does not expose Three.js' distanceTo()/distanceToSquared()
    // helpers. Keep the compatibility math self-contained: do not delegate to a
    // non-native distanceSquared() method that may not exist on Babylon vectors.
    define(vp, 'distanceToSquared', { value(v) {
      const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z;
      return dx * dx + dy * dy + dz * dz;
    } });
    define(vp, 'distanceSquared', { value(v) { return this.distanceToSquared(v); } });
    define(vp, 'distanceTo', { value(v) { return Math.sqrt(this.distanceToSquared(v)); } });
    define(vp, 'lerp', { value(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; } });
    define(vp, 'applyQuaternion', { value(q) { const x=this.x,y=this.y,z=this.z,qx=q.x,qy=q.y,qz=q.z,qw=q.w, ix=qw*x+qy*z-qz*y, iy=qw*y+qz*x-qx*z, iz=qw*z+qx*y-qy*x, iw=-qx*x-qy*y-qz*z; this.x=ix*qw+iw*-qx+iy*-qz-iz*-qy; this.y=iy*qw+iw*-qy+iz*-qx-ix*-qz; this.z=iz*qw+iw*-qz+ix*-qy-iy*-qx; return this; } });
    define(vp, 'applyMatrix4', { value(m) { const mm=m.m||m.elements||m, out=B.Vector3.TransformCoordinates(this, mm); return this.copyFrom(out); } });
    define(vp, 'setFromMatrixPosition', { value(m) { const mm=m.m||m.elements||m; this.x=mm[12]; this.y=mm[13]; this.z=mm[14]; return this; } });
    define(vp, 'setScalar', { value(s) { this.set(s,s,s); return this; } });
    define(vp, 'negateInPlace', { value() { this.x=-this.x;this.y=-this.y;this.z=-this.z;return this; } });

    const cp = B.Color3.prototype;
    define(cp, 'set', { value(v) { const c = toColor3(B, v); return this.copyFrom(c); } });
    define(cp, 'setHex', { value(v) { return this.copyFrom(toColor3(B, v)); } });
    define(cp, 'setRGB', { value(r,g,b) { return this.copyFromFloats(r,g,b); } });
    define(cp, 'copy', { value(v) { this.copyFrom(v); return this; } });
    // Babylon Color3 has no instance lerp() method. Raft's colour builders
    // use the chainable Three-style c.copy(a).lerp(b, amount) form.
    define(cp, 'lerp', { value(v, amount) {
      const t = Number(amount);
      this.r += (v.r - this.r) * t;
      this.g += (v.g - this.g) * t;
      this.b += (v.b - this.b) * t;
      return this;
    } });
    define(cp, 'multiplyScalar', { value(s) { this.r*=s;this.g*=s;this.b*=s;return this; } });
    define(cp, 'addScalar', { value(s) { this.r+=s;this.g+=s;this.b+=s;return this; } });

    const qp = B.Quaternion.prototype;
    define(qp, 'copy', { value(v) { this.copyFrom(v); return this; } });
    define(qp, 'multiply', { value(q) { this.multiplyInPlace(q); return this; } });
    define(qp, 'setFromAxisAngle', { value(axis, angle) { const q=B.Quaternion.RotationAxis(axis, angle); return this.copyFrom(q); } });
    define(qp, 'setFromUnitVectors', { value(from, to) {
      const a=from.clone().normalize(), b=to.clone().normalize(), r=a.dot(b)+1;
      if(r<1e-6){ if(Math.abs(a.x)>Math.abs(a.z)) this.set(-a.y,a.x,0,0); else this.set(0,-a.z,a.y,0); }
      else { const c=B.Vector3.Cross(a,b); this.set(c.x,c.y,c.z,r); }
      this.normalize(); return this;
    }});
    define(qp, 'invert', { value() { this.conjugateInPlace(); const n=this.lengthSquared(); if(n>0){this.x/=n;this.y/=n;this.z/=n;this.w/=n;} return this; } });
    define(qp, 'slerp', { value(q,a) { B.Quaternion.SlerpToRef(this,q,a,this); return this; } });
    define(qp, 'identity', { value() { this.set(0,0,0,1); return this; } });
    return B;
  }

  function toColor3(B, value, fallback) {
    if (value && typeof value.r === 'number') return new B.Color3(value.r, value.g, value.b);
    if (typeof value === 'number' && Number.isFinite(value)) {
      const n = value >>> 0;
      return new B.Color3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    }
    if (typeof value === 'string') {
      const hsl = value.match(/hsl\(\s*([\d.]+)[, ]+([\d.]+)%[, ]+([\d.]+)%/i);
      if (hsl) {
        const h=((Number(hsl[1])%360)+360)%360/360, s=Number(hsl[2])/100, l=Number(hsl[3])/100;
        const hue=(p,q,t)=>{if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p;};
        if(!s)return new B.Color3(l,l,l); const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;
        return new B.Color3(hue(p,q,h+1/3),hue(p,q,h),hue(p,q,h-1/3));
      }
      if (/^#[0-9a-f]{6}$/i.test(value) && B.Color3.FromHexString) return B.Color3.FromHexString(value);
    }
    return fallback ? fallback.clone() : new B.Color3(1,1,1);
  }

  function makeMatrix(B, source) {
    if (source && source.__babylonMatrix) return source.__babylonMatrix;
    if (source && source.m && source.m.length === 16) return B.Matrix.FromArray(source.m);
    if (source && source.toArray) return B.Matrix.FromArray(source.toArray());
    return B.Matrix.Identity();
  }

  function createRuntime(options) {
    options = options || {};
    const diagnostics = root.RAFT_STARTUP_DIAGNOSTICS;
    diagnostics?.begin('RUNTIME_INITIALIZATION', 'game/raft/js/babylon-native-runtime.js');
    const B = patchMath(options.BABYLON || root.BABYLON);
    if (!B || !B.Engine || !B.Scene || !B.MeshBuilder || !B.VertexData) throw new Error('Babylon.js 9.x belum termuat lengkap. Raft membutuhkan BABYLON.Engine, Scene, MeshBuilder dan VertexData.');
    const canvas = options.canvas;
    if (!canvas) throw new Error('Canvas Babylon Raft tidak ditemukan.');
    diagnostics?.complete('RUNTIME_INITIALIZATION', 'game/raft/js/babylon-native-runtime.js');
    const coarse = !!options.coarse;
    diagnostics?.begin('ENGINE_INITIALIZATION', 'BABYLON.Engine');
    const engine = new B.Engine(canvas, !coarse, { preserveDrawingBuffer:false, stencil:true, powerPreference:'high-performance', doNotHandleContextLost:false }, false);
    diagnostics?.complete('ENGINE_INITIALIZATION', 'BABYLON.Engine');
    diagnostics?.begin('SCENE_INITIALIZATION', 'BABYLON.Scene + camera');
    const scene = new B.Scene(engine);
    scene.useRightHandedSystem = true;
    scene.autoClear = true;
    scene.skipPointerMovePicking = true;
    scene.shadowsEnabled = true;
    const camera = new (B.UniversalCamera || B.FreeCamera)('raft-player-camera', new B.Vector3(1.5,3,1.5), scene);
    camera.minZ=.1; camera.maxZ=coarse?160:230; camera.fov=72*Math.PI/180;
    if (camera.inputs && camera.inputs.clear) camera.inputs.clear();
    if (camera.detachControl) camera.detachControl();
    scene.activeCamera=camera;
    camera.rotation.order='YXZ';
    camera.aspect=(canvas.clientWidth||innerWidth)/(canvas.clientHeight||innerHeight);
    camera.rotation.set = function(pitch,yaw,roll) {
      this.copyFromFloats(pitch,yaw,roll);
      camera.rotationQuaternion = B.Quaternion.RotationYawPitchRoll(yaw,pitch,roll);
      return this;
    };
    camera.getWorldDirection = function(out) { out.copyFrom(camera.getDirection(new B.Vector3(0,0,-1))); return out.normalize(); };
    camera.updateMatrixWorld = function(force) { camera.computeWorldMatrix(!!force); return camera; };
    camera.updateProjectionMatrix = function() { camera.getProjectionMatrix(true); return camera; };
    camera.getWorldPosition = function(out) { out.copyFrom(camera.getAbsolutePosition()); return out; };
    camera.lookAt = function(x,y,z) { const target=(x&&typeof x==='object')?x:new B.Vector3(x,y,z); camera.setTarget(target); return camera; };
    camera.matrixWorldInverse = B.Matrix.Identity();
    Object.defineProperty(camera,'matrixWorldInverse',{configurable:true,get(){camera.computeWorldMatrix(true);return camera.getViewMatrix(true);}});
    Object.defineProperty(camera,'projectionMatrix',{configurable:true,get(){return camera.getProjectionMatrix(true);}});

    const canvasColor = new B.Color4(.545,.733,.827,1);
    scene.clearColor=canvasColor;
    if(scene.imageProcessingConfiguration){scene.imageProcessingConfiguration.toneMappingEnabled=true;if(B.ImageProcessingConfiguration?.TONEMAPPING_ACES!==undefined)scene.imageProcessingConfiguration.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;scene.imageProcessingConfiguration.exposure=1;}

    const fog = { color:new B.Color3(.74,.84,.91), density:.0105 };
    Object.defineProperty(scene,'fog',{configurable:true,get(){return fog;},set(v){if(v&&v.color)fog.color.copyFrom(v.color);if(v&&Number.isFinite(v.density))fog.density=v.density;scene.fogMode=B.Scene.FOGMODE_EXP;}});
    scene.fogMode=B.Scene.FOGMODE_EXP; scene.fogColor=fog.color; scene.fogDensity=fog.density;

    const nativeMeshes = new Set();
    const dirtyGeometries = new Set();
    const uniformMeshes = new Set();
    const instanceMeshes = new Set();
    const geometries = new Set();
    const lights = new Set();
    let activeShadow = null, activeShadowLight = null;
    let reflectionProbe = null;
    let exposure = 1;
    let renderFrame = 0;
    let disposed = false;
    let nodeCounter = 0;
    const shadowMap = {enabled:true,autoUpdate:false,needsUpdate:true,type:'pcf-soft'};

    function decorateNode(node) {
      if (!node || node.__raftDecorated) return node;
      Object.defineProperty(node,'__raftDecorated',{value:true,configurable:true});
      node.userData = node.userData || {};
      node.castShadow = false;
      if (!Object.getOwnPropertyDescriptor(node,'quaternion')) Object.defineProperty(node,'quaternion',{configurable:true,get(){if(!node.rotationQuaternion)node.rotationQuaternion=B.Quaternion.RotationYawPitchRoll(node.rotation.y,node.rotation.x,node.rotation.z);return node.rotationQuaternion;},set(v){node.rotationQuaternion=v;}});
      Object.defineProperty(node,'matrix',{configurable:true,get(){node.computeWorldMatrix(true);return node.getWorldMatrix().clone();}});
      Object.defineProperty(node,'receiveShadow',{configurable:true,get(){return !!node.receiveShadows;},set(v){node.receiveShadows=!!v;}});node.receiveShadow = true;
      node.frustumCulled = false;
      Object.defineProperty(node,'scale',{configurable:true,get(){return node.scaling;},set(v){node.scaling.copyFrom(v);}});
      Object.defineProperty(node,'visible',{configurable:true,get(){return node.isEnabled() && node.isVisible;},set(v){node.isVisible=!!v;node.setEnabled(!!v);}});
      Object.defineProperty(node,'children',{configurable:true,get(){return node.getChildren ? node.getChildren(undefined,true) : [];}});
      Object.defineProperty(node,'matrixWorld',{configurable:true,get(){return node.computeWorldMatrix(true);}});
      node.add = function(...children){for(const child of children){if(!child)continue;decorateNode(child);child.parent=node;child.setEnabled?.(true);}return node;};
      node.remove = function(child){if(child&&child.parent===node){child.parent=null;child.setEnabled?.(false);}return node;};
      node.clear = function(){for(const child of node.children.slice())node.remove(child);return node;};
      node.traverse = function(fn){const walk=n=>{fn(n);const kids=n.getChildren?n.getChildren(undefined,true):[];for(const ch of kids)walk(ch);};walk(node);};
      node.updateMatrixWorld = function(force){node.computeWorldMatrix(!!force);return node;};
      node.updateMatrix = function(){node.computeWorldMatrix(true);node.__raftLocalMatrix=node.getWorldMatrix().clone();return node;};
      node.localToWorld = function(v,out){node.computeWorldMatrix(true);const matrix=node.getWorldMatrix();if(out){B.Vector3.TransformCoordinatesToRef(v,matrix,out);return out;}return B.Vector3.TransformCoordinates(v,matrix);};
      node.getWorldPosition = function(out){out.copyFrom(node.getAbsolutePosition());return out;};
      if(root.RAFT_BABYLON_LOOKAT_COMPAT&&typeof root.RAFT_BABYLON_LOOKAT_COMPAT.install==='function')root.RAFT_BABYLON_LOOKAT_COMPAT.install(node,B);else node.lookAt=function(x,y,z){const target=x&&typeof x==='object'?new B.Vector3(Number(x.x)||0,Number(x.y)||0,Number(x.z)||0):new B.Vector3(Number(x)||0,Number(y)||0,Number(z)||0);const p=node.getAbsolutePosition(),dir=new B.Vector3(target.x-p.x,target.y-p.y,target.z-p.z);if(dir.lengthSquared()<1e-12)return node;dir.normalize();node.rotationQuaternion=B.Quaternion.FromLookDirectionRH?B.Quaternion.FromLookDirectionRH(dir,B.Vector3.Up()):B.Quaternion.FromLookDirectionLH(dir,B.Vector3.Up());return node;};
      node.__raftOriginalDispose = node.dispose.bind(node);
      node.dispose = function(doNotRecurse,disposeMaterialAndTextures){nativeMeshes.delete(node);uniformMeshes.delete(node);instanceMeshes.delete(node);if(node.__raftGeometry?._nativeMeshes)node.__raftGeometry._nativeMeshes.delete(node);return node.__raftOriginalDispose(doNotRecurse,disposeMaterialAndTextures);};
      return node;
    }
    const originalSceneDispose = scene.dispose.bind(scene);
    scene.add = function(...nodes){for(const node of nodes){if(!node)continue;if(B.Light&&node instanceof B.Light){node.setEnabled?.(true);continue;}decorateNode(node);if(node.parent)node.parent=null;node.setEnabled?.(true);}return scene;};
    scene.remove = function(...nodes){for(const node of nodes){if(!node)continue;if(B.Light&&node instanceof B.Light){node.setEnabled?.(false);continue;}if(node.parent)node.parent=null;if(node.dispose)node.dispose(false,false);}return scene;};
    scene.traverse = function(fn){const roots=[];for(const n of scene.transformNodes||[])if(!n.parent)roots.push(n);for(const m of scene.meshes||[])if(!m.parent&&!roots.includes(m))roots.push(m);roots.forEach(n=>{if(n.traverse)n.traverse(fn);else fn(n);});};
    scene.attach = function(node){if(!node)return;node.computeWorldMatrix(true);const pos=node.getAbsolutePosition().clone(),rot=node.absoluteRotationQuaternion?node.absoluteRotationQuaternion.clone():B.Quaternion.Identity(),sc=node.absoluteScaling?node.absoluteScaling.clone():node.scaling.clone();node.parent=null;node.position.copyFrom(pos);node.rotationQuaternion=rot;node.scaling.copyFrom(sc);node.setEnabled(true);};

    function toVertexKind(name){return ({position:B.VertexBuffer.PositionKind,normal:B.VertexBuffer.NormalKind,uv:B.VertexBuffer.UVKind,color:B.VertexBuffer.ColorKind})[name]||name;}
    class NativeBufferAttribute {
      constructor(array,itemSize){this.array=array;this.itemSize=itemSize;this.count=Math.floor(array.length/itemSize);this._needsUpdate=false;}
      set needsUpdate(v){this._needsUpdate=!!v;if(v&&this.geometry)this.geometry.dirty=true;}
      get needsUpdate(){return this._needsUpdate;}
      setXYZ(i,x,y,z){const p=i*this.itemSize;this.array[p]=x;this.array[p+1]=y;this.array[p+2]=z;this.needsUpdate=true;return this;}
      getX(i){return this.array[i*this.itemSize];} getY(i){return this.array[i*this.itemSize+1];} getZ(i){return this.array[i*this.itemSize+2];}
    }
    class NativeGeometry {
      constructor(){this.attributes={};this.indices=null;this.index=null;this.parameters={};this._dirty=true;this._nativeMeshes=new Set();Object.defineProperty(this,'dirty',{configurable:true,get:()=>this._dirty,set:v=>{this._dirty=!!v;if(this._dirty&&this._nativeMeshes.size)dirtyGeometries.add(this);else dirtyGeometries.delete(this);}});this.dirty=true;this.disposed=false;geometries.add(this);}
      setAttribute(name,attr){if(!(attr instanceof NativeBufferAttribute))attr=new NativeBufferAttribute(attr.array||attr,attr.itemSize||3);attr.geometry=this;this.attributes[name]=attr;this.dirty=true;return this;}
      setIndex(index){this.indices=index&&index.array?index.array:index;this.index=this.indices?{array:this.indices}:null;this.dirty=true;return this;}
      rotateX(a){return this._rotate('x',a);} rotateY(a){return this._rotate('y',a);} rotateZ(a){return this._rotate('z',a);}
      _rotate(axis,a){const c=Math.cos(a),s=Math.sin(a),p=this.attributes.position,n=this.attributes.normal;if(p)for(let i=0;i<p.array.length;i+=3){let x=p.array[i],y=p.array[i+1],z=p.array[i+2];if(axis==='x'){p.array[i+1]=y*c-z*s;p.array[i+2]=y*s+z*c;}else if(axis==='y'){p.array[i]=x*c+z*s;p.array[i+2]=-x*s+z*c;}else{p.array[i]=x*c-y*s;p.array[i+1]=x*s+y*c;}}if(n)for(let i=0;i<n.array.length;i+=3){let x=n.array[i],y=n.array[i+1],z=n.array[i+2];if(axis==='x'){n.array[i+1]=y*c-z*s;n.array[i+2]=y*s+z*c;}else if(axis==='y'){n.array[i]=x*c+z*s;n.array[i+2]=-x*s+z*c;}else{n.array[i]=x*c-y*s;n.array[i+1]=x*s+y*c;}}this.dirty=true;return this;}
      translate(x,y,z){const p=this.attributes.position;if(p)for(let i=0;i<p.array.length;i+=3){p.array[i]+=x;p.array[i+1]+=y;p.array[i+2]+=z;}this.dirty=true;return this;}
      applyMatrix4(matrix){const mat=makeMatrix(B,matrix),p=this.attributes.position,n=this.attributes.normal;if(p)for(let i=0;i<p.array.length;i+=3){const v=B.Vector3.TransformCoordinates(new B.Vector3(p.array[i],p.array[i+1],p.array[i+2]),mat);p.array[i]=v.x;p.array[i+1]=v.y;p.array[i+2]=v.z;}if(n)for(let i=0;i<n.array.length;i+=3){const v=B.Vector3.TransformNormal(new B.Vector3(n.array[i],n.array[i+1],n.array[i+2]),mat).normalize();n.array[i]=v.x;n.array[i+1]=v.y;n.array[i+2]=v.z;}this.dirty=true;return this;}
      clone(){const g=new NativeGeometry();for(const k of Object.keys(this.attributes))g.setAttribute(k,new NativeBufferAttribute(new this.attributes[k].array.constructor(this.attributes[k].array),this.attributes[k].itemSize));if(this.indices)g.setIndex(new this.indices.constructor(this.indices));g.parameters=Object.assign({},this.parameters);return g;}
      toNonIndexed(){if(!this.indices)return this.clone();const g=new NativeGeometry();for(const [k,a] of Object.entries(this.attributes)){const arr=new a.array.constructor(this.indices.length*a.itemSize);for(let i=0;i<this.indices.length;i++){const src=this.indices[i]*a.itemSize;for(let j=0;j<a.itemSize;j++)arr[i*a.itemSize+j]=a.array[src+j];}g.setAttribute(k,new NativeBufferAttribute(arr,a.itemSize));}g.parameters=Object.assign({},this.parameters);return g;}
      computeVertexNormals(){const p=this.attributes.position;if(!p||!this.indices)return this;const normals=new Float32Array(p.array.length);for(let i=0;i<this.indices.length;i+=3){const ia=this.indices[i]*3,ib=this.indices[i+1]*3,ic=this.indices[i+2]*3;const a=new B.Vector3(p.array[ia],p.array[ia+1],p.array[ia+2]),b=new B.Vector3(p.array[ib],p.array[ib+1],p.array[ib+2]),c=new B.Vector3(p.array[ic],p.array[ic+1],p.array[ic+2]),n=B.Vector3.Cross(b.subtract(a),c.subtract(a));for(const j of [ia,ib,ic]){normals[j]+=n.x;normals[j+1]+=n.y;normals[j+2]+=n.z;}}for(let i=0;i<normals.length;i+=3){const n=new B.Vector3(normals[i],normals[i+1],normals[i+2]).normalize();normals[i]=n.x;normals[i+1]=n.y;normals[i+2]=n.z;}this.setAttribute('normal',new NativeBufferAttribute(normals,3));return this;}
      applyToMesh(mesh,updatable){const pos=this.attributes.position?.array;if(!pos)return;const vd=new B.VertexData();vd.positions=pos;vd.indices=this.indices||Array.from({length:pos.length/3},(_,i)=>i);if(this.attributes.normal)vd.normals=this.attributes.normal.array;else{const normals=[];B.VertexData.ComputeNormals(Array.from(pos),vd.indices,normals);vd.normals=normals;}if(this.attributes.uv)vd.uvs=this.attributes.uv.array;if(this.attributes.color){const ca=this.attributes.color;if(ca.itemSize===4)vd.colors=ca.array;else{const rgba=new Float32Array((ca.array.length/ca.itemSize)*4);for(let i=0,j=0;i<ca.array.length;i+=ca.itemSize,j+=4){rgba[j]=ca.array[i];rgba[j+1]=ca.array[i+1];rgba[j+2]=ca.array[i+2];rgba[j+3]=ca.itemSize>3?ca.array[i+3]:1;}vd.colors=rgba;}}vd.applyToMesh(mesh,updatable!==false);mesh.__raftGeometry=this;this._nativeMeshes=this._nativeMeshes||new Set();this._nativeMeshes.add(mesh);this.dirty=false;for(const a of Object.values(this.attributes))a._needsUpdate=false;}
      dispose(){this.disposed=true;dirtyGeometries.delete(this);if(this._nativeMeshes)for(const m of this._nativeMeshes)m.__raftGeometry=null;this._nativeMeshes?.clear();geometries.delete(this);}
    }

    function geometryFromBuilder(name, build, params={}){const temp=build();const g=new NativeGeometry();const p=temp.getVerticesData(B.VertexBuffer.PositionKind),n=temp.getVerticesData(B.VertexBuffer.NormalKind),u=temp.getVerticesData(B.VertexBuffer.UVKind),c=temp.getVerticesData(B.VertexBuffer.ColorKind),ind=temp.getIndices();if(p)g.setAttribute('position',new NativeBufferAttribute(new Float32Array(p),3));if(n)g.setAttribute('normal',new NativeBufferAttribute(new Float32Array(n),3));if(u)g.setAttribute('uv',new NativeBufferAttribute(new Float32Array(u),2));if(c)g.setAttribute('color',new NativeBufferAttribute(new Float32Array(c),4));if(ind)g.setIndex(new (ind.length>65535?Uint32Array:Uint16Array)(ind));g.parameters=params;temp.dispose(false,false);if(!g.attributes.normal)g.computeVertexNormals();return g;}
    const seg=(v,min=3,max=128)=>Math.max(min,Math.min(max,Math.round(Number(v)||min)));
    const createGeom={
      box:(w,h,d)=>geometryFromBuilder('box',()=>B.MeshBuilder.CreateBox('geom-box',{width:w,height:h,depth:d},scene),{width:w,height:h,depth:d}),
      sphere:(r,ws,hs,phiStart,phiLength,thetaStart,thetaLength)=>geometryFromBuilder('sphere',()=>B.MeshBuilder.CreateSphere('geom-sphere',{diameter:2*r,segments:seg(Math.max(ws,hs)),arc:clamp(phiLength/(Math.PI*2),.001,1),slice:clamp(thetaLength/Math.PI,.001,1)},scene),{radius:r,widthSegments:ws,heightSegments:hs}),
      cylinder:(rt,rb,h,radial,heights,open)=>geometryFromBuilder('cylinder',()=>B.MeshBuilder.CreateCylinder('geom-cylinder',{height:h,diameterTop:rt*2,diameterBottom:rb*2,tessellation:seg(radial),subdivisions:seg(heights||1,1,32),cap:open?B.Mesh.NO_CAP:B.Mesh.CAP_ALL},scene),{radiusTop:rt,radiusBottom:rb,height:h}),
      cone:(r,h,radial)=>geometryFromBuilder('cone',()=>B.MeshBuilder.CreateCylinder('geom-cone',{height:h,diameterTop:0,diameterBottom:2*r,tessellation:seg(radial)},scene),{radiusTop:0,radiusBottom:r,height:h}),
      torus:(r,t,rad,segm,arc)=>geometryFromBuilder('torus',()=>B.MeshBuilder.CreateTorus('geom-torus',{diameter:2*r,thickness:2*t,tessellation:seg(segm),arc:clamp(arc/(Math.PI*2),.001,1)},scene),{radius:r,tube:t}).rotateX(Math.PI/2),
      plane:(w,h,xs=1,ys=1)=>{const nx=seg(xs,1,96),ny=seg(ys,1,96),g=new NativeGeometry(),p=[],uv=[],ix=[];for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){const u=x/nx,v=y/ny;p.push((u-.5)*w,(.5-v)*h,0);uv.push(u,1-v);}for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=y*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;ix.push(a,c,b,b,c,d);}g.setAttribute('position',new NativeBufferAttribute(new Float32Array(p),3));g.setAttribute('uv',new NativeBufferAttribute(new Float32Array(uv),2));g.setIndex(new (p.length/3>65535?Uint32Array:Uint16Array)(ix));g.computeVertexNormals();g.parameters={width:w,height:h,widthSegments:nx,heightSegments:ny};return g;},
      ico:(r,detail)=>geometryFromBuilder('ico',()=>B.MeshBuilder.CreateIcoSphere('geom-ico',{radius:r,subdivisions:seg(detail+1,1,5)},scene),{radius:r,detail}),
      tube:(curve,segments,r,tubular)=>geometryFromBuilder('tube',()=>B.MeshBuilder.CreateTube('geom-tube',{path:curve.getPoints(seg(segments,3,256)),radius:r,tessellation:seg(tubular),cap:B.Mesh.NO_CAP},scene),{radius:r,tubularSegments:tubular}),
      lathe:(points,segments)=>geometryFromBuilder('lathe',()=>B.MeshBuilder.CreateLathe('geom-lathe',{shape:points.map(p=>new B.Vector3(p.x,p.y,0)),tessellation:seg(segments),sideOrientation:B.Mesh.DOUBLESIDE},scene),{segments}),
    };

    function makeRing(inner,outer,segments){const g=new NativeGeometry(),p=[],u=[],idx=[];for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2,c=Math.cos(a),s=Math.sin(a);p.push(c*inner,s*inner,0,c*outer,s*outer,0);u.push(i/segments,0,i/segments,1);if(i<segments){const n=i*2;idx.push(n,n+1,n+3,n,n+3,n+2);}}g.setAttribute('position',new NativeBufferAttribute(new Float32Array(p),3));g.setAttribute('uv',new NativeBufferAttribute(new Float32Array(u),2));g.setIndex(new Uint16Array(idx));g.computeVertexNormals();g.parameters={innerRadius:inner,outerRadius:outer};return g;}

    class NativeShape {constructor(){this.points=[];this.current=null;}moveTo(x,y){this.points.push(new B.Vector2(x,y));this.current=this.points[this.points.length-1];}lineTo(x,y){this.moveTo(x,y);}quadraticCurveTo(cx,cy,x,y){const a=this.current||new B.Vector2(0,0),start=a.clone();for(let i=1;i<=8;i++){const t=i/8,u=1-t;this.points.push(new B.Vector2(u*u*start.x+2*u*t*cx+t*t*x,u*u*start.y+2*u*t*cy+t*t*y));}this.current=this.points[this.points.length-1];}closePath(){if(this.points.length>2){const a=this.points[0],b=this.points[this.points.length-1];if(B.Vector2.Distance(a,b)>1e-5)this.points.push(a.clone());}}getPoints(){const p=this.points.slice();if(p.length>1&&B.Vector2.Distance(p[0],p[p.length-1])<1e-5)p.pop();return p;}}
    function triangulate(points){const pts=points.map(p=>({x:p.x,y:p.y}));let area=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];area+=a.x*b.y-b.x*a.y;}if(area<0)pts.reverse();const ids=pts.map((_,i)=>i),tri=[];const inside=(p,a,b,c)=>{const s1=(p.x-b.x)*(a.y-b.y)-(a.x-b.x)*(p.y-b.y),s2=(p.x-c.x)*(b.y-c.y)-(b.x-c.x)*(p.y-c.y),s3=(p.x-a.x)*(c.y-a.y)-(c.x-a.x)*(p.y-a.y);return (s1>=0&&s2>=0&&s3>=0)||(s1<=0&&s2<=0&&s3<=0);};let guard=ids.length*ids.length;while(ids.length>2&&guard--){let ear=false;for(let i=0;i<ids.length;i++){const ia=ids[(i+ids.length-1)%ids.length],ib=ids[i],ic=ids[(i+1)%ids.length],a=pts[ia],b=pts[ib],c=pts[ic],cross=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);if(cross<=1e-8)continue;let ok=true;for(const id of ids){if(id===ia||id===ib||id===ic)continue;if(inside(pts[id],a,b,c)){ok=false;break;}}if(ok){tri.push(ia,ib,ic);ids.splice(i,1);ear=true;break;}}if(!ear)break;}return {points:pts,indices:tri};}
    function polygonGeometry(shape,depth=0){const points=shape.getPoints(),t=triangulate(points),n=t.points.length,g=new NativeGeometry(),pos=[],uv=[],ind=[];for(const p of t.points){pos.push(p.x,p.y,0);uv.push(p.x,p.y);}if(depth>0){for(const p of t.points){pos.push(p.x,p.y,depth);uv.push(p.x,p.y);}for(let i=0;i<t.indices.length;i+=3)ind.push(t.indices[i],t.indices[i+1],t.indices[i+2],t.indices[i+2]+n,t.indices[i+1]+n,t.indices[i]+n);for(let i=0;i<n;i++){const j=(i+1)%n;ind.push(i,j,j+n,i,j+n,i+n);}}else ind.push(...t.indices);g.setAttribute('position',new NativeBufferAttribute(new Float32Array(pos),3));g.setAttribute('uv',new NativeBufferAttribute(new Float32Array(uv.concat(depth>0?uv:[])),2));g.setIndex(new (pos.length/3>65535?Uint32Array:Uint16Array)(ind));g.computeVertexNormals();g.parameters={depth};return g;}

    const api={
      Vector2:B.Vector2, Vector3:B.Vector3, Quaternion:B.Quaternion,
      Color:function(r,g,b){return arguments.length>=3?new B.Color3(Number(r)||0,Number(g)||0,Number(b)||0):toColor3(B,r);},
      Matrix4:function(){const m=B.Matrix.Identity();return {__babylonMatrix:m,m,copy(v){m.copyFrom(makeMatrix(B,v));return this;},invert(){m.invert();return this;},multiplyMatrices(a,b){const left=makeMatrix(B,a),right=makeMatrix(B,b);left.multiplyToRef(right,m);return this;},get elements(){return m.m;}};},
      BufferGeometry:NativeGeometry, BufferAttribute:NativeBufferAttribute,
      Float32BufferAttribute:NativeBufferAttribute,
      BoxGeometry:function(w,h,d){return createGeom.box(w,h,d);},
      SphereGeometry:function(r,ws=16,hs=12,ps=0,pl=Math.PI*2,ts=0,tl=Math.PI){return createGeom.sphere(r,ws,hs,ps,pl,ts,tl);},
      CylinderGeometry:function(rt,rb,h,radial=16,heights=1,open=false){return createGeom.cylinder(rt,rb,h,radial,heights,open);},
      ConeGeometry:function(r,h,radial=8){return createGeom.cone(r,h,radial);},
      TorusGeometry:function(r,t,radial=8,tubular=24,arc=Math.PI*2){return createGeom.torus(r,t,radial,tubular,arc);},
      PlaneGeometry:function(w,h,xs=1,ys=1){return createGeom.plane(w,h,xs,ys);},
      IcosahedronGeometry:function(r,detail=0){return createGeom.ico(r,detail);},
      TubeGeometry:function(curve,segments,r,tubular=8){return createGeom.tube(curve,segments,r,tubular);},
      LatheGeometry:function(points,segments=12){return createGeom.lathe(points,segments);},
      RingGeometry:function(inner,outer,segments=24){return makeRing(inner,outer,segments);},
      Shape:NativeShape,
      ShapeGeometry:function(shape){return polygonGeometry(shape,0);},
      ExtrudeGeometry:function(shape,opts={}){return polygonGeometry(shape,Math.max(.001,Number(opts.depth)||.01));},
      CatmullRomCurve3:class {constructor(points){this.points=points.map(p=>p.clone());}getPoint(t){const p=this.points,n=p.length-1,x=clamp(t,0,1)*n,i=Math.min(n-1,Math.floor(x)),f=x-i,p0=this.points[Math.max(0,i-1)],p1=this.points[i],p2=this.points[i+1],p3=this.points[Math.min(n,i+2)],f2=f*f,f3=f2*f;return new B.Vector3(.5*((2*p1.x)+(-p0.x+p2.x)*f+(2*p0.x-5*p1.x+4*p2.x-p3.x)*f2+(-p0.x+3*p1.x-3*p2.x+p3.x)*f3),.5*((2*p1.y)+(-p0.y+p2.y)*f+(2*p0.y-5*p1.y+4*p2.y-p3.y)*f2+(-p0.y+3*p1.y-3*p2.y+p3.y)*f3),.5*((2*p1.z)+(-p0.z+p2.z)*f+(2*p0.z-5*p1.z+4*p2.z-p3.z)*f2+(-p0.z+3*p1.z-3*p2.z+p3.z)*f3));}getPointAt(t){return this.getPoint(t);}getPoints(n){return Array.from({length:n+1},(_,i)=>this.getPoint(i/n));}},
      Mesh:function(geometry,material){const m=decorateNode(new B.Mesh('raft-mesh-'+(++nodeCounter),scene));m.isMesh=true;m.__raftGeometry=geometry||null;if(geometry){geometry.applyToMesh(m,true);nativeMeshes.add(m);}m.material=material||null;if(m.material?.__raftUniforms)uniformMeshes.add(m);Object.defineProperty(m,'renderOrder',{configurable:true,get(){return m.alphaIndex||0;},set(v){m.alphaIndex=Number(v)||0;}});return m;},
      Group:function(){return decorateNode(new B.TransformNode('raft-group-'+(++nodeCounter),scene));},
      Object3D:function(){return decorateNode(new B.TransformNode('raft-node-'+(++nodeCounter),scene));},
      MeshStandardMaterial:function(opts={}){return createMaterial(opts,false);},
      MeshBasicMaterial:function(opts={}){return createMaterial(opts,true);},
      SpriteMaterial:function(opts={}){const m=createMaterial(opts,true);m.__raftSprite=true;m.isSpriteMaterial=true;return m;},
      LineBasicMaterial:function(opts={}){const m=createMaterial(opts,true);m.wireframe=false;return m;},
      PointsMaterial:function(opts={}){const m=createMaterial(opts,true);m.pointsCloud=true;m.pointSize=opts.size||1;m.__raftPoints=true;return m;},
      MeshDepthMaterial:function(){const m=new B.StandardMaterial('raft-depth-compat',scene);m.disableLighting=true;m.disableColorWrite=true;return m;},
      ShaderMaterial:function(opts={}){return createShaderMaterial(opts);},
      CanvasTexture:function(src){return createCanvasTexture(src);},
      LineSegments:function(geometry,material){const m=createLineSystem(geometry,material);return m;},
      Points:function(geometry,material){const m=api.Mesh(geometry,material);m.__raftPointCloud=true;return m;},
      Sprite:function(material){const g=api.PlaneGeometry(1,1);const m=api.Mesh(g,material);m.billboardMode=B.Mesh.BILLBOARDMODE_ALL;m.isPickable=false;return m;},
      InstancedMesh:function(geometry,material,count){const mesh=api.Mesh(geometry,material);mesh.__raftThinCount=count;mesh.__raftThinMatrices=new Float32Array(count*16);mesh.setMatrixAt=(index,matrix)=>{if(index<0||index>=count)return;const mat=makeMatrix(B,matrix);mat.copyToArray(mesh.__raftThinMatrices,index*16);};mesh.instanceMatrix={needsUpdate:false};instanceMeshes.add(mesh);mesh.__raftFlushInstances=()=>{if(mesh.thinInstanceSetBuffer){mesh.thinInstanceSetBuffer('matrix',mesh.__raftThinMatrices,16,true);mesh.thinInstanceCount=count;}mesh.instanceMatrix.needsUpdate=false;};return mesh;},
      HemisphereLight:function(color,groundColor,intensity){const l=new B.HemisphericLight('raft-hemi-'+(++nodeCounter),new B.Vector3(0,1,0),scene);l.diffuse=toColor3(B,color);l.groundColor=toColor3(B,groundColor);l.intensity=intensity;lights.add(l);return l;},
      DirectionalLight:function(color,intensity){const l=new B.DirectionalLight('raft-sun-'+(++nodeCounter),new B.Vector3(-.4,-1,.5),scene);l.diffuse=toColor3(B,color);l.intensity=intensity;l.target=decorateNode(new B.TransformNode('raft-light-target-'+nodeCounter,scene));l.position.set(0,40,0);l.updateMatrixWorld=function(force){if(typeof l.computeWorldMatrix==='function')l.computeWorldMatrix(!!force);return l;};let cast=false,mapSize=1024,mapWidth=1024,mapHeight=1024;const applyFrustum=()=>{const left=Number(shadow.camera.left),right=Number(shadow.camera.right),top=Number(shadow.camera.top),bottom=Number(shadow.camera.bottom);if([left,right,top,bottom].every(Number.isFinite)){l.orthoLeft=left;l.orthoRight=right;l.orthoTop=top;l.orthoBottom=bottom;}l.shadowMinZ=Math.max(.1,Number(shadow.camera.near)||1);l.shadowMaxZ=Math.max(80,Number(shadow.camera.far)||120);l.autoUpdateExtends=false;l.forceProjectionMatrixCompute?.();};const shadow={mapSize:{set(w,h){mapWidth=Math.max(1,Number(w)||mapWidth);mapHeight=Math.max(1,Number(h)||mapHeight);mapSize=Math.max(mapWidth,mapHeight);if(l.__raftShadow){l.__raftShadow.dispose();l.__raftShadow=null;createShadow();}},get x(){return mapWidth;},get y(){return mapHeight;}},camera:{left:-24,right:24,top:24,bottom:-24,near:1,far:120,updateProjectionMatrix(){applyFrustum();}},bias:-.00012,normalBias:.035,map:{dispose(){}}};l.shadow=shadow;l.__raftEnsureShadow=()=>{if(!cast)return;if(!l.__raftShadow)createShadow();};function createShadow(){if(!B.ShadowGenerator)return;l.__raftShadow=new B.ShadowGenerator(mapSize,l);l.__raftShadow.bias=.00012;l.__raftShadow.normalBias=.035;l.__raftShadow.usePercentageCloserFiltering=true;l.__raftShadow.filteringQuality=coarse?B.ShadowGenerator.QUALITY_LOW:B.ShadowGenerator.QUALITY_HIGH;activeShadow=l.__raftShadow;activeShadowLight=l;applyFrustum();}Object.defineProperty(l,'castShadow',{get(){return cast;},set(v){cast=!!v;if(cast)createShadow();else if(l.__raftShadow){const old=l.__raftShadow;old.dispose();l.__raftShadow=null;if(activeShadow===old){activeShadow=null;activeShadowLight=null;}}}});l.__raftSyncDirection=()=>{const d=l.target.position.subtract(l.position);if(d.lengthSquared()>1e-5)l.direction.copyFrom(d.normalize());};lights.add(l);return l;},
      PointLight:function(color,intensity,distance,decay){const l=new B.PointLight('raft-point-'+(++nodeCounter),B.Vector3.Zero(),scene);l.diffuse=toColor3(B,color);l.intensity=intensity;l.range=distance||0;l.__raftDecay=decay;lights.add(l);return l;},
      Raycaster:class {constructor(){this.ray=null;}setFromCamera(coords,camera){const x=(coords.x||0),y=(coords.y||0);this.ray=scene.createPickingRay((x+1)*.5*engine.getRenderWidth(),(1-y)*.5*engine.getRenderHeight(),B.Matrix.Identity(),camera,false);}intersectObjects(objects,recursive){if(!this.ray)return[];const targets=new Set();for(const obj of objects||[]){if(!obj)continue;if(obj.getClassName?.()==='Mesh'||obj instanceof B.AbstractMesh)targets.add(obj);if(recursive&&obj.getChildMeshes)for(const c of obj.getChildMeshes(false))targets.add(c);}const hits=scene.multiPickWithRay(this.ray,m=>targets.has(m),false)||[];return hits.filter(h=>h.hit).sort((a,b)=>a.distance-b.distance).map(h=>({object:h.pickedMesh,distance:h.distance,point:h.pickedPoint}));}},
      Frustum:function(){return {intersectsSphere(){return true;},setFromProjectionMatrix(){}};},
      Sphere:function(center,radius){this.center=center||B.Vector3.Zero();this.radius=radius||1;this.intersectsSphere=()=>true;},
      DoubleSide:2, BackSide:1, AdditiveBlending:1, FogExp2:function(color,density){return {color:toColor3(B,color),density:Number(density)||0};},
      RepeatWrapping:1000, ClampToEdgeWrapping:1001, sRGBEncoding:3001, ACESFilmicToneMapping:4,
      RGBADepthPacking:3201
    };

    function createMaterial(opts,basic){const m=basic?new B.StandardMaterial('raft-basic-'+(++nodeCounter),scene):new B.PBRMaterial('raft-pbr-'+(++nodeCounter),scene);const color=toColor3(B,opts.color,new B.Color3(1,1,1));if(basic){m.disableLighting=true;m.diffuseColor=color;m.emissiveColor=color;}else{m.albedoColor=color;m.metallic=Number(opts.metalness)||0;m.roughness=opts.roughness===undefined?.8:clamp(opts.roughness,0,1);}m.alpha=opts.opacity===undefined?1:clamp(opts.opacity,0,1);if(opts.emissive!==undefined){m.__raftEmissiveBase=toColor3(B,opts.emissive);m.emissiveColor=m.__raftEmissiveBase.scale(Number(opts.emissiveIntensity)||1);m.__raftEmissiveIntensity=Number(opts.emissiveIntensity)||1;}if(opts.map){if(basic)m.diffuseTexture=opts.map;else m.albedoTexture=opts.map;}if(opts.normalMap)m.bumpTexture=opts.normalMap;if(opts.normalScale)m.bumpLevel=Math.max(Math.abs(opts.normalScale.x||0),Math.abs(opts.normalScale.y||0));if(opts.side!==undefined)m.backFaceCulling=opts.side!==api.DoubleSide;if(opts.transparent||m.alpha<1)m.transparencyMode=B.Material.MATERIAL_ALPHABLEND;if(opts.vertexColors)m.useVertexColors=true;if(opts.depthWrite===false)m.disableDepthWrite=true;if(opts.colorWrite===false)m.disableColorWrite=true;if(opts.wireframe)m.wireframe=true;aliasMaterial(m);return m;}
    function aliasMaterial(m){m.isMeshStandardMaterial=true;m.userData=m.userData||{};Object.defineProperties(m,{color:{configurable:true,get(){return m.albedoColor||m.diffuseColor;},set(v){const c=toColor3(B,v);if(m.albedoColor)m.albedoColor.copyFrom(c);else m.diffuseColor.copyFrom(c);}},map:{configurable:true,get(){return m.albedoTexture||m.diffuseTexture;},set(v){if(m.albedoColor)m.albedoTexture=v;else m.diffuseTexture=v;}},metalness:{configurable:true,get(){return m.metallic||0;},set(v){m.metallic=v;}},emissive:{configurable:true,get(){return m.__raftEmissiveBase||m.emissiveColor;},set(v){m.__raftEmissiveBase=toColor3(B,v);m.emissiveColor.copyFrom(m.__raftEmissiveBase.scale(m.__raftEmissiveIntensity??1));}},emissiveIntensity:{configurable:true,get(){return m.__raftEmissiveIntensity??1;},set(v){m.__raftEmissiveIntensity=Number(v)||0;if(m.emissiveColor)m.emissiveColor.copyFrom((m.__raftEmissiveBase||m.emissiveColor).scale(m.__raftEmissiveIntensity));}},transparent:{configurable:true,get(){return m.transparencyMode===B.Material.MATERIAL_ALPHABLEND;},set(v){m.transparencyMode=v?B.Material.MATERIAL_ALPHABLEND:B.Material.MATERIAL_OPAQUE;}},opacity:{configurable:true,get(){return m.alpha;},set(v){m.alpha=clamp(v,0,1);}},side:{configurable:true,get(){return m.backFaceCulling?0:api.DoubleSide;},set(v){m.backFaceCulling=v!==api.DoubleSide;}},bumpMap:{configurable:true,get(){return m.bumpTexture;},set(v){m.bumpTexture=v;}},bumpScale:{configurable:true,get(){return m.bumpLevel;},set(v){m.bumpLevel=Number(v)||0;}},envMap:{configurable:true,get(){return m.reflectionTexture;},set(v){m.reflectionTexture=v;}},envMapIntensity:{configurable:true,get(){return m.environmentIntensity??1;},set(v){m.environmentIntensity=Number(v)||0;}},normalScale:{configurable:true,get(){return new B.Vector2(m.bumpLevel||1,m.bumpLevel||1);},set(v){m.bumpLevel=Math.max(Math.abs(v.x||0),Math.abs(v.y||0));}},depthWrite:{configurable:true,get(){return !m.disableDepthWrite;},set(v){m.disableDepthWrite=!v;}},colorWrite:{configurable:true,get(){return !m.disableColorWrite;},set(v){m.disableColorWrite=!v;}},needsUpdate:{configurable:true,get(){return false;},set(){}}});}

    function createCanvasTexture(src){const tex=new B.DynamicTexture('raft-dynamic-texture-'+(++nodeCounter),src,scene,false,B.Texture.TRILINEAR_SAMPLINGMODE);tex.gammaSpace=true;tex.anisotropicFilteringLevel=4;const rep={_x:1,_y:1,set(x,y){this.x=x;this.y=y;}};const off={_x:0,_y:0,set(x,y){this.x=x;this.y=y;}};Object.defineProperties(rep,{x:{get(){return this._x;},set(v){this._x=Number(v)||0;tex.uScale=this._x;}},y:{get(){return this._y;},set(v){this._y=Number(v)||0;tex.vScale=this._y;}}});Object.defineProperties(off,{x:{get(){return this._x;},set(v){this._x=Number(v)||0;tex.uOffset=this._x;}},y:{get(){return this._y;},set(v){this._y=Number(v)||0;tex.vOffset=this._y;}}});Object.defineProperties(tex,{repeat:{configurable:true,get(){return rep;},set(v){rep.x=v.x;rep.y=v.y;}},offset:{configurable:true,get(){return off;},set(v){off.x=v.x;off.y=v.y;}},wrapS:{configurable:true,get(){return tex.uMode;},set(v){tex.uMode=v===api.RepeatWrapping?B.Texture.WRAP_ADDRESSMODE:B.Texture.CLAMP_ADDRESSMODE;}},wrapT:{configurable:true,get(){return tex.vMode;},set(v){tex.vMode=v===api.RepeatWrapping?B.Texture.WRAP_ADDRESSMODE:B.Texture.CLAMP_ADDRESSMODE;}},encoding:{configurable:true,get(){return tex.gammaSpace?api.sRGBEncoding:0;},set(v){tex.gammaSpace=v===api.sRGBEncoding;}},anisotropy:{configurable:true,get(){return tex.anisotropicFilteringLevel;},set(v){tex.anisotropicFilteringLevel=clamp(v,1,8);}}});/* Babylon DynamicTexture attaches the source canvas but requires update() to upload its pixels to the GPU. */tex.update(false);return tex;}

    function createShaderMaterial(opts){const name='raft-native-shader-'+(++nodeCounter);let vertex=String(opts.vertexShader||'attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 v; void main(void){v=normalize(position);gl_Position=worldViewProjection*vec4(position,1.0);}');let fragment=String(opts.fragmentShader||'precision highp float; varying vec3 v; void main(void){gl_FragColor=vec4(vec3(.4,.6,.8),1.0);}');const uniforms=opts.uniforms||{};const uniformsList=['worldViewProjection',...Object.keys(uniforms)];const shader=new B.ShaderMaterial(name,scene,{vertexSource:vertex,fragmentSource:fragment},{attributes:['position'],uniforms:uniformsList,needAlphaBlending:!!opts.transparent});shader.__raftUniforms=uniforms;shader.backFaceCulling=opts.side!==api.BackSide;shader.disableDepthWrite=opts.depthWrite===false;Object.defineProperties(shader,{fragmentShader:{configurable:true,get(){return fragment;},set(v){fragment=String(v);shader.shaderPath={vertexSource:vertex,fragmentSource:fragment};shader.markAsDirty(B.Material.AllDirtyFlag);}},vertexShader:{configurable:true,get(){return vertex;},set(v){vertex=String(v);shader.shaderPath={vertexSource:vertex,fragmentSource:fragment};shader.markAsDirty(B.Material.AllDirtyFlag);}},uniforms:{configurable:true,value:uniforms},needsUpdate:{configurable:true,get(){return false;},set(){}}});return shader;}

    function linePoints(geometry){const a=geometry?.attributes?.position?.array||new Float32Array(),lines=[];for(let i=0;i+5<a.length;i+=6)lines.push([new B.Vector3(a[i],a[i+1],a[i+2]),new B.Vector3(a[i+3],a[i+4],a[i+5])]);return lines;}
    function createLineSystem(geometry,material){const m=decorateNode(B.MeshBuilder.CreateLineSystem('raft-lines-'+(++nodeCounter),{lines:linePoints(geometry),updatable:true},scene));m.material=material||null;m.__raftGeometry=geometry;m.__raftLineSegments=true;geometry._nativeMeshes=geometry._nativeMeshes||new Set();geometry._nativeMeshes.add(m);nativeMeshes.add(m);if(geometry.dirty)dirtyGeometries.add(geometry);return m;}

    function flushGeometry(mesh,force=false){const g=mesh.__raftGeometry;if(!g||(!g.dirty&&!force))return;if(mesh.__raftLineSegments){B.MeshBuilder.CreateLineSystem(mesh.name,{lines:linePoints(g),instance:mesh,updatable:true},scene);}else{const kindMap={position:B.VertexBuffer.PositionKind,normal:B.VertexBuffer.NormalKind,uv:B.VertexBuffer.UVKind,color:B.VertexBuffer.ColorKind};for(const [name,attr]of Object.entries(g.attributes)){const kind=kindMap[name];if(!kind)continue;let data=attr.array;if(name==='color'&&attr.itemSize===3){const rgba=new Float32Array(attr.count*4);for(let i=0;i<attr.count;i++){rgba[i*4]=data[i*3];rgba[i*4+1]=data[i*3+1];rgba[i*4+2]=data[i*3+2];rgba[i*4+3]=1;}data=rgba;}if(mesh.isVerticesDataPresent(kind))mesh.updateVerticesData(kind,data,false,false);else mesh.setVerticesData(kind,data,true,name==='color'?4:attr.itemSize);}}g.dirty=false;for(const a of Object.values(g.attributes))a._needsUpdate=false;}
    function syncUniforms(mesh){const mat=mesh.material;if(!mat||!mat.__raftUniforms||!mat.setVector3)return;for(const [name,u]of Object.entries(mat.__raftUniforms)){const v=u&&u.value;if(v&&typeof v.x==='number')mat.setVector3(name,new B.Vector3(v.x,v.y,v.z));else if(v&&typeof v.r==='number')mat.setColor3(name,new B.Color3(v.r,v.g,v.b));else if(Number.isFinite(v))mat.setFloat(name,v);}}
    let shadowCasterDistance=coarse?42:120;const shadowCasterLimit=coarse?64:240;let shadowListAt=0,shadowListMeshCount=-1,shadowListX=NaN,shadowListZ=NaN;
    function refreshShadowCasters(force=false){if(!activeShadow)return;const sm=activeShadow.getShadowMap?.();if(!sm)return;const now=performance.now(),cam=scene.activeCamera,cp=cam?.globalPosition||cam?.position,meshCount=scene.meshes.length,moved=!cp||!Number.isFinite(shadowListX)||Math.hypot(cp.x-shadowListX,cp.z-shadowListZ)>(coarse?8:12);if(!force&&meshCount===shadowListMeshCount&&!moved&&now-shadowListAt<(coarse?1100:650))return;const maxSq=shadowCasterDistance*shadowCasterDistance,candidates=[];for(const m of scene.meshes){if(!m.castShadow||!m.isEnabled()||!m.isVisible)continue;let center=null;try{center=m.getBoundingInfo?.().boundingSphere?.centerWorld||m.getAbsolutePosition?.()||m.position;}catch(_){}let d2=0;if(cp&&center){const dx=center.x-cp.x,dy=center.y-cp.y,dz=center.z-cp.z;d2=dx*dx+dy*dy+dz*dz;if(d2>maxSq)continue;}candidates.push({mesh:m,d2});}candidates.sort((a,b)=>a.d2-b.d2);sm.renderList=candidates.slice(0,shadowCasterLimit).map(x=>x.mesh);shadowListAt=now;shadowListMeshCount=meshCount;if(cp){shadowListX=cp.x;shadowListZ=cp.z;}}
    function setShadowOptions(config){if(config===false){scene.shadowsEnabled=false;shadowMap.enabled=false;return false;}if(config){shadowMap.enabled=config.enabled!==false;scene.shadowsEnabled=shadowMap.enabled;const requested=Number(config.distance),maximum=coarse?42:120;shadowCasterDistance=Number.isFinite(requested)?clamp(requested,coarse?24:36,maximum):maximum;if(activeShadowLight){const light=activeShadowLight,half=shadowCasterDistance*.5;light.shadowFrustumSize=shadowCasterDistance;light.orthoLeft=-half;light.orthoRight=half;light.orthoTop=half;light.orthoBottom=-half;light.shadowMinZ=1;light.shadowMaxZ=Math.max(80,shadowCasterDistance*2.5);light.autoUpdateExtends=false;light.forceProjectionMatrixCompute?.();}if(activeShadow){activeShadow.bias=Number(config.bias)||.00012;activeShadow.normalBias=Number(config.normalBias)||.035;activeShadow.usePercentageCloserFiltering=!!config.soft;}shadowListAt=0;shadowListMeshCount=-1;if(shadowMap.enabled)shadowMap.needsUpdate=true;}return true;}
    function setReflectionProbe(config){if(!config||config===false||!config.enabled){if(reflectionProbe){reflectionProbe.dispose();reflectionProbe=null;}for(const m of scene.meshes){if(m.material?.reflectionTexture)m.material.reflectionTexture=null;}return false;}if(!B.ReflectionProbe)return false;const size=clamp(config.size||128,64,512);if(!reflectionProbe){reflectionProbe=new B.ReflectionProbe('raft-native-reflection',size,scene);reflectionProbe.refreshRate=coarse?240:120;}reflectionProbe.renderList=scene.meshes.filter(m=>m!==config.water&&m.isEnabled());for(const m of scene.meshes){const mat=m.material;if(mat&&('reflectionTexture'in mat))mat.reflectionTexture=reflectionProbe.cubeTexture;}return true;}

    const renderer={version:VERSION,isBabylonRenderer:true,isBabylonNative:true,domElement:canvas,engine,scene,camera,shadowMap,outputEncoding:null,toneMapping:null,
      render(){if(disposed)return;scene.fogColor=fog.color;scene.fogDensity=fog.density;scene.shadowsEnabled=!!shadowMap.enabled;if(dirtyGeometries.size){for(const g of Array.from(dirtyGeometries)){if(!g||g.disposed){dirtyGeometries.delete(g);continue;}for(const m of g._nativeMeshes||[])if(m&&!m.isDisposed?.())flushGeometry(m,true);g.dirty=false;}}if(uniformMeshes.size)for(const m of uniformMeshes){if(!m||m.isDisposed?.()){uniformMeshes.delete(m);continue;}syncUniforms(m);}if(instanceMeshes.size)for(const m of instanceMeshes){if(!m||m.isDisposed?.()){instanceMeshes.delete(m);continue;}if(m.instanceMatrix?.needsUpdate)m.__raftFlushInstances?.();}for(const l of lights){if(l.__raftSyncDirection)l.__raftSyncDirection();l.__raftEnsureShadow?.();}if(shadowMap.needsUpdate){refreshShadowCasters(false);if(activeShadow?.getShadowMap())activeShadow.getShadowMap().refreshRate=1;}else if(activeShadow?.getShadowMap())activeShadow.getShadowMap().refreshRate=2;scene.render();renderFrame++;shadowMap.needsUpdate=false;return renderFrame;},
      setPixelRatio(v){const pr=clamp(v||1,.5,coarse?1.25:2.25);engine.setHardwareScalingLevel(1/pr);renderer.pixelRatio=pr;},setSize(w,h){if(canvas.width!==w||canvas.height!==h)engine.resize();camera.aspect=(Number(w)||1)/(Number(h)||1);},setClearColor(c,a=1){const col=toColor3(B,c);scene.clearColor=new B.Color4(col.r,col.g,col.b,a);},getContext(){return engine._gl||canvas.getContext('webgl2')||canvas.getContext('webgl');},getRenderTarget(){return null;},setRenderTarget(){return null;},setShadowOptions,setReflectionProbe,getStats(){return {renderFrame,meshes:scene.meshes.length,lights:scene.lights.length,engine:'Babylon.js native',version:B.Engine.Version||'9.x'};},getShadowStats(){return {enabled:!!(shadowMap.enabled&&activeShadow),casters:activeShadow?.getShadowMap()?.renderList?.length||0,generator:!!activeShadow,distance:shadowCasterDistance,lightFrustum:activeShadowLight?.shadowFrustumSize||0};},dispose(){if(disposed)return;disposed=true;if(reflectionProbe)reflectionProbe.dispose();activeShadow?.dispose();originalSceneDispose();engine.dispose();}};
    Object.defineProperty(renderer,'toneMappingExposure',{get(){return exposure;},set(v){exposure=clamp(v,.1,4);if(scene.imageProcessingConfiguration)scene.imageProcessingConfiguration.exposure=exposure;}});
    renderer.setPixelRatio(options.pixelRatio||1);
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer.contextLost=true;});
    canvas.addEventListener('webglcontextrestored',()=>{renderer.contextLost=false;shadowMap.needsUpdate=true;});
    const onResize=()=>{engine.resize();camera.aspect=(canvas.clientWidth||innerWidth)/(canvas.clientHeight||innerHeight);camera.getProjectionMatrix(true);};root.addEventListener('resize',onResize);
    const oldDispose=renderer.dispose;renderer.dispose=function(){root.removeEventListener('resize',onResize);oldDispose();};

    state={B,scene,engine,camera,renderer,api,coarse,nativeMeshes,geometries,lights};
    root.RAFT_RENDERER_STATUS={backend:'babylon-native',version:B.Engine.Version||'9.x',main:true,three:false};
    diagnostics?.complete('SCENE_INITIALIZATION', 'BABYLON.Scene + camera');
    return renderer;
  }

  const apiProxy={};
  Object.defineProperty(apiProxy,'active',{get(){return !!state;}});
  Object.defineProperty(apiProxy,'version',{get(){return VERSION;}});
  apiProxy.createRenderer=createRuntime;
  apiProxy.getApi=()=>{if(!state)throw new Error('Babylon native runtime belum diinisialisasi');return state.api;};
  root.RAFT_BABYLON_NATIVE=apiProxy;
})(typeof window!=='undefined'?window:globalThis);
