/* JavaScript utama Raft Survival. Blok inline digabung berurutan. */

let wf=0;const COARSE=matchMedia('(pointer:coarse)').matches,PMX=COARSE?1.75:2.25,T=THREE,$=i=>document.getElementById(i),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cp=(v,a=-1,b=1)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a);
const R=new T.WebGLRenderer({antialias:!COARSE,powerPreference:'high-performance'});R.setSize(innerWidth,innerHeight);R.setPixelRatio(Math.min(devicePixelRatio,PMX));
const RENDER_DIAG_CORE=window.RAFT?.renderDiagnosticsCore||null;const RENDER_DIAG=RENDER_DIAG_CORE?.create?.({targetFps:COARSE?30:60,publishIntervalMs:1000,onPublish:snapshot=>{window.RAFT_PERF_STATS=snapshot}})||null;const GPU_TIMER=RENDER_DIAG_CORE?.createGpuTimer?.(R.getContext())||null;if(RENDER_DIAG)RENDER_DIAG.setGpuTimerAvailable(!!GPU_TIMER?.available);window.RAFT_GPU_TIMER_QUERY=GPU_TIMER;
R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1;R.shadowMap.enabled=true;R.shadowMap.autoUpdate=false;R.domElement.id='raftScene';R.domElement.setAttribute('aria-label','Raft 3D scene');R.setClearColor(0x8bbbd3,1);document.body.prepend(R.domElement);
// Three.js r128 does not calculate an InstancedMesh bound from all instance matrices.
// Build one conservative local-space sphere so each whole instance batch can be frustum-culled safely.
function setInstancedFrustumBounds(mesh){
 if(!mesh||!mesh.isInstancedMesh||!mesh.instanceMatrix||!mesh.count)return false;
 const source=mesh.geometry;if(!source.boundingSphere&&source.computeBoundingSphere)source.computeBoundingSphere();
 const baseRadius=source.boundingSphere&&Number.isFinite(source.boundingSphere.radius)?source.boundingSphere.radius:1;
 const arr=mesh.instanceMatrix.array,centers=[],box=new T.Box3(),matrix=new T.Matrix4(),center=new T.Vector3();let maxRadius=0;
 for(let i=0;i<mesh.count;i++){
  matrix.fromArray(arr,i*16);center.setFromMatrixPosition(matrix);centers.push(center.clone());box.expandByPoint(center);
  const e=matrix.elements,sx=Math.hypot(e[0],e[1],e[2]),sy=Math.hypot(e[4],e[5],e[6]),sz=Math.hypot(e[8],e[9],e[10]);
  maxRadius=Math.max(maxRadius,baseRadius*Math.max(sx,sy,sz));
 }
 const origin=box.getCenter(new T.Vector3());let radius=0;for(const point of centers)radius=Math.max(radius,point.distanceTo(origin)+maxRadius);
 // Clone to avoid sharing a different island/animal batch's bounds through a common geometry.
 mesh.geometry=source.clone();mesh.geometry.boundingSphere=new T.Sphere(origin,Math.max(radius,.01));mesh.frustumCulled=true;mesh.userData=mesh.userData||{};mesh.userData.raftInstanceBoundsReady=true;return true;
}
let raftFrameError=null,raftFrameErrorAt=0,raftDiagnosticNode=null;
function reportRaftFrameError(stage,error){const message=String(error&&error.message||error||'Unknown error').slice(0,240);raftFrameError={stage,message,at:Date.now()};if(Date.now()-raftFrameErrorAt>2500){raftFrameErrorAt=Date.now();console.error('[RAFT render '+stage+']',error)}window.RAFT_RENDER_DIAGNOSTICS=raftFrameError;if(!raftDiagnosticNode){raftDiagnosticNode=document.createElement('div');raftDiagnosticNode.id='raftRenderDiagnostic';raftDiagnosticNode.style.cssText='position:fixed;left:10px;right:10px;top:calc(58px + env(safe-area-inset-top,0px));z-index:100010;padding:8px 11px;border:1px solid #efb45b;border-radius:9px;background:rgba(30,18,8,.94);color:#fff;font:12px/1.45 system-ui,sans-serif;white-space:normal;pointer-events:none;display:none';document.body.appendChild(raftDiagnosticNode)}raftDiagnosticNode.style.display='block';raftDiagnosticNode.textContent='Peringatan '+stage+': '+message+' · scene tetap dicoba digambar.'}
function clearRaftFrameError(){raftFrameError=null;window.RAFT_RENDER_DIAGNOSTICS=null;if(raftDiagnosticNode)raftDiagnosticNode.style.display='none'}
R.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();reportRaftFrameError('WebGL context lost','GPU menghentikan konteks grafis. Coba muat ulang halaman atau turunkan preset grafis.')});
R.domElement.addEventListener('webglcontextrestored',()=>{try{S.traverse(o=>{const m=o.material;if(!m)return;(Array.isArray(m)?m:[m]).forEach(x=>{if(x)x.needsUpdate=true})});R.setSize(innerWidth,innerHeight);R.shadowMap.needsUpdate=true;clearRaftFrameError()}catch(e){reportRaftFrameError('context restore',e)}});
const S=new T.Scene(),C=new T.PerspectiveCamera(72,innerWidth/innerHeight,.1,10000),worldPositionScratch=new T.Vector3();const AMBIENT_EVENTS=window.RAFT_ENVIRONMENTAL_EVENTS?.create?.(T,S,{coarse:COARSE,seed:1198})||null;C.rotation.order='YXZ';S.add(C);
S.fog=new T.FogExp2(0xbcd6e8,.00012);
const sunD=V(.5,.42,-.7).normalize();
const skyShaders=window.RAFT_SHADERS;
if(!skyShaders||typeof skyShaders['sky.vert']!=='string'||typeof skyShaders['sky.frag']!=='string')throw new Error('Shader langit tidak terdaftar. Pastikan shaders/sky.js dimuat sebelum js/raft.js.');
const sky=new T.Mesh(new T.SphereGeometry(500,24,12),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
uniforms:{s:{value:sunD},hz:{value:new T.Color()},zn:{value:new T.Color()},t:{value:0},cv:{value:.2},ng:{value:0},rn:{value:0},fg:{value:0},ws:{value:1},sh:{value:0},ha:{value:0},mi:{value:1}},
vertexShader:skyShaders['sky.vert'],fragmentShader:skyShaders['sky.frag'],
defines:{RAFT_SKY_LOW:COARSE?1:0,FBN:COARSE?1:3}}));sky.userData.raftReflectionKeepMaterialSide=true;S.add(sky);
const HZ={d:new T.Color(.74,.87,.96),n:new T.Color(.035,.07,.15),s:new T.Color(1,.6,.35),g:new T.Color(.6,.64,.68)},ZN={d:new T.Color(.2,.46,.86),n:new T.Color(.006,.018,.06),s:new T.Color(.35,.4,.65),g:new T.Color(.42,.45,.52)},SUN_GOLD=new T.Color(0xffd6a0),SHADOW_COOL=new T.Color(0x465c69);
const WX=[{n:'Cerah',cv:.28,rn:0,fg:0,ws:1},{n:'Berawan',cv:.78,rn:0,fg:.00008,ws:1.15},{n:'Hujan',cv:.92,rn:.7,fg:.00014,ws:1.5},{n:'Badai',cv:1,rn:1,fg:.00022,ws:1.9},{n:'Berkabut',cv:.55,rn:0,fg:.00062,ws:.8}];
let wtgt=WX[0],wtm=45,wea={cv:.28,rn:0,fg:0,ws:1},lg=0,tod=.3,dayN=1;
const NR=COARSE?220:500,rg=new T.BufferGeometry(),rp=new Float32Array(NR*6),rx=new Float32Array(NR*3);for(let i=0;i<NR;i++){rx[i*3]=rnd(-14,14);rx[i*3+1]=rnd(-4,14);rx[i*3+2]=rnd(-14,14)}rg.setAttribute('position',new T.BufferAttribute(rp,3));
const rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:0xcfdbe8,transparent:true,opacity:.4}));rain.frustumCulled=false;rain.userData.raftAlwaysRender=true;rain.visible=false;S.add(rain);
const gpuRain=window.RAFT_GPU_PARTICLES?.createRain?.(T,COARSE?128:256);if(gpuRain)S.add(gpuRain);
const hemi=new T.HemisphereLight(0xcfe6ff,0x1d4a66,.75);hemi.groundColor.set(0x33495a);S.add(hemi);
const sun=new T.DirectionalLight(0xfff0d0,1.6);sun.position.copy(sunD).multiplyScalar(40);sun.castShadow=true;sun.shadow.mapSize.set(COARSE?512:2048,COARSE?512:2048);
Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:160});sun.shadow.bias=-.00008;sun.shadow.normalBias=.026;sun.shadow.radius=2.1;sun.shadow.camera.updateProjectionMatrix();S.add(sun);S.add(sun.target);sun.target.position.set(1.5,0,1.5);const moon=new T.DirectionalLight(0x8fa8e0,0);S.add(moon);
// ===== AIR =====
let WS=1,NG=0;const wh=(x,z,t)=>WS*(Math.sin(x*.08+z*.05+t*.6)*.4+Math.sin(x*.21+t*1.1)*.3+Math.sin(z*.17+t*.9+1)*.25+Math.sin((x+z)*.45+t*1.9)*.1+Math.sin((x-z*.7)*.9+t*2.6)*.045);
const WSEG=COARSE?32:64,WG=new T.PlaneGeometry(240,240,WSEG,WSEG);WG.rotateX(-Math.PI/2);const WB=WG.attributes.position.array.slice(),wp=WG.attributes.position,CS=240/WSEG,wn=WG.attributes.normal;
const wc=new Float32Array(WB.length);WG.setAttribute('color',new T.BufferAttribute(wc,3));
const nmT=(()=>{const n=128,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),im=g.createImageData(n,n),K2=6.2832,H=(x,y)=>Math.sin(x*K2*3/n+Math.sin(y*K2*2/n)*2)*.5+Math.sin((x+y)*K2*5/n)*.3+Math.sin((x-y*2)*K2*7/n+1)*.2+Math.sin(y*K2*9/n+x*K2*2/n)*.12;
for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=H(x+1,y)-H(x-1,y),dy=H(x,y+1)-H(x,y-1),l=Math.hypot(dx,dy,.5),i=(y*n+x)*4;im.data[i]=(-dx/l*.5+.5)*255;im.data[i+1]=(-dy/l*.5+.5)*255;im.data[i+2]=(.5/l*.5+.5)*255;im.data[i+3]=255}
g.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(70,70);t.name='raft-ocean-wave-normal';return t})();
const maxTextureAnisotropy=ceiling=>window.RAFT?.graphicsCore?.maxAnisotropy?.(R,ceiling)||1;
const makeWaterPbrTexture=(channel)=>{const core=window.RAFT&&window.RAFT.pbrCore;if(!core||!core.textureData)return null;const size=COARSE?64:128,tex=new T.DataTexture(core.textureData('water',channel,size,731),size,size,T.RGBAFormat);tex.name='raft-ocean-water-'+channel;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(70,70);tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=maxTextureAnisotropy(COARSE?2:4);tex.encoding=channel==='albedo'?T.sRGBEncoding:T.LinearEncoding;tex.needsUpdate=true;return tex};
const waterAlbedo=makeWaterPbrTexture('albedo'),waterRoughness=makeWaterPbrTexture('roughness');
const W=new T.Mesh(WG,new T.MeshPhysicalMaterial({color:0xffffff,map:waterAlbedo,vertexColors:true,normalMap:nmT,roughnessMap:waterRoughness,normalScale:new T.Vector2(.28,.28),roughness:COARSE?.18:.16,metalness:.015,clearcoat:COARSE?.34:.68,clearcoatRoughness:COARSE?.22:.16,ior:1.333,reflectivity:.42,transparent:true,opacity:.96,depthWrite:false,side:T.DoubleSide}));W.name='raft-ocean-water';W.material.name='raft-ocean-water';W.renderOrder=2;S.add(W);
// ===== TEKSTUR & GEOMETRI =====
const woodT=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.scale(2,2);g.fillStyle='#8f693b';g.fillRect(0,0,256,256);
for(let i=0;i<300;i++){const x=Math.random()*256;g.strokeStyle=`rgba(${30+Math.random()*40|0},${18+Math.random()*20|0},8,${.06+Math.random()*.2})`;g.lineWidth=.5+Math.random()*2.2;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+rnd(-5,5),85,x+rnd(-5,5),170,x+rnd(-3,3),256);g.stroke()}
const t=new T.CanvasTexture(c);t.name='raft-wood-albedo';t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=maxTextureAnisotropy(4);return t})();
const GE={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,20),sph:new T.SphereGeometry(.5,22,16),tor:new T.TorusGeometry(.5,.06,8,24)};
const PMC={},WOODC=new Set([0x9a7444,0x6e4f2d,0x8a6439,0x5e4224,0x7a5630,0x7a5a46,0x6f4a33,0xa37a48]);
function pm(col,r=.8,me=0){const k=col+'_'+r+'_'+me;if(PMC[k])return PMC[k];let m;if(WOODC.has(col)){const lum=(((col>>16)&255)*.3+((col>>8)&255)*.59+(col&255)*.11)/(0x9a*.3+0x74*.59+0x44*.11);m=new T.MeshStandardMaterial({map:woodT,color:new T.Color(0xf0e4d4).multiplyScalar(Math.min(1.1,lum)),roughness:Math.max(r,.8),metalness:0})}else m=new T.MeshStandardMaterial({color:col,roughness:r,metalness:me});return PMC[k]=m}
function bake(root){root.updateMatrixWorld(true);const inv=new T.Matrix4().copy(root.matrixWorld).invert(),B=new Map(),del=[],mm=new T.Matrix4();
root.traverse(o=>{if(!o.isMesh)return;for(let p=o;p&&p!==root;p=p.parent)if(p.userData.keep)return;const g=o.geometry,gg=g.index?g.toNonIndexed():g.clone();gg.applyMatrix4(mm.multiplyMatrices(inv,o.matrixWorld));let b=B.get(o.material);if(!b)B.set(o.material,b={p:[],n:[],u:[],c:[]});const pa=gg.attributes.position;b.p.push(pa.array);b.n.push(gg.attributes.normal.array);b.u.push(gg.attributes.uv?gg.attributes.uv.array:new Float32Array(pa.count*2));
// Pertahankan vertex-color (contohnya gradasi helai daun) ketika mesh digabung.
if(o.material&&o.material.vertexColors){const ca=gg.attributes.color,colors=new Float32Array(pa.count*3);if(ca){for(let i=0;i<pa.count;i++){colors[i*3]=ca.getX(i);colors[i*3+1]=ca.getY(i);colors[i*3+2]=ca.getZ(i)}}else colors.fill(1);b.c.push(colors)}del.push(o)});
del.forEach(o=>o.parent.remove(o));
const cat=a=>{let n=0;a.forEach(x=>n+=x.length);const r=new Float32Array(n);let i=0;a.forEach(x=>{r.set(x,i);i+=x.length});return r};
B.forEach((b,m)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(cat(b.p),3));g.setAttribute('normal',new T.BufferAttribute(cat(b.n),3));g.setAttribute('uv',new T.BufferAttribute(cat(b.u),2));if(m&&m.vertexColors)g.setAttribute('color',new T.BufferAttribute(cat(b.c),3));const me=new T.Mesh(g,m);me.castShadow=me.receiveShadow=true;root.add(me)});return root}
function part(g,col,sx,sy,sz,x=0,y=0,z=0,r=.8,me=0){const o=new T.Mesh(GE[g],pm(col,r,me));o.scale.set(sx,sy,sz);o.position.set(x,y,z);o.castShadow=true;return o}
const WM=[0xffffff,0xe6d6c4,0xf3e3d0,0xcdbba5].map(c=>new T.MeshStandardMaterial({map:woodT,color:c,roughness:.85}));
function tile(){const g=new T.Group();for(let k=0;k<5;k++){const p=new T.Mesh(GE.box,WM[k%4]);p.scale.set(.58,.18,3.0);p.position.set(-1.2+k*.6,.1,0);p.castShadow=p.receiveShadow=true;g.add(p)}
for(const z of[-1,1]){const b=new T.Mesh(GE.box,WM[3]);b.scale.set(3,.14,.22);b.position.set(0,-.04,z);g.add(b)}
for(const x of[-1,1]){const b=part('cyl',0x2f6fb0,.7,.7,.7,x,-.2,0,.5);b.rotation.x=Math.PI/2;g.add(b)}return g}
function table(){const g=new T.Group();g.add(part('box',0x9a7444,1.5,.1,1,0,.95,0));for(const[x,z]of[[-.65,-.4],[.65,-.4],[-.65,.4],[.65,.4]])g.add(part('box',0x6e4f2d,.1,.95,.1,x,.5,z));g.add(part('box',0x555a60,.5,.12,.2,.3,1.06,0,.4,.8),part('cyl',0xcc3b2c,.25,.2,.25,-.4,1.1,.1));return g}
function fence(){const g=new T.Group();g.add(part('box',0x8a6439,2.9,.1,.1,0,.9,0),part('box',0x8a6439,2.9,.1,.1,0,.55,0));for(const x of[-1.4,0,1.4])g.add(part('box',0x6e4f2d,.1,1,.1,x,.5,0));return g}
const WH=2.85;
function boards(g,x0,x1,y0,y1,t=.16,z=0){const n=Math.max(1,Math.round((x1-x0)/.5)),w=(x1-x0)/n;for(let i=0;i<n;i++){const b=new T.Mesh(GE.box,WM[(i+((x0*2|0)&3)+4)%4]);b.scale.set(w*.985,y1-y0,t);b.position.set(x0+w*(i+.5),(y0+y1)/2,z);b.castShadow=b.receiveShadow=true;g.add(b)}}
function frameW(g){g.add(part('box',0x5e4224,3.04,.14,.22,0,.07,0),part('box',0x5e4224,3.04,.14,.22,0,WH-.07,0),part('box',0x5e4224,.12,WH,.22,-1.46,WH/2,0),part('box',0x5e4224,.12,WH,.22,1.46,WH/2,0))}
function wallM(){const g=new T.Group();boards(g,-1.5,1.5,0,WH);frameW(g);return g}
function winM(){const g=new T.Group(),fm=0x5e4224;boards(g,-1.5,-.85,0,WH);boards(g,.85,1.5,0,WH);boards(g,-.85,.85,0,.95);boards(g,-.85,.85,2.15,WH);frameW(g);
g.add(part('box',fm,.09,1.3,.24,-.85,1.55,0),part('box',fm,.09,1.3,.24,.85,1.55,0),part('box',fm,1.79,.09,.24,0,.95,0),part('box',fm,1.79,.09,.24,0,2.15,0),part('box',fm,.05,1.2,.06,0,1.55,0),part('box',fm,1.7,.05,.06,0,1.55,0),part('box',0x7a5630,1.95,.07,.34,0,.93,.05));
const gl=new T.Mesh(GE.box,new T.MeshStandardMaterial({color:0xbfe6ff,roughness:.05,metalness:.1,transparent:true,opacity:.32,depthWrite:false}));gl.scale.set(1.7,1.2,.03);gl.position.set(0,1.55,0);g.add(gl);return g}
function doorM(){const g=new T.Group(),fm=0x5e4224;boards(g,-1.5,-.55,0,WH);boards(g,.55,1.5,0,WH);boards(g,-.55,.55,2.3,WH);frameW(g);
g.add(part('box',fm,.08,2.34,.24,-.56,1.17,0),part('box',fm,.08,2.34,.24,.56,1.17,0),part('box',fm,1.2,.08,.24,0,2.32,0));
const pv=new T.Group();pv.userData.keep=1;pv.position.set(-.52,0,0);const p=new T.Mesh(GE.box,new T.MeshStandardMaterial({map:woodT,color:0xb08a58,roughness:.8}));p.scale.set(1.04,2.26,.09);p.position.set(.52,1.13,0);p.castShadow=true;pv.add(p);
for(const y of[.45,1.8])pv.add(part('box',0x5e4224,.98,.1,.11,.52,y,0));
pv.add(part('sph',0xd8b04a,.1,.1,.1,.93,1.1,.07,.3,.9),part('sph',0xd8b04a,.1,.1,.1,.93,1.1,-.07,.3,.9));g.add(pv);g.userData.panel=pv;return g}
function pillarM(){const g=new T.Group(),sh=new T.Mesh(new T.CylinderGeometry(.2,.22,WH,14),new T.MeshStandardMaterial({map:woodT,color:0xcdb08a,roughness:.85}));sh.position.y=WH/2;sh.castShadow=true;g.add(sh);
g.add(part('box',0x5e4224,.56,.14,.56,0,.07,0),part('box',0x5e4224,.56,.14,.56,0,WH-.07,0));
for(const y of[.9,1.9]){const r=new T.Mesh(GE.tor,new T.MeshStandardMaterial({color:0x4a3a28,roughness:.9}));r.rotation.x=Math.PI/2;r.scale.set(.45,.45,2.2);r.position.y=y;g.add(r)}return g}
function stairsM(){const g=new T.Group();for(let n=0;n<6;n++){const h=(n+1)*.5,b=new T.Mesh(GE.box,WM[n%4]);b.scale.set(.5,h,2.6);b.position.set(-1.25+n*.5,h/2,0);b.castShadow=b.receiveShadow=true;g.add(b);g.add(part('box',0x5e4224,.06,.05,2.6,-1.03+n*.5,h+.01,0))}
for(const z of[-1.35,1.35])for(let n=0;n<6;n++)g.add(part('box',0x6e4f2d,.5,(n+1)*.5,.1,-1.25+n*.5,(n+1)*.25,z));return g}
function floorM(){const g=new T.Group();for(let k=0;k<5;k++){const p=new T.Mesh(GE.box,WM[k%4]);p.scale.set(.58,.15,3);p.position.set(-1.2+k*.6,WH+.075,0);p.castShadow=p.receiveShadow=true;g.add(p)}for(const z of[-1.45,1.45])g.add(part('box',0x5e4224,3.04,.12,.14,0,WH-.04,z));return g}
function sorterM(){const g=new T.Group(),mt=new T.MeshStandardMaterial({color:0x59616b,roughness:.45,metalness:.7});
const body=new T.Mesh(GE.box,mt);body.scale.set(1.7,.95,1.1);body.position.y=.475;body.castShadow=true;g.add(body);g.add(part('box',0x3a4048,1.78,.08,1.18,0,.97,0,.4,.8));
const hop=new T.Mesh(new T.CylinderGeometry(.62,.3,.5,16,1,true),new T.MeshStandardMaterial({color:0x8a9099,roughness:.35,metalness:.85,side:T.DoubleSide}));hop.position.set(-.4,1.25,0);hop.castShadow=true;g.add(hop);
g.add(part('box',0x1f2328,1.5,.06,.5,.1,1.03,.3));
[[0x9a6a3c,-.6],[0x2d7fc1,-.2],[0x3fa04a,.2],[0x8a4fb0,.6]].forEach(([c,x])=>{g.add(part('box',c,.34,.34,.3,x,.3,.7,.5,.2),part('box',0x15181c,.28,.2,.04,x,.34,.86));const l=new T.Mesh(GE.sph,new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.9}));l.scale.setScalar(.09);l.position.set(x,.78,.56);g.add(l)});
const cog=new T.Group();cog.userData.keep=1;cog.position.set(.55,1.15,.4);const cb=new T.Mesh(new T.CylinderGeometry(.2,.2,.08,16),new T.MeshStandardMaterial({color:0xd8b04a,metalness:.8,roughness:.3}));cb.rotation.x=Math.PI/2;cog.add(cb);
for(let i=0;i<8;i++){const t=part('box',0xd8b04a,.1,.1,.08,Math.cos(i*.7854)*.24,Math.sin(i*.7854)*.24,0,.3,.8);t.rotation.z=i*.7854;cog.add(t)}g.add(cog);g.userData.cog=cog;return g}
function purifierM(){const g=new T.Group();
 g.add(part('box',0x765332,1.05,.12,.8,0,.08,0),part('box',0x5e4224,.12,.9,.12,-.4,.48,-.28),part('box',0x5e4224,.12,.9,.12,.4,.48,-.28),part('box',0x5e4224,.12,.9,.12,-.4,.48,.28),part('box',0x5e4224,.12,.9,.12,.4,.48,.28));
 const jar=new T.Mesh(new T.CylinderGeometry(.28,.32,.65,18),new T.MeshStandardMaterial({color:0x8fd7f2,transparent:true,opacity:.62,roughness:.12}));jar.position.set(0,.52,0);g.add(jar);
 g.add(part('cyl',0x397eaa,.34,.06,.34,0,.86,0,.35,.4),part('box',0xd8dce0,.42,.04,.42,0,.9,0,.3,.8),part('box',0x8fd7f2,.18,.05,.18,0,.93,0,.2,.1));return g}
function grillM(){const g=new T.Group();
 for(const x of[-.42,.42])for(const z of[-.3,.3])g.add(part('box',0x45484d,.07,.75,.07,x,.37,z,.35,.85));
 g.add(part('box',0x45484d,1.05,.09,.82,0,.78,0,.35,.9),part('box',0x25282b,.92,.05,.68,0,.86,0,.25,.8));
 for(let i=0;i<7;i++)g.add(part('cyl',0x9da3aa,.025,.025,.68,-.39+i*.13,.91,0,.2,.8));
 g.add(part('cyl',0xd66a27,.12,.16,.12,-.2,.25,0,.5),part('cyl',0xf0a13a,.09,.21,.09,.08,.28,.05,.4));return g}
function researchM(){const g=table();g.add(part('box',0x3c3025,.48,.07,.34,-.35,1.18,.05,.5));for(let i=0;i<3;i++)g.add(part('box',[0x8d493e,0x385d7b,0x557244][i],.18,.035,.24,-.58+i*.2,1.24,.05,.6));g.add(part('cyl',0xd8b04a,.12,.025,.12,.48,1.16,-.18,.35,.8));return g}
function storageM(){const g=new T.Group();g.add(part('box',0x79532f,1.15,.7,.82,0,.38,0),part('box',0x9a7444,1.2,.13,.88,0,.78,0),part('box',0x5e4224,.08,.8,.9,-.55,.4,0),part('box',0x5e4224,.08,.8,.9,.55,.4,0),part('box',0xc49a55,.09,.2,.05,0,.62,.45,.3,.8),part('box',0xc49a55,.12,.06,.05,0,.5,.47,.3,.8));return g}
function smelterM(){const g=new T.Group(),mt=pm(0x59616b,.5,.75);g.add(part('cyl',0x59616b,.72,.95,.72,0,.48,0,.45,.75),part('cyl',0x33383e,.76,.1,.76,0,.93,0,.4,.7),part('cyl',0x24272b,.45,.05,.45,0,.99,0,.35,.65),part('box',0x25282b,.55,.2,.12,0,.32,.36,.4,.5),part('sph',0xe4772c,.17,.17,.08,0,.34,.43,.3),part('sph',0xffc45a,.09,.1,.05,.04,.4,.47,.25));return g}
function netM(){const g=new T.Group();for(const y of[.05,.7])g.add(part('box',0x8a6439,1.35,.07,.07,0,y,0),part('box',0x8a6439,.07,.07,1.25,-.64,y,0),part('box',0x8a6439,.07,.07,1.25,.64,y,0));for(let i=0;i<=8;i++){const x=-.62+i*.155;g.add(part('box',0x9b8b69,.018,.65,.018,x,.37,0,.2));const z=-.58+i*.145;g.add(part('box',0x9b8b69,1.27,.65,.018,0,.37,z,.2))}return g}
function plotM(){const g=new T.Group();g.add(part('box',0x6e4f2d,1.35,.32,1.05,0,.18,0),part('box',0x49351f,1.18,.1,.9,0,.39,0));for(let i=0;i<4;i++){const stem=part('cyl',0x3b7b37,.035,.42,.035,-.38+i*.25,.64,0,.6);stem.rotation.z=(i%2?-.25:.25);g.add(stem);g.add(part('sph',i%2?0x5ca74c:0x7aaf45,.16,.11,.15,-.4+i*.25,.82,.02,.6))}return g}
function sailM(){const g=new T.Group(),mast=part('cyl',0x6e4f2d,.09,2.6,.09,-.48,1.25,0,.6);g.add(mast);const pivot=new T.Group();pivot.userData.keep=1;pivot.position.set(.2,1.25,0);const sail=part('box',0xd9d1b9,.055,1.82,1.34,0,0,0,.84);sail.rotation.z=-.035;const yard=part('box',0x6e4f2d,.065,.065,1.52,0,.82,0,.52);const boom=part('box',0x6e4f2d,.06,.06,1.34,0,-.84,0,.52);pivot.add(sail,yard,boom);g.add(pivot);g.userData.sailPivot=pivot;g.userData.sailCloth=sail;return g}
function anchorM(){const g=new T.Group();g.add(part('cyl',0x737b84,.09,.9,.09,0,.45,0,.3,.8),part('box',0x737b84,.8,.1,.12,0,.82,0,.3,.8),part('box',0x737b84,.12,.42,.12,-.32,.65,0,.3,.8),part('box',0x737b84,.12,.42,.12,.32,.65,0,.3,.8),part('tor',0x737b84,.27,.08,.08,0,.04,0,.3,.8));return g}
function potM(){const g=new T.Group();g.add(part('cyl',0x48515a,.58,.55,.58,0,.38,0,.35,.8),part('cyl',0x252a30,.62,.08,.62,0,.69,0,.35,.8),part('cyl',0x9da3aa,.16,.08,.16,0,.78,0,.3,.8));for(let i=0;i<3;i++){const a=i*2.094;g.add(part('box',0x5e4224,.07,.65,.07,Math.cos(a)*.38,.32,Math.sin(a)*.38,.3))}return g}
function juicerM(){const g=new T.Group();g.add(part('box',0x6e4f2d,.9,.12,.65,0,.08,0),part('box',0x59616b,.62,.45,.5,0,.38,0,.4,.6),part('cyl',0x8fd7f2,.22,.55,.22,0,.66,0,.18,.1),part('cyl',0x9da3aa,.25,.06,.25,0,.96,0,.2,.8),part('box',0x8fd7f2,.34,.05,.14,.38,.4,0,.3,.15));return g}
function dryRackM(){const g=new T.Group();g.add(part('box',0x6e4f2d,1.18,.09,.82,0,.2,0),part('box',0x9a7444,1.22,.08,.86,0,.48,0));for(const x of[-.53,.53])for(const z of[-.34,.34])g.add(part('box',0x5e4224,.07,.62,.07,x,.34,z));for(let i=0;i<4;i++)g.add(part('box',0xb08a55,.12,.035,.68,-.39+i*.26,.56,0,.15));return g}
function roofM(){const g=new T.Group();const slab=part('box',0x765332,3.05,.16,3.05,0,2.72,0);slab.rotation.z=-.16;g.add(slab);for(const x of[-1.35,1.35])g.add(part('box',0x5e4224,.14,2.7,.14,x,1.35,0));for(const z of[-1.35,1.35])g.add(part('box',0x5e4224,2.8,.14,.14,0,1.35,z));return g}
function balconyM(){const g=new T.Group();g.add(part('box',0x9a7444,3,.16,1.35,0,.05,1.9));for(const x of[-1.4,0,1.4])g.add(part('box',0x6e4f2d,.1,1,.1,x,.55,2.52));g.add(part('box',0x8a6439,3,.1,.1,0,1,2.52),part('box',0x8a6439,3,.1,.1,0,.48,2.52));return g}
function furnitureM(){const g=new T.Group();g.add(part('box',0x9a7444,1.05,.12,.85,0,.48,0),part('box',0x6e4f2d,.12,.9,.12,-.42,.42,-.32),part('box',0x6e4f2d,.12,.9,.12,.42,.42,-.32),part('box',0x6e4f2d,.12,.9,.12,-.42,.42,.32),part('box',0x6e4f2d,.12,.9,.12,.42,.42,.32),part('box',0x9a7444,1.05,.12,.16,0,1.02,-.34));return g}
function engineM(){const g=new T.Group();g.add(part('box',0x454b52,1.25,.8,1.05,0,.48,0,.4,.8),part('cyl',0x737d87,.42,.22,.42,0,.98,0,.35,.8),part('cyl',0x30363d,.13,.9,.13,0,-.08,.25,.35,.8),part('box',0xb94c32,.75,.16,.82,0,.92,0,.45,.5));for(const x of[-.48,.48])g.add(part('cyl',0x9da3aa,.08,.68,.08,x,.45,0,.3,.85));return g}
function workshopM(){const g=table();g.add(part('box',0x59616b,.7,.12,.45,0,1.12,0,.45,.75),part('cyl',0xd8b04a,.12,.1,.12,.35,1.22,.1,.3,.8));for(let i=0;i<3;i++)g.add(part('box',[0x9da3aa,0x6e4f2d,0x737b84][i],.12,.42,.12,-.4+i*.38,1.35,.05,.4,.7));return g}
function sprinklerM(){const g=new T.Group();g.add(part('cyl',0x59616b,.28,.65,.28,0,.34,0,.35,.8),part('cyl',0x8fd7f2,.32,.08,.32,0,.72,0,.25,.1),part('cyl',0x737b84,.12,.5,.12,0,1,0,.3,.8));for(let i=0;i<4;i++){const a=i*Math.PI/2;const q=part('box',0x8fd7f2,.55,.06,.08,Math.cos(a)*.28,1.25,Math.sin(a)*.28,.25,.2);q.rotation.y=-a}return g}
function harvestStorageM(){const g=storageM();g.add(part('box',0x4b7a2e,.85,.06,.58,0,.88,0,.5));return g}
function helmM(){const g=new T.Group();g.add(part('cyl',0x6e4f2d,.13,.86,.13,0,.43,0,.72,.2),part('box',0x5e4224,.52,.09,.48,0,.82,0,.75));const wheel=new T.Group();wheel.userData.keep=1;wheel.position.set(0,1.18,.24);const ring=new T.Mesh(new T.TorusGeometry(.39,.045,8,24),pm(0x9a7444,.42,.45));ring.castShadow=true;wheel.add(ring);for(let i=0;i<6;i++){const a=i*Math.PI/3,spoke=part('box',0x5e4224,.72,.055,.055,Math.cos(a)*.34,Math.sin(a)*.34,0,.42,.25);spoke.rotation.z=a;wheel.add(spoke)}const hub=part('cyl',0xd8b04a,.16,.1,.16,0,0,0,.32,.75);hub.rotation.x=Math.PI/2;wheel.add(hub);g.add(wheel);g.userData.helmWheel=wheel;return g}
function smallBoatM(level=1){const g=new T.Group(),wood=level>=2?0x785331:0x8a6038,light=0xb58a55,metal=0x68727c;const shape=new T.Shape();shape.moveTo(0,-1.48);shape.lineTo(-.34,-1.2);shape.lineTo(-.58,-.68);shape.lineTo(-.62,.72);shape.lineTo(-.42,1.18);shape.lineTo(0,1.38);shape.lineTo(.42,1.18);shape.lineTo(.62,.72);shape.lineTo(.58,-.68);shape.lineTo(.34,-1.2);shape.closePath();const hull=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.25,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.035,bevelThickness:.035}),pm(wood,.88));hull.rotation.x=Math.PI/2;hull.position.y=.42;hull.castShadow=hull.receiveShadow=true;g.add(hull);g.add(part('box',0x5e4224,.12,.08,2.1,-.57,.64,0),part('box',0x5e4224,.12,.08,2.1,.57,.64),part('box',light,.82,.09,.17,0,.62,.28),part('box',wood,.82,.09,.17,0,.62,-.62));for(const x of[-.43,.43]){const o=part('box',0x6e4f2d,.08,.08,1.1,x,.67,-.12);o.rotation.y=x>0?-.08:.08}g.add(part('box',0x6e4f2d,.88,.09,.17,0,.67,.93));g.add(part('cyl',0x6e4f2d,.08,.58,.08,0,.9,.82,.4,.8),part('tor',0x9a7444,.52,.045,.52,0,1.2,.82,.4,.8));for(let i=0;i<4;i++){const a=i*Math.PI/2;g.add(part('box',0x5e4224,.06,.34,.06,Math.cos(a)*.23,1.2,.82+Math.sin(a)*.23,.35,.8))}if(level>=2){for(const x of[-.52,.52])g.add(part('box',metal,.045,.045,1.9,x,.72,0,.35,.85));g.add(part('box',metal,.78,.055,.12,0,.72,-.78,.35,.85));}if(level>=3){g.add(part('box',0x343a40,.48,.42,.48,0,.67,1.12,.35,.85),part('box',0xaeb7bf,.3,.08,.2,0,.91,1.12,.28,.8));const shaft=part('cyl',0x7a858c,.075,.55,.075,0,.32,1.38,.35,.8);shaft.rotation.x=Math.PI/2;g.add(shaft);const prop=part('tor',0x8c969e,.25,.035,.25,0,.28,1.61,.3,.85);prop.rotation.x=Math.PI/2;g.add(prop)}g.userData.smallBoat=true;g.userData.boatLevel=level;return g}
function torchM(){
 const g=new T.Group(),v=RAFT_TORCH.visual;
 g.add(part('cyl',0x5e4224,.22,.08,.22,0,.04,0,.9),part('cyl',0x6e4f2d,.12,1.02,.12,0,.55,0,.9));
 const bar=part('cyl',0x8a6439,.1,.34,.1,0,1.02,0,.9);bar.rotation.z=Math.PI/2;g.add(bar);
 const flame=new T.Mesh(new T.ConeGeometry(.14,.36,6),new T.MeshStandardMaterial({color:v.flameColor,emissive:v.flameEmissive,emissiveIntensity:1.25,roughness:.72}));
 flame.position.set(0,1.26,0);flame.castShadow=false;g.add(flame);
 const core=new T.Mesh(new T.SphereGeometry(.065,6,5),new T.MeshStandardMaterial({color:v.coreColor,emissive:v.coreEmissive,emissiveIntensity:1.45}));
 core.position.set(0,1.16,.015);g.add(core);
 const light=new T.PointLight(RAFT_TORCH.lightColor,.28,8,2);light.position.set(0,1.25,.02);light.castShadow=false;g.add(light);
 g.userData.torchLight=light;g.userData.torchFlame=flame;g.userData.torchCore=core;return g
}
const MK=[tile,table,fence,wallM,winM,doorM,pillarM,stairsM,floorM,sorterM,purifierM,grillM,researchM,storageM,smelterM,netM,plotM,sailM,anchorM,potM,juicerM,dryRackM,torchM];MK.push(roofM,balconyM,furnitureM,engineM,workshopM,sprinklerM,harvestStorageM,helmM,smallBoatM);const mk=(t,meta={})=>bake((t===31?smallBoatM(meta.boatLevel||1):(MK[t]||table)()));

// ===== RAKIT =====
const TS=3,raft=new T.Group(),cells=new Map(),cellSamples=[],cellCoordSum={x:0,z:0},props=[],fences=[],floors=new Set(),decks=new Set(),floorMeshes=new Map(),deckMeshes=new Map(),doors=[],sorters=[],cen=V(1.5,0,1.5),rs={vy:0,vp:0,vr:0};S.add(raft);
function createVesselHeadingVisual(){
 const g=new T.Group();g.userData.raftVesselVisual=true;
 const beam=(x1,z1,x2,z2,width,height,color)=>{const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),m=part('box',color,len,height,width,(x1+x2)/2,.27,(z1+z2)/2,.78);m.rotation.y=Math.atan2(-dz,dx);g.add(m);return m};
 // A rotating gunwale/keel silhouette sits above the grid deck; it never changes build or collision coordinates.
 beam(-1.12,-1.05,-1.12,1.28,.14,.28,0x6e4f2d);
 beam(1.12,-1.05,1.12,1.28,.14,.28,0x6e4f2d);
 beam(-1.12,-1.05,0,-2.02,.15,.28,0x8a6439);
 beam(1.12,-1.05,0,-2.02,.15,.28,0x8a6439);
 beam(-1.12,1.28,1.12,1.28,.16,.3,0x5e4224);
 beam(-.92,-.82,.92,-.82,.11,.18,0x9a7444);
 const prow=part('box',0xd8b04a,.34,.07,.28,0,.31,-1.9,.8,.35);g.add(prow);
 const keel=part('box',0x5e4224,.16,.13,2.6,0,.19,.1,.86);g.add(keel);
 const rudderPivot=new T.Group();rudderPivot.position.set(0,.18,1.43);rudderPivot.userData.keep=1;
 const rudderShaft=part('cyl',0x7c8993,.075,.42,.075,0,-.12,0,.46,.72);rudderPivot.add(rudderShaft);
 const blade=part('box',0x59646d,.13,.48,.1,0,-.38,.055,.4,.78);rudderPivot.add(blade);
 const bladeEdge=part('box',0xa8b0b6,.035,.42,.025,0,-.38,.11,.34,.8);rudderPivot.add(bladeEdge);
 g.add(rudderPivot);g.userData.rudderPivot=rudderPivot;return g;
}
const vesselHeadingVisual=createVesselHeadingVisual();
raft.add(vesselHeadingVisual);
window.RAFT_PROP_SYNC=Object.freeze({id(p){return p&&Number.isFinite(p.t)&&Number.isFinite(p.x)&&Number.isFinite(p.z)?`${p.t}:${Number(p.level)||0}:${Number(p.x).toFixed(3)}:${Number(p.z).toFixed(3)}`:null},update(id,serverProp){if(typeof id!=='string'||!serverProp)return false;const local=props.find(p=>this.id(p)===id);if(!local)return false;for(const key of ['storage','crop','job','dryJob','cook','tank','fuel'])if(Object.prototype.hasOwnProperty.call(serverProp,key))local[key]=serverProp[key]&&typeof serverProp[key]==='object'?JSON.parse(JSON.stringify(serverProp[key])):serverProp[key];if(activeStationProp===local){if(local.t===13||local.t===29)renderStorage();else renderStation()}return true}});
function addCell(i,j){const key=i+','+j;if(cells.has(key))return;const g=bake(tile());g.position.set(i*TS,0,j*TS);raft.add(g);cells.set(key,g);cellCoordSum.x+=i;cellCoordSum.z+=j;for(const[dx,dz]of[[-1.3,-1.3],[1.3,-1.3],[-1.3,1.3],[1.3,1.3]])cellSamples.push({x:i*TS+dx,z:j*TS+dz,h:0});const n=cells.size;cen.set(cellCoordSum.x/n*TS,0,cellCoordSum.z/n*TS)}
[[0,0],[1,0],[0,1],[1,1]].forEach(a=>addCell(...a));
const baseLocal=(x,z)=>cells.has(Math.round(x/TS)+','+Math.round(z/TS))?raft.position.y+.19+x*Math.sin(raft.rotation.z)-z*Math.sin(raft.rotation.x):null;
const base=(x,z)=>{const local=vesselWorldToLocalPoint({x,y:raft.position.y,z});return baseLocal(local.x,local.z)};
const ground=(x,z,yr=1e9)=>{const local=vesselWorldToLocalPoint({x,y:yr,z}),lx=local.x,lz=local.z,b=baseLocal(lx,lz);if(b==null)return null;const rel=yr-b,k=Math.round(lx/TS)+','+Math.round(lz/TS);let h=0;
if(floors.has(k)&&3<=rel+.55)h=3;if(decks.has(k)&&6<=rel+.55)h=6;
for(const p of props)if(p.t==7&&p.k==k){const u=(lx-p.x)*p.dx+(lz-p.z)*p.dz,v=(lz-p.z)*p.dx-(lx-p.x)*p.dz;if(Math.abs(v)>1.4||Math.abs(u)>1.5)continue;const n=Math.min(5,Math.max(0,Math.floor((u+1.5)/.5))),s=(n+1)*.5+(p.level||0)*3;if(s<=rel+.55&&s>h)h=s}
return b+h};

// ===== BARANG HANYUT =====
const ItemSystem=window.RAFT_ITEM_SYSTEM, NM=Object.fromEntries(Object.entries(window.RAFT_ITEMS.items).map(([id,item])=>[id,(item.icon||'📦')+' '+item.name]));
const IT=[
[()=>{const g=new T.Group(),w=(sx,sz,x,y,z,r,i)=>{const b=new T.Mesh(GE.box,WM[i]);b.scale.set(sx,.09,sz);b.position.set(x,y,z);b.rotation.y=r;b.castShadow=true;g.add(b)};w(.28,1.8,0,0,0,.03,0);w(.26,1.3,.3,0,.25,-.05,1);w(.9,.2,.12,.09,-.5,0,2);for(const x of[-.15,.15,.38])g.add(part('cyl',0x2a2a2a,.03,.02,.03,x,.15,-.5,.5,.8));return g},{kayu:[2,3]},4],
[()=>{const g=new T.Group();g.add(part('cyl',0xa8322a,.62,.95,.62,0,.2,0,.55,.25),part('cyl',0x8c2a24,.66,.05,.66,0,.68,0,.5,.3),part('cyl',0x222222,.08,.04,.08,.15,.7,.1));for(const y of[-.12,.2,.52]){const t=new T.Mesh(GE.tor,new T.MeshStandardMaterial({color:0x3b3f44,roughness:.4,metalness:.85}));t.rotation.x=Math.PI/2;t.scale.set(.64,.64,.9);t.position.y=y;t.castShadow=true;g.add(t)}return g},{kayu:[3,4],besi:[1,2],plastik:[1,2],kelapa:[0,1]},2],
[()=>{const o=new T.Group(),g=new T.Group(),mt=new T.MeshStandardMaterial({color:0xa8dcf5,roughness:.05,transparent:true,opacity:.65}),b=new T.Mesh(GE.cyl,mt),n=new T.Mesh(GE.cyl,mt);b.scale.set(.2,.34,.2);n.scale.set(.09,.14,.09);n.position.y=.24;g.add(b,n,part('cyl',0x2a7fd0,.1,.05,.1,0,.33),part('cyl',0x2f9d4a,.205,.1,.205,0,0,0,.6));g.rotation.z=1.5;g.position.y=.1;o.add(g);return o},{plastik:[2,3]},4],
[()=>{const g=new T.Group();g.add(part('box',0x6f4a33,.7,.07,.5,0,0,0,.9,.6),part('box',0x5b5f64,.5,.05,.35,.1,.06,.05,.5,.9));for(const[x,z]of[[-.25,-.18],[.25,.18]])g.add(part('cyl',0x3a3d42,.06,.05,.06,x,.07,z,.4,.9));const p=part('cyl',0x7a5a46,.12,.7,.12,-.2,.1,.1,.8,.6);p.rotation.z=Math.PI/2;g.add(p);return g},{besi:[2,3]},3],
[()=>{const g=new T.Group();g.add(part('box',0x4b7a2e,.03,.03,1.5,0,0,0,.8));for(let i=0;i<9;i++){const z=-.65+i*.16;for(const s of[-1,1]){const l=part('box',i%2?0x3f8a35:0x2f7a2b,.45-Math.abs(i-4)*.025,.012,.07,s*.22,.02,z,.7);l.rotation.y=s*.5;l.rotation.z=s*.15;g.add(l)}}return g},{daun:[3,4]},4],
[()=>{const g=new T.Group();g.add(part('sph',0x6b4a2c,.42,.46,.42,0,.12,0,1));for(const[x,z]of[[-.07,.19],[.07,.19],[0,.15]])g.add(part('sph',0x2a1a10,.05,.05,.04,x,.2,z,.9));return g},{kelapa:[1,2]},2],
[()=>{const g=new T.Group(),b=new T.Mesh(GE.box,WM[1]);b.scale.set(.82,.4,.52);b.position.y=.1;b.castShadow=true;g.add(b);const l=new T.Mesh(GE.box,WM[0]);l.scale.set(.86,.14,.56);l.position.y=.37;l.castShadow=true;g.add(l);for(const x of[-.3,.3])g.add(part('box',0xc9a13b,.07,.6,.58,x,.2,0,.3,.95));g.add(part('box',0xc9a13b,.12,.14,.05,0,.3,.29,.3,.95),part('box',0x2a1a10,.03,.05,.02,0,.3,.32));for(const x of[-.43,.43])for(const z of[-.28,.28])g.add(part('sph',0xc9a13b,.06,.06,.06,x,.37,z,.3,.95));return g},{kayu:[3,5],besi:[2,3],plastik:[2,3],tali:[1,2],kelapa:[0,2]},1.5],
[()=>{const g=new T.Group(),b=new T.Mesh(GE.box,WM[2]);b.scale.set(.7,.6,.7);b.position.y=.15;b.castShadow=true;g.add(b);for(const x of[-.34,.34])for(const z of[-.34,.34])g.add(part('box',0x6e4f2d,.08,.62,.08,x,.15,z));for(const y of[-.12,.42])g.add(part('box',0x6e4f2d,.74,.07,.74,0,y,0));const d=part('box',0x6e4f2d,.9,.07,.04,0,.15,.36);d.rotation.z=.8;g.add(d);return g},{kayu:[4,6],besi:[1,2],tali:[0,1]},2],
[()=>{const g=new T.Group();g.add(part('cyl',0x2d6fc7,.58,.95,.58,0,.2,0,.4,.1),part('cyl',0x2461ae,.6,.05,.6,0,.68,0,.4),part('cyl',0xf0f0f0,.1,.04,.1,.15,.71,.1,.5));for(const y of[-.1,.2,.5]){const t=new T.Mesh(GE.tor,new T.MeshStandardMaterial({color:0x2461ae,roughness:.45}));t.rotation.x=Math.PI/2;t.scale.set(.58,.58,.7);t.position.y=y;g.add(t)}return g},{plastik:[3,4],kayu:1},2],
[()=>{const g=new T.Group();g.add(part('box',0x4b5d3a,.8,.42,.5,0,.1,0,.6,.2),part('box',0x3a4a2d,.82,.06,.52,0,.33,0,.6),part('box',0x2b2b2b,.18,.03,.04,0,.2,.26,.4,.8),part('box',0xd9d3b8,.22,.1,.01,.2,.12,.255,.9));for(const x of[-.3,.3])g.add(part('box',0x2b2b2b,.04,.05,.55,x,.38,0,.4,.8));return g},{kelapa:[2,3],tali:[1,2],besi:[1,2],daun:[1,2]},2],
[()=>{const g=new T.Group();for(let i=0;i<8;i++)g.add(part('box',0x8fa384,.012,.012,1.1,-.52+i*.15,0,0,1),part('box',0x8fa384,1.1,.012,.012,0,0,-.52+i*.15,1));for(const[x,z]of[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5],[0,-.52]])g.add(part('sph',0xe8772e,.09,.09,.09,x,.03,z,.5));return g},{tali:[2,3],plastik:[1,2]},2],
[()=>{const g=new T.Group(),m=new T.MeshStandardMaterial({color:0x6fa0c0,roughness:.35,metalness:.2}),b=new T.Mesh(GE.sph,m);b.scale.set(.85,.16,.3);b.position.y=.06;g.add(b);
const w=part('sph',0xd7e8f1,.7,.12,.2,0,.04,.04,.4);g.add(w);const tl=new T.Mesh(new T.ConeGeometry(.17,.3,4),new T.MeshStandardMaterial({color:0x5a8aab,roughness:.5}));tl.rotation.z=Math.PI/2;tl.rotation.y=Math.PI/4;tl.scale.set(1,1,.3);tl.position.set(.5,.06,0);g.add(tl);
g.add(part('sph',0x111111,.06,.05,.06,-.28,.15,.07),part('sph',0x4a7a99,.2,.1,.2,0,.2,0,.5));return g},{ikan:[1,2]},3.5],
[()=>{const g=new T.Group();g.add(part('cyl',0xc9ced6,.3,.4,.3,0,.15,0,.35,.8),part('cyl',0xd23b2e,.31,.2,.31,0,.15,0,.6,.1),part('cyl',0x8a8f98,.33,.03,.33,0,.36,0,.4,.8),part('cyl',0x8a8f98,.33,.03,.33,0,-.05,0,.4,.8));return g},{kaleng:[1,2]},1.6],
[()=>{const g=new T.Group();g.add(part('sph',0xf0b9c4,.5,.16,.4,0,.05,0,.5));for(let i=-2;i<=2;i++){const r=part('box',0xd88fa0,.03,.05,.36,i*.08,.12,0,.6);r.rotation.y=i*.2;g.add(r)}return g},{kerang:[1,2]},1.4]];


const mkDrum=(c1,c2,rc,rust)=>()=>{const g=new T.Group(),dk=pm(0x3b3f44,.35,.85);
g.add(part('cyl',c1,.62,.95,.62,0,.2,0,.5,.3),part('cyl',c2,.66,.06,.66,0,.7,0,.45,.35),part('cyl',c2,.66,.06,.66,0,-.3,0,.45,.35),part('cyl',rc,.5,.03,.5,0,.74,0,.5,.3),part('cyl',0x222222,.09,.05,.09,.16,.76,.1),part('cyl',0x999999,.05,.06,.05,.16,.77,.1,.3,.8));
for(const y of[-.12,.2,.52]){const t=new T.Mesh(GE.tor,dk);t.rotation.x=Math.PI/2;t.scale.set(.64,.64,.9);t.position.y=y;t.castShadow=true;g.add(t)}
if(rust)for(let i=0;i<5;i++){const a=i*1.3+.4,y=-.1+((i*37)%5)*.14,p=part('sph',0x7a4a24,.1+((i*13)%3)*.03,.07,.02,Math.cos(a)*.31,y,Math.sin(a)*.31,.95);p.lookAt(Math.cos(a)*2,y,Math.sin(a)*2);g.add(p)}return g};
IT[1][0]=mkDrum(0xa8322a,0x8c2a24,0x6e1f1a,1);IT[8][0]=mkDrum(0x2d6fc7,0x2461ae,0x1d4f8f,0);
IT[2][0]=()=>{const o=new T.Group(),g=new T.Group(),gl=new T.MeshStandardMaterial({color:0xa8dcf5,roughness:.05,metalness:.1,transparent:true,opacity:.55}),wt=new T.MeshStandardMaterial({color:0x3aa0e0,roughness:.1,transparent:true,opacity:.6}),b=new T.Mesh(GE.cyl,gl),sh=new T.Mesh(new T.CylinderGeometry(.04,.1,.1,18),gl),nk=new T.Mesh(GE.cyl,gl),w=new T.Mesh(GE.cyl,wt);
b.scale.set(.2,.34,.2);sh.position.y=.2;nk.scale.set(.075,.12,.075);nk.position.y=.3;w.scale.set(.185,.14,.185);w.position.y=-.08;
g.add(b,sh,nk,w,part('cyl',0xf2f2f2,.206,.12,.206,0,.02,0,.7),part('cyl',0x2a7fd0,.208,.03,.208,0,.02,0,.6),part('cyl',0x2f9d4a,.1,.05,.1,0,.37,0,.6),part('cyl',0x2f9d4a,.085,.015,.085,0,.33,0,.6));g.rotation.z=1.5;g.position.y=.1;o.add(g);return o};
IT[5][0]=()=>{const g=new T.Group(),b=new T.Mesh(new T.IcosahedronGeometry(.25,2),pm(0x6b4a2c,.95,0));b.scale.set(1,1.08,1);b.position.y=.12;b.castShadow=true;g.add(b);
for(let i=0;i<3;i++){const r=new T.Mesh(GE.tor,pm(0x4e341d,1,0));r.scale.set(.5,.5,.5);r.position.y=.12;r.rotation.y=i*1.047;g.add(r)}
for(const[x,z]of[[-.07,.23],[.07,.23],[0,.2]])g.add(part('sph',0x2a1a10,.05,.05,.04,x,.2,z,.9));return g};
IT[11][0]=()=>{const g=new T.Group(),fn=new T.MeshStandardMaterial({color:0x4d7fa0,roughness:.5,side:T.DoubleSide}),b=new T.Mesh(GE.sph,pm(0x6fa0c0,.3,.25));b.scale.set(.95,.2,.32);b.position.y=.07;b.castShadow=true;g.add(b);
const w=new T.Mesh(GE.sph,pm(0xe3eef4,.35,.1));w.scale.set(.86,.12,.24);w.position.set(0,.01,.02);g.add(w);
for(let i=0;i<5;i++){const x=-.25+i*.12,hy=.07+.1*Math.sqrt(Math.max(0,1-(x/.475)*(x/.475)));g.add(part('box',0x35617f,.035,.012,.26,x,hy+.005,0,.5))}
const df=new T.Mesh(new T.ConeGeometry(.1,.2,4),fn);df.scale.z=.15;df.position.set(.02,.25,0);g.add(df);
for(const s of[-1,1]){const t=new T.Mesh(GE.box,fn);t.scale.set(.22,.01,.09);t.position.set(.54,.07,s*.07);t.rotation.y=-s*.5;g.add(t);const pf=new T.Mesh(GE.box,fn);pf.scale.set(.14,.01,.07);pf.position.set(-.15,.03,s*.2);pf.rotation.set(0,s*.5,s*.4);g.add(pf);
g.add(part('sph',0xffffff,.07,.07,.05,-.36,.11,s*.13,.3),part('sph',0x050505,.04,.04,.03,-.375,.11,s*.145,.2))}return g};
IT[12][0]=()=>{const g=new T.Group(),mt=pm(0xc9ced6,.3,.85);g.add(part('cyl',0xc9ced6,.3,.4,.3,0,.15,0,.3,.85),part('cyl',0xd23b2e,.31,.22,.31,0,.15,0,.55,.1),part('cyl',0xf2f2f2,.312,.04,.312,0,.2,0,.5,.1));
for(const y of[-.04,.34])g.add(part('cyl',0x9aa0a8,.33,.03,.33,0,y,0,.35,.85),part('cyl',0x8a8f98,.27,.02,.27,0,y+(y>0?.015:-.015),0,.35,.85));
const tr=new T.Mesh(GE.tor,mt);tr.scale.set(.12,.12,.12);tr.position.set(.05,.37,0);tr.rotation.x=Math.PI/2;g.add(tr);return g};
IT[13][0]=()=>{const g=new T.Group(),m1=pm(0xf0b9c4,.45,0),m2=pm(0xd88fa0,.55,0),fan=new T.Mesh(new T.CylinderGeometry(.45,.45,.1,20,1,false,0,Math.PI),m1);fan.position.set(-.2,.05,0);fan.scale.z=.9;fan.castShadow=true;g.add(fan);
for(let i=-4;i<=4;i++){const a=i*.34,r=new T.Mesh(GE.box,m2);r.scale.set(.44,.03,.04);r.position.set(-.2+Math.cos(a)*.23,.11,Math.sin(a)*.23*.9);r.rotation.y=-a;g.add(r)}
g.add(part('box',0xc2788c,.07,.07,.3,-.2,.07,0,.6));return g};
const makeDriftRock=()=>makePickupStone(0x737e88);
const makeDriftSand=()=>makePickupSack(0xc5ad7c);
const makeDriftSeaweed=makePickupSeaweed;
const makeDriftIronOre=()=>makePickupOre(false);
const makeDriftCopperOre=()=>makePickupOre(true);
const makeDriftFeatherFlower=makePickupBotanical;
const makeDriftSeeds=()=>{const g=makePickupSack(0x98866c);g.add(part('box',0x4d8741,.08,.02,.28,.1,.31,0,.85));return g};
const makeDriftFruit=makePickupFruit;
IT.push([makeDriftRock,{batu:[1,2]},1.1]);
IT.push([makeDriftSand,{pasir:[1,2],tanahliat:[0,1]},.75]);
IT.push([makeDriftSeaweed,{rumputlaut:[1,2]},.75]);
IT.push([makeDriftIronOre,{bijihbesi:[1,2]},.65]);
IT.push([makeDriftCopperOre,{bijihtembaga:[1,2]},.55]);
IT.push([makeDriftFeatherFlower,{bulu:[1,2],bunga:[0,1]},.4]);
IT.push([makeDriftSeeds,{seedkentang:[0,1],seedbit:[0,1],seednanas:[0,1],seedsemangka:[0,1],seedmangga:[0,1]},.5]);
IT.push([makeDriftFruit,{nanas:[0,1],mangga:[0,1],semangka:[0,1],kentang:[0,1],bit:[0,1],madu:[0,1],kulit:[0,1],wol:[0,1]},.55]);
const items=[];let itT=0;const LOCAL_ITEM_CAP=18,LOCAL_ITEM_INITIAL=12;
let itemCullAt=0;
function makePickupStone(color=0x77828b){const g=new T.Group(),m=pm(color,.96,.02);for(const [x,y,z,sx,sy,sz,ry] of [[-.2,.04,0,.48,.32,.4,.2],[.18,.05,.08,.38,.28,.34,-.3],[.02,.17,-.12,.28,.24,.25,.5]]){const o=new T.Mesh(new T.IcosahedronGeometry(.5,1),m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.y=ry;o.castShadow=true;g.add(o)}return g}
function makePickupSack(color=0xc5a878){const g=new T.Group(),cloth=pm(color,.96,0),seam=pm(0x755a38,.9,0),body=new T.Mesh(new T.SphereGeometry(.5,12,9),cloth);body.scale.set(.42,.28,.34);body.position.y=.12;body.castShadow=true;g.add(body);g.add(part('cyl',color,.2,.12,.2,0,.31,0,.95));for(let i=-2;i<=2;i++)g.add(part('box',0x8f754e,.018,.012,.48,i*.09,.1,0,.95));g.add(part('cyl',0x755a38,.035,.16,.035,0,.39,0,.9));return g}
function makePickupSeaweed(){const g=new T.Group(),green=pm(0x286f42,.9,0),light=pm(0x5a9b50,.86,0);for(let i=0;i<5;i++){const x=(i-2)*.12,z=Math.sin(i*1.7)*.12,curve=new T.CatmullRomCurve3([V(x,0,z),V(x-.08,.22,z+.08),V(x+.1,.48,z+.16),V(x+.02,.72,z+.12)]),stem=new T.Mesh(new T.TubeGeometry(curve,10,.018,5,false),green);g.add(stem);const leaf=part('box',i%2?0x397f47:0x55994b,.12,.018,.38,x+.08,.32,z+.12,.85);leaf.rotation.set(.2,(i-2)*.28,(i%2?.35:-.35));g.add(leaf)}g.add(part('box',0x2e6a3b,.62,.05,.3,0,.04,0,.9));return g}
function makePickupOre(copper=false){const g=makePickupStone(copper?0x794b37:0x505a62),metal=pm(copper?0xc77b43:0xb6c0c8,.34,.86);for(let i=0;i<4;i++){const a=i*1.61+.3,o=part('sph',copper?0xc77b43:0xb7c1ca,.12,.055,.09,Math.cos(a)*.22,.12+(i%2)*.08,Math.sin(a)*.18,.35,.85);o.rotation.y=a;g.add(o)}g.scale.setScalar(.92);return g}
function makePickupBotanical(){const g=new T.Group(),stem=pm(0x4d873f,.9,0),petal=pm(0xf0b9c4,.55,0),gold=pm(0xe5b848,.55,0);for(let i=0;i<3;i++){const x=(i-1)*.2;const s=part('cyl',0x4d873f,.025,.48,.025,x,.2,0,.8);s.rotation.z=(i-1)*-.28;g.add(s);for(let j=0;j<5;j++){const a=j*Math.PI*2/5,o=new T.Mesh(new T.SphereGeometry(.5,8,6),petal);o.position.set(x+Math.cos(a)*.12,.47+Math.sin(a)*.025,Math.sin(a)*.12);o.scale.set(.1,.045,.16);o.rotation.y=-a;g.add(o)}g.add(part('sph',0xe5b848,.09,.08,.09,x,.49,0,.5))}for(let i=0;i<2;i++)g.add(part('box',0x55934d,.14,.025,.34,-.2+i*.4,.2,.06,.85));return g}
function makePickupFruit(){const g=new T.Group();for(const [x,z,c] of [[-.2,0,0xd68b36],[.13,.08,0x7fb548],[.03,-.16,0xc9a34f]]){const o=part('sph',c,.25,.24,.24,x,.16,z,.58);o.rotation.z=.15;g.add(o)}for(const x of[-.12,.14]){const l=part('box',0x438448,.08,.025,.3,x,.35,0,.8);l.rotation.z=x<0?-.45:.45;g.add(l)}return g}
function makeDroppedItemMesh(id){const known={kayu:()=>IT[0][0](),plastik:()=>IT[2][0](),besi:()=>IT[3][0](),daun:()=>IT[4][0](),batu:()=>makePickupStone(),pasir:()=>makePickupSack(0xcbb58d),tanahliat:()=>makePickupSack(0xa87962),rumputlaut:makePickupSeaweed,bijihbesi:()=>makePickupOre(false),bijihtembaga:()=>makePickupOre(true),bulu:makePickupBotanical,bunga:makePickupBotanical,seedkentang:makePickupFruit,seedbit:makePickupFruit,seednanas:makePickupFruit,seedsemangka:makePickupFruit,seedmangga:makePickupFruit,nanas:makePickupFruit,mangga:makePickupFruit,semangka:makePickupFruit,kentang:makePickupFruit,bit:makePickupFruit};const meta=ItemSystem.ITEMS[id]||{},factory=known[id];let model=factory?factory():null;if(!model){const cat=meta.category;model=cat==='food'?makePickupFruit():cat==='plant'?makePickupBotanical():cat==='mineral'||cat==='rare'?makePickupStone(0x73787e):makePickupSack(0x9b8058)}model.scale.multiplyScalar(.72);model.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});model.userData.itemId=id;return model}
window.RAFT_ITEM_DROPS=Object.freeze({upsert(drop){if(!drop||typeof drop.id!=='string'||!ItemSystem.isItemId(drop.itemId)||![drop.x,drop.y,drop.z].every(Number.isFinite))return false;const a=drop.attachment&&drop.attachment.type==='vessel'&&drop.attachment.version===1&&[drop.attachment.x,drop.attachment.y,drop.attachment.z].every(Number.isFinite)?{type:'vessel',version:1,x:drop.attachment.x,y:drop.attachment.y,z:drop.attachment.z}:null,existing=items.find(it=>it.serverDropId===drop.id);if(existing){existing.dropQuantity=drop.quantity;existing.floating=drop.floating===true&&!a;existing.attachment=a;if(a){const q=vesselLocalToWorldPoint(a);existing.p.set(q.x,q.y,q.z);existing.m.position.copy(existing.p)}else if(existing.floating){existing.netTarget={x:drop.x,z:drop.z};if(Number.isFinite(drop.vx))existing.vx=drop.vx;if(Number.isFinite(drop.vz))existing.vz=drop.vz}else{existing.p.set(drop.x,drop.y,drop.z);existing.m.position.copy(existing.p)}return true}const p=V(drop.x,drop.y,drop.z),m=makeDroppedItemMesh(drop.itemId);m.position.copy(p);S.add(m);items.push({m,p,k:-1,ph:rnd(0,6),h:0,dropId:drop.itemId,dropQuantity:drop.quantity,floating:drop.floating===true&&!a,attachment:a,vx:Number.isFinite(drop.vx)?drop.vx:0,vz:Number.isFinite(drop.vz)?drop.vz:0,serverDropId:drop.id,serverDropPending:false});return true},remove(id){const index=items.findIndex(it=>it.serverDropId===id);if(index<0)return false;S.remove(items[index].m);items.splice(index,1);return true},sync(drops){const seen=new Set();for(const drop of Array.isArray(drops)?drops:[])if(window.RAFT_ITEM_DROPS.upsert(drop))seen.add(drop.id);for(let i=items.length-1;i>=0;i--){const it=items[i];if(it.serverDropId&&!seen.has(it.serverDropId)&&!it.hooked&&!it.serverDropPending){S.remove(it.m);items.splice(i,1)}}return seen.size},clearLocal(){for(let i=items.length-1;i>=0;i--)if(!items[i].serverDropId){S.remove(items[i].m);items.splice(i,1)}},setPending(id,value){const item=items.find(it=>it.serverDropId===id);if(!item)return false;item.serverDropPending=!!value;if(!value)item.hooked=0;return true}});
function spawn(init){if(window.RAFT_ITEM_TX?.online())return false;let r=Math.random()*IT.reduce((a,b)=>a+b[2],0),k=0;while(r>IT[k][2])r-=IT[k++][2];const m=bake(IT[k][0]());const base=init?cen:P.p,angle=Math.random()*Math.PI*2,radius=init?rnd(18,48):rnd(22,38),p=V(base.x+Math.cos(angle)*radius,0,base.z+Math.sin(angle)*radius);m.position.copy(p);m.rotation.y=rnd(0,6.28);m.traverse(o=>{o.castShadow=false});S.add(m);items.push({m,p,k,ph:rnd(0,6),h:0,vx:-.25-Math.random()*.42,vz:rnd(-.32,.32)})}
for(let i=0;i<LOCAL_ITEM_INITIAL;i++)spawn(1);
// ===== HIU =====
const shark=new T.Group();shark.add(part('sph',0x3c4650,.8,.5,2.4,0,-.25,0,.5),(()=>{const f=new T.Mesh(new T.ConeGeometry(.22,.75,4),new T.MeshStandardMaterial({color:0x4a5560,roughness:.5}));f.position.set(0,.2,-.1);f.rotation.x=-.2;return f})());S.add(shark);shark.position.set(14,0,0);let sa=0,bite=0,lunge=0;const localSharkVelocity={x:0,z:0},localSharkMotionPos={x:14,z:0,ry:0};shark.clear();
const SK=(()=>{const L=4.6,zU=u=>L/2-u*L,pf=u=>u<.3?Math.pow(Math.sin(u/.3*1.5708),.7):1-Math.pow((u-.3)/.7,1.35)*.93,RY=u=>.5*pf(u),RX=u=>.42*pf(u),
sk=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.05}),fm=new T.MeshStandardMaterial({color:0x3a5264,roughness:.5,side:T.DoubleSide}),wtz=new T.MeshStandardMaterial({color:0xf2efe6,roughness:.3}),bl=new T.MeshStandardMaterial({color:0x050505,roughness:.1,metalness:.5}),eyeM=new T.MeshStandardMaterial({color:0x2a0606,emissive:0xff2410,emissiveIntensity:.95,roughness:.15}),scM=new T.MeshStandardMaterial({color:0x7a3535,roughness:.7}),gm2=new T.MeshStandardMaterial({color:0x2a3138});
const body=(u0,u1,n)=>{const M=24,P=[],Cc=[],I=[],d=new T.Color(0x2c404e),l=new T.Color(0xe6eef3),c=new T.Color();
for(let i=0;i<=n;i++){const u=u0+(u1-u0)*i/n,ry=Math.max(RY(u),.004),rx=Math.max(RX(u),.004),z=zU(u)-zU(u0);for(let j=0;j<M;j++){const a=j/M*6.2832,s=Math.sin(a);P.push(Math.cos(a)*rx,s*ry,z);c.copy(l).lerp(d,cp((s+.55)/.5,0,1));const hn=.9+.2*(Math.abs(Math.sin(i*12.9+j*78.2)*43758.5)%1);Cc.push(c.r*hn,c.g*hn,c.b*hn)}}
for(let i=0;i<n;i++)for(let j=0;j<M;j++){const a=i*M+j,b=i*M+(j+1)%M,e=(i+1)*M+j,f=(i+1)*M+(j+1)%M;I.push(a,e,b,b,e,f)}
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(Cc,3));g.setIndex(I);g.computeVertexNormals();const m=new T.Mesh(g,sk);m.castShadow=true;return m};
const fin=(f,dep,rot)=>{const s=new T.Shape();f(s);const g=new T.ExtrudeGeometry(s,{depth:dep,bevelEnabled:false,curveSegments:10});g.translate(0,0,-dep/2);if(rot=='y')g.rotateY(Math.PI/2);else g.rotateX(Math.PI/2);const m=new T.Mesh(g,fm);m.castShadow=true;return m};
const gA=new T.Group(),gB=new T.Group(),gC=new T.Group();gA.position.z=zU(0);gA.add(body(0,.45,20));gB.position.z=-.45*L;gB.add(body(.45,.75,12));gC.position.z=-.3*L;gC.add(body(.75,1,10));gA.add(gB);gB.add(gC);shark.add(gA);
const df=fin(s=>{s.moveTo(0,0);s.quadraticCurveTo(.12,.32,.38,.7);s.quadraticCurveTo(.3,.3,.55,0)},.035,'y');df.position.set(0,RY(.38)*.9,-.38*L);df.scale.setScalar(1.3);gA.add(df);
for(const sx of[-1,1]){const m=fin(s=>{s.moveTo(0,.12);s.quadraticCurveTo(.35,.05,.78,-.62);s.quadraticCurveTo(.42,-.2,.1,-.28)},.03,'x');m.position.set(sx*RX(.3)*.85,-RY(.3)*.55,-.28*L);m.rotation.z=sx*-.55;m.scale.set(sx*1.3,1.3,1.3);gA.add(m);
const e=new T.Mesh(GE.sph,eyeM);e.scale.setScalar(.1);e.position.set(sx*RX(.13)*.93,RY(.13)*.28,-.13*L);gA.add(e);const pu=new T.Mesh(GE.sph,bl);pu.scale.set(.05,.075,.045);pu.position.set(sx*(RX(.13)*.93+.05),RY(.13)*.28,-.13*L+.015);gA.add(pu);
for(let i=0;i<4;i++){const u=.29+i*.016,gl=new T.Mesh(GE.box,gm2);gl.scale.set(.02,.22,.014);gl.position.set(sx*RX(u)*.985,RY(u)*.12,-u*L);gl.rotation.z=sx*.12;gA.add(gl)}}
const cf=fin(s=>{s.moveTo(0,0);s.quadraticCurveTo(.2,.22,.62,.95);s.quadraticCurveTo(.44,.4,.36,.04);s.quadraticCurveTo(.46,-.25,.5,-.62);s.quadraticCurveTo(.2,-.22,0,0)},.04,'y');cf.position.set(0,0,-.25*L+.05);cf.scale.setScalar(1.25);gC.add(cf);
const jaw=new T.Group();jaw.position.set(0,-.2,-.75);gA.add(jaw);
const jm=new T.Mesh(new T.SphereGeometry(1,18,10,0,6.2832,1.5708,1.5708),new T.MeshStandardMaterial({color:0xe9edef,roughness:.45}));jm.scale.set(.22,.1,.42);jm.position.set(0,-.02,.4);jaw.add(jm);
const inn=new T.Mesh(GE.sph,new T.MeshStandardMaterial({color:0x6a0c14,roughness:.55}));inn.scale.set(.44,.08,1.05);inn.position.set(0,-.25,-.4);gA.add(inn);
{const tg=new T.ConeGeometry(.028,.17,6);tg.translate(0,.085,0);const tmt=new T.MeshStandardMaterial({color:0xf6f2e2,roughness:.22,emissive:0x221a0e}),dm=new T.Object3D(),ra=mrnd(5),rows=[[19,1,0,1],[15,.82,-.09,.78],[11,.62,-.18,.58]],NT=45;
for(const up of[1,0]){const im=new T.InstancedMesh(tg,tmt,NT);let q=0;
for(const[cnt,w,zo,sc]of rows)for(let i=0;i<cnt;i++){const s=i/(cnt-1)*2-1,x=s*.21*w*(up?1:.9),z=-.12-.62*s*s+zo;dm.position.set(x,up?-RY(Math.max(0,-z)/L)*.9-.01:0,up?z:z+.75);dm.rotation.set((up?Math.PI:0)+(ra()-.5)*.25,(ra()-.5)*.3,s*.2);dm.scale.setScalar(sc*(.8+.5*ra())*(up?1:.85));dm.updateMatrix();im.setMatrixAt(q++,dm.matrix)}
setInstancedFrustumBounds(im);(up?gA:jaw).add(im)}
const sc2=new T.InstancedMesh(GE.box,scM,18);let q2=0;for(const sx of[-1,1])for(let k=0;k<3;k++)for(let i=0;i<3;i++){const u=.19+k*.045+i*.004,ry=RY(u),rx=RX(u),y=ry*(.15+i*.14),xx=rx*Math.sqrt(Math.max(0,1-(y/ry)*(y/ry)))*.995;dm.position.set(sx*xx,y,-u*L);dm.rotation.set(0,sx*.12,sx*.25);dm.scale.set(.012,.014,.2);dm.updateMatrix();sc2.setMatrixAt(q2++,dm.matrix)}setInstancedFrustumBounds(sc2);gA.add(sc2)}
shark.scale.setScalar(1.2);return{a:gA,b:gB,c:gC,jaw}})();
// ===== KAIL JANGKAR =====
const hk=new T.Group(),mt=new T.MeshStandardMaterial({color:0x6c7178,metalness:.85,roughness:.35});
const sh=new T.Mesh(new T.CylinderGeometry(.018,.018,.6,8),mt),ring=new T.Mesh(new T.TorusGeometry(.05,.012,6,12),mt),arc=new T.Mesh(new T.TorusGeometry(.13,.02,8,16,Math.PI*1.1),mt),bar=new T.Mesh(new T.SphereGeometry(.075,12,10),new T.MeshStandardMaterial({color:0xe03a2f,roughness:.4}));
ring.position.y=.33;arc.position.set(-.13,-.3,0);arc.rotation.z=-Math.PI*1.1;bar.position.y=.42;hk.add(sh,ring,arc,bar);
{const f=new T.Mesh(new T.ConeGeometry(.03,.09,5),mt);f.position.set(-.255,-.21,0);f.rotation.z=.35;hk.add(f)}
hk.clear();{const hm=new T.MeshStandardMaterial({color:0xd5dae0,metalness:1,roughness:.16}),cv=new T.CatmullRomCurve3([[0,.4,0],[0,.2,0],[0,-.1,0],[0,-.24,0],[-.035,-.35,0],[-.12,-.41,0],[-.21,-.37,0],[-.265,-.27,0],[-.275,-.17,0],[-.26,-.1,0]].map(p=>V(...p)));
hk.add(new T.Mesh(new T.TubeGeometry(cv,48,.011,8),hm));const eye=new T.Mesh(new T.TorusGeometry(.03,.008,8,16),hm);eye.position.y=.435;hk.add(eye);
const tip=new T.Mesh(new T.ConeGeometry(.011,.05,8),hm);tip.position.set(-.258,-.085,0);tip.rotation.z=.12;hk.add(tip);const bb=new T.Mesh(new T.ConeGeometry(.014,.045,8),hm);bb.position.set(-.245,-.13,0);bb.rotation.z=-.9;hk.add(bb);
const hs=(c,t0)=>{const m=new T.Mesh(new T.SphereGeometry(.05,16,10,0,6.2832,t0,1.5708),new T.MeshStandardMaterial({color:c,roughness:.35,side:T.DoubleSide}));m.scale.y=1.4;m.position.y=.6;hk.add(m)};hs(0xd8362b,0);hs(0xf4f1ea,1.5708);
hk.add(part('cyl',0xf2c230,.012,.12,.012,0,.7,0),part('cyl',0xdddddd,.004,.14,.004,0,.5,0))}
function prong(cv,r,mat,tub=30,rad=8){const g=new T.TubeGeometry(cv,tub,r,rad,false),p=g.attributes.position;for(let i=0;i<=tub;i++){const c=cv.getPointAt(i/tub),k=1-.86*Math.pow(i/tub,1.5);for(let j=0;j<=rad;j++){const q=i*(rad+1)+j;p.setXYZ(q,c.x+(p.getX(q)-c.x)*k,c.y+(p.getY(q)-c.y)*k,c.z+(p.getZ(q)-c.z)*k)}}g.computeVertexNormals();return new T.Mesh(g,mat)}
hk.clear();{const fe=new T.MeshStandardMaterial({color:0xaeb6bf,metalness:1,roughness:.2}),dk=new T.MeshStandardMaterial({color:0x2f343a,metalness:.9,roughness:.4}),lt=new T.MeshStandardMaterial({color:0x4a2f1c,roughness:.85}),ro=new T.MeshStandardMaterial({color:0xc2a672,roughness:1}),ad=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);hk.add(o);return o};
ad(new T.CylinderGeometry(.026,.036,.34,16),fe,0,.05,0);ad(new T.SphereGeometry(.066,20,14),fe,0,-.125,0).scale.y=.85;ad(new T.CylinderGeometry(.05,.05,.03,16),dk,0,-.065,0);
ad(new T.CylinderGeometry(.039,.039,.15,14),lt,0,.09,0);for(let i=0;i<7;i++)ad(new T.TorusGeometry(.04,.006,6,16),ro,0,.03+i*.02,0).rotation.x=Math.PI/2;
ad(new T.CylinderGeometry(.048,.048,.03,16),dk,0,.18,0);ad(new T.CylinderGeometry(.04,.04,.03,16),dk,0,.235,0);ad(new T.TorusGeometry(.045,.011,10,22),fe,0,.29,0);
for(let i=0;i<3;i++){const gp=new T.Group();gp.rotation.y=i*2.0944;hk.add(gp);gp.add(prong(new T.CatmullRomCurve3([V(0,-.12,0),V(.05,-.17,0),V(.13,-.215,0),V(.21,-.18,0),V(.255,-.1,0),V(.265,-.02,0)]),.019,fe))}}
const hookRopeEyeAnchor=new T.Object3D();hookRopeEyeAnchor.name='raftHookRopeEyeAnchor';hookRopeEyeAnchor.position.set(0,.29,0);hk.add(hookRopeEyeAnchor);
hk.scale.setScalar(.8);hk.traverse(o=>o.castShadow=true);S.add(hk);
const rope=[];for(let i=0;i<10;i++){const m=new T.Mesh(new T.CylinderGeometry(.012,.012,1,5),new T.MeshStandardMaterial({color:0xb59a6a,roughness:1}));m.visible=false;S.add(m);rope.push(m)}
const ringW=new T.Mesh(new T.RingGeometry(.4,.5,28),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,side:T.DoubleSide}));ringW.rotation.x=-Math.PI/2;ringW.visible=false;S.add(ringW);
const arm=new T.Group(),sk=new T.MeshStandardMaterial({color:0xd9a27c,roughness:.6}),sl=new T.MeshStandardMaterial({color:0x3d5a80,roughness:.9}),sm=(m,sx,sy,sz,x,y,z,rx=0,rz=0)=>{const o=new T.Mesh(GE.cyl,m);o.scale.set(sx,sy,sz);o.position.set(x,y,z);o.rotation.set(rx,0,rz);arm.add(o)};
sm(sk,.085,.5,.07,0,-.01,.3,Math.PI/2);sm(sl,.13,.4,.12,0,-.02,.62,Math.PI/2);{const p=new T.Mesh(GE.box,sk);p.scale.set(.1,.04,.11);p.position.z=-.02;arm.add(p)}
for(let i=0;i<4;i++){const x=-.036+i*.024;sm(sk,.02,.06,.02,x,-.012,-.1,Math.PI/2);sm(sk,.019,.045,.019,x,-.04,-.125)}sm(sk,.022,.06,.022,-.065,0,-.06,Math.PI/2,.5);arm.clear();const skT=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.scale(2,2);g.fillStyle='#d9a587';g.fillRect(0,0,128,128);for(let i=0;i<900;i++){g.fillStyle=`rgba(${120+Math.random()*60|0},${70+Math.random()*40|0},${50+Math.random()*30|0},${.05+Math.random()*.1})`;g.fillRect(Math.random()*128,Math.random()*128,1+Math.random()*2,1+Math.random()*2)}g.strokeStyle='rgba(110,130,170,.12)';g.lineWidth=2;for(let i=0;i<4;i++){g.beginPath();g.moveTo(Math.random()*128,0);g.bezierCurveTo(Math.random()*128,40,Math.random()*128,80,Math.random()*128,128);g.stroke()}const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;return t})();
const FR=[],TH={},hdl=new T.Group();arm.add(hdl);
{const sk=new T.MeshStandardMaterial({map:skT,color:0xffffff,roughness:.52,emissive:0x2a0f08,emissiveIntensity:.4}),nl=new T.MeshStandardMaterial({color:0xf0d4c8,roughness:.22}),fb=new T.MeshStandardMaterial({color:0x2e4a66,roughness:1,side:T.DoubleSide}),bk=new T.MeshStandardMaterial({color:0x151515,roughness:.5,metalness:.4}),SP=new T.SphereGeometry(1,22,16),
add=(p,g,m,x,y,z,sx=1,sy=1,sz=1)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);return o};
const fa=new T.CylinderGeometry(.043,.03,.5,20);fa.rotateX(Math.PI/2);add(arm,fa,sk,0,-.005,.25);add(arm,SP,sk,0,.004,.2,.04,.036,.14);add(arm,SP,sk,0,0,0,.034,.028,.036);
const sg=new T.CylinderGeometry(.068,.074,.5,22,1,true);sg.rotateX(Math.PI/2);add(arm,sg,fb,0,-.005,.58);add(arm,new T.TorusGeometry(.069,.01,8,24),fb,0,-.005,.33);
add(arm,new T.TorusGeometry(.038,.006,8,24),bk,0,-.005,.1);add(arm,new T.CylinderGeometry(.02,.02,.008,18),new T.MeshStandardMaterial({color:0x9fb4c8,metalness:.9,roughness:.15}),0,.036,.1);
add(arm,SP,sk,0,.004,-.045,.052,.021,.075);add(arm,SP,sk,0,-.008,-.045,.05,.02,.07);add(arm,SP,sk,-.03,-.01,-.048,.02,.017,.034);add(arm,SP,sk,.034,-.008,-.052,.015,.014,.03);
const FD=[[-.036,.05,.036,.028,.0118,.07,.95],[-.012,.056,.04,.03,.0124,.01,1],[.012,.05,.037,.028,.0116,-.05,1.04],[.035,.04,.029,.022,.0102,-.13,1.12]];
for(const[x,a,b,c,r,yw,cs]of FD){const k=new T.Group();k.position.set(x,.004,-.09);k.rotation.order='YXZ';k.rotation.y=yw;k.rotation.x=-.45*cs;arm.add(k);add(k,SP,sk,0,0,0,r*1.1,r*1.08,r*1.1);let p=k,pl=0;const js=[k];
[[a,0],[b,-1.35*cs],[c,-1.05*cs]].forEach(([L,rot],n)=>{const j=new T.Group();j.rotation.x=rot;if(n){j.position.z=-pl;js.push(j)}p.add(j);const r0=r*(1-n*.1),r1=r0*.9,g=new T.CylinderGeometry(r0,r1,L,12);g.rotateX(Math.PI/2);g.translate(0,0,-L/2);add(j,g,sk,0,0,0);add(j,SP,sk,0,0,-L,r1*1.02,r1*1.02,r1*1.02);if(n==2)add(j,SP,nl,0,r1*.7,-L*.62,r1*.72,.0035,L*.36);p=j;pl=L});
FR.push({js,gv:1,base:js.map(o=>o.rotation.x)})}
{const P0=V(-.052,-.006,-.028),P1=V(-.07,-.008,-.058),P2=V(-.1,-.022,-.1),d1=P1.clone().sub(P0),d2=P2.clone().sub(P1),L1=d1.length(),L2=d2.length(),Zn=V(0,0,-1),q1=new T.Quaternion().setFromUnitVectors(Zn,d1.clone().normalize()),dl=d2.clone().normalize().applyQuaternion(q1.clone().invert()),q2=new T.Quaternion().setFromUnitVectors(Zn,dl);
const t0=new T.Group();t0.position.copy(P0);t0.quaternion.copy(q1);arm.add(t0);add(t0,SP,sk,0,0,0,.0162,.0162,.0162);
const g1=new T.CylinderGeometry(.0158,.0142,L1,12);g1.rotateX(Math.PI/2);g1.translate(0,0,-L1/2);add(t0,g1,sk,0,0,0);
const t1=new T.Group();t1.position.z=-L1;t1.quaternion.copy(q2);t0.add(t1);add(t1,SP,sk,0,0,0,.0148,.0148,.0148);
const g2=new T.CylinderGeometry(.0142,.0124,L2,12);g2.rotateX(Math.PI/2);g2.translate(0,0,-L2/2);add(t1,g2,sk,0,0,0);add(t1,SP,sk,0,0,-L2,.0128,.0128,.0128);add(t1,SP,nl,0,.0105,-L2*.58,.0125,.0035,L2*.36);
TH.g=t0;TH.q=q1.clone()}
{const wd=new T.MeshStandardMaterial({color:0x6b4426,roughness:.8}),rp=new T.MeshStandardMaterial({color:0xc2a672,roughness:1}),hd=new T.Mesh(new T.CylinderGeometry(.0115,.0115,.17,14),wd);hd.rotation.z=Math.PI/2;hd.position.set(0,-.03,-.1);hdl.add(hd);
for(const x of[-.085,.085])add(hdl,SP,wd,x,-.03,-.1,.0125,.0125,.0125);
for(const x of[-.065,-.055,.055,.065]){const q=new T.Mesh(new T.TorusGeometry(.0118,.0035,6,12),rp);q.rotation.y=Math.PI/2;q.position.set(x,-.03,-.1);hdl.add(q)}}
}
const POSE={hook:{f:[1,1,1,1],t:-.12,a:[0,0,0,0,0,0]},
kayu:{f:[1.05,1.1,1.1,1.05],t:-.3,a:[-.08,.05,-.12,-.1,.09,.04]},plastik:{f:[.9,.95,.95,.9],t:-.25,a:[-.04,.06,-.18,-.09,.1,.03]},
besi:{f:[.62,.66,.7,.74],t:-.38,a:[.04,.06,.04,-.09,.09,.04]},daun:{f:[.62,.58,.54,.5],t:-.42,a:[-.1,.06,-.05,-.09,.1,.04]},
tali:{f:[.55,.6,.65,.7],t:-.22,a:[.02,.06,0,-.09,.09,.04]},kelapa:{f:[.82,.82,.82,.78],t:-.12,a:[-.1,.05,-.1,-.1,.1,.04]},
hammer:{f:[.5,.55,.6,.66],t:-.3,a:[-.1,.05,-.1,-.08,.1,.02]},ikan:{f:[.82,.82,.82,.78],t:-.12,a:[-.1,.05,-.1,-.1,.1,.04]},kaleng:{f:[.7,.74,.78,.8],t:-.2,a:[-.08,.05,-.1,-.1,.1,.04]},kerang:{f:[.8,.82,.84,.8],t:-.12,a:[-.1,.05,-.1,-.1,.1,.04]},
_:{f:[.32,.36,.4,.46],t:.1,a:[0,0,0,0,0,0]}},AP=[0,0,0,0,0,0];let thS=0,viewmodelHandVisible=false;
const handModelParts=arm.children.filter(o=>o!==hdl);handModelParts.forEach(o=>o.visible=false);hdl.clear();
{const cm=new T.MeshStandardMaterial({color:0xc2a672,roughness:1});for(let i=0;i<4;i++){const t=new T.Mesh(new T.TorusGeometry(.05,.012,6,18),cm);t.rotation.x=Math.PI/2;t.position.set(0,-.02+i*.016,-.1);t.scale.setScalar(1-(i%2)*.06);hdl.add(t)}}
const gc=document.createElement('canvas');gc.width=gc.height=64;{const g=gc.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'rgba(190,225,255,.55)');r.addColorStop(1,'rgba(190,225,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)}
const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(gc),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));glow.scale.setScalar(.34);glow.position.set(0,-.02,-.22);arm.add(glow);
// Anchor the rope to the player's visible finger grip, not the palm/wrist interior.
const ropeHandAnchor=new T.Object3D();ropeHandAnchor.name='raftHookRopeHandAnchor';ropeHandAnchor.position.set(0,-.012,-.205);arm.add(ropeHandAnchor);
C.add(arm);arm.position.set(.3,-.34,-.5);arm.rotation.set(.35,.2,0);
const held={};{
const fl=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.7,flatShading:false},o||{}));
const hg=new T.Group();hg.position.set(0,0,0);arm.add(hg);
const put=(id,g,sc,rx,ry,rz,px=0,py=0,pz=0)=>{g.scale.setScalar(sc);g.rotation.set(rx,ry,rz);g.position.set(px,py,pz);g.userData.h=[sc,rx,ry,rz,py];g.visible=false;hg.add(g);held[id]=g};
const ad=(p,g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
{const g=new T.Group(),bark=new T.MeshStandardMaterial({map:woodT,color:0x9a6a3c,roughness:.95,flatShading:true}),endM=fl(0xd2a566,{roughness:.8}),ringM=fl(0x8a5f33);
const log=(len,r,x,y,z,ry,rz)=>{const l=new T.Group();ad(l,new T.CylinderGeometry(r,r*1.05,len,14),bark,0,0,0).rotation.z=Math.PI/2;for(const s of[-1,1]){ad(l,new T.CylinderGeometry(r*.94,r*.94,.012,9),endM,s*(len/2+.004),0,0).rotation.z=Math.PI/2;ad(l,new T.TorusGeometry(r*.5,.008,4,9),ringM,s*(len/2+.012),0,0).rotation.y=Math.PI/2}l.position.set(x,y,z);l.rotation.set(0,ry,rz);g.add(l)};
log(1,.17,0,-.1,0,.45,0);log(.9,.15,.03,.15,.04,-.4,.04);ad(g,new T.SphereGeometry(.07,6,4),fl(0x5fae3a),.2,.3,.08).scale.set(1.2,.5,.8);put('kayu',g,.4,.2,.5,.1,0,0,-.1)}
{const g=new T.Group(),pr=[[0,-.5],[.21,-.5],[.23,-.44],[.23,.12],[.19,.26],[.11,.33],[.11,.4],[0,.4]].map(p=>new T.Vector2(p[0],p[1]));
ad(g,new T.LatheGeometry(pr,18),fl(0xb4cde0,{transparent:true,opacity:.62,roughness:.12,metalness:.15,side:T.DoubleSide}),0,0,0);
ad(g,new T.CylinderGeometry(.236,.236,.2,10),fl(0x3f74ad,{roughness:.5}),0,-.12,0);ad(g,new T.CylinderGeometry(.125,.125,.11,10),fl(0xe0443c,{roughness:.45}),0,.46,0);ad(g,new T.CylinderGeometry(.13,.13,.025,10),fl(0xc03830),0,.4,0);put('plastik',g,.42,.15,0,.2,0,0,-.1)}
{const g=new T.Group(),m=fl(0x55647d,{metalness:.75,roughness:.4}),m2=fl(0x7f8da8,{metalness:.8,roughness:.3});
const ig=(x,y,z,ry)=>{const q=new T.Group();ad(q,new T.BoxGeometry(.9,.26,.44),m,0,0,0);ad(q,new T.BoxGeometry(.72,.03,.3),m2,0,.14,0);q.position.set(x,y,z);q.rotation.y=ry;g.add(q)};
ig(-.25,-.13,0,0);ig(.3,-.13,.02,0);ig(.02,.14,0,.08);put('besi',g,.34,.35,.5,0,0,0,-.1)}
{const g=new T.Group(),gc=[0x4f9a3a,0x3f8a35,0x5aa844,0x357a2e];
for(let i=0;i<9;i++){const h=.8+((i*37)%5)*.08,b=new T.Mesh(new T.ConeGeometry(.055,h,3),fl(gc[i%4],{side:T.DoubleSide}));b.scale.z=.3;b.position.set((i-4)*.045,h/2-.4,((i*13)%5-2)*.012);b.rotation.set(((i*7)%5-2)*.05,0,(i-4)*.1);g.add(b)}
ad(g,new T.TorusGeometry(.12,.02,5,10),fl(0xd2b67e),0,-.3,0).rotation.x=Math.PI/2;put('daun',g,.5,-.4,0,.15,0,0,-.1)}
{const g=new T.Group(),m1=fl(0xd2b67e,{roughness:.95}),m2=fl(0xa98b55,{roughness:.95});
for(let i=0;i<3;i++)ad(g,new T.TorusGeometry(.34-i*.025,.075,5,12),i%2?m2:m1,0,-.1+i*.1,0).rotation.x=Math.PI/2;
ad(g,new T.TubeGeometry(new T.CatmullRomCurve3([V(.3,.05,0),V(.46,-.02,.14),V(.5,-.15,.3),V(.4,-.2,.45)]),12,.04,5),m1,0,0,0);put('tali',g,.45,.5,0,0,0,0,-.1)}
{const g=new T.Group();ad(g,new T.IcosahedronGeometry(.4,2),fl(0x6b4a2c,{roughness:.9}),0,0,0).scale.set(1,1.08,1);const dm=fl(0x1e120a);
for(const[x,z]of[[-.1,.17],[.1,.17],[0,.08]])ad(g,new T.SphereGeometry(.05,6,5),dm,x,.36,z);put('kelapa',g,.42,.3,0,0,0,0,-.1)}
{const g=new T.Group();ad(g,new T.SphereGeometry(.5,12,8),fl(0x6fa0c0,{roughness:.4}),0,0,0).scale.set(1.1,.4,.3);ad(g,new T.SphereGeometry(.5,8,6),fl(0xcfe3ee),0,-.08,.04).scale.set(.9,.22,.25);const tl=ad(g,new T.ConeGeometry(.28,.45,4),fl(0x5a8aab),.72,0,0);tl.rotation.z=Math.PI/2;tl.scale.z=.3;ad(g,new T.SphereGeometry(.05,6,5),fl(0x111111),-.38,.1,.12);put('ikan',g,.5,.2,.3,-.2,0,0,-.1)}
{const g=new T.Group();ad(g,new T.CylinderGeometry(.28,.28,.55,14),fl(0xc9ced6,{metalness:.8,roughness:.35}),0,0,0);ad(g,new T.CylinderGeometry(.285,.285,.3,14),fl(0xd23b2e),0,0,0);ad(g,new T.TorusGeometry(.26,.025,5,14),fl(0x8a8f98,{metalness:.8}),0,.28,0).rotation.x=Math.PI/2;put('kaleng',g,.55,.3,0,0,0,0,-.1)}
{const g=new T.Group();ad(g,new T.SphereGeometry(.4,12,8),fl(0xf0b9c4,{roughness:.5}),0,0,0).scale.set(1,.4,.85);for(let i=-2;i<=2;i++){const r=ad(g,new T.BoxGeometry(.04,.05,.6),fl(0xd88fa0),i*.12,.14,0);r.rotation.y=i*.25}put('kerang',g,.55,.8,0,0,0,0,-.1)}
{const g=new T.Group(),wd=new T.MeshStandardMaterial({map:woodT,color:0x9a6a3c,roughness:.85}),mt=fl(0x8a9099,{metalness:.85,roughness:.3});
ad(g,new T.BoxGeometry(.11,1.1,.11),wd,0,0,0);ad(g,new T.BoxGeometry(.14,.3,.14),fl(0x2b2b2b,{roughness:.9}),0,-.3,0);
ad(g,new T.BoxGeometry(.6,.24,.26),mt,0,.6,0);put('hammer',g,.5,-.55,.25,0,0,.02,-.1)}
{const g=new T.Group(),wood=new T.MeshStandardMaterial({map:woodT,color:0x8a633c,roughness:.88}),iron=new T.MeshStandardMaterial({color:0x858f9a,metalness:.82,roughness:.32});ad(g,new T.CylinderGeometry(.035,.045,.92,7),wood,0,-.02,0);const head=new T.Group();head.rotation.z=-.14;ad(head,new T.BoxGeometry(.66,.14,.18),iron,0,.42,0);ad(head,new T.BoxGeometry(.16,.34,.2),iron,-.26,.29,0);ad(head,new T.BoxGeometry(.13,.23,.2),iron,.29,.34,0);g.add(head);put('beliung',g,.48,-.2,.1,.12,0,0,-.1);const ironG=g.clone();ironG.traverse(o=>{if(o.isMesh&&o.material===wood)o.material=fl(0x65472e)});put('beliungbesi',ironG,.48,-.2,.1,.12,0,0,-.1)}}

const H={st:0,p:V(),v:V(),it:null,its:[],t:0,dn:V(0,1,0)},UP=V(0,1,0);let armT=0,armP=0,armH=0,arV=0,lYaw=0,lPit=0,thT=-1,thRel=false,gripV=1;const _q2=new T.Quaternion();const SW={x:0,y:0,vx:0,vy:0},_q=new T.Quaternion();
// ===== PARTIKEL =====
const NP=200,pg=new T.BufferGeometry(),pp=new Float32Array(NP*3).fill(-100),pv=new Float32Array(NP*3),pl=new Float32Array(NP);pg.setAttribute('position',new T.BufferAttribute(pp,3));
const pts=new T.Points(pg,new T.PointsMaterial({color:0xe8f6ff,size:.13,transparent:true,opacity:.85}));pts.frustumCulled=false;pts.userData.raftAlwaysRender=true;S.add(pts);let pi=0;
function splash(p,n=26){for(let k=0;k<n;k++){const i=pi++%NP,a=rnd(0,6.28),s=rnd(.8,2.6);pp.set([p.x,p.y,p.z],i*3);pv.set([Math.cos(a)*s,rnd(2,5),Math.sin(a)*s],i*3);pl[i]=1}}
// ===== STATUS & DATA =====
const inv={kayu:30,plastik:20,besi:10,daun:10,tali:6,kelapa:3,ikan:0,kaleng:0,kerang:0,paku:0,botol:0,cangkir:0,airAsin:0,air:0,ikanmatang:0,batu:0,pasir:0,tanahliat:0,rumputlaut:0,bijihbesi:0,bijihtembaga:0,ingotbesi:0,ingottembaga:0,kaca:0,vinegoo:0,batabasah:0,batakering:0,baut:0,engsel:0,papanSirkuit:0,baterai:0,bunga:0,bulu:0,kulit:0,wol:0,madu:0,kentang:0,bit:0,nanas:0,semangka:0,mangga:0,seedkentang:0,seedbit:0,seednanas:0,seedsemangka:0,seedmangga:0,jusbuah:0,supikan:0,kentangpanggang:0,bitpanggang:0,daging:0,dagingpanggang:0,obor:0,koin:0,cangkang:0,taring:0,racun:0,seedaloe:0,lidahbuaya:0,seedrami:0,seratrami:0,kompos:0,perbanherbal:0,talikuat:0,kerangbakar:0,pepesikan:0,supkentang:0,nasikelapa:0,saladbuah:0,ikanasap:0,bahanbakar:0,panah:0,panahbesi:0,beliung:0,beliungbesi:0},gear={},durability={},st={hp:100,f:100,w:100,s:100};
const SURVIVAL=window.RAFT_SURVIVAL_CORE;let sprintingNow=false;
const BASE_RESEARCH={kayu:true,plastik:true,besi:true,daun:true,tali:true,kelapa:true,ikan:true,kaleng:true};const researched={...BASE_RESEARCH};
let paused=false,hamT=0,nearS=false,nearStationType=0,brot=0,spOpen=false,drivingBoat=null,DF={n:'Normal',df:1,bd:14,ss:1,lt:1,ch:20},warm=0;
const B=[{n:'Pondasi',c:{kayu:2,plastik:1}},{n:'Meja Kerja',c:{kayu:4,besi:2,plastik:2}},{n:'Pagar',c:{kayu:1,plastik:1}},{n:'Tembok',c:{kayu:3,plastik:1}},{n:'Jendela',c:{kayu:2,plastik:2}},{n:'Pintu',c:{kayu:3,besi:1}},{n:'Pilar',c:{kayu:2,plastik:1}},{n:'Tangga',c:{kayu:5,plastik:1}},{n:'Lantai Atas',c:{kayu:3,plastik:1}},{n:'Penyaring',c:{besi:3,kayu:4,plastik:2}},{n:'Pemurni Air',c:{kayu:4,besi:2,plastik:2,paku:2}},{n:'Panggangan',c:{kayu:4,besi:2,paku:2}},{n:'Meja Riset',c:{kayu:14,besi:2},req:['besi']},{n:'Peti Penyimpanan',c:{kayu:8,besi:3,tali:2},req:['besi','tali']},{n:'Pelebur',c:{kayu:6,tali:3,paku:3,batakering:4},req:['batakering','bijihbesi']},{n:'Jaring Koleksi',c:{kayu:6,tali:4,paku:2},req:['paku']},{n:'Lahan Tanam',c:{kayu:6,tali:2},req:['batu']},{n:'Layar',c:{kayu:10,daun:6,tali:4},req:['tali']},{n:'Jangkar Tetap',c:{kayu:6,tali:4,ingotbesi:2},req:['ingotbesi']},{n:'Panci Masak',c:{kayu:6,tanahliat:4,ingotbesi:2},req:['tanahliat','ingotbesi']},{n:'Juicer',c:{kayu:6,plastik:4,ingotbesi:1},req:['ingotbesi']},{n:'Rak Pengering',c:{kayu:4,daun:6},req:['tanahliat','pasir']}],BI=['pondasi','meja','pagar','tembok','jendela','pintu','pilar','tangga','lantai','penyaring','pemurni','panggangan','mejaRiset','peti','pelebur','jaring','lahan','layar','jangkarTetap','panci','juicer','rakPengering'];
B.push(RAFT_TORCH.building);BI.push('obor');
B.push({n:'Atap',c:{kayu:8,plastik:3},req:['kayu']},{n:'Balkon',c:{kayu:7,tali:2}},{n:'Furnitur',c:{kayu:5,daun:2}},{n:'Mesin Kapal',c:{ingotbesi:5,baut:3,engsel:2,papanSirkuit:1},req:['ingotbesi','papanSirkuit']},{n:'Workshop Upgrade',c:{kayu:10,ingotbesi:4,baut:2},req:['ingotbesi']},{n:'Penyiram Otomatis',c:{ingotbesi:2,plastik:4,baterai:1},req:['baterai']},{n:'Gudang Panen',c:{kayu:8,ingotbesi:2},req:['ingotbesi']},{n:'Roda Kemudi',c:{kayu:6,ingotbesi:2,tali:2},req:['ingotbesi']},{n:'Perahu Kecil',c:{kayu:24,plastik:20,tali:12,besi:8},req:['tali','besi'],once:true});BI.push('atap','balkon','furnitur','mesin','workshop','penyiram','gudangPanen','kemudi','perahu');
const RC=[
{id:'tali',n:'Tali',cat:'Material',d:'Anyaman daun. Menjadi bahan dasar banyak peralatan.',c:{daun:3}},
{id:'paku',n:'Paku ×3',cat:'Material',d:'Pengikat untuk bangunan dan peralatan.',c:{besi:1},out:3,req:['besi']},
{id:'botol',n:'Botol Kosong',cat:'Food & Water',d:'Wadah air berkapasitas lebih besar.',c:{plastik:6,vinegoo:1},req:['vinegoo'],tb:1},
{id:'cangkir',n:'Cangkir Kosong',cat:'Food & Water',d:'Wadah kecil yang dapat digunakan berulang kali untuk memurnikan air.',c:{plastik:4},out:1,tb:1},
{id:'batabasah',n:'Bata Basah',cat:'Material',d:'Campuran tanah liat dan pasir. Perlu dikeringkan sebelum dipakai.',c:{tanahliat:2,pasir:1},req:['tanahliat','pasir'],tb:1},
{id:'baut',n:'Baut',cat:'Material',d:'Komponen logam untuk teknologi rakit.',c:{ingotbesi:1},req:['ingotbesi'],tb:1},
{id:'engsel',n:'Engsel',cat:'Material',d:'Komponen untuk peti dan bagian bergerak.',c:{ingotbesi:1},req:['ingotbesi'],tb:1},
{id:'papanSirkuit',n:'Papan Sirkuit',cat:'Teknologi',d:'Komponen elektronik untuk perangkat tingkat lanjut.',c:{plastik:2,ingottembaga:1,vinegoo:1},req:['ingottembaga','vinegoo'],tb:1},
{id:'baterai',n:'Baterai',cat:'Teknologi',d:'Sumber daya untuk perangkat elektronik.',c:{ingottembaga:1,plastik:2,besi:1},req:['ingottembaga'],tb:1},
{id:'jangkar',n:'Hook Besi',cat:'Perlengkapan',d:'Kail yang lebih kuat, menjangkau barang lebih jauh dan menarik lebih cepat.',c:{besi:3,tali:2,kayu:2},tb:1,once:1},
{id:'sarung',n:'Sarung Tangan',cat:'Perlengkapan',d:'Mengurangi waktu menarik kail.',c:{daun:4,tali:2},tb:1,once:1},
{id:'sepatu',n:'Sepatu Katak',cat:'Perlengkapan',d:'Meningkatkan kecepatan berenang.',c:{plastik:4,tali:1},tb:1,once:1},
{id:'kacamata',n:'Kacamata Selam',cat:'Perlengkapan',d:'Membantu melihat lebih jelas di bawah air.',c:{plastik:3,besi:1},tb:1,once:1},
{id:'topi',n:'Topi Jerami',cat:'Perlengkapan',d:'Mengurangi laju kebutuhan hidrasi.',c:{daun:6,tali:1},tb:1,once:1},
{id:'kompos',n:'Kompos',cat:'Material',d:'Pupuk organik untuk mempercepat pertumbuhan tanaman.',c:{rumputlaut:2,daging:1,daun:2},out:2},
{id:'perbanherbal',n:'Perban Herbal',cat:'Perlengkapan',d:'Memulihkan kesehatan saat digunakan.',c:{lidahbuaya:2,seratrami:1},out:1},
{id:'talikuat',n:'Tali Rami Kuat',cat:'Material',d:'Tali kuat untuk perlengkapan tingkat lanjut.',c:{seratrami:3,vinegoo:1},out:1},
{id:'zirahkuat',n:'Zirah Tebal',cat:'Perlengkapan',d:'Upgrade zirah yang mengurangi damage monster lebih besar.',c:{talikuat:2,lidahbuaya:2,ingotbesi:2},tb:1,once:1,reqGear:['zirah']}
];
RC.push({id:RAFT_TORCH.recipe.id,n:RAFT_TORCH.recipe.n,cat:RAFT_TORCH.recipe.cat,d:RAFT_TORCH.recipe.d,c:RAFT_TORCH.recipe.cost});
const can=c=>ItemSystem.canAfford(inv,c),pay=c=>{const result=ItemSystem.consume(inv,c);if(!result.ok)return false;Object.keys(inv).forEach(k=>delete inv[k]);Object.assign(inv,result.inventory);return true},wearEquipment=(id,amount=1)=>{if(window.RAFT_ITEM_TX?.online()){const state=window.RAFT_ITEM_TX.state(),instance=state?.slots?.find(row=>row.id===id);if(!instance){toast('Instance '+(NM[id]||id)+' tidak ditemukan di inventaris server.');return false}return !!window.RAFT_ITEM_TX.request('damage',{instanceUid:instance.uid,amount})}const result=ItemSystem.damageDurability(durability,id,amount);if(!result.ok)return false;Object.assign(durability,result.durability);if(result.broken){gear[id]=false;toast((NM[id]||id)+' rusak · perlu dibuat ulang.');saveGame(true);ui()}return true},cost=c=>Object.entries(c).map(([k,v])=>NM[k].split(' ')[0]+v).join(' ');
let tt;const toast=m=>{$('ts').textContent=m;clearTimeout(tt);tt=setTimeout(()=>$('ts').textContent='',2600)};
const IC={};for(const[id,emoji]of Object.entries({daging:'🥩',dagingpanggang:'🍖'})){const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');g.font='128px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(emoji,96,104);IC[id]=c.toDataURL()}for(const[id,item]of Object.entries(window.RAFT_ITEMS?.items||{})){const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');g.font='128px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(item.icon||'📦',96,104);IC[id]=c.toDataURL()}function ico(id){if(IC[id])return IC[id];const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');g.scale(3,3);g.lineCap=g.lineJoin='round';g.imageSmoothingQuality='high';
const f=(o,fn)=>{g.fillStyle=o;g.beginPath();fn();g.fill();g.strokeStyle=o;g.lineWidth=.6;g.stroke()},s=(o,w,fn)=>{g.strokeStyle=o;g.lineWidth=w;g.beginPath();fn();g.stroke()},r=(o,x,y,w,h)=>{g.fillStyle=o;g.fillRect(x,y,w,h)};
const sh=(h,k)=>{const n=parseInt(h.slice(1),16),q=v=>Math.round(k>=0?v+(255-v)*k:v*(1+k));return`rgb(${q(n>>16)},${q(n>>8&255)},${q(n&255)})`},pg=(h,k,a)=>{g.fillStyle=sh(h,k);g.beginPath();g.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=.9;g.stroke()},oct=(x,y,rx,ry)=>{const a=[];for(let i=0;i<8;i++){const t=i*.7854+.39;a.push(x+Math.cos(t)*rx,y+Math.sin(t)*ry)}return a},
hkI=(m,w)=>{pg(w,0,[28,8,36,8,36,20,28,20]);pg(w,.2,[28,8,31,8,31,20,28,20]);s(m,3,()=>g.arc(32,5,4,0,6.3));pg(m,.1,[30,20,34,20,34,40,30,40]);pg(m,.4,[30,20,32,20,32,40,30,40]);pg(m,.05,[31,38,22,42,9,40,16,55,30,46]);pg(m,-.25,[33,38,42,42,55,40,48,55,34,46]);pg(m,-.1,[30,40,34,40,35,56,32,61,29,56])};
const D={
kayu:()=>{const lg=(x,y,a,c)=>{g.save();g.translate(x,y);g.rotate(a);pg(c,0,[0,-9,34,-9,34,9,0,9]);pg(c,.22,[0,-9,34,-9,34,-3,0,-3]);pg(c,-.3,[0,4,34,4,34,9,0,9]);pg('#c79a5a',0,[34,-9,41,-6,41,6,34,9]);pg('#a97a43',0,[36,-4,39,-2,39,2,36,4]);g.restore()};lg(6,42,-.3,'#8a4f2c');lg(10,22,.26,'#7a4425');pg('#6fae3f',0,[28,28,38,23,36,31]);pg('#4f8a2c',0,[28,28,36,31,29,33])},
plastik:()=>{const c='#8fa8c4';pg(c,0,[22,24,42,24,44,56,20,56]);pg(c,.25,[22,24,32,24,32,56,20,56]);pg(c,-.25,[32,24,42,24,44,56,32,56]);pg(c,0,[27,13,37,13,42,24,22,24]);pg(c,.2,[27,13,32,13,32,24,22,24]);pg('#e0524a',0,[27,5,37,5,37,13,27,13]);pg('#e0524a',-.3,[32,5,37,5,37,13,32,13]);pg('#e0524a',.3,[27,5,32,5,32,13,27,13])},
besi:()=>{const ig=(o)=>{pg('#51617c',.15,[8,o+10,30,o,52,o+10,30,o+22]);pg('#3e4c63',0,[8,o+10,30,o+22,30,o+32,8,o+20]);pg('#2f3b4f',0,[30,o+22,52,o+10,52,o+20,30,o+32])};ig(26);ig(12)},
daun:()=>{const bl=(x,h,w,c,l)=>{pg(c,0,[x,58,x+l,58-h,x+w,58]);pg(c,-.3,[x+w/2,58,x+l,58-h,x+w,58])};bl(8,34,10,'#4f9a3a',-2);bl(34,44,12,'#357a2e',16);bl(14,50,10,'#3f8a35',8);bl(24,54,12,'#5aa844',6);bl(40,30,12,'#4f9a3a',14)},
tali:()=>{pg('#a98b55',-.2,oct(32,34,24,19));pg('#d2b67e',0,oct(32,34,21,16));pg('#a98b55',-.15,oct(32,34,15,11));pg('#d2b67e',.1,oct(32,34,12,9));pg('#3b2c1a',0,oct(32,34,6,4.5));pg('#d2b67e',0,[46,44,58,52,54,58,42,50])},
kelapa:()=>{const P=oct(32,34,21,21);const kk=[.25,.1,-.1,-.25,-.35,-.2,0,.15];for(let i=0;i<8;i++){const a=P[i*2],b=P[(i*2+2)%16];pg('#7a5632',kk[i],[28,30,P[i*2],P[i*2+1],P[(i*2+2)%16],P[(i*2+3)%16]])}pg('#2a1a10',0,[22,30,28,28,27,34]);pg('#2a1a10',0,[34,28,40,30,35,34]);pg('#2a1a10',0,[29,38,35,38,32,43])},
tembok:()=>{for(let i=0;i<4;i++){const x=6+i*13;pg('#a37a48',i%2?.05:-.08,[x,8,x+12,8,x+12,56,x,56]);pg('#7a5630',0,[x+11,8,x+12,8,x+12,56,x+11,56])}pg('#5e4224',0,[4,6,60,6,60,11,4,11]);pg('#5e4224',0,[4,53,60,53,60,58,4,58])},
jendela:()=>{pg('#a37a48',0,[6,6,58,6,58,58,6,58]);pg('#5e4224',0,[14,14,50,14,50,50,14,50]);pg('#a8dcf5',.1,[16,16,48,16,48,48,16,48]);pg('#d8f2ff',.4,[16,16,28,16,20,48,16,48]);pg('#5e4224',0,[31,16,33,16,33,48,31,48]);pg('#5e4224',0,[16,31,48,31,48,33,16,33])},
pintu:()=>{pg('#5e4224',0,[14,4,50,4,50,60,14,60]);pg('#a37a48',.05,[17,7,47,7,47,60,17,60]);pg('#8a6439',0,[21,11,43,11,43,30,21,30]);pg('#8a6439',0,[21,34,43,34,43,56,21,56]);pg('#ffd27a',0,oct(41,36,3,3))},
pilar:()=>{pg('#5e4224',0,[16,4,48,4,48,10,16,10]);pg('#a37a48',.08,[22,10,42,10,42,52,22,52]);pg('#d1a76b',.2,[22,10,29,10,29,52,22,52]);pg('#7a5630',-.2,[36,10,42,10,42,52,36,52]);pg('#5e4224',0,[16,52,48,52,48,58,16,58]);for(const y of[20,34,46])pg('#d2b67e',0,[21,y,43,y,43,y+3,21,y+3])},
tangga:()=>{for(let i=0;i<5;i++){const x=6+i*10,y=46-i*9;pg('#a37a48',.12,[x,y,x+10,y,x+10,y+4,x,y+4]);pg('#7a5630',0,[x,y+4,x+10,y+4,x+10,58,x,58])}},
lantai:()=>{pg('#a37a48',.12,[6,26,32,14,58,26,32,38]);pg('#7a5630',0,[6,26,32,38,32,46,6,34]);pg('#5e4224',0,[32,38,58,26,58,34,32,46]);for(let i=1;i<4;i++)s('#7a5630',1,()=>{g.moveTo(6+i*6.5,26-i*3);g.lineTo(32+i*6.5,38-i*3)})},
penyaring:()=>{pg('#4a4f57',.1,[8,26,56,26,56,56,8,56]);pg('#6b727c',.15,[8,26,56,26,56,32,8,32]);pg('#8a9099',0,[16,8,48,8,40,26,24,26]);[['#9a6a3c',12],['#2d7fc1',24],['#3fa04a',36],['#8a4fb0',48]].forEach(([c,x])=>pg(c,0,[x-3,38,x+7,38,x+7,52,x-3,52]))},
ikan:()=>{pg('#6fa0c0',0,[8,32,22,18,42,20,50,32,42,44,22,46]);pg('#9fc6dc',.25,[16,34,26,26,44,30,40,38,26,42]);pg('#5a8aab',0,[48,32,60,22,60,42]);pg('#ffffff',0,oct(19,30,3.4,3.4));pg('#111111',0,oct(19,30,1.7,1.7))},
kaleng:()=>{pg('#c9ced6',0,[18,14,46,14,46,52,18,52]);pg('#e8ecf2',.3,[18,14,26,14,26,52,18,52]);pg('#d23b2e',0,[18,24,46,24,46,42,18,42]);pg('#8a8f98',0,[18,11,46,11,46,16,18,16]);pg('#8a8f98',0,[18,50,46,50,46,55,18,55])},
kerang:()=>{pg('#f0b9c4',0,[32,12,52,24,56,44,32,56,8,44,12,24]);for(let i=0;i<5;i++)s('#d88fa0',1.6,()=>{g.moveTo(32,54);g.lineTo(14+i*9,22+Math.abs(i-2)*3)});pg('#c2788c',0,[26,52,38,52,36,58,28,58])},

hook:()=>hkI('#e6ebf0','#8a6439'),
jangkar:()=>hkI('#9fb1c6','#c9a13b'),
sarung:()=>{pg('#c58b52',0,[16,32,48,32,50,54,14,54]);pg('#c58b52',.2,[16,32,32,32,32,54,14,54]);for(let i=0;i<4;i++){const x=16+i*8,h=(i==1||i==2)?10:15;pg('#c58b52',i%2?.12:-.05,[x,32,x+7,32,x+7,h,x,h+2])}pg('#c58b52',-.15,[9,38,16,34,18,47,11,48]);pg('#7a4f2b',0,[14,54,50,54,50,60,14,60])},
sepatu:()=>{pg('#2fa24a',0,[24,6,40,6,41,34,58,58,6,58,23,34]);pg('#2fa24a',.22,[24,6,32,6,32,58,6,58,23,34]);pg('#2fa24a',-.25,[32,6,40,6,41,34,58,58,32,58]);pg('#1d7a35',0,[24,6,40,6,40,13,24,13])},
kacamata:()=>{pg('#2b2b2b',0,[2,29,14,29,14,35,2,35]);pg('#2b2b2b',0,[50,29,62,29,62,35,50,35]);pg('#2b2b2b',0,[28,30,36,30,36,34,28,34]);for(const x of[20,44]){pg('#2b2b2b',0,oct(x,32,14,12));pg('#6fc4f2',0,oct(x,32,10,8));pg('#d4f1ff',0,[x-7,28,x-1,26,x-3,32])}},
topi:()=>{pg('#d9b95f',0,[4,42,16,36,48,36,60,42,48,51,16,51]);pg('#e6c36a',.15,[4,42,16,36,32,36,32,51,16,51]);pg('#b8963f',0,[18,36,22,14,42,14,46,36]);pg('#d4ac4e',.1,[18,36,22,14,32,14,32,36]);pg('#b33a3a',0,[18,30,46,30,46,36,18,36])},
pondasi:()=>{for(let i=0;i<3;i++){const y=14+i*13;pg('#9a7444',.1,[6,y+4,50,y-2,58,y+2,14,y+8]);pg('#7a5630',0,[6,y+4,14,y+8,14,y+13,6,y+9]);pg('#5e4224',0,[14,y+8,58,y+2,58,y+7,14,y+13])}},
meja:()=>{pg('#a37a48',.1,[4,24,40,16,60,24,24,32]);pg('#7a5630',0,[4,24,24,32,24,36,4,28]);pg('#5e4224',0,[24,32,60,24,60,28,24,36]);for(const x of[6,22])pg('#6e4f2d',0,[x,30,x+4,32,x+4,56,x,54]);pg('#6e4f2d',0,[54,28,58,26,58,52,54,54]);pg('#cc3b2c',0,[34,10,44,8,48,12,38,14]);pg('#a02a1e',0,[38,14,48,12,48,16,38,18])},
pagar:()=>{for(const x of[8,29,50]){pg('#7a5630',0,[x,14,x+7,14,x+7,56,x,56]);pg('#9a7444',.15,[x,14,x+3,14,x+3,56,x,56])}pg('#a37a48',.1,[2,22,62,22,62,28,2,28]);pg('#a37a48',-.1,[2,38,62,38,62,44,2,44]);pg('#6e4f2d',0,[2,28,62,28,62,30,2,30])},
paku:()=>{s('#cbd2d9',5,()=>{g.moveTo(18,14);g.lineTo(46,43)});pg('#8a9099',0,[12,10,26,8,24,14,17,17]);pg('#8a9099',0,[43,39,51,47,47,51,39,43])},
botol:()=>{pg('#8fa8c4',0,[24,15,40,15,40,23,46,29,46,57,18,57,18,29,24,23]);pg('#dceefa',.35,[24,29,29,29,29,52,24,52])},
air:()=>{pg('#64bce9',0,[32,5,47,29,52,39,47,52,32,59,17,52,12,39,17,29]);pg('#c9efff',.45,[25,28,31,17,28,34])},
ikanmatang:()=>{pg('#d89148',0,[8,32,20,20,43,22,52,32,43,42,20,44]);pg('#b85b36',0,[48,32,59,23,59,41]);pg('#f3c47b',.25,[19,29,40,27,43,35,22,38]);pg('#3a2517',0,[18,28,21,28,21,31,18,31])},
pemurni:()=>{pg('#8fa8c4',0,[18,18,46,18,46,56,18,56]);pg('#64bce9',.2,[23,30,41,30,41,50,23,50]);pg('#8a6439',0,[12,54,52,54,52,60,12,60])},
panggangan:()=>{pg('#59616b',0,[8,20,56,20,56,27,8,27]);for(let i=0;i<5;i++)s('#c9ced6',2,()=>{g.moveTo(12+i*10,19);g.lineTo(12+i*10,49)});pg('#d66a27',0,[20,36,28,28,35,39,43,34,45,49,18,49])},
mejaRiset:()=>{pg('#7a5630',0,[6,38,58,38,58,44,6,44]);pg('#a37a48',.12,[8,32,56,32,56,38,8,38]);pg('#6e4f2d',0,[12,44,18,44,18,59,12,59]);pg('#6e4f2d',0,[46,44,52,44,52,59,46,59]);pg('#64bce9',.15,[26,8,38,8,38,16,42,22,40,32,24,32,22,22,26,16]);pg('#bce8ff',.35,[28,17,35,17,32,27,27,27]);s('#dceefa',2,()=>{g.moveTo(29,6);g.lineTo(35,6)})},
peti:()=>{pg('#5e4224',0,[7,22,57,22,57,55,7,55]);pg('#a37a48',.12,[8,24,56,24,56,52,8,52]);pg('#7a5630',-.12,[8,24,32,32,32,52,8,52]);pg('#c49a62',.12,[8,18,56,18,56,31,8,31]);pg('#8a6439',0,[8,28,56,28,56,33,8,33]);pg('#d6bb7b',.15,[28,30,36,30,36,39,28,39]);pg('#5e4224',0,[30,34,34,34,34,38,30,38])},
pelebur:()=>{pg('#4a5058',0,[11,18,53,18,57,56,7,56]);pg('#858d98',.15,[11,18,32,18,32,56,7,56]);pg('#29313a',0,[17,31,47,31,47,49,17,49]);pg('#e46e2c',.1,[20,42,26,34,31,44,37,35,44,43,42,49,20,49]);pg('#d5dbe0',.2,[19,11,45,11,45,18,19,18]);pg('#59616b',0,[23,5,41,5,41,11,23,11])},
jaring:()=>{s('#b9c3ce',3,()=>{g.moveTo(8,12);g.lineTo(56,12);g.lineTo(50,55);g.lineTo(14,55);g.closePath()});for(let i=0;i<5;i++)s('#8fa8c4',1.8,()=>{g.moveTo(10+i*10,13);g.lineTo(18+i*6,54)});for(let i=0;i<5;i++)s('#8fa8c4',1.8,()=>{g.moveTo(9,18+i*8);g.lineTo(54,18+i*8)});s('#d6bb7b',3,()=>{g.moveTo(7,10);g.lineTo(57,10)})},
lahan:()=>{pg('#7a5630',0,[7,39,57,39,53,57,11,57]);pg('#a37a48',.1,[7,34,57,34,57,42,7,42]);pg('#4f8a35',0,[28,35,28,15,32,15,32,35]);pg('#5aa844',.1,[30,24,16,13,14,19,28,29]);pg('#357a2e',0,[32,25,48,12,51,19,34,31]);pg('#6fb34a',.15,[29,15,32,7,35,15])},
layar:()=>{pg('#6e4f2d',0,[29,6,34,6,34,59,29,59]);pg('#dceefa',.1,[27,12,7,45,27,45]);pg('#f2eee2',.12,[37,12,56,45,37,45]);pg('#b9c3ce',-.1,[27,12,27,45,7,45]);pg('#a37a48',0,[8,45,56,45,56,50,8,50])},
jangkarTetap:()=>{s('#c9d2dc',5,()=>{g.arc(32,13,8,Math.PI,0);g.lineTo(40,39);g.arc(32,39,8,0,Math.PI);g.lineTo(24,13)});s('#c9d2dc',5,()=>{g.moveTo(32,5);g.lineTo(32,53)});s('#d6bb7b',4,()=>{g.moveTo(10,35);g.lineTo(32,56);g.lineTo(54,35)});pg('#c9d2dc',0,[8,32,16,32,16,40,8,40]);pg('#c9d2dc',0,[48,32,56,32,56,40,48,40])},
panci:()=>{pg('#555d66',0,[11,22,53,22,49,53,15,53]);pg('#9099a3',.15,[11,22,32,22,29,53,15,53]);s('#c9ced6',4,()=>{g.moveTo(7,25);g.lineTo(57,25)});s('#c9ced6',3,()=>{g.moveTo(20,16);g.quadraticCurveTo(32,6,44,16)});pg('#d66a27',0,[23,39,29,31,33,41,39,34,42,48,22,48])},
juicer:()=>{pg('#5b6570',0,[18,5,46,5,43,13,21,13]);pg('#64bce9',.1,[20,14,44,14,41,43,23,43]);pg('#bdeaff',.3,[24,17,31,17,29,38,24,38]);pg('#59616b',0,[16,43,48,43,48,51,16,51]);pg('#8a9099',.2,[24,51,40,51,40,58,24,58]);s('#c9ced6',3,()=>{g.moveTo(32,5);g.lineTo(32,1)})},
rakPengering:()=>{pg('#7a5630',0,[8,8,13,8,13,57,8,57]);pg('#7a5630',0,[51,8,56,8,56,57,51,57]);for(let y of[15,28,41]){pg('#a37a48',.1,[11,y,53,y,53,y+4,11,y+4]);for(let x of[19,31,43])pg('#b9c3ce',0,[x,y-9,x+2,y,x-5,y+2])}},
obor:()=>{pg('#7a5630',0,[27,28,36,28,42,59,21,59]);pg('#a37a48',.12,[27,28,31,28,31,59,21,59]);pg('#d66a27',0,[18,30,22,18,29,23,32,5,39,22,47,14,48,31,40,39,24,38]);pg('#ffd27a',.1,[27,30,31,20,35,29,40,23,39,35,31,39])},
g_helm:()=>{f('#6e5f57',()=>{g.moveTo(14,46);g.lineTo(14,30);g.quadraticCurveTo(14,10,32,10);g.quadraticCurveTo(50,10,50,30);g.lineTo(50,46);g.lineTo(40,46);g.lineTo(40,36);g.lineTo(24,36);g.lineTo(24,46)})},
g_neck:()=>{s('#6e5f57',3,()=>g.arc(32,22,18,.3,2.84));f('#6e5f57',()=>g.arc(32,48,7,0,6.3))},
g_armor:()=>{f('#6e5f57',()=>{g.moveTo(20,10);g.lineTo(28,8);g.quadraticCurveTo(32,16,36,8);g.lineTo(44,10);g.lineTo(58,20);g.lineTo(50,30);g.lineTo(46,26);g.lineTo(46,56);g.lineTo(18,56);g.lineTo(18,26);g.lineTo(14,30);g.lineTo(6,20)})},
g_pants:()=>{f('#6e5f57',()=>{g.moveTo(16,8);g.lineTo(48,8);g.lineTo(50,58);g.lineTo(37,58);g.lineTo(32,26);g.lineTo(27,58);g.lineTo(14,58)})},
g_sword:()=>{s('#6e5f57',6,()=>{g.moveTo(14,52);g.lineTo(50,14)});s('#6e5f57',4,()=>{g.moveTo(16,34);g.lineTo(30,48)});f('#6e5f57',()=>g.arc(12,54,4,0,6.3))},
g_glove:()=>{r('#6e5f57',18,30,28,24);for(let i=0;i<4;i++)r('#6e5f57',18+i*7,(i==1||i==2)?8:13,6,24);f('#6e5f57',()=>g.arc(16,42,6,0,6.3))},
g_boot:()=>{f('#6e5f57',()=>{g.moveTo(20,8);g.lineTo(38,8);g.lineTo(38,38);g.lineTo(58,46);g.lineTo(58,58);g.lineTo(18,58);g.lineTo(20,38)})},
g_belt:()=>{s('#6e5f57',7,()=>g.ellipse(32,32,22,13,0,0,6.3));r('#6e5f57',26,38,12,10)},
g_ring:()=>{s('#6e5f57',5,()=>g.arc(32,40,14,0,6.3));f('#6e5f57',()=>{g.moveTo(32,8);g.lineTo(40,18);g.lineTo(32,26);g.lineTo(24,18)})},
g_shield:()=>{f('#6e5f57',()=>{g.moveTo(14,10);g.lineTo(50,10);g.lineTo(50,34);g.quadraticCurveTo(50,52,32,58);g.quadraticCurveTo(14,52,14,34)})}};
if(D[id]){D[id]();g.globalCompositeOperation='source-atop';const gr=g.createLinearGradient(0,0,0,64);gr.addColorStop(0,'rgba(255,255,255,.18)');gr.addColorStop(.55,'rgba(255,255,255,0)');gr.addColorStop(1,'rgba(0,0,0,.22)');g.fillStyle=gr;g.fillRect(0,0,64,64);g.globalCompositeOperation='source-over'}else{g.fillStyle='#263542';g.beginPath();g.arc(32,32,27,0,6.283);g.fill();g.strokeStyle='#c9b17a';g.lineWidth=2;g.stroke();g.fillStyle='#f4f1ea';g.font='bold 20px system-ui';g.textAlign='center';g.textBaseline='middle';const nm0=(NM[id]||id).replace(/^[^ ]+\s?/,'');g.fillText(nm0.slice(0,2).toUpperCase(),32,33)}
if(D[id]){
const W=192,mk2=()=>{const q=document.createElement('canvas');q.width=q.height=W;return q};
const rim=(dx,dy,col,al)=>{const q=mk2(),h=q.getContext('2d');h.drawImage(c,0,0);h.globalCompositeOperation='destination-out';h.drawImage(c,dx,dy);h.globalCompositeOperation='source-in';h.globalAlpha=al;h.fillStyle=col;h.fillRect(0,0,W,W);return q};
const sil=mk2(),sg=sil.getContext('2d');sg.drawImage(c,0,0);sg.globalCompositeOperation='source-in';sg.fillStyle='#120d09';sg.fillRect(0,0,W,W);
const o2=mk2(),o=o2.getContext('2d');o.translate(W/2,W/2+2);o.scale(.88,.88);o.translate(-W/2,-W/2);
o.save();o.shadowColor='rgba(0,0,0,.55)';o.shadowBlur=10;o.shadowOffsetY=6;o.drawImage(sil,0,0);o.restore();
for(let a=0;a<20;a++)o.drawImage(sil,Math.cos(a*.314)*3,Math.sin(a*.314)*3);
o.drawImage(c,0,0);o.drawImage(rim(-5,-5,'#000',.4),0,0);o.drawImage(rim(5,5,'#fff',.55),0,0);o.drawImage(rim(2,2,'#fff',.35),0,0);
const sh2=mk2(),sq=sh2.getContext('2d');sq.drawImage(c,0,0);sq.globalCompositeOperation='source-atop';const lg2=sq.createLinearGradient(0,0,W*.7,W*.9);lg2.addColorStop(0,'rgba(255,255,255,.34)');lg2.addColorStop(.4,'rgba(255,255,255,0)');lg2.addColorStop(1,'rgba(0,0,0,.28)');sq.fillStyle=lg2;sq.fillRect(0,0,W,W);o.drawImage(sh2,0,0);
return IC[id]=o2.toDataURL()}
return IC[id]=c.toDataURL()}

const stx=(id,v)=>{const e=$(id);if(e._v!==v){e._v=v;e.textContent=v}},sw=(id,v)=>{v=Math.round(v);const e=$(id);if(e._v!==v){e._v=v;e.style.width=v+'%';e.parentNode.classList.toggle('lo',v<25)}},sop=(id,v)=>{v=Math.round(v*50)/50;const e=$(id);if(e._v!==v){e._v=v;e.style.opacity=v}};let uwS=null;
let tab=0,cf=null,dtId=null,eatT=0,swP=0,lastHid=null,HB=['hook',null,null,null,null],hbA=0;
function pfUp(){const id=HB[hbA],im=$('pfi');if(id){const u=ico(icn(id));if(im._s!==u){im._s=u;im.src=u}im.style.display='block'}else im.style.display='none'}
function actIc(){const id=bm?'hammer':HB[hbA],n=bm?'hammer':id=='hook'?'hook':!id?'hand':FOOD[id]?'food':CAT[id]=='a'?'gear':'box',b=$('bAct');if(b._n!==n){b._n=n;b.style.backgroundImage='url('+uiIc(n)+')'}}
function ui(){actIc();$('inv').innerHTML=Object.keys(inv).filter(k=>inv[k]>0).map(k=>`<span class="c">${NM[k]} ${inv[k]}</span>`).join('');
for(let j=1;j<5;j++)if(HB[j]&&!(inv[HB[j]]>0))HB[j]=null;
$('bb').innerHTML=B.map((b,i)=>{const unlocked=!(b.req||[]).some(k=>!researched[k]),alreadyBuilt=!!b.once&&props.some(p=>p.t===i),missing=Object.entries(b.c).filter(([k,v])=>(inv[k]||0)<v),enough=missing.length===0,missingLabel=missing.map(([k,v])=>(NM[k]||k)+' ×'+(v-(inv[k]||0))).join(' · ');return `<button class="${i==bt?'on ':''}${unlocked&&!enough?'low-mats':''}" data-i="${i}" title="${alreadyBuilt?'Sudah dibangun':unlocked?(enough?'Bahan cukup':('Kurang: '+missingLabel)):'Resep terkunci'}" ${unlocked&&!alreadyBuilt?'':'disabled'}><img src="${ico(BI[i])}">${i+1}. ${b.n}<small>${alreadyBuilt?'✓ Sudah dibangun':unlocked?(enough?'✓ '+cost(b.c):'❌ '+missingLabel):'🔒 Riset dulu'}</small></button>`}).join('');
document.querySelectorAll('#bb button[data-i]').forEach(b=>b.onclick=()=>{bt=+b.dataset.i;if((B[bt].req||[]).some(k=>!researched[k]))return toast('Bangunan ini belum terbuka. Teliti bahannya di Meja Riset.');brot=0;setGhost();ui()});const db=document.createElement('button');db.type='button';db.id='bDemolish';db.className=demolitionMode?'on':'';db.textContent=demolitionMode?'🪓 Mode Bongkar: ON':'🪓 Mode Bongkar';db.onclick=toggleDemolitionMode;$('bb').prepend(db);renderHB();pfUp();$('inv').style.display=bm?'flex':'none';document.body.classList.toggle('bmode',bm);tpUp();if(menu){if(spOpen)renderSp();else showTab()}$('bRot').style.display=bm?'block':'none'}
// ===== BANGUN =====
let bm=false,bt=0,gh=null,demolitionMode=false,staggerTime=0;const gm=new T.MeshBasicMaterial({transparent:true,opacity:.5,color:0x55ff88});
function setGhost(){if(gh)raft.remove(gh);gh=mk(bt);gh.traverse(o=>{if(o.isMesh){o.material=gm;o.castShadow=false}});gh.visible=bm&&!demolitionMode;raft.add(gh)}
const EDGE=[2,3,4,5];
function onRaft(x,z,e){const i0=Math.round(x/TS),j0=Math.round(z/TS);for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++)if(cells.has(i+','+j)&&Math.abs(x-i*TS)<=1.5+e&&Math.abs(z-j*TS)<=1.5+e)return[i,j];return null}
const FP={1:[.78,.52],9:[.88,.58],10:[.72,.58],11:[.72,.58],12:[.85,.62],13:[.78,.58],14:[.62,.62],15:[.7,.7],16:[.7,.55],17:[.55,.5],18:[.48,.42],19:[.55,.55],20:[.58,.48],21:[.62,.5],22:[.22,.22],23:[1.35,1.35],24:[1.45,.7],25:[.65,.5],26:[.7,.62],27:[.8,.6],28:[.35,.35],29:[.65,.5],30:[.45,.45],31:[.62,1.3]};
const mkO=(x,z,hx,hz,r)=>({x,z,hx,hz,c:Math.cos(r),s:Math.sin(r)});
function hitO(a,b){const A=[[a.c,-a.s],[a.s,a.c],[b.c,-b.s],[b.s,b.c]],dx=b.x-a.x,dz=b.z-a.z;for(const[ux,uz]of A){const pr=o=>o.hx*Math.abs(ux*o.c-uz*o.s)+o.hz*Math.abs(ux*o.s+uz*o.c);if(Math.abs(dx*ux+dz*uz)>pr(a)+pr(b)-.03)return false}return true}
const fenceO=f=>f.ax?mkO(f.x,f.z,.12,1.5,0):mkO(f.x,f.z,1.5,.12,0);
let bgl=null;
function gridRef(){if(bgl){raft.remove(bgl);bgl.geometry.dispose();bgl=null}if(!bm)return;const v=[];cells.forEach((_,kk)=>{const[a,b]=kk.split(',').map(Number),x0=a*TS-1.5,z0=b*TS-1.5;for(let n=0;n<=6;n++){const t=n*.5;v.push(x0+t,0,z0,x0+t,0,z0+3,x0,0,z0+t,x0+3,0,z0+t)}});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));bgl=new T.LineSegments(g,new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.26,depthWrite:false}));bgl.position.y=.215+(RAFT_BUILDING.heightForLevel(buildLevel())||0);bgl.renderOrder=2;raft.add(bgl)}
function buildLevel(){const b=base(P.p.x,P.p.z);if(b==null)return 0;return Math.max(0,Math.min(2,RAFT_BUILDING.levelFromHeight(P.p.y-b)));}
function target(){const level=buildLevel(),d=V();C.getWorldDirection(d);if(d.y>-.03)return null;const origin=vesselWorldToLocalPoint(C.position),localDirection=vesselWorldDirectionToLocal(d),y0=raft.position.y+.19+level*3+cen.x*Math.sin(raft.rotation.z)-cen.z*Math.sin(raft.rotation.x),t=(y0-origin.y)/localDirection.y;if(!Number.isFinite(t)||t<.1||t>12)return null;
const x=origin.x+localDirection.x*t,z=origin.z+localDirection.z*t,i=Math.round(x/TS),j=Math.round(z/TS),k=i+','+j,has=cells.has(k);
let ok=false,rot=0,ox=0,oz=0,key=k,ax=0,s=1,ci=i,cj=j,px=i*TS,pz=j*TS,o=null;const SD=[[1,0],[-1,0],[0,1],[0,-1]];
if(bt==0){if(level!==0)return null;if(has){const m=SD.map(([a,b])=>[a,b,Math.hypot(x-(i*TS+a*1.5),z-(j*TS+b*1.5))]).sort((p,q)=>p[2]-q[2]).find(([a,b])=>!cells.has((i+a)+','+(j+b)));if(m){ci=i+m[0];cj=j+m[1];ok=true}}
else ok=SD.some(([a,b])=>cells.has((i+a)+','+(j+b)));px=ci*TS;pz=cj*TS}
else if(EDGE.includes(bt)){let best=null,bd=1e9;cells.forEach((_,kk)=>{const[a,b]=kk.split(',').map(Number);for(const[sx,sz,xx]of[[1,0,1],[-1,0,1],[0,1,0],[0,-1,0]]){const mx=a*TS+sx*1.5,mz=b*TS+sz*1.5,dd=Math.hypot(x-mx,z-mz);if(dd<bd){bd=dd;best=[a,b,sx,sz,xx,mx,mz]}}});
if(!best)return null;const[a,b,sx,sz,xx,mx,mz]=best;ci=a;cj=b;ax=xx;s=sx||sz;key=ax?'x'+mx+','+b:'z'+a+','+mz;ox=sx*1.5;oz=sz*1.5;px=mx;pz=mz;rot=ax?Math.PI/2:0;ok=bd<2.3&&!fences.some(f=>f.k==key&&(f.level||0)===level)&&(level===0?cells.has(ci+','+cj):level===1?floors.has(ci+','+cj):decks.has(ci+','+cj));
if(ok){const fo=mkO(px,pz,ax?.12:1.5,ax?1.5:.12,0);ok=!props.some(p=>(p.level||0)===level&&p.o&&p.t!=6&&p.t!=7&&hitO(p.o,fo))}}
else if(bt==6){px=Math.round(x/.5)*.5;pz=Math.round(z/.5)*.5;rot=brot*Math.PI/4;const oc=onRaft(px,pz,.02),support=level===0?!!oc:level===1?floors.has((Math.round(px/TS))+','+(Math.round(pz/TS))):decks.has((Math.round(px/TS))+','+(Math.round(pz/TS)));if(support){if(oc){ci=oc[0];cj=oc[1]}key='p'+px+','+pz;o=mkO(px,pz,.22,.22,rot);ok=!props.some(p=>p.key==key&&(p.level||0)===level)&&!props.some(p=>(p.level||0)===level&&p.o&&p.t!=6&&p.t!=7&&hitO(p.o,o))}}
else if(bt==7||bt==8){rot=brot*Math.PI/4;const support=level===0?has:level===1?floors.has(k):decks.has(k),builtAbove=level===0?floors.has(k):decks.has(k),stair=props.some(p=>p.t==7&&p.k==k&&(p.level||0)===level);if(bt==8)ok=RAFT_BUILDING.canPlaceFloor(level,support,builtAbove);else{const so=mkO(px,pz,1.4,1.25,rot),blocked=props.some(p=>(p.level||0)===level&&p.o&&p.t!=6&&p.t!=7&&hitO(p.o,so));ok=RAFT_BUILDING.canPlaceStair(level,support,stair,blocked)}}
else{px=Math.round(x/.5)*.5;pz=Math.round(z/.5)*.5;rot=brot*Math.PI/4;const[hx,hz]=FP[bt]||[.8,.55];o=mkO(px,pz,hx,hz,rot);const oc=onRaft(px,pz,.02);ok=level===0?!!oc:level===1?floors.has((Math.round(px/TS))+','+(Math.round(pz/TS))):decks.has((Math.round(px/TS))+','+(Math.round(pz/TS)));if(level>0){ci=Math.round(px/TS);cj=Math.round(pz/TS);key=ci+','+cj;}
if(oc){ci=oc[0];cj=oc[1];const c=Math.cos(rot),sn=Math.sin(rot);for(const[a,b]of[[1,1],[1,-1],[-1,1],[-1,-1]]){const lx=a*hx,lz=b*hz;if(!onRaft(px+c*lx+sn*lz,pz-sn*lx+c*lz,.03)){ok=false;break}}}
if(ok)ok=!props.some(p=>(p.level||0)===level&&p.o&&hitO(p.o,o))&&!fences.some(f=>(f.level||0)===level&&hitO(fenceO(f),o))}
return{i:ci,j:cj,k:ci+','+cj,key,level,ok:ok&&can(B[bt].c)&&!(B[bt].req||[]).some(k=>!researched[k]),pos:[px,level*3,pz],rot,ax,s,dx:Math.cos(rot),dz:-Math.sin(rot),o}}
function boatCanControl(){return window.RAFT_EXPLORATION?.isHost?.()!==false}
function boatCellOffset(p){const [i,j]=(p.k||'0,0').split(',').map(Number);return{i:i*TS,j:j*TS}}
function rebuildBoatModel(p){if(!p||p.t!==31)return;const cell=cells.get(p.k);if(!cell)return;const old=p.mesh,off=boatCellOffset(p),m=mk(31,{boatLevel:p.boatLevel||1});m.position.set(p.x-off.i,old?.position.y??.19+(p.level||0)*3,p.z-off.j);m.rotation.y=p.rot||0;m.traverse(o=>{o.receiveShadow=true});cell.add(m);if(old&&old.parent)old.parent.remove(old);p.mesh=m;if(old)disposeDemolishedResources(old)}
function boardBoat(p){if(!p||p.t!==31)return;if(!boatCanControl())return toast('Hanya host/kapten yang dapat mengemudikan perahu di multiplayer.');drivingBoat=p;const boatWorld=vesselLocalToWorldPoint({x:p.x,y:raft.position.y,z:p.z});P.p.set(boatWorld.x,wh(boatWorld.x,boatWorld.z,tm)+.92,boatWorld.z);P.v.set(0,0,0);P.vy=0;P.sy=P.p.y;P.yaw=Number.isFinite(p.rot)?window.RAFT_VESSEL_NAV.heading(p.rot-SG.H):0;P.gr=1;menu=false;stationMode=0;activeStationProp=null;$('station').style.display='none';$('bSort').style.display='none';nearS=false;if(boatExitButton)boatExitButton.style.display='block';if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock();saveGame(true);toast('🛶 Naik perahu · W/S maju/mundur · A/D belok · E turun');}
function exitBoat(){if(!drivingBoat)return;const p=drivingBoat,side=1.45,boatWorld=vesselLocalToWorldPoint({x:p.x,y:raft.position.y,z:p.z});P.p.x=boatWorld.x+Math.cos(P.yaw)*side;P.p.z=boatWorld.z-Math.sin(P.yaw)*side;P.p.y=wh(P.p.x,P.p.z,tm)+.25;P.v.set(0,0,0);P.vy=0;P.sy=P.p.y;P.gr=0;drivingBoat=null;if(boatExitButton)boatExitButton.style.display='none';saveGame(true);toast('Kamu turun dari perahu.');}
function boatUpgrade(p,next,cost,label){if(!p||p.t!==31||next!==(p.boatLevel||1)+1)return;if(!boatCanControl())return toast('Hanya host/kapten yang dapat meng-upgrade perahu di multiplayer.');if(!Object.entries(cost).every(([k,v])=>(inv[k]||0)>=v))return toast('Bahan upgrade belum cukup.');Object.entries(cost).forEach(([k,v])=>inv[k]-=v);p.boatLevel=next;rebuildBoatModel(p);saveGame(true);ui();renderStation();toast(label+' berhasil dipasang!');}
const BOAT_UPGRADES={2:{label:'Perahu Diperkuat',cost:{kayu:20,besi:12,ingotbesi:8,baut:6},req:['ingotbesi']},3:{label:'Perahu Bermesin',cost:{ingotbesi:16,baut:10,papanSirkuit:8,besi:12},req:['papanSirkuit']}};
const boatExitButton=document.createElement('button');boatExitButton.id='raftBoatExit';boatExitButton.type='button';boatExitButton.textContent='Turun dari Perahu';boatExitButton.style.cssText='position:fixed;left:16px;bottom:calc(120px + env(safe-area-inset-bottom,0px));z-index:100020;display:none;padding:11px 14px;border:1px solid #d8bd78;border-radius:12px;background:#123b4b;color:#fff;font:700 13px system-ui;box-shadow:0 4px 14px #0008;pointer-events:auto';boatExitButton.addEventListener('click',exitBoat);document.body.appendChild(boatExitButton);
function place(){if(B[bt]?.once&&props.some(p=>p.t===bt))return toast(B[bt].n+' sudah dibangun.');const g=target();if(!g)return toast('Arahkan bidikan ke permukaan rakit dari jarak maksimal 12 meter.');if(!g.ok){if(!can(B[bt].c))return toast('Bahan bangunan belum cukup.');if((B[bt].req||[]).some(k=>!researched[k]))return toast('Resep belum terbuka. Teliti bahannya di Meja Riset.');if(bt===7)return toast('Tangga perlu fondasi/lantai yang kokoh dan ruang kosong. Tangga bisa dipasang sebelum lantai atas.');return toast('Tidak bisa dibangun di posisi ini. Coba area yang punya penyangga dan ruang kosong.')}pay(B[bt].c);
if(bt==0)addCell(g.i,g.j);else{const o=mk(bt);o.position.set(g.pos[0]-g.i*TS,.19+g.level*3,g.pos[2]-g.j*TS);o.rotation.y=g.rot;o.traverse(m=>m.receiveShadow=true);cells.get(g.k).add(o);
if(EDGE.includes(bt)){const f={k:g.key,ax:g.ax,p:g.ax?g.pos[0]:g.pos[2],c:g.ax?g.j*TS:g.i*TS,t:bt,open:0,x:g.pos[0],z:g.pos[2],level:g.level,mesh:o};fences.push(f);if(bt==5)doors.push({f,panel:o.userData.panel,o:0})}
else if(bt==6)props.push({k:g.k,key:g.key,x:g.pos[0],z:g.pos[2],r:.35,t:6,level:g.level,hx:.22,hz:.22,rot:g.rot,o:g.o,mesh:o});
else if(bt==8){if(g.level===0){floors.add(g.k);floorMeshes.set(g.k,o)}else{decks.add(g.k);deckMeshes.set(g.k,o)}}
else{const p={k:g.k,x:g.pos[0],z:g.pos[2],r:bt==7?0:1,t:bt,level:g.level,cell:1,dx:g.dx,dz:g.dz,mesh:o};if(bt==7)p.o=mkO(g.pos[0],g.pos[2],1.4,1.25,g.rot);else{p.hx=g.o.hx;p.hz=g.o.hz;p.rot=g.rot;p.o=g.o}if(bt===13)p.storage={};if(bt===16)p.crop=null;if(bt===14)p.job=null;if(bt===21)p.dryJob=null;if(bt===22)p.light=o.userData.torchLight;if(bt===28)p.tank=0;if(bt===29)p.storage={};if(bt===26)gear.mesin=true;if(bt===30)gear.kemudi=true;if(bt===31){p.boatLevel=1;p.boatFuel=0;}props.push(p);if(bt==9)sorters.push(o)}}
hamT=.35;if(bt==0)gridRef();toast(B[bt].n+' dibangun');ui()}
function toggleDemolitionMode(){if(!bm)return;demolitionMode=!demolitionMode;if(gh)gh.visible=bm&&!demolitionMode;const b=$('bDemolish');if(b){b.classList.toggle('on',demolitionMode);b.textContent=demolitionMode?'🪓 Mode Bongkar: ON':'🪓 Mode Bongkar'}toast(demolitionMode?'Mode Bongkar aktif · arahkan titik tengah ke bangunan lalu tekan aksi. X untuk batal.':'Mode Bongkar nonaktif · mode bangun aktif.')}
const demolitionRaycaster=new T.Raycaster(),demolitionCenter=new T.Vector2(0,0);
function demolitionCandidate(){const candidates=[],byMesh=new Map();const add=(kind,record,mesh,type)=>{if(mesh&&RAFT_DEMOLITION.isRemovableType(type)){candidates.push(mesh);byMesh.set(mesh,{kind,record,mesh,type})}};props.forEach(p=>add('prop',p,p.mesh,p.t));fences.forEach(f=>add('fence',f,f.mesh,f.t));floorMeshes.forEach((mesh,key)=>add('floor',{key,level:0},mesh,8));deckMeshes.forEach((mesh,key)=>add('deck',{key,level:1},mesh,8));if(!candidates.length)return null;raft.updateMatrixWorld(true);C.updateMatrixWorld(true);demolitionRaycaster.setFromCamera(demolitionCenter,C);for(const hit of demolitionRaycaster.intersectObjects(candidates,true)){if(hit.distance>6.5)continue;let node=hit.object;while(node&&!byMesh.has(node))node=node.parent;if(!node)continue;const entry=byMesh.get(node),center=node.getWorldPosition(new T.Vector3());S.worldToLocal(center);if(Math.hypot(center.x-P.p.x,center.z-P.p.z)>7.5)continue;return entry}return null}
function disposeDemolishedResources(root){const shared=[...Object.values(PMC),...WM];RAFT_DEMOLITION.disposeObjectResources(root,shared)}
function demolishTarget(){const target=demolitionCandidate();if(!target)return toast('Tidak ada bangunan dalam bidikan/jangkauan.');const{kind,record,mesh,type}=target;if(kind==='prop'){if(drivingBoat===record)exitBoat();if(record.job&&record.job.remaining>0||record.dryJob&&record.dryJob.remaining>0||record.res&&record.res.remaining>0||record.cook&&record.cook.remaining>0||record.crop)return toast('Selesaikan proses, penelitian, atau panen dulu sebelum membongkar.');if(record.storage)for(const[k,n]of Object.entries(record.storage))if(n>0)inv[k]=(inv[k]||0)+n;const nodes=new Set();mesh.traverse(o=>nodes.add(o));for(let i=doors.length-1;i>=0;i--)if(nodes.has(doors[i].panel))doors.splice(i,1);const sorterIndex=sorters.indexOf(mesh);if(sorterIndex>=0)sorters.splice(sorterIndex,1);const index=props.indexOf(record);if(index>=0)props.splice(index,1);if(activeStationProp===record){activeStationProp=null;nearStationProp=null;nearS=false;$('station').style.display='none'}}else if(kind==='fence'){const index=fences.indexOf(record);if(index>=0)fences.splice(index,1);for(let i=doors.length-1;i>=0;i--)if(doors[i].f===record)doors.splice(i,1)}else if(kind==='deck'){if(props.some(p=>(p.level||0)>=2&&p.k===record.key)||fences.some(f=>(f.level||0)>=2&&f.k===record.key))return toast('Bongkar bangunan di atas dek ini terlebih dahulu.');decks.delete(record.key);deckMeshes.delete(record.key)}else{if(decks.has(record.key)||props.some(p=>(p.level||0)>=1&&p.k===record.key)||fences.some(f=>(f.level||0)>=1&&f.k===record.key))return toast('Bongkar lantai/dek di atasnya terlebih dahulu.');floors.delete(record.key);floorMeshes.delete(record.key)}if(mesh.parent)mesh.parent.remove(mesh);disposeDemolishedResources(mesh);const refund=RAFT_DEMOLITION.refundFor(type,B);if(refund)for(const[k,n]of Object.entries(refund))inv[k]=(inv[k]||0)+n;saveGame(true);ui();toast(B[type].n+' dibongkar · bahan bangunan dikembalikan.')}
function rotB(){if(EDGE.includes(bt)){toast('Tembok/jendela/pintu otomatis mengikuti sisi rakit');return}brot=(brot+1)%8;toast('Putar: '+brot*45+'°')}

// ===== KONTROL =====
const K={},P={sy:2,p:V(1.5,2,1.5),v:V(),vy:0,yaw:0,pitch:0,gr:0};let locked=false,menu=false,started=false,jump=0,tm=0,js={x:0,y:0};
// First-person player still needs a real shadow caster although the body is not drawn.
const localShadowCaster=new T.Group(),localShadowMat=new T.MeshBasicMaterial({color:0xffffff,colorWrite:false,depthWrite:false}),localShadowDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
const addLocalShadowPart=(geometry,x,y,z,sx,sy,sz,rz=0)=>{const mesh=new T.Mesh(geometry,localShadowMat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.rotation.z=rz;mesh.castShadow=true;mesh.receiveShadow=false;mesh.customDepthMaterial=localShadowDepth;mesh.frustumCulled=false;mesh.userData.raftAlwaysRender=true;localShadowCaster.add(mesh);return mesh};
addLocalShadowPart(new T.CylinderGeometry(.19,.25,.88,7),0,1.02,0,1,1,1);
addLocalShadowPart(new T.SphereGeometry(.18,8,6),0,1.62,0,1,1,1);
for(const side of[-1,1]){addLocalShadowPart(new T.CylinderGeometry(.065,.075,.78,6),side*.27,1.02,0,1,1,1,side*-.12);addLocalShadowPart(new T.CylinderGeometry(.09,.105,.82,6),side*.105,.39,0,1,1,1,side*.015)}
localShadowCaster.visible=false;localShadowCaster.frustumCulled=false;localShadowCaster.userData.raftAlwaysRender=true;S.add(localShadowCaster);
const touch='ontouchstart' in window||navigator.maxTouchPoints>0;if(touch)document.body.classList.add('t');
function launchHook(){const d=V();C.getWorldDirection(d);d.y+=.12;d.normalize();C.updateMatrixWorld(true);arm.updateMatrixWorld(true);hk.getWorldPosition(H.p);S.attach(hk);const ironHook=!!gear.jangkar;H.v.copy(d).multiplyScalar(ironHook?30:22);if(ironHook)wearEquipment('jangkar',1);H.st=1;H.it=null;H.its=[];H.prev=null;H.t=0;H.cw=0;window.RAFT_AMBIENT_AUDIO?.playCue?.('hook_cast',{position:{x:C.position.x,y:C.position.y,z:C.position.z},now:performance.now()})}
function act(){if(!started||menu)return;if(bm)return demolitionMode?demolishTarget():place();if(H.st>0){if(H.st<3)H.st=3;return}
const it=HB[hbA];if(it=='hook'){if(thT<0){thT=0;thRel=false}}else if(FOOD[it])eat(it);else if(it)toast(nm(it)+' · bahan untuk membangun & kerajinan');else toast('Slot kosong')}
const tb=()=>{bm=!bm;demolitionMode=false;brot=0;gridRef();if(bm)toast('Mode bangun · pilih objek, X atau tombol 🪓 untuk mode bongkar.');if(bm&&!gh)setGhost();if(gh)gh.visible=bm;$('bb').style.display=bm?'flex':'none';ui()};
function eat(id){if(!id)id=['kelapa','kaleng','ikanmatang','kaleng','air','ikan'].find(k=>FOOD[k]&&inv[k]>0);if(!id||!FOOD[id]||!(inv[id]>0))return toast('Makanan/minuman tidak tersedia.');const F=FOOD[id];if(window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('consume',{itemId:id,quantity:1,consumeType:'food',foodEffect:F,cleanseVenom:id==='perbanherbal'});if(!request)return toast('Inventaris server belum tersinkron.');toast('Memproses konsumsi '+nm(id)+' di server…');return}inv[id]--;eatT=.6;Object.assign(st,SURVIVAL.applyFood(st,F));if(id==='perbanherbal')st.venom=0;toast(F[2]);ui()}
let craftCategory='Semua';
function recipeUnlocked(r){return (r.req||[]).every(k=>researched[k])&&(r.reqGear||[]).every(k=>gear[k])}
function craft(){const L=$('cl');L.innerHTML='';
const cats=['Semua','Material','Food & Water','Perlengkapan','Teknologi'];const bar=document.createElement('div');bar.className='craft-cats';cats.forEach(c=>{const b=document.createElement('button');b.textContent=c;b.className=craftCategory===c?'on':'';b.onclick=()=>{craftCategory=c;craft()};bar.appendChild(b)});L.appendChild(bar);
if(cf){const x=document.createElement('button');x.textContent='Filter bahan: '+nm(cf)+' ✕';x.onclick=()=>{cf=null;craft()};L.appendChild(x)}
const craftingPlayerLocal=vesselWorldToLocalPoint(P.p),nt=props.some(p=>p.t===1&&Math.hypot(craftingPlayerLocal.x-p.x,craftingPlayerLocal.z-p.z)<7);
for(const r of RC){if(craftCategory!=='Semua'&&r.cat!==craftCategory)continue;if(cf&&!r.c[cf])continue;
const own=r.once&&gear[r.id],unlocked=recipeUnlocked(r),stationOk=!r.tb||nt,has=can(r.c),ok=unlocked&&has&&stationOk&&!own,d=document.createElement('div');d.className='r';
const missing=Object.entries(r.c).filter(([k,v])=>(inv[k]||0)<v).map(([k,v])=>(NM[k]||k)+' kurang '+(v-(inv[k]||0))).join(' · ');
const locked=[...(r.req||[]).filter(k=>!researched[k]).map(k=>'Riset '+(NM[k]||k)),...(r.reqGear||[]).filter(k=>!gear[k]).map(k=>'Buat '+k)].join(', ');
d.innerHTML=`<img src="${ico(r.id)}"><b>${r.n} <small class="recipe-cat">${r.cat||'Umum'}</small></b><small>${r.d}</small><em>${cost(r.c)}${r.out?' → ×'+r.out:''}</em><small class="recipe-state">${own?'Sudah dibuat':!unlocked?'🔒 '+locked:!stationOk?'Dekati Meja Kerja':!has?missing:'Siap dibuat'}</small>`;
const b=document.createElement('button');b.textContent=own?'✓ Dipakai':'Buat';b.disabled=!ok;b.onclick=()=>{if(window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('craft',{recipeId:r.id});if(!request)return toast('Inventaris server belum tersinkron. Coba lagi sebentar.');toast('Memproses crafting '+r.n+' di server…');return}const crafted=ItemSystem.craft(inv,r.id,{capacity:ItemSystem.DEFAULT_CAPACITY,unlocked,stationReady:stationOk,alreadyOwned:own});if(!crafted.ok)return toast(crafted.reason||'Crafting gagal.');Object.keys(inv).forEach(k=>delete inv[k]);Object.assign(inv,crafted.inventory);if(r.once){gear[r.id]=1;const initial=ItemSystem.initialiseDurability(durability,r.id);Object.assign(durability,initial)}toast(r.n+' berhasil dibuat');ui();craft()};d.appendChild(b);L.appendChild(d)}
if(!L.querySelector('.r')){const e=document.createElement('p');e.textContent='Belum ada resep di kategori ini. Kumpulkan bahan dan buka resep melalui Meja Riset.';L.appendChild(e)}}
const nm=id=>id=='hook'?(gear.jangkar?'Hook Besi':'Hook'):NM[id]?NM[id].replace(/^\S+\s/,''):((RC.find(r=>r.id==id)||{}).n||id),icn=id=>id=='hook'?(gear.jangkar?'jangkar':'hook'):id;
const INFO={kayu:'Papan kayu hanyut. Bahan utama bangunan dan bahan bakar.',plastik:'Plastik bekas untuk wadah, bangunan dan teknologi.',besi:'Scrap logam yang dipakai untuk komponen dan struktur.',daun:'Daun palem untuk membuat tali dan benda anyaman.',tali:'Anyaman daun yang menjadi komponen banyak resep.',kelapa:'Buah kelapa yang memulihkan kenyang dan hidrasi.',paku:'Paku untuk bangunan dan peralatan.',botol:'Botol kosong untuk menampung air bersih.',cangkir:'Wadah kecil yang bisa digunakan berulang kali.',airAsin:'Air laut yang perlu dimurnikan.',air:'Air bersih untuk memulihkan hidrasi.',ikanmatang:'Ikan matang yang lebih mengenyangkan.',batu:'Batu mentah untuk bahan bangunan dan proses olahan.',pasir:'Pasir yang dapat dilebur menjadi kaca.',tanahliat:'Tanah liat untuk bata dan alat masak.',rumputlaut:'Rumput laut yang dapat diolah menjadi Vine Goo.',bijihbesi:'Bijih mentah yang perlu dilebur menjadi ingot logam.',bijihtembaga:'Bijih tembaga untuk membuat komponen elektronik.',ingotbesi:'Logam hasil peleburan bijih besi.',ingottembaga:'Tembaga hasil peleburan bijih tembaga.',kaca:'Kaca hasil peleburan pasir.',vinegoo:'Bahan lengket hasil pengolahan rumput laut.',batabasah:'Bata yang perlu dikeringkan sebelum digunakan.',batakering:'Bata kering untuk membuat Pelebur.',baut:'Komponen pengikat untuk teknologi.',engsel:'Komponen mekanis untuk penyimpanan.',papanSirkuit:'Komponen elektronik.',baterai:'Sumber energi perangkat.',bunga:'Bunga untuk dekorasi dan bahan koleksi.',bulu:'Bulu untuk kerajinan dan dekorasi.',kulit:'Material organik untuk perlengkapan.',wol:'Serat wol untuk dekorasi dan perlengkapan.',madu:'Bahan makanan manis.',kentang:'Tanaman pangan.',bit:'Tanaman pangan.',nanas:'Buah tropis untuk makanan dan jus.',semangka:'Buah tropis yang kaya air.',mangga:'Buah tropis untuk makanan dan jus.',seedkentang:'Benih untuk menanam kentang.',seedbit:'Benih untuk menanam bit.',seednanas:'Benih untuk menanam nanas.',seedsemangka:'Benih untuk menanam semangka.',seedmangga:'Benih untuk menanam mangga.',jusbuah:'Minuman olahan buah.',supikan:'Hidangan hangat dari bahan pangan.',kentangpanggang:'Kentang matang dari panggangan.',bitpanggang:'Bit matang dari panggangan.',daging:'Daging mentah hasil berburu.',dagingpanggang:'Daging yang dimasak hingga matang di panggangan.',hook:'Kail untuk menarik barang hanyut.',obor:'Obor yang dapat dipasang di rakit untuk menerangi area sekitar.'};
let DG=null,dgEnd=-1,dgEl=null;
const FOOD={kelapa:[25,30,'Segar!',3,8],kaleng:[30,5,'Kenyang!',6,4],ikan:[18,0,'Ikan mentah',2,2],ikanmatang:[35,0,'Ikan matang!',8,10],air:[0,45,'Air bersih menyegarkan!',0,8],kentang:[15,0,'Kentang mentah',0,3],bit:[14,5,'Bit segar',0,4],nanas:[18,12,'Nanas segar',1,8],semangka:[12,30,'Semangka segar',1,12],mangga:[18,10,'Mangga segar',1,8],jusbuah:[10,40,'Jus buah segar!',2,15],supikan:[42,18,'Sup ikan hangat!',12,20],kentangpanggang:[28,0,'Kentang panggang!',3,8],bitpanggang:[25,5,'Bit panggang!',3,8],daging:[22,0,'Daging mentah, lumayan mengenyangkan!',2,4],dagingpanggang:[38,0,'Daging panggang memulihkan tenaga!',8,14]},CAT={kayu:'a',plastik:'a',besi:'a',daun:'a',tali:'a',paku:'a',botol:'d',cangkir:'d',airAsin:'c',kelapa:'c',kaleng:'c',ikan:'b',ikanmatang:'c',air:'c',kerang:'d',batu:'a',pasir:'a',tanahliat:'a',rumputlaut:'a',bijihbesi:'a',bijihtembaga:'a',ingotbesi:'a',ingottembaga:'a',kaca:'a',vinegoo:'a',batabasah:'a',batakering:'a',baut:'a',engsel:'a',papanSirkuit:'a',baterai:'a',bunga:'d',bulu:'d',kulit:'d',wol:'d',madu:'c',kentang:'c',bit:'c',nanas:'c',semangka:'c',mangga:'c',seedkentang:'d',seedbit:'d',seednanas:'d',seedsemangka:'d',seedmangga:'d',jusbuah:'c',supikan:'c',kentangpanggang:'c',bitpanggang:'c',daging:'c',dagingpanggang:'c',obor:'d'},CN={a:['Material','📦'],b:['Hasil Laut','🐟'],c:['Makanan','🍖'],d:['Lain-lain','🐚']},sbin={a:{},b:{},c:{},d:{}};let sAuto=true;
Object.assign(FOOD,{perbanherbal:[0,0,'Perban herbal memulihkan kesehatan.',38,8]});
Object.assign(CAT,{koin:'d',cangkang:'d',taring:'d',racun:'d',seedaloe:'d',lidahbuaya:'a',seedrami:'d',seratrami:'a',kompos:'a',perbanherbal:'c',talikuat:'a'});
Object.assign(INFO,{zirahkuat:'Zirah yang ditingkatkan dengan tali rami kuat dan tanaman obat.',koin:'Mata uang untuk barter dengan pedagang pulau.',cangkang:'Cangkang tebal dari kepiting.',taring:'Material langka dari hewan pulau.',racun:'Kantung racun kalajengking.',seedaloe:'Benih tanaman obat.',lidahbuaya:'Tanaman obat untuk membuat perban.',seedrami:'Benih tanaman penghasil serat.',seratrami:'Serat kuat untuk tali dan perlengkapan.',kompos:'Pupuk organik yang mempercepat pertumbuhan tanaman.',perbanherbal:'Perban buatan dari tanaman obat untuk memulihkan kesehatan.',talikuat:'Tali kuat dari serat rami.'});
Object.assign(INFO,{ikan:'Ikan segar hasil tangkapan. Dimakan mentah memulihkan kenyang +22 dan darah +4.',kaleng:'Makanan kaleng awet. Memulihkan kenyang +30, hidrasi +5, dan darah +6.',kerang:'Kerang cantik. Barang koleksi, bisa disimpan di Penyaring.'});
function give(k,n){if(!ItemSystem.isItemId(k)||!Number.isSafeInteger(n)||n<=0)return 0;if(sorters.length&&sAuto){const b=sbin[CAT[k]||'d'],stored=ItemSystem.add(b,k,n);if(stored.added>0){Object.keys(b).forEach(id=>delete b[id]);Object.assign(b,stored.inventory)}if(spOpen)renderSp();return 1}const added=ItemSystem.pickup(inv,k,n,{capacity:ItemSystem.DEFAULT_CAPACITY});Object.keys(inv).forEach(id=>{if(!Object.prototype.hasOwnProperty.call(added.inventory,id))delete inv[id]});Object.assign(inv,added.inventory);if(added.overflow>0)toast('Tas hampir penuh · '+nm(k)+' tersisa '+added.overflow);return 0}
function autoNetCollect(){const nets=props.filter(p=>p.t===15).map(n=>vesselLocalToWorldPoint({x:n.x,y:0,z:n.z}));if(!nets.length)return;for(let i=items.length-1;i>=0;i--){const it=items[i];if(it.hooked||it.serverDropPending)continue;if(window.RAFT_ITEM_TX?.online()&&!it.serverDropId)continue;const caught=nets.some(n=>Math.hypot(it.p.x-n.x,it.p.z-n.z)<3.5);if(!caught)continue;if(it.serverDropId&&window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('pickup',{dropId:it.serverDropId});if(request){it.serverDropPending=true;continue}}const drops=it.dropId?{[it.dropId]:it.dropQuantity||1}:(IT[it.k]?.[1]||{});for(const k in drops){const q=drops[k],amount=Array.isArray(q)?Math.max(1,Math.round((q[0]+q[1])*.5)):q;give(k,amount)}S.remove(it.m);items.splice(i,1)}}
function openSorter(){if(!started||paused||!sorters.length)return;if(menu&&!spOpen)closeMenu();menu=true;spOpen=true;closeDt();$('station').style.display='none';$('iv').style.display='none';$('sp').style.display='flex';document.exitPointerLock&&document.exitPointerLock();renderSp();renderHB()}
let stationMode=0,nearStationProp=null,activeStationProp=null;
const SMELT_RECIPES=[{name:'Ingot Logam',input:'bijihbesi',out:'ingotbesi',time:80},{name:'Ingot Tembaga',input:'bijihtembaga',out:'ingottembaga',time:80},{name:'Kaca',input:'pasir',out:'kaca',time:45},{name:'Vine Goo',input:'rumputlaut',out:'vinegoo',time:45}];
const POT_RECIPES=[{name:'Sup Ikan',inputs:{ikan:1,kentang:1,bit:1},out:'supikan',food:1},{name:'Jus Buah',inputs:{nanas:1,semangka:1,mangga:1},out:'jusbuah',food:1}];
function stationButton(label,detail,fn,disabled=false){const b=document.createElement('button');b.className='station-row';b.disabled=disabled;b.innerHTML='<b>'+label+'</b><small>'+detail+'</small>';b.onclick=fn;$('stationList').appendChild(b)}
function researchItem(id){if(!(inv[id]>0)||researched[id])return;inv[id]--;researched[id]=true;toast((NM[id]||id)+' berhasil diteliti. Resep baru mungkin terbuka.');ui();renderStation()}
function researchList(){const L=$('stationList');L.innerHTML='';const ids=Object.keys(NM).filter(k=>inv[k]>0&&!researched[k]&&!['air','airAsin','botol','cangkir','ikanmatang','jusbuah','supikan','kentangpanggang','bitpanggang','obor'].includes(k));if(!ids.length){const p=document.createElement('p');p.textContent='Belum ada material baru untuk diteliti. Kumpulkan material berbeda dari barang hanyut atau lokasi eksplorasi.';L.appendChild(p);return}ids.forEach(id=>stationButton('Teliti: '+NM[id], 'Memakai 1 item · '+inv[id]+' tersedia',()=>researchItem(id)))}
function renderStorage(){
 const L=$('stationList');L.innerHTML='';const box=activeStationProp;if(!box)return;box.storage=box.storage||{};
 const keys=Object.keys(box.storage).filter(k=>box.storage[k]>0),total=keys.reduce((sum,k)=>sum+box.storage[k],0),limit=20,free=limit-keys.length;
 const h=document.createElement('p');h.textContent='Peti: '+keys.length+'/'+limit+' jenis item terpakai · '+total+' item · berat tas '+ItemSystem.totalWeight(inv).toFixed(1)+'/'+ItemSystem.DEFAULT_CAPACITY+'.';L.appendChild(h);
 const online=!!window.RAFT_ITEM_TX?.online(),propId=serverPropId(box);
 const applyMove=(from,to,id,qty,opts={})=>{const moved=ItemSystem.transfer(from,to,id,qty,opts);if(!moved.ok)return 0;Object.keys(from).forEach(k=>{if(!Object.prototype.hasOwnProperty.call(moved.source,k))delete from[k]});Object.assign(from,moved.source);Object.keys(to).forEach(k=>{if(!Object.prototype.hasOwnProperty.call(moved.destination,k))delete to[k]});Object.assign(to,moved.destination);return moved.moved};
 const move=(direction,id,qty,opts={})=>{
  if(!Number.isSafeInteger(qty)||qty<1)return 0;
  if(online){const request=window.RAFT_ITEM_TX.request('storageTransfer',{propId,direction,itemId:id,quantity:qty});return request?qty:0}
  return direction==='deposit'?applyMove(inv,box.storage,id,qty,{maxSlots:limit}):applyMove(box.storage,inv,id,qty,{capacity:ItemSystem.DEFAULT_CAPACITY});
 };
 const moveMany=(direction,entries)=>{
  let count=0,queued=0;for(const [id,qty] of entries){if(qty<=0)continue;if(online&&queued>=64)break;const moved=move(direction,id,qty);if(moved>0){count+=moved;queued++}}
  if(online)toast(count?'Mengantrekan '+count+' item ke transaksi peti server.':'Tidak ada transfer yang bisa diproses.');
  else toast(count?'Berhasil memindahkan '+count+' item.':'Peti/tas penuh atau tidak ada item.');
  if(!online){ui();renderStorage()}
 };
 stationButton('Simpan semua','Pindahkan material yang muat ke peti',()=>moveMany('deposit',Object.entries(inv).filter(([,qty])=>qty>0)),!Object.keys(inv).some(k=>inv[k]>0)||free<=0&&!keys.some(k=>inv[k]>0));
 stationButton('Simpan setengah','Pisahkan sekitar ½ dari setiap tumpukan tas ke peti',()=>moveMany('deposit',Object.entries(inv).map(([id,qty])=>[id,Math.floor((qty||0)/2)]).filter(([,qty])=>qty>0)),!Object.keys(inv).some(k=>inv[k]>1)||free<=0&&!keys.some(k=>inv[k]>0));
 stationButton('Ambil semua','Keluarkan isi peti selama kapasitas tas cukup',()=>moveMany('withdraw',keys.map(id=>[id,box.storage[id]])),!total);
 stationButton('Ambil setengah','Pisahkan sekitar ½ dari setiap tumpukan peti ke tas',()=>moveMany('withdraw',keys.map(id=>[id,Math.floor((box.storage[id]||0)/2)]).filter(([,qty])=>qty>0)),!keys.some(k=>box.storage[k]>1));
 keys.forEach(k=>{
  stationButton((NM[k]||k)+' ×'+box.storage[k],'Ambil seluruh stack item ini',()=>{const moved=move('withdraw',k,box.storage[k]);toast(moved?'Memproses pengambilan '+moved+' '+nm(k)+'.':'Transfer peti gagal.');if(!online()){ui();renderStorage()}},!(inv[k]===undefined||inv[k]<ItemSystem.MAX_COUNT));
  if(box.storage[k]>1)stationButton('Ambil setengah '+nm(k),'Pindahkan setengah stack ke tas',()=>{const moved=move('withdraw',k,Math.floor(box.storage[k]/2));toast(moved?'Memproses pengambilan '+moved+' '+nm(k)+'.':'Transfer peti gagal.');if(!online()){ui();renderStorage()}},false)
 });
}
const serverPropId=p=>p?`${p.t}:${Number(p.level)||0}:${Number(p.x).toFixed(3)}:${Number(p.z).toFixed(3)}`:null;
function serverStationAction(action,payload={}){if(!window.RAFT_ITEM_TX?.online())return false;const id=serverPropId(activeStationProp);if(!id)return toast('Stasiun belum teridentifikasi server.'),true;const request=window.RAFT_ITEM_TX.request(action,{propId:id,...payload});if(!request)toast('Aksi ditolak antrean. Sinkronkan inventaris lalu coba lagi.');else toast('Memproses '+action+' melalui server…');return true}
function startSmelt(r){const p=activeStationProp;if(!p)return;if(p.job)return toast('Pelebur masih bekerja.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('startStation',{processKind:'smelt',inputId:r.input});return}if(!(inv[r.input]>0))return toast('Butuh '+NM[r.input]+'.');if(!(inv.kayu>0))return toast('Butuh 1 Kayu sebagai bahan bakar.');inv[r.input]--;inv.kayu--;p.job={out:r.out,remaining:r.time,name:r.name};ui();renderStation();toast(r.name+' mulai diproses.')}
function plantCrop(seed,produce){const p=activeStationProp,profile=window.RAFT_ITEMS?.crops?.[seed];if(!p||p.crop)return;if(!profile||profile.produce!==produce)return toast('Jenis benih tidak cocok.');if(!(inv[seed]>0))return toast('Benih tidak tersedia.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('plantCrop',{seedId:seed});return}inv[seed]--;p.crop={seed,produce,remaining:profile.seconds,total:profile.seconds,ready:false};ui();renderStation();toast('Benih ditanam. Tanaman sedang tumbuh.')}
function fertilizeCrop(){const p=activeStationProp;if(!p?.crop||p.crop.ready)return;if(!(inv.kompos>0))return toast('Butuh Kompos.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('fertilizeCrop');return}inv.kompos--;p.crop.remaining=Math.max(1,p.crop.remaining*.55);p.crop.total=Math.max(p.crop.remaining,p.crop.total||p.crop.remaining);toast('Pupuk digunakan · pertumbuhan dipercepat!');ui();renderStation()}
function harvestCrop(){const p=activeStationProp;if(!p||!p.crop||!p.crop.ready)return;if(window.RAFT_ITEM_TX?.online()){serverStationAction('harvestCrop');return}const c=p.crop,profile=window.RAFT_ITEMS?.crops?.[c.seed],yieldCount=profile?.yield||2;const store=props.find(q=>q.t===29&&Math.hypot(q.x-p.x,q.z-p.z)<10);const dest=store?(store.storage||(store.storage={})):inv;dest[c.produce]=(dest[c.produce]||0)+yieldCount;dest[c.seed]=(dest[c.seed]||0)+1;p.crop=null;ui();renderStation();toast('Panen berhasil: '+NM[c.produce]+' ×'+yieldCount)}
function startDryBrick(){const p=activeStationProp;if(!p)return;if(p.dryJob)return toast('Rak pengering masih digunakan.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('startStation',{processKind:'dry'});return}if(!(inv.batabasah>0))return toast('Butuh 1 Bata Basah.');inv.batabasah--;p.dryJob={remaining:300};ui();renderStation();toast('Bata mulai dikeringkan · 5 menit.')}
function processStations(dt){if(window.RAFT_ITEM_TX?.online())return;for(const p of props){if(p.t===14&&p.job){p.job.remaining-=dt;if(p.job.remaining<=0){inv[p.job.out]=(inv[p.job.out]||0)+1;toast('Peleburan selesai: '+NM[p.job.out]);p.job=null;ui()}}if(p.t===16&&p.crop&&!p.crop.ready){const irrigated=props.some(q=>q.t===28&&(q.tank||0)>0&&Math.hypot(q.x-p.x,q.z-p.z)<9);if(irrigated){const spr=props.find(q=>q.t===28&&(q.tank||0)>0&&Math.hypot(q.x-p.x,q.z-p.z)<9);spr.tank=Math.max(0,spr.tank-dt*.025)}p.crop.remaining-=dt*(irrigated?2:1);if(p.crop.remaining<=0){p.crop.remaining=0;p.crop.ready=true;toast('Tanaman siap dipanen!')}}if(p.t===21&&p.dryJob){p.dryJob.remaining-=dt;if(p.dryJob.remaining<=0){inv.batakering=(inv.batakering||0)+1;p.dryJob=null;toast('Bata Kering selesai!');ui()}}}}
function renderStation(){const t=stationMode,p=activeStationProp,L=$('stationList');L.innerHTML='';$('stationAction').style.display='none';
const names={10:'PEMURNI AIR',11:'PANGGANGAN',12:'MEJA RISET',13:'PETI PENYIMPANAN',14:'PELEBUR',15:'JARING KOLEKSI',16:'LAHAN TANAM',19:'PANCI MASAK',20:'JUICER',21:'RAK PENGERING',26:'MESIN KAPAL',27:'WORKSHOP UPGRADE',28:'PENYIRAM OTOMATIS',29:'GUDANG PANEN',30:'RODA KEMUDI',31:'PERAHU KECIL'};$('stationTitle').textContent=names[t]||'STASIUN';
if(window.RAFT_ITEM_TX?.online()&&p&&(p.cook||p.job||p.dryJob)){
 const field=p.cook?'cook':p.job?'job':'dryJob',job=p[field],remaining=Math.max(0,Number(job.remaining)||0),done=remaining<=0;
 $('stationDesc').textContent=done?'Proses selesai. Hasil menunggu diambil.':'Proses server berjalan · '+Math.ceil(remaining)+' detik tersisa.';
 stationButton(done?'Ambil hasil proses':'Sedang diproses…',done?'Ambil hasil ke inventaris server.':'Hasil belum dapat diambil.',()=>{serverStationAction('collectProcess')},!done);
 return;
}
if(t===10){$('stationDesc').textContent='Ambil air laut menggunakan cangkir atau botol, lalu bakar 1 kayu untuk mengubahnya menjadi air bersih.';stationButton('Ambil Air Laut','1 Cangkir/1 Botol → 1 Air Laut · wadah tidak dikonsumsi',collectSaltWater,!((inv.cangkir>0||inv.botol>0)&&inv.airAsin<5));stationButton('Murnikan Air Laut','1 Air Laut + 1 Kayu → 1 Air Bersih',useStation,!(inv.airAsin>0&&inv.kayu>0))}
else if(t===11){$('stationDesc').textContent='Masak hasil tangkapan atau tanaman pangan menggunakan kayu sebagai bahan bakar.';[{i:'ikan',o:'ikanmatang',n:'Masak Ikan'},{i:'kentang',o:'kentangpanggang',n:'Panggang Kentang'},{i:'bit',o:'bitpanggang',n:'Panggang Bit'},{i:'daging',o:'dagingpanggang',n:'Panggang Daging'}].forEach(r=>stationButton(r.n,'1 '+NM[r.i]+' + 1 Kayu → 1 '+NM[r.o],()=>cookAtGrill(r.i,r.o),inv[r.i]<1||inv.kayu<1))}
else if(t===12){$('stationDesc').textContent='Masukkan pengetahuan material ke meja riset. Setiap material hanya perlu diteliti sekali.';researchList()}
else if(t===13){$('stationDesc').textContent='Penyimpanan lokal untuk material dan hasil olahan.';renderStorage()}
else if(t===14){$('stationDesc').textContent=p?.job?'Sedang memproses '+NM[p.job.out]+' · '+Math.ceil(p.job.remaining)+' detik':'Masukkan bijih atau bahan olahan, lalu gunakan kayu sebagai bahan bakar.';SMELT_RECIPES.forEach(r=>stationButton(r.name,NM[r.input]+' ×1 + Kayu ×1 → '+NM[r.out],()=>startSmelt(r),!!p?.job||inv[r.input]<1||inv.kayu<1))}
else if(t===15){$('stationDesc').textContent='Jaring akan menangkap barang hanyut yang mendekati sisi rakit secara otomatis.';stationButton('Jaring aktif','Tidak perlu bahan bakar. Barang hasil tangkapan masuk ke tas atau penyortir.',()=>toast('Jaring sedang bekerja.'))}
else if(t===16){$('stationDesc').textContent=p?.crop?(p.crop.ready?'Tanaman siap dipanen.':'Tanaman tumbuh · '+Math.ceil(p.crop.remaining)+' detik'):'Pilih benih untuk mulai menanam.';if(p?.crop){stationButton(p.crop.ready?'Panen '+NM[p.crop.produce]:'Sedang tumbuh','Hasil panen: '+(window.RAFT_ITEMS?.crops?.[p.crop.seed]?.yield||2)+' item + 1 benih',harvestCrop,!p.crop.ready);if(!p.crop.ready)stationButton('Gunakan Kompos','Pupuk mempercepat pertumbuhan sekitar 45%',fertilizeCrop,!(inv.kompos>0))}else{[['seedkentang','kentang'],['seedbit','bit'],['seednanas','nanas'],['seedsemangka','semangka'],['seedmangga','mangga'],['seedaloe','lidahbuaya'],['seedrami','seratrami']].forEach(([a,b])=>stationButton('Tanam '+NM[b],NM[a]+' ×1 · tumbuh '+(window.RAFT_ITEMS?.crops?.[a]?.seconds||45)+' detik',()=>plantCrop(a,b),!(inv[a]>0)))}}
else if(t===19){$('stationDesc').textContent='Campur bahan pangan untuk membuat hidangan yang memulihkan lebih banyak status.';POT_RECIPES.filter(r=>r.out==='supikan').forEach(r=>stationButton(r.name,'Ikan ×1 + Kentang ×1 + Bit ×1 → Sup Ikan',()=>cookPot(r),!Object.entries(r.inputs).every(([k,v])=>inv[k]>=v)))}
else if(t===20){$('stationDesc').textContent='Peras buah untuk menghasilkan minuman yang memulihkan hidrasi.';POT_RECIPES.filter(r=>r.out==='jusbuah').forEach(r=>stationButton(r.name,'Nanas ×1 + Semangka ×1 + Mangga ×1 → Jus Buah',()=>cookPot(r),!Object.entries(r.inputs).every(([k,v])=>inv[k]>=v)))}
else if(t===21){$('stationDesc').textContent=p?.dryJob?'Bata sedang dijemur · '+Math.ceil(p.dryJob.remaining)+' detik tersisa.':'Keringkan Bata Basah di rak ini selama 5 menit untuk memperoleh Bata Kering.';stationButton(p?.dryJob?'Sedang mengeringkan…':'Keringkan Bata Basah','1 Bata Basah → 1 Bata Kering · 5 menit',startDryBrick,!!p?.dryJob||inv.batabasah<1)}
else if(t===26){$('stationDesc').textContent='Mesin kapal memakai bahan bakar untuk membantu layar. Isi bahan bakar agar mesin dapat mendorong pelayaran.';stationButton('Isi bahan bakar ×2','2 Bahan Bakar → 80 detik operasi',()=>{if(window.RAFT_ITEM_TX?.online()){serverStationAction('refuelEngine');return}if(inv.bahanbakar<2)return toast('Butuh 2 Bahan Bakar.');inv.bahanbakar-=2;p.fuel=(p.fuel||0)+80;ui();renderStation()},inv.bahanbakar<2||(p.fuel||0)>=7200);stationButton('Status mesin','Sisa bahan bakar: '+Math.floor(p.fuel||0)+' detik',()=>{});}
else if(t===27){$('stationDesc').textContent='Upgrade permanen untuk alat dan perlengkapan. Setiap upgrade hanya dapat dibuat sekali.';const upgrades=[['zirah','zirahkuat','Zirah Tebal',{talikuat:2,lidahbuaya:2,ingotbesi:2}],['hook','jangkar','Kail Besi',{besi:3,tali:2,kayu:2}],['kapak','kapakbesi','Kapak Baja',{kayu:2,ingotbesi:3,tali:2}]];upgrades.forEach(([base,id,label,cost])=>stationButton(label,Object.entries(cost).map(([k,v])=>v+' '+(NM[k]||k)).join(' + '),()=>{if(gear[id])return toast('Upgrade sudah dimiliki.');if(!Object.entries(cost).every(([k,v])=>inv[k]>=v))return toast('Bahan upgrade belum cukup.');Object.entries(cost).forEach(([k,v])=>inv[k]-=v);gear[id]=true;Object.assign(durability,ItemSystem.initialiseDurability(durability,id));toast(label+' berhasil dibuat!');ui();renderStation()},!!gear[id]||!Object.entries(cost).every(([k,v])=>inv[k]>=v)));}
else if(t===28){$('stationDesc').textContent='Penyiram mengairi lahan dalam radius 9 meter dan menggandakan kecepatan tumbuh. Tangki menyimpan 100 unit air.';stationButton('Isi tangki air','1 Air Bersih → 35 unit air',()=>{if(inv.air<1)return toast('Butuh Air Bersih.');inv.air--;p.tank=Math.min(100,(p.tank||0)+35);ui();renderStation()},inv.air<1||(p.tank||0)>=100);stationButton('Status tangki','Isi: '+Math.floor(p.tank||0)+'/100',()=>{});}
else if(t===29){$('stationDesc').textContent='Gudang otomatis menampung hasil panen dari lahan dalam jarak 10 meter.';renderStorage();}
else if(t===30){const nav=window.RAFT_NAV,allowed=nav?.canControl?.()!==false;$('stationDesc').textContent=(nav?.getStatus?.()||'Roda kemudi mengatur heading, layar membaca arah angin, dan mesin memakai bahan bakar.')+(allowed?' Tahan A/D atau tombol kemudi; pilih trim layar dan throttle mesin.':' Hanya kapten/host yang dapat mengubah kontrol kapal.');stationButton('↶ Kemudi kiri','Rudder kiri · kapal terus berbelok sampai kemudi diluruskan',()=>nav?.steer(-1),!allowed);stationButton('Kemudi lurus','Hentikan putaran kapal',()=>nav?.center(),!allowed);stationButton('Kemudi kanan ↷','Rudder kanan · kapal terus berbelok sampai kemudi diluruskan',()=>nav?.steer(1),!allowed);stationButton('Luruskan ke pulau tujuan','Hitung heading dari posisi kapal ke pulau cerita berikutnya',()=>nav?.align(),!allowed);stationButton('Trim layar −','Kurangi bukaan layar · '+Math.round((nav?.getState?.().trim||0)*100)+'%',()=>nav?.setTrim((nav?.getState?.().trim||.5)-.1),!allowed);stationButton('Trim layar +','Tambah bukaan layar · '+Math.round((nav?.getState?.().trim||0)*100)+'%',()=>nav?.setTrim((nav?.getState?.().trim||.5)+.1),!allowed||sailN()===0);stationButton('Throttle mesin −','Kurangi daya mesin · '+Math.round((nav?.getState?.().throttle||0)*100)+'%',()=>nav?.setThrottle((nav?.getState?.().throttle||0)-.25),!allowed);stationButton('Throttle mesin +','Tambah daya mesin · '+Math.round((nav?.getState?.().throttle||0)*100)+'%',()=>nav?.setThrottle((nav?.getState?.().throttle||0)+.25),!allowed||!props.some(q=>q.t===26&&(q.fuel||0)>0));}
else if(t===31){const level=Math.max(1,Math.min(3,p?.boatLevel||1)),allowed=boatCanControl(),costLabel=cost=>Object.entries(cost).map(([k,v])=>v+' '+(NM[k]||k)).join(' + ');$('stationDesc').textContent='Perahu terpisah dari rakit utama dan bisa dikemudikan. Level '+level+'/3 · '+(allowed?'W/S maju-mundur, A/D belok, E untuk turun.':'Hanya host/kapten yang dapat mengemudikan dan meng-upgrade perahu saat multiplayer.');if(drivingBoat===p)stationButton('Turun dari perahu','Kembali berenang di samping perahu',exitBoat,!allowed);else stationButton('Naiki dan kemudikan','Masuk ke kursi pengemudi · W/S + A/D',()=>boardBoat(p),!allowed);if(level<3){const next=level+1,u=BOAT_UPGRADES[next],unlocked=u.req.every(k=>researched[k]),enough=Object.entries(u.cost).every(([k,v])=>(inv[k]||0)>=v);stationButton('Upgrade '+u.label,costLabel(u.cost)+(unlocked?'':' · perlu riset '+u.req.map(k=>NM[k]||k).join(', ')),()=>boatUpgrade(p,next,u.cost,u.label),!allowed||!unlocked||!enough||drivingBoat===p)}else stationButton('Perahu maksimum','Level 3/3 · mesin terpasang',()=>{},true);if(level>=3){stationButton('Isi bahan bakar ×2','2 Bahan Bakar → 150 detik mesin',()=>{if(inv.bahanbakar<2)return toast('Butuh 2 Bahan Bakar.');inv.bahanbakar-=2;p.boatFuel=(p.boatFuel||0)+150;saveGame(true);ui();renderStation();toast('Bahan bakar perahu ditambahkan.')},!allowed||inv.bahanbakar<2);stationButton('Status mesin','Sisa bahan bakar: '+Math.ceil(p.boatFuel||0)+' detik',()=>{},true)}}
else {$('stationDesc').textContent='Stasiun siap digunakan.'}}
function openNearStation(){if(!started||paused||!nearStationType)return;if(nearStationType===1){craftCategory='Semua';cf=null;openMenu(2);toast('Meja Kerja · menu kerajinan dibuka');return}if(nearStationType===9)return openSorter();stationMode=nearStationType;activeStationProp=nearStationProp;menu=true;spOpen=false;closeDt();$('iv').style.display='none';$('sp').style.display='none';$('station').style.display='flex';document.exitPointerLock&&document.exitPointerLock();renderStation()}
function closeStation(){stationMode=0;activeStationProp=null;$('station').style.display='none';menu=false;spOpen=false;if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock();renderHB()}
function cookAtGrill(input,output){if(!(inv[input]>0))return toast('Bahan tidak cukup.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('startStation',{processKind:'grill',inputId:input});return}if(!(inv.kayu>0))return toast('Butuh 1 Kayu sebagai bahan bakar.');inv[input]--;inv.kayu--;inv[output]=(inv[output]||0)+1;toast('Masakan selesai: '+NM[output]);ui();renderStation()}
function cookPot(r){if(!r||!Object.entries(r.inputs).every(([k,v])=>inv[k]>=v))return toast('Bahan belum lengkap.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('startStation',{processKind:'pot',recipeId:r.out});return}Object.entries(r.inputs).forEach(([k,v])=>inv[k]-=v);inv[r.out]=(inv[r.out]||0)+1;toast(r.name+' berhasil dibuat.');ui();renderStation()}
function collectSaltWater(){if(!(inv.botol>0||inv.cangkir>0))return toast('Butuh Cangkir atau Botol Kosong.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('collectSaltWater');return}if(inv.airAsin>=5)return toast('Persediaan Air Laut penuh.');inv.airAsin++;toast('1 Air Laut diambil.');ui();renderStation()}
function useStation(){if(stationMode===10){if(!(inv.airAsin>0))return toast('Ambil Air Laut terlebih dahulu.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('startStation',{processKind:'purify'});return}if(!(inv.kayu>0))return toast('Butuh 1 Kayu sebagai bahan bakar.');inv.airAsin--;inv.kayu--;inv.air=(inv.air||0)+1;toast('Air Laut berhasil dimurnikan menjadi Air Bersih!');}ui();renderStation()}
function renderSp(){const Bx=$('spb');Bx.innerHTML='';$('spa').textContent='Otomatis: '+(sAuto?'ON':'OFF');
for(const c of'abcd'){const ks=Object.keys(sbin[c]).filter(k=>sbin[c][k]>0),tot=ks.reduce((a,k)=>a+sbin[c][k],0),d=document.createElement('div');d.className='spc';d.innerHTML='<div class="sch"><span>'+CN[c][1]+' '+CN[c][0]+'</span><em>'+tot+'</em></div><div class="scl"></div><div class="scf"><button data-a="t">Ambil semua</button><button data-a="s">Setor dari tas</button></div>';
const L=d.querySelector('.scl');if(!ks.length)L.innerHTML='<small style="opacity:.6">Kosong</small>';
ks.forEach(k=>{const r=document.createElement('div');r.className='scr';r.innerHTML='<img src="'+ico(k)+'"><span>'+nm(k)+' ×'+sbin[c][k]+'</span><button>Ambil</button>';r.querySelector('button').onclick=()=>{inv[k]+=sbin[c][k];sbin[c][k]=0;renderSp();ui()};L.appendChild(r)});
d.querySelector('[data-a="t"]').onclick=()=>{ks.forEach(k=>{inv[k]+=sbin[c][k];sbin[c][k]=0});renderSp();ui()};
d.querySelector('[data-a="s"]').onclick=()=>{Object.keys(inv).forEach(k=>{if((CAT[k]||'d')==c&&inv[k]>0){sbin[c][k]=(sbin[c][k]||0)+inv[k];inv[k]=0}});renderSp();ui()};Bx.appendChild(d)}}

function mkSlot(id,gh,cls,fn,key,dg,hbi){const b=document.createElement('button');b.className='sl'+(cls||'')+(!id&&gh?' gh':'');if(hbi!=null)b.dataset.hb=hbi;const ic=id?icn(id):gh;if(ic){const im=new Image();im.src=ico(ic);b.appendChild(im)}
if(id){b.title=nm(id);if(inv[id]!==undefined){const n=document.createElement('span');n.className='n';n.textContent=inv[id];b.appendChild(n)}}
if(key){const k=document.createElement('span');k.className='k';k.textContent=key;b.appendChild(k)}
b.onclick=e=>{if(performance.now()-dgEnd<120)return;fn&&fn(e)};
if(dg&&id)b.onpointerdown=e=>{if(!menu)return;DG={src:dg,id,x0:e.clientX,y0:e.clientY,moved:false}};return b}
addEventListener('pointermove',e=>{if(!DG)return;if(!DG.moved&&Math.hypot(e.clientX-DG.x0,e.clientY-DG.y0)>8){DG.moved=true;dgEl=new Image();dgEl.src=ico(icn(DG.id));dgEl.className='dgg';document.body.appendChild(dgEl)}
if(DG.moved){dgEl.style.left=e.clientX+'px';dgEl.style.top=e.clientY+'px';document.querySelectorAll('#hb .sl.dr').forEach(s=>s.classList.remove('dr'));const t=document.elementFromPoint(e.clientX,e.clientY),h=t&&t.closest&&t.closest('#hb .sl');if(h)h.classList.add('dr')}});
function endDrag(e,ok){if(!DG)return;const d=DG;DG=null;if(!d.moved)return;dgEnd=performance.now();if(dgEl){dgEl.remove();dgEl=null}document.querySelectorAll('#hb .sl.dr').forEach(s=>s.classList.remove('dr'));if(ok)dropItem(d.src,e)}
addEventListener('pointerup',e=>endDrag(e,1));addEventListener('pointercancel',e=>endDrag(e,0));
function dropItem(src,e){const t=document.elementFromPoint(e.clientX,e.clientY),h=t&&t.closest&&t.closest('#hb .sl'),i=h?+h.dataset.hb:-1;
if(i>=0){if(i==0){toast('Slot 1 terkunci untuk Hook');return}
if(src.t=='inv'){for(let j=1;j<5;j++)if(HB[j]==src.id)HB[j]=null;HB[i]=src.id}
else if(src.i!=i){const a=HB[i];HB[i]=HB[src.i];HB[src.i]=a}}
else if(src.t=='hb'&&src.i>0)HB[src.i]=null;
ui()}
function hbTap(i){if(!menu){hbA=i;ui();return}if(HB[i])openDt(HB[i])}
function renderHB(){const e=$('hb');e.innerHTML='';HB.forEach((id,i)=>e.appendChild(mkSlot(id,null,(i==hbA?' on':'')+(i==0?' lk':''),()=>hbTap(i),i+1,i>0&&id?{t:'hb',i,id}:null,i)));const b=document.createElement('button');b.className='sl pk';b.dataset.hb='-1';b.title='Tas';const im=new Image();im.src=uiIc('pack','w');b.appendChild(im);b.onclick=()=>openMenu(0);e.appendChild(b)}
function renderIv(){const G=$('grid'),ks=['hook'].concat(Object.keys(inv).filter(k=>inv[k]>0),RC.filter(r=>gear[r.id]).map(r=>r.id));G.innerHTML='';
const pr=document.createElement('button');pr.className='sl';G.appendChild(pr);const cs=getComputedStyle(G),cols=Math.max(1,cs.gridTemplateColumns.split(' ').length),sw=pr.offsetWidth||40,gp=parseFloat(cs.rowGap)||4,ah=($('ivr').clientHeight||300)-(parseFloat(cs.paddingTop)||0)*2-4,rows=Math.max(Math.ceil(ks.length/cols),Math.floor((ah+gp)/(sw+gp)));G.innerHTML='';
for(let i=0;i<cols*rows;i++){const id=ks[i];G.appendChild(mkSlot(id||null,null,id&&id==dtId?' sel':'',()=>{if(id)openDt(id)},null,id&&inv[id]!==undefined?{t:'inv',id}:null))}}
function openDt(id){dtId=id;renderDt();if(menu&&tab==0)renderIv()}
function closeDt(){dtId=null;const e=$('dt');if(e)e.style.display='none';$('pv').innerHTML=''}
function useItem(id){if(FOOD[id]){eat(id);renderDt();return}
if(id=='hook'){hbA=0;closeDt();closeMenu();ui();return}
if(inv[id]===undefined){toast('Perlengkapan ini sudah terpasang');return}
let i=HB.indexOf(id,1);if(i<0){i=HB.findIndex((v,k)=>k>0&&!v);if(i<0){toast('Hotbar penuh · seret item ke slot lain');return}HB[i]=id}
hbA=i;closeDt();closeMenu();ui();toast(nm(id)+' dipegang')}
function dtCraft(id){if(!RC.some(r=>r.c[id])){toast('Tidak ada resep yang memakai '+nm(id));return}cf=id;tab=2;closeDt();showTab()}
function dtDrop(id){if(!(inv[id]>0))return;if(window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('drop',{itemId:id,quantity:1});if(!request)return toast('Transaksi drop belum siap; inventaris belum diubah.');toast('Meminta server membuang '+nm(id)+'…');return}const result=ItemSystem.drop(inv,id,1);if(!result.ok)return toast(result.reason||'Item gagal dibuang.');Object.keys(inv).forEach(k=>delete inv[k]);Object.assign(inv,result.inventory);const dir=C.getWorldDirection(V());dir.y=0;if(dir.lengthSq()<.001)dir.set(0,0,-1);dir.normalize();const x=P.p.x+dir.x*2.2,z=P.p.z+dir.z*2.2,p=V(x,wh(x,z,tm)+.08,z),m=makeDroppedItemMesh(id);m.position.copy(p);S.add(m);items.push({m,p,k:-1,ph:rnd(0,6),h:0,dropId:id,dropQuantity:result.dropped.quantity});toast('Membuang '+result.dropped.quantity+' '+nm(id)+' · bisa diambil lagi dengan kail.');ui();if(!(inv[id]>0))closeDt();else renderDt()}
function efx(id){const F=FOOD[id];if(!F)return'';const row=(ic,l,v,c)=>'<div class="ef'+(v?'':' z')+'"><img src="'+uiIc(ic,'w')+'"><span>'+l+'</span><b style="color:'+c+'">'+(v?'+'+v:'—')+'</b></div>';return'<div class="efs">'+row('food','Makan (kenyang)',F[0],'#e4a64a')+row('drop','Minum (hidrasi)',F[1],'#5cc0f0')+row('heart','Darah (nyawa)',F[3]||0,'#ee5a4e')+row('bolt','Stamina',F[4]||0,'#f7dc72')+'</div>'}
function renderDt(){const e=$('dt'),id=dtId;if(!id){e.style.display='none';return}$('pv').innerHTML='<img src="'+ico(icn(id))+'">';const res=inv[id]!==undefined,rc=RC.find(r=>r.id==id),meta=ItemSystem.ITEMS[id]||{},n=res?inv[id]:0,ds=INFO[id]||(rc&&rc.d)||meta.description||'',wear=meta.durability?ItemSystem.initialiseDurability(durability,id)[id]+'/'+meta.durability:'Tidak cepat rusak',instances=(window.RAFT_ITEM_TX?.state()?.slots||[]).filter(row=>row.id===id),instanceInfo=instances.length?'<br>Slot/instance server: '+instances.length+' · '+instances.map((row,i)=>'#'+(i+1)+' '+row.quality+(Number.isFinite(row.durability)?' · '+row.durability+'/'+meta.durability:'' )).join(' | '):'';
e.style.display='flex';e.innerHTML='<button class="dx">✕</button><div class="dn">'+nm(id)+'</div><div class="dc">'+(res?'Jumlah: '+n:id=='hook'?'Alat utama':'Terpasang')+' · '+(meta.rarity||'Umum')+'</div><div class="dd">'+ds+'<br>Berat: '+(meta.weight||0)+' · Batas stack: '+(meta.stack||1)+' · Durability: '+wear+instanceInfo+'</div>'+efx(id)+'<div class="dbt"><button data-a="u">'+(FOOD[id]?'Konsumsi':'Gunakan')+'</button><button data-a="c">Craft</button><button data-a="d">Buang</button></div>';
const q=a=>e.querySelector('[data-a="'+a+'"]');e.querySelector('.dx').onclick=closeDt;
q('u').disabled=!(id=='hook'||(res&&n>0));q('c').disabled=!(res&&RC.some(r=>r.c[id]));q('d').disabled=!(res&&n>0);
q('u').onclick=()=>useItem(id);q('c').onclick=()=>dtCraft(id);q('d').onclick=()=>dtDrop(id)}
function showTab(){for(const i of[0,2])$('v'+i).style.display=i==tab?(i==2?'block':'flex'):'none';document.querySelectorAll('.tab[data-v]').forEach(b=>b.classList.toggle('on',+b.dataset.v==tab));$('ivl').style.display=tab==0?'flex':'none';
if(tab==0&&!dtId){const f=Object.keys(inv).find(k=>inv[k]>0);dtId=f||'hook'}
if(tab==0)renderIv();else craft();
$('ivh').textContent=tab==0?('Berat tas: '+ItemSystem.totalWeight(inv).toFixed(1)+' / '+ItemSystem.DEFAULT_CAPACITY+' · Seret item ke hotbar · ketuk untuk detail'):'';if(dtId&&tab==0)renderDt()}
function openMenu(t){if(!started||paused)return;if(spOpen){closeMenu();return}if(menu&&tab==t){closeMenu();return}menu=true;tab=t;cf=null;closeDt();$('station').style.display='none';stationMode=0;activeStationProp=null;$('iv').style.display='flex';document.exitPointerLock&&document.exitPointerLock();showTab();renderHB()}
function closeMenu(){menu=false;spOpen=false;$('sp').style.display='none';$('station').style.display='none';stationMode=0;activeStationProp=null;DG=null;closeDt();$('iv').style.display='none';if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock();renderHB()}
addEventListener('keydown',e=>{K[e.code]=1;if(!started)return;if(e.code=='Tab')e.preventDefault();if(e.code=='KeyB'&&!menu)tb();if(e.code=='KeyC')openMenu(2);if(e.code=='KeyI'||e.code=='Tab')openMenu(0);if(e.code=='Escape'){if(paused)resumeGame();else if(menu)closeMenu();else openPause()}if(e.code=='KeyP'&&!menu)openPause();if(e.code=='KeyQ'&&!menu)eat(HB[hbA]);if(e.code=='KeyE'){if(drivingBoat){exitBoat();e.preventDefault()}else if(spOpen)closeMenu();else if(!menu&&nearS)openNearStation()}if(e.code=='KeyR'&&bm&&!menu)rotB();if(e.code=='KeyX'&&bm&&!menu)toggleDemolitionMode();
if(!menu&&/Digit[0-9]/.test(e.code)){const n=+e.code[5];if(bm){const ix=n==0?9:n-1;if(ix<B.length){bt=ix;brot=0;setGhost()}}else if(n>=1&&n<=5)hbA=n-1;ui()}});
addEventListener('wheel',e=>{if(!started||menu)return;if(bm){bt=(bt+(e.deltaY>0?1:B.length-1))%B.length;brot=0;setGhost();ui();return}hbA=(hbA+(e.deltaY>0?1:4))%5;ui()},{passive:true});
addEventListener('keyup',e=>K[e.code]=0);
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement==R.domElement);
document.addEventListener('mousemove',e=>{if(menu||!started)return;if(locked||e.buttons&2){P.yaw-=e.movementX*.0023;P.pitch=cp(P.pitch-e.movementY*.0023,-1.5,1.5)}});
R.domElement.addEventListener('mousedown',e=>{if(e.button==0){if(!locked&&!touch&&started&&!menu)R.domElement.requestPointerLock&&R.domElement.requestPointerLock();act()}});
addEventListener('contextmenu',e=>e.preventDefault());
function startGame(){if(window.RAFT_REQUIRE_ONLINE&&!(window.RAFT_ITEM_TX&&window.RAFT_ITEM_TX.online&&window.RAFT_ITEM_TX.online())){toast('Mode offline dinonaktifkan. Sambungkan ke server Raft untuk bermain.');return false}try{window.RAFT_AMBIENT_AUDIO?.unlock?.()}catch(_){}started=true;$('st').classList.add('out');setTimeout(()=>$('st').style.display='none',480);$('hb').style.display='flex';if(touch)try{const e=document.documentElement;(e.requestFullscreen?e.requestFullscreen():Promise.reject()).then(()=>screen.orientation.lock('landscape')).catch(()=>{})}catch(_){}chk();if(!touch)R.domElement.requestPointerLock&&R.domElement.requestPointerLock();ui();toast('Mode '+DF.n+' · WASD jalan · Shift (PC) lari · klik lempar kail · B bangun')}

// ===== SIMPAN / MUAT GAME =====
const SAVE_KEY='rakit_survival_save_v1';let autoSaveTick=0;
function hasSave(){try{return !!localStorage.getItem(SAVE_KEY)}catch(_){return false}}
function saveData(){
 const cellKeys=[...cells.keys()];
 return {version:3,savedAt:Date.now(),difficulty:DF.n,inventory:{...inv},gear:{...gear},durability:{...durability},researched:{...researched},status:{...st},hotbar:HB.slice(),selected:hbA,
 player:{x:P.p.x,y:P.p.y,z:P.p.z,vx:P.v.x,vy:P.vy,vz:P.v.z,yaw:P.yaw,pitch:P.pitch,sy:P.sy},
 time:{tm,tod,dayN,weather:wtgt.n,weatherTimer:wtm,wea:{...wea}},raft:{y:raft.position.y,rx:raft.rotation.x,ry:raft.rotation.y,rz:raft.rotation.z},
 cells:cellKeys,floors:[...floors],decks:[...decks].map(k=>({k,level:2})),
 fences:fences.map(f=>({k:f.k,ax:f.ax,p:f.p,c:f.c,t:f.t,open:0,x:f.x,z:f.z,cell:f.cell||null,level:f.level||0})),
 props:props.map(p=>({k:p.k,key:p.key,x:p.x,z:p.z,r:p.r,t:p.t,level:p.level||0,cell:p.cell,dx:p.dx,dz:p.dz,hx:p.hx,hz:p.hz,rot:p.rot,storage:p.storage||{},crop:p.crop||null,job:p.job||null,dryJob:p.dryJob||null,tank:Number.isFinite(p.tank)?p.tank:undefined,fuel:Number.isFinite(p.fuel)?p.fuel:undefined,boatLevel:p.t===31?Math.max(1,Math.min(3,Number(p.boatLevel)||1)):undefined,boatFuel:p.t===31?Math.max(0,Number(p.boatFuel)||0):undefined})),
 items:items.map(it=>({k:it.k,id:it.dropId||undefined,quantity:it.dropId?it.dropQuantity||1:undefined,serverDropId:it.serverDropId||undefined,floating:!!it.floating,x:it.p.x,y:it.p.y,z:it.p.z,ry:it.m.rotation.y,ph:it.ph})),
 shark:{x:shark.position.x,y:shark.position.y,z:shark.position.z,ry:shark.rotation.y,sa,bite,lunge},
 storage:JSON.parse(JSON.stringify(sbin)),autoSort:sAuto,sortersEnabled:sorters.length>0};
}
function saveGame(silent=false){try{localStorage.setItem(SAVE_KEY,JSON.stringify(saveData()));if(!silent)toast('Game berhasil disimpan.');return true}catch(e){if(!silent)toast('Gagal menyimpan: ruang penyimpanan browser penuh.');return false}}
function clearWorldForLoad(){
 drivingBoat=null;if(boatExitButton)boatExitButton.style.display='none';while(raft.children.length)raft.remove(raft.children[0]);cells.clear();cellSamples.length=0;cellCoordSum.x=0;cellCoordSum.z=0;props.length=0;fences.length=0;floors.clear();decks.clear();floorMeshes.clear();deckMeshes.clear();doors.length=0;sorters.length=0;items.forEach(it=>S.remove(it.m));items.length=0;gh=null;bgl=null;
}
function restoreWorld(d){
 clearWorldForLoad();
 const keys=Array.isArray(d.cells)&&d.cells.length?d.cells:['0,0','1,0','0,1','1,1'];
 keys.forEach(k=>{const [i,j]=k.split(',').map(Number);if(Number.isFinite(i)&&Number.isFinite(j))addCell(i,j)});
 for(const k of (d.floors||[])){const cell=cells.get(k);if(cell){floors.add(k);const o=mk(8);o.position.y=.19;cell.add(o);floorMeshes.set(k,o)}}
 for(const deck0 of (d.decks||[])){const k=typeof deck0==='string'?deck0:deck0?.k,cell=cells.get(k);if(cell&&floors.has(k)){decks.add(k);const o=mk(8);o.position.y=.19+3;cell.add(o);deckMeshes.set(k,o)}}
 for(const f0 of (d.fences||[])){const f={...f0,level:Number.isInteger(f0.level)?f0.level:0,open:0};let best=null,bd=Infinity;cells.forEach((_,k)=>{const [i,j]=k.split(',').map(Number),dd=Math.hypot(f.x-i*TS,f.z-j*TS);if(dd<bd){bd=dd;best=k}});if(!best)continue;const [i,j]=best.split(',').map(Number),o=mk(f.t);o.position.set(f.x-i*TS,.19+(f.level||0)*3,f.z-j*TS);o.rotation.y=f.ax?Math.PI/2:0;cells.get(best).add(o);f.cell=best;f.mesh=o;fences.push(f);if(f.t===5)doors.push({f,panel:o.userData.panel,o:0});}
 for(const p0 of (d.props||[])){const p={...p0,level:Number.isInteger(p0.level)?p0.level:0};const cell=cells.get(p.k);if(!cell)continue;const [i,j]=p.k.split(',').map(Number);if(p.t===8){const o=mk(8);o.position.y=.19+p.level*3;cell.add(o);if(p.level===0){floors.add(p.k);floorMeshes.set(p.k,o)}else if(p.level===1){decks.add(p.k);deckMeshes.set(p.k,o)}continue;}if(p.t===31){p.boatLevel=Number.isInteger(p.boatLevel)?Math.max(1,Math.min(3,p.boatLevel)):1;p.boatFuel=Number.isFinite(p.boatFuel)?Math.max(0,p.boatFuel):0;}const o=mk(p.t,{boatLevel:p.boatLevel||1});o.position.set(p.x-i*TS,.19+p.level*3,p.z-j*TS);o.rotation.y=p.rot||0;cell.add(o);p.mesh=o;
  if(p.t===6){p.o={x:p.x,z:p.z,hx:p.hx||.22,hz:p.hz||.22,c:Math.cos(p.rot||0),s:Math.sin(p.rot||0)}}
  else if(p.t===7){const direction=RAFT_BUILDING.stairDirection(p.rot,p.dx,p.dz);p.dx=direction.dx;p.dz=direction.dz;p.o={x:p.x,z:p.z,hx:1.4,hz:1.25,c:Math.cos(p.rot||0),s:Math.sin(p.rot||0)}}
  else if(p.t>=9){p.o={x:p.x,z:p.z,hx:p.hx||.8,hz:p.hz||.55,c:Math.cos(p.rot||0),s:Math.sin(p.rot||0)}}
  if(p.t===22)p.light=o.userData.torchLight;
  if(p.t===13)p.storage=p.storage||{};if(p.t===16)p.crop=p.crop||null;if(p.t===14)p.job=p.job||null;if(p.t===21)p.dryJob=p.dryJob||null;if(p.t===28)p.tank=Number.isFinite(p.tank)?p.tank:0;if(p.t===26)p.fuel=Number.isFinite(p.fuel)?p.fuel:0;if(p.t===29)p.storage=p.storage||{};if(p.t===26)gear.mesin=true;if(p.t===30)gear.kemudi=true;props.push(p);if(p.t===9)sorters.push(o);if(p.t===5&&o.userData.panel)doors.push({f:{x:p.x,z:p.z,open:0},panel:o.userData.panel,o:0});
 }
 for(const it of (d.items||[])){const v=V(Number(it.x)||0,Number(it.y)||0,Number(it.z)||0);if(ItemSystem.isItemId(it.id)){const m=makeDroppedItemMesh(it.id);m.position.copy(v);S.add(m);items.push({m,p:v,k:-1,ph:Number(it.ph)||0,h:0,dropId:it.id,dropQuantity:Number.isSafeInteger(it.quantity)&&it.quantity>0?Math.min(it.quantity,ItemSystem.MAX_COUNT):1,serverDropId:typeof it.serverDropId==='string'?it.serverDropId:undefined,floating:it.floating===true,serverDropPending:false});continue}const k=Number(it.k);if(!IT[k])continue;const m=bake(IT[k][0]());m.position.copy(v);m.rotation.y=Number(it.ry)||0;m.traverse(o=>{o.castShadow=false});S.add(m);items.push({m,p:v,k,ph:Number(it.ph)||0,h:0})}
 raft.position.set(0,d.raft?.y||0,0);raft.rotation.set(d.raft?.rx||0,d.raft?.ry||0,d.raft?.rz||0);cen.set(0,0,0);let ax=0,az=0;cells.forEach((_,k)=>{const [i,j]=k.split(',').map(Number);ax+=i;az+=j});if(cells.size)cen.set(ax/cells.size*TS,0,az/cells.size*TS);
 // A server snapshot rebuilds the raft mesh tree. Keep the active hammer session
 // alive and recreate its preview/grid instead of silently cancelling build mode.
 if(bm){setGhost();if(gh)gh.visible=!demolitionMode;gridRef();$('bb').style.display='flex';$('bBuild').classList.add('on')}
 else{$('bb').style.display='none';$('bBuild').classList.remove('on')}
}
function loadGame(){
 let d;try{const raw=localStorage.getItem(SAVE_KEY);if(!raw){toast('Belum ada data simpanan.');return false}d=JSON.parse(raw);if(!d||![1,2,3].includes(d.version))throw new Error('Versi simpanan tidak cocok');}catch(e){toast('Data simpanan rusak atau tidak cocok.');return false}
 Object.keys(inv).forEach(k=>inv[k]=0);Object.assign(inv,ItemSystem.normaliseLegacyInventory(d.inventory||{}));Object.keys(gear).forEach(k=>delete gear[k]);Object.assign(gear,d.gear||{});Object.keys(durability).forEach(k=>delete durability[k]);if(d.durability&&typeof d.durability==='object'&&!Array.isArray(d.durability))Object.assign(durability,ItemSystem.normaliseDurabilityMap(d.durability));Object.keys(researched).forEach(k=>delete researched[k]);Object.assign(researched,BASE_RESEARCH,d.researched||{});Object.assign(st,SURVIVAL.normalizeStatus(d.status||{}));
 HB=Array.isArray(d.hotbar)?d.hotbar.slice(0,5):['hook',null,null,null,null];while(HB.length<5)HB.push(null);hbA=cp(Number(d.selected)||0,0,4);
 const q=d.player||{};P.p.set(Number(q.x)||1.5,Number(q.y)||2,Number(q.z)||1.5);P.v.set(Number(q.vx)||0,0,Number(q.vz)||0);P.vy=Number(q.vy)||0;P.yaw=Number(q.yaw)||0;P.pitch=Number(q.pitch)||0;P.sy=Number(q.sy)||P.p.y;
 const ti=d.time||{};tm=Number(ti.tm)||0;tod=Number(ti.tod)||.3;dayN=Number(ti.dayN)||1;wtgt=WX.find(w=>w.n===ti.weather)||WX[0];wtm=Number(ti.weatherTimer)||45;if(ti.wea)Object.assign(wea,ti.wea);
 DF=DIFFS.find(x=>x.n===d.difficulty)||DIFFS[1];
 for(const c of'abcd')sbin[c]={};if(d.storage)for(const c of'abcd')Object.assign(sbin[c],d.storage[c]||{});sAuto=d.autoSort!==false;
 restoreWorld(d);H.st=0;H.its=[];P.gr=0;jump=0;Object.keys(K).forEach(k=>delete K[k]);if(d.shark){shark.position.set(Number(d.shark.x)||14,Number(d.shark.y)||0,Number(d.shark.z)||0);shark.rotation.y=Number(d.shark.ry)||0;sa=Number(d.shark.sa)||0;bite=Number(d.shark.bite)||0;lunge=Number(d.shark.lunge)||0}itT=2;nearS=false;nearStationType=0;autoSaveTick=0;ui();
 $('hb').style.display='flex';toast('Simpanan berhasil dimuat · Hari '+dayN);return true;
}
function continueGame(){if(!hasSave()){toast('Belum ada simpanan. Mulai Game Baru dulu.');return}startGame();if(!loadGame()){started=false;$('st').classList.remove('out');$('st').style.display='block'}}
function pauseAction(i){if(i===0){resumeGame();return}if(i===1){saveGame();renderPs();return}if(i===2){if(loadGame())resumeGame();return}if(i===3){saveGame(true);location.reload()}}
let autosaveMessage=0;
addEventListener('beforeunload',()=>{if(started)saveGame(true)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started)saveGame(true)});
addEventListener('keydown',e=>{if(!paused)return;if(e.code==='ArrowDown'||e.code==='KeyS'){psel=(psel+1)%4;renderPs();e.preventDefault()}else if(e.code==='ArrowUp'||e.code==='KeyW'){psel=(psel+3)%4;renderPs();e.preventDefault()}else if(e.code==='Enter'||e.code==='Space'){pauseAction(psel);e.preventDefault()}});
$('bRot').onclick=rotB;$('bSort').onclick=openNearStation;$('spx').onclick=closeMenu;$('spa').onclick=()=>{sAuto=!sAuto;renderSp()};$('stationClose').onclick=closeStation;$('stationAction').onclick=useStation;$('bAct').onpointerdown=act;addEventListener('blur',()=>{K.ShiftLeft=K.ShiftRight=0});document.addEventListener('visibilitychange',()=>{if(document.hidden)K.ShiftLeft=K.ShiftRight=0});$('ivx').onclick=closeMenu;$('iv').onclick=e=>{if(e.target==$('iv'))closeMenu()};document.querySelectorAll('.tab[data-v]').forEach(b=>b.onclick=()=>{tab=+b.dataset.v;cf=null;closeDt();showTab()});$('bJ').onpointerdown=()=>jump=1;$('bJ').onpointerup=()=>jump=0;
let jt=null,lt=null,jo,lp;const tz=$('tz');
tz.addEventListener('touchstart',e=>{for(const t of e.changedTouches){if(t.clientX<innerWidth*.45&&jt==null){jt=t.identifier;jo=[t.clientX,t.clientY]}else if(lt==null){lt=t.identifier;lp=[t.clientX,t.clientY]}}},{passive:true});
tz.addEventListener('touchmove',e=>{for(const t of e.changedTouches){if(t.identifier==jt){js.x=cp((t.clientX-jo[0])/50);js.y=cp(-(t.clientY-jo[1])/50)}else if(t.identifier==lt&&!menu){P.yaw-=(t.clientX-lp[0])*.005;P.pitch=cp(P.pitch-(t.clientY-lp[1])*.005,-1.5,1.5);lp=[t.clientX,t.clientY]}}},{passive:true});
const te=e=>{for(const t of e.changedTouches){if(t.identifier==jt){jt=null;js={x:0,y:0}}if(t.identifier==lt)lt=null}};tz.addEventListener('touchend',te);tz.addEventListener('touchcancel',te);
const chk=()=>{$('rot').style.display=touch&&innerHeight>innerWidth?'flex':'none'};addEventListener('resize',()=>{chk();R.setSize(innerWidth,innerHeight);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()});
// ===== LOGIKA KAIL =====
function sweep(r){const w=wh(H.p.x,H.p.z,tm);if(H.p.y>w+1.2){H.prev=null;return}let n=0;const a=H.prev||H.p,sx=H.p.x-a.x,sz=H.p.z-a.z,L=sx*sx+sz*sz;for(const it of items){if(it.hooked)continue;const k=L>0&&L<25?Math.max(0,Math.min(1,((it.p.x-a.x)*sx+(it.p.z-a.z)*sz)/L)):1,dx=a.x+sx*k-it.p.x,dz=a.z+sz*k-it.p.z;if(dx*dx+dz*dz<r*r){it.hooked=1;H.its.push(it);H.dn.set(0,1,0);splash(it.p,8);n++}}if(n&&H.st==2)H.cw=.8;(H.prev||(H.prev=V())).copy(H.p)}
const _a=V(),_b=V(),_d=V(),_top=V(),_hand=V();
function drawRope(hand,k){C.updateMatrixWorld(true);S.updateMatrixWorld(true);hk.updateMatrixWorld(true);hookRopeEyeAnchor.getWorldPosition(_top);window.RAFT_HOOK_ROPE_CORE?.drawSegments(T,S,rope,hand,_top,k)}
function hookStep(dt,tm){C.updateMatrixWorld(true);arm.updateMatrixWorld(true);const hand=ropeHandAnchor.getWorldPosition(_hand);
if(H.st==0){if(hk.parent!==arm)arm.attach(hk);if(!hk.visible){for(const m of rope)m.visible=false;return}
const dyw=(P.yaw-lYaw)/Math.max(dt,.001),dpt=(P.pitch-lPit)/Math.max(dt,.001);lYaw=P.yaw;lPit=P.pitch;const sp=Math.hypot(P.v.x,P.v.z),tx=cp(dyw*.05,-.5,.5)+Math.sin(tm*1.7)*.035,ty=cp(dpt*.04,-.3,.3)+Math.sin(tm*1.3+1)*.03+sp*.03+cp(arV*.05,-.6,.6);
SW.vx+=((tx-SW.x)*70-SW.vx*7)*dt;SW.x+=SW.vx*dt;SW.vy+=((ty-SW.y)*70-SW.vy*7)*dt;SW.y+=SW.vy*dt;
const aim=V(SW.x,-.8-SW.y,-.5).normalize(),sc=hk.scale.x,nextScale=sc+(.5-sc)*Math.min(1,dt*10);window.RAFT_HOOK_ROPE_CORE?.attachHeldHook(T,arm,C,ropeHandAnchor,hk,hookRopeEyeAnchor,aim,{separation:.045,scale:nextScale});
ringW.visible=false;drawRope(hand,.1);return}
if(H.st==1){H.v.y-=16*dt;H.p.addScaledVector(H.v,dt);{_q.setFromUnitVectors(UP,H.v.clone().normalize().negate());const currentHookQ=hk.getWorldQuaternion(new T.Quaternion());currentHookQ.slerp(_q,Math.min(1,dt*12));window.RAFT_HOOK_ROPE_CORE?.setWorldQuaternion(T,hk,currentHookQ)}const w=wh(H.p.x,H.p.z,tm);if(H.p.y<=w){H.p.y=w;splash(H.p);window.RAFT_AMBIENT_AUDIO?.playCue?.('hook_splash',{position:{x:H.p.x,y:H.p.y,z:H.p.z},now:performance.now()});H.st=2;H.t=0;H.v.set(0,0,0);hk.quaternion.identity()}else{if(H.p.distanceTo(hand)>(gear.jangkar?48:34))H.st=3}}
else if(H.st==2){H.t+=dt;H.p.y=wh(H.p.x,H.p.z,tm)+.05;sweep(gear.jangkar?2.6:2);
if(H.cw>0){H.cw-=dt;if(H.cw<=0)H.st=3}else if(H.t>9)H.st=3;
hk.rotation.set(Math.sin(H.t*3)*.08,H.t*.8,Math.cos(H.t*2.3)*.08)}
else{const dir=hand.clone().sub(H.p),d=dir.length();if(d<1.4){window.RAFT_AMBIENT_AUDIO?.playCue?.(H.its&&H.its.length?'hook_pickup':'hook_reel',{position:{x:hand.x,y:hand.y,z:hand.z},now:performance.now()});if(H.its&&H.its.length){const tot={};let srt=0;for(const it of H.its){if(window.RAFT_ITEM_TX?.online()&&!it.serverDropId){S.remove(it.m);const localIndex=items.indexOf(it);if(localIndex>=0)items.splice(localIndex,1);continue}if(it.serverDropId&&window.RAFT_ITEM_TX?.online()){if(!it.serverDropPending){const request=window.RAFT_ITEM_TX.request('pickup',{dropId:it.serverDropId,pickupMethod:'hook'});if(request)it.serverDropPending=true;else{it.hooked=0;toast('Kail belum dapat mengirim klaim item. Coba tarik lagi.')}}continue}const loot=it.dropId?{[it.dropId]:it.dropQuantity||1}:(IT[it.k]?.[1]||{});for(const k in loot){const q=loot[k],n=Array.isArray(q)?Math.round(rnd(q[0],q[1])):q;if(n>0){const m=it.dropId?n:Math.max(1,Math.round(n*DF.lt));if(give(k,m))srt=1;tot[k]=(tot[k]||0)+m}}S.remove(it.m);const q=items.indexOf(it);if(q>=0)items.splice(q,1)}if(Object.keys(tot).length)toast(Object.keys(tot).map(k=>'+'+tot[k]+' '+NM[k]+(srt?' ⚙':'')).join('\n'));H.its=[];ui()}splash(V(hand.x,wh(hand.x,hand.z,tm),hand.z),10);H.st=0;return}
const sp=13+(gear.sarung?7:0)+(gear.jangkar?3:0);H.p.addScaledVector(dir.normalize(),sp*dt);sweep(gear.jangkar?2.3:1.8);H.dn.copy(dir);const ty=d<3?hand.y:wh(H.p.x,H.p.z,tm)+.1;H.p.y+=(ty-H.p.y)*Math.min(1,dt*(d<3?6:8));window.RAFT_HOOK_ROPE_CORE?.setWorldQuaternion(T,hk,new T.Quaternion().setFromUnitVectors(UP,dir))}
hk.scale.setScalar(hk.scale.x+(.8-hk.scale.x)*Math.min(1,dt*10));window.RAFT_HOOK_ROPE_CORE?.setWorldPosition(T,hk,H.p);ringW.visible=H.st==2;if(H.st==2){window.RAFT_HOOK_ROPE_CORE?.setWorldPosition(T,ringW,V(H.p.x,H.p.y+.03,H.p.z));ringW.scale.setScalar((gear.jangkar?1.5:1.05)/.45*(1+Math.sin(H.t*4)*.04));ringW.material.opacity=.3+Math.sin(H.t*4)*.1}
if(H.its)H.its.forEach((it,i)=>{const a=i*2.4,r=i?.3+.12*i:0,tg=H.p.clone().addScaledVector(H.dn,-.26);tg.x+=Math.cos(a)*r;tg.z+=Math.sin(a)*r;it.p.lerp(tg,Math.min(1,dt*14))})
drawRope(hand,H.st==3?.035:.07)}
window.RAFT_HOOK_ROPE_DIAGNOSTICS=Object.freeze({snapshot(){
 const core=window.RAFT_HOOK_ROPE_CORE,segments=Array.isArray(rope)?rope:[];
 try{C.updateMatrixWorld(true);arm.updateMatrixWorld(true);hk.updateMatrixWorld(true);S.updateMatrixWorld(true);
  const hand=ropeHandAnchor.getWorldPosition(new T.Vector3()),eye=hookRopeEyeAnchor.getWorldPosition(new T.Vector3()),gap=hand.distanceTo(eye);
  const finite=segments.every(mesh=>mesh&&[mesh.position.x,mesh.position.y,mesh.position.z,mesh.scale.x,mesh.scale.y,mesh.scale.z].every(Number.isFinite));
  const visible=segments.filter(mesh=>mesh.visible).length,active=H.st!==0,ready=!!(core&&typeof core.attachHeldHook==='function'&&typeof core.drawSegments==='function');
  const aligned=Number.isFinite(gap)&&Math.abs(gap-.045)<.012;
  const standby=!active&&!hk.visible,status=!ready?'FAIL':!finite?'FAIL':active?(visible===segments.length?'PASS':'WARNING'):(standby||aligned?'PASS':'WARNING');
  return Object.freeze({status,state:H.st,active,gap:Number.isFinite(gap)?gap:null,segments:segments.length,visible,finite,aligned,ready,message:!ready?'Core tali kail tidak lengkap':!finite?'Ada transform segmen tali yang tidak valid':active?(visible===segments.length?'Kail aktif · semua segmen tali terlihat':'Kail aktif · sebagian segmen tidak terlihat'):standby?'Kail standby · tidak ada tali aktif untuk ditarik':aligned?'Kail siap · jarak eye ke pegangan stabil':'Kail standby · jarak eye perlu diperiksa'});
 }catch(error){return Object.freeze({status:'FAIL',ready:false,message:String(error&&error.message||error).slice(0,140)})}
}});

const ISLAND_TEST_CORE=window.RAFT_ISLAND_TEST_CORE;
let islandShowcase=null;
function makeIslandShowcaseController(){
 const access=window.RAFT_ISLAND_TEST_ACCESS;
 if(!ISLAND_TEST_CORE||!access)return null;
 let active=false,phase='idle',selected=[],prepared=[],createdIds=[],visibilitySnapshot=new Map(),positionSnapshot=new Map(),entityVisibility=[],cameraSnapshot=null,armVisibility=true,raftVisibility=true,sharkVisibility=true,rainVisibility=true,gpuRainVisibility=true,storyApplier=null,pendingStory=null,startAt=0,lastPrepareAt=0,preparedAt=0,stopReason='';
 let panel=null,progressNode=null,titleNode=null,summaryNode=null,checkNode=null,cloudGroup=null,cloudGeometry=null,cloudMaterial=null;
 const cloudMeshes=[];
 const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 const localTarget=(x,y,z)=>S.localToWorld(new T.Vector3(x,y,z));
 const ensurePanel=()=>{
  if(panel&&panel.isConnected)return;
  panel=document.createElement('section');panel.id='raftAdminIslandTest';panel.setAttribute('role','status');panel.setAttribute('aria-live','polite');
  panel.style.cssText='position:fixed;left:10px;top:calc(10px + env(safe-area-inset-top,0px));z-index:100180;width:min(350px,calc(100vw - 20px));max-height:43vh;overflow:auto;padding:11px 12px;border:1px solid rgba(170,220,235,.65);border-radius:13px;background:rgba(4,20,31,.92);color:#f1f8fb;box-shadow:0 8px 28px #0008;font:12px/1.4 system-ui,sans-serif;pointer-events:auto;backdrop-filter:blur(8px)';
  panel.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b style="font-size:13px;letter-spacing:.4px">RAFT ADMIN · /TES</b><button data-raft-test-stop="1" type="button" style="border:0;border-radius:7px;background:#8d3b36;color:white;padding:5px 9px;font-weight:700">STOP</button></div><div data-progress style="margin-top:7px;opacity:.9">Menyiapkan showcase…</div><div style="height:5px;border-radius:5px;background:#ffffff22;margin:6px 0 8px;overflow:hidden"><div data-bar style="height:100%;width:0;background:#76d2df"></div></div><div data-title style="font-weight:700;margin:4px 0">Menunggu pulau</div><div data-summary style="opacity:.9;margin:4px 0 7px"></div><div data-checks></div><div style="opacity:.6;margin-top:7px;font-size:10px">Diagnostik read-only · tidak mengubah save atau progres pemain</div>';
  panel.addEventListener('click',event=>{const target=event.target;if(target?.closest?.('[data-raft-test-stop]'))stop('Dihentikan admin.');});
  document.body.appendChild(panel);progressNode=panel.querySelector('[data-progress]');titleNode=panel.querySelector('[data-title]');summaryNode=panel.querySelector('[data-summary]');checkNode=panel.querySelector('[data-checks]');
 };
 const statusColor=status=>status==='PASS'?'#74dca5':status==='FAIL'?'#ff7777':'#f4c56f';
 const row=(name,status,detail)=>'<div style="display:flex;gap:7px;align-items:flex-start;padding:3px 0;border-top:1px solid #ffffff12"><b style="flex:0 0 54px;color:'+statusColor(status)+'">'+status+'</b><span style="flex:1"><b>'+escapeHtml(name)+'</b><span style="opacity:.76"> · '+escapeHtml(detail)+'</span></span></div>';
 const commonChecks=()=>{
  const checks=[];
  const hook=window.RAFT_HOOK_ROPE_DIAGNOSTICS?.snapshot?.();
  checks.push({name:'Tali kail · world-space',status:hook?.status||'FAIL',detail:hook?.message||'Diagnostik tali belum tersedia'});
  checks.push({name:'Ambient audio',status:AMBIENT_AUDIO&&window.RAFT_AMBIENT_AUDIO_CORE?'PASS':'WARNING',detail:AMBIENT_AUDIO?'Runtime audio aktif':'Core atau runtime audio belum aktif'});
  const waterMaterial=W?.material,refState=GFX.state?.(),reflection=!!(refState?.effective?.reflection||refState?.fx?.rf);
  checks.push({name:'Air & refleksi',status:W&&waterMaterial?.normalMap?(reflection?'PASS':'WARNING'):'FAIL',detail:W&&waterMaterial?.normalMap?(reflection?'Water normal map aktif · refleksi grafis aktif':'Air aktif · refleksi dimatikan oleh preset grafis'):'Material air/normal map tidak ditemukan'});
  checks.push({name:'Atmosfer & pencahayaan',status:sky&&S.fog&&hemi&&sun?'PASS':'FAIL',detail:sky&&S.fog&&hemi&&sun?'Sky shader, fog, hemisphere light, dan sun tersedia':'Satu atau lebih komponen atmosfer tidak tersedia'});
  const perf=window.RAFT_PERFORMANCE_DIAGNOSTICS?.snapshot?.();
  checks.push({name:'Render/runtime',status:window.RAFT_RENDER_DIAGNOSTICS?'FAIL':perf?'PASS':'WARNING',detail:window.RAFT_RENDER_DIAGNOSTICS?String(window.RAFT_RENDER_DIAGNOSTICS.message||'Render error aktif'):perf?'Snapshot performa tersedia · bukan benchmark perangkat fisik':'Snapshot performa belum tersedia'});
  const socket=window.WSX?.(),connected=!!(window.RAFT_ITEM_TX?.online?.()||socket?.readyState===1);
  checks.push({name:'Multiplayer/server',status:connected?'PASS':'WARNING',detail:connected?'Koneksi multiplayer terbuka':'Tidak terhubung · tes visual lokal tetap berjalan'});
  const inventoryValid=inv&&Object.values(inv).every(value=>Number.isFinite(value)&&value>=0),craftReady=!!(ItemSystem&&typeof ItemSystem.craft==='function'&&typeof ItemSystem.canAfford==='function');
  checks.push({name:'Inventory & crafting',status:inventoryValid&&craftReady?'PASS':'FAIL',detail:inventoryValid&&craftReady?Object.keys(inv).length+' jenis item · recipe/crafting core siap':'Data inventaris tidak valid atau crafting core hilang'});
  const buildCore=window.RAFT_BUILDING,buildReady=!!(buildCore&&typeof buildCore.canPlaceFloor==='function'&&typeof buildCore.canPlaceStair==='function'&&typeof buildCore.levelFromHeight==='function');
  checks.push({name:'Building & konstruksi',status:buildReady?'PASS':'FAIL',detail:buildReady?'Aturan placement, lantai, tangga, dan level tersedia':'Building placement core tidak lengkap'});
  const survivalReady=!!(SURVIVAL&&typeof SURVIVAL.applyFood==='function'&&typeof SURVIVAL.canSprint==='function'),survivalValid=st&&['hp','f','w','s'].every(key=>Number.isFinite(st[key])&&st[key]>=0&&st[key]<=100);
  checks.push({name:'Survival pemain',status:survivalReady&&survivalValid?'PASS':'FAIL',detail:survivalReady&&survivalValid?'Health, hunger, thirst, stamina dan rules core valid':'State survival atau rules core tidak valid'});
  const faunaReady=!!(window.MON&&typeof window.MON.sync==='function'&&typeof window.MON.melee==='function'&&typeof window.MON.arrow==='function'&&typeof window.RAFT_SHARK_SYNC?.apply==='function');
  checks.push({name:'Fauna, AI & hiu',status:faunaReady?'PASS':'FAIL',detail:faunaReady?'Sinkronisasi fauna, combat, panah, dan hiu tersedia':'Runtime fauna/hiu belum lengkap'});
  const caveReady=!!(typeof window.RAFT_CAVE_RUNTIME?.enter==='function'&&typeof window.RAFT_CAVE_RUNTIME?.exit==='function'&&typeof window.RAFT_CAVE_RUNTIME?.applyMining==='function');
  const resourceReady=!!(typeof window.RAFT_RESOURCE_RUNTIME?.applyMining==='function'&&typeof window.RAFT_RESOURCE_RUNTIME?.hydrate==='function');
  checks.push({name:'Goa & pertambangan',status:caveReady&&resourceReady?'PASS':'FAIL',detail:caveReady&&resourceReady?'Cave runtime dan resource-node mining siap':'Cave/resource runtime tidak lengkap'});
  const flora=window.RAFT_FLORA,floraReady=!!(flora&&typeof flora.gather==='function'&&Array.isArray(flora.plants));
  checks.push({name:'Flora & panen',status:floraReady?'PASS':'WARNING',detail:floraReady?flora.count+' tanaman runtime · gather/hydrate tersedia':'Runtime flora belum siap'});
  const vessel=window.RAFT_VESSEL_NAV,navigation=window.RAFT_NAV,vesselReady=!!(vessel&&typeof vessel.heading==='function'&&typeof vessel.sampleWind==='function'&&navigation&&typeof navigation.setCourse==='function');
  checks.push({name:'Pelayaran & kapal',status:vesselReady?'PASS':'FAIL',detail:vesselReady?'Navigasi, heading, wind, dan kontrol kapal siap':'Core navigasi/kapal tidak lengkap'});
  const drops=window.RAFT_ITEM_DROPS,dropsReady=!!(drops&&typeof drops.upsert==='function'&&typeof drops.sync==='function'&&typeof drops.remove==='function');
  checks.push({name:'Item drop & pickup',status:dropsReady?'PASS':'FAIL',detail:dropsReady?'Lifecycle drop, sinkronisasi, dan pickup siap':'Runtime item drop tidak lengkap'});
  return checks;
 };
 const islandChecks=q=>{
  const g=q?.g,ud=g?.userData||{},foundation=ud.raftTerrainFoundation||{},world=window.RAFT_ISLAND_WORLD;
  const checks=[];
  const terrain=!!(g&&foundation&&Array.isArray(ud.raftFallbackTerrain)&&ud.raftFallbackTerrain.length>=2);
  checks.push({name:'Terrain pulau',status:terrain?'PASS':'FAIL',detail:terrain?'Surface + cliff mesh tersedia · versi '+(foundation.version||'?'):'Terrain foundation atau fallback mesh tidak lengkap'});
  const coast=Number(foundation.coastVersion||0),geology=Number(foundation.geologyVersion||0);
  checks.push({name:'Pantai & geologi',status:coast>=2&&geology>=2?'PASS':coast>0&&geology>0?'WARNING':'FAIL',detail:'Coast v'+coast+' · geology v'+geology+' · strata '+(foundation.strataCount||0)});
  const biome=world?.BIOMES?.[q.biome],blend=window.RAFT_BIOME_TRANSITION_DIAGNOSTICS?.layout?.(q.index);
  checks.push({name:'Biome & transisi',status:biome?(blend?'PASS':'WARNING'):'FAIL',detail:biome?(biome.name||q.biome)+' · blending '+(blend?'tersedia':'diagnostik blending belum tersedia'):'Biome tidak terdaftar: '+q.biome});
  const tree=window.RAFT_TREE_GENERATION_DIAGNOSTICS?.layout?.(q.index),treeCount=Number(tree?.trees)||0;
  checks.push({name:'Pohon & vegetasi',status:treeCount>0?'PASS':'WARNING',detail:tree?'layout '+treeCount+' pohon':'Tree layout tidak tersedia'});
  const ground=window.RAFT_PLANT_GROUND_COVER_DIAGNOSTICS?.layout?.(q.index),groundCount=ground?.counts?Object.values(ground.counts).reduce((sum,value)=>sum+(Number(value)||0),0):0;
  checks.push({name:'Rumput & ground cover',status:groundCount>0?'PASS':'WARNING',detail:ground?'ground cover '+groundCount+' · biome '+(ground.biome||q.biome):'Layout ground cover tidak tersedia'});
  let rockBatches=0;g?.traverse?.(object=>{if(object.userData?.islandRocks)rockBatches++});
  const geo=ud.raftGeography,cliffs=Array.isArray(ud.raftFallbackTerrain)&&ud.raftFallbackTerrain[1];
  checks.push({name:'Tebing, batu & relief',status:cliffs&&geo?'PASS':'WARNING',detail:'cliff '+(cliffs?'tersedia':'belum ditemukan')+' · rock batches '+rockBatches+' · river/lake/cave '+(geo?[(geo.rivers||[]).length,(geo.lakes||[]).length,(geo.caves||[]).length].join('/'):'n/a')});
  const nodes=Array.isArray(ud.raftResourceNodes)?ud.raftResourceNodes.length:0,props=window.RAFT_ENVIRONMENTAL_PROPS_DIAGNOSTICS?.layout?.(q.index);
  checks.push({name:'Resource & objek lingkungan',status:nodes>0||props?'PASS':'WARNING',detail:'resource nodes '+nodes+' · environmental props '+(props?JSON.stringify(props.counts):'layout belum tersedia')});
  return checks;
 };
 const renderPanel=(elapsed=0,current=null)=>{
  ensurePanel();
  const common=commonChecks(),currentChecks=current?current.checks:[],history=prepared.map(item=>({name:item.q.name||('Pulau '+item.q.index),biome:item.q.biome,checks:item.checks}));
  const all=[...prepared.flatMap(item=>item.checks),...common];
  const tally=ISLAND_TEST_CORE.summarize(all);
  if(progressNode){const seconds=phase==='touring'?Math.min(20,elapsed/1000).toFixed(1):'0.0';progressNode.textContent=phase==='preparing'?'Menyiapkan pulau '+Math.min(8,prepared.length+1)+'/8…':phase==='touring'?'Showcase '+Math.min(8,Math.floor(elapsed/2500)+1)+'/8 · '+seconds+'/20 detik':phase==='complete'?'Showcase selesai · 20.0/20 detik':phase==='stopped'?'Showcase dihentikan':'Menyiapkan showcase';}
  if(panel){const bar=panel.querySelector('[data-bar]');if(bar)bar.style.width=(phase==='touring'?Math.min(100,elapsed/200):phase==='complete'?100:phase==='preparing'?Math.min(92,prepared.length/8*92):0)+'%';}
  if(titleNode)titleNode.textContent=current?(current.q.name+' · '+(window.RAFT_ISLAND_WORLD?.BIOMES?.[current.q.biome]?.name||current.q.biome)):(phase==='preparing'?'Memuat 8 pulau acak…':phase==='complete'?'Hasil diagnostik akhir':'Menunggu showcase');
  if(summaryNode)summaryNode.textContent='PASS '+tally.pass+' · WARNING '+tally.warning+' · FAIL '+tally.fail+' · '+tally.total+' pemeriksaan'+(history.length?' · '+history.length+'/8 pulau dianalisis':'');
  if(checkNode){const visibleChecks=current?[...currentChecks,...common]:common;const historyHtml=history.map(item=>{const sum=ISLAND_TEST_CORE.summarize(item.checks);return '<div style="padding:4px 0;border-top:1px solid #ffffff20"><b>'+escapeHtml(item.name)+'</b> <span style="opacity:.72">('+escapeHtml(item.biome)+') · <span style="color:'+statusColor(sum.fail?'FAIL':sum.warning?'WARNING':'PASS')+'">'+sum.pass+'P / '+sum.warning+'W / '+sum.fail+'F</span></span></div>'}).join('');checkNode.innerHTML='<div style="font-weight:700;margin:4px 0">Pemeriksaan pulau aktif</div>'+visibleChecks.map(c=>row(c.name,c.status,c.detail)).join('')+(historyHtml?'<div style="font-weight:700;margin:7px 0 3px">Riwayat 8 pulau</div>'+historyHtml:'');}
 };
 const makeClouds=()=>{
  if(cloudGroup)return;
  cloudGroup=new T.Group();cloudGroup.name='raft-admin-island-showcase-clouds';cloudGroup.visible=false;cloudGeometry=new T.SphereGeometry(1,COARSE?7:10,COARSE?5:7);cloudMaterial=new T.MeshStandardMaterial({color:0xe8f2f4,transparent:true,opacity:.2,roughness:1,metalness:0,depthWrite:false});
  for(let index=0;index<18;index++){const puff=new T.Mesh(cloudGeometry,cloudMaterial);const angle=index/18*Math.PI*2,radius=.92+(index%4)*.16;puff.position.set(Math.cos(angle)*radius,((index%5)-2)*.055,Math.sin(angle)*radius);puff.scale.set(.095+(index%3)*.035,.035+(index%2)*.018,.075+(index%4)*.018);puff.frustumCulled=false;cloudGroup.add(puff);cloudMeshes.push(puff)}S.add(cloudGroup);
 };
 const cleanupClouds=()=>{if(!cloudGroup)return;S.remove(cloudGroup);cloudGeometry?.dispose();cloudMaterial?.dispose();cloudGroup=null;cloudGeometry=null;cloudMaterial=null;cloudMeshes.length=0};
 const restore=()=>{
  active=false;
  for(const [q,visible] of visibilitySnapshot){if(q?.g)q.g.visible=visible;}
  for(const [q,position] of positionSnapshot){if(q?.g)q.g.position.copy(position);}
  for(const [object,visible] of entityVisibility){if(object)object.visible=visible;}
  entityVisibility=[];
  if(cameraSnapshot){C.position.copy(cameraSnapshot.position);C.quaternion.copy(cameraSnapshot.quaternion);C.up.copy(cameraSnapshot.up);C.fov=cameraSnapshot.fov;C.zoom=cameraSnapshot.zoom;C.updateProjectionMatrix();C.updateMatrixWorld(true);}
  if(typeof P!=='undefined'&&cameraSnapshot?.player){P.yaw=cameraSnapshot.player.yaw;P.pitch=cameraSnapshot.player.pitch;}
  if(typeof K!=='undefined')Object.keys(K).forEach(key=>{K[key]=0});
  if(typeof js!=='undefined')js={x:0,y:0};
  cleanupClouds();
  window.RAFT_TREE_SHOWCASE?.clear?.();
  access.restoreCreated(createdIds);
  visibilitySnapshot.clear();positionSnapshot.clear();createdIds=[];
  if(pendingStory&&storyApplier){const next=pendingStory;pendingStory=null;try{storyApplier(next)}catch(error){console.error('[RAFT /tes] pending story apply',error)}}
  try{R.shadowMap.needsUpdate=true}catch(_){}
 };
 const stop=reason=>{
  if(!active&&phase!=='preparing')return false;
  stopReason=reason||'Showcase selesai.';const completed=phase==='touring'&&performance.now()-startAt>=20000;
  restore();phase=completed?'complete':'stopped';renderPanel(completed?20000:0,null);if(titleNode)titleNode.textContent=completed?'Showcase 8 pulau selesai':'Showcase dihentikan';
  if(progressNode)progressNode.textContent=completed?'Selesai · 8 pulau ditampilkan selama 20 detik':stopReason;
  return true;
 };
 const start=()=>{
  if(!window.RAFT_ADMIN_CORE?.isAdmin(window.RAFT_ADMIN)&&!window.RAFT_ADMIN?.isAdmin)return {ok:false,message:'Mode /tes hanya untuk admin.'};
  if(active)return {ok:false,message:'Showcase /tes sedang berjalan.'};
  const pool=access.candidates(),selection=ISLAND_TEST_CORE.selectUnique(pool,8);
  if(selection.length!==8)return {ok:false,message:'Pulau unik yang tersedia hanya '+selection.length+'/8.'};
  selected=selection;prepared=[];createdIds=[];visibilitySnapshot.clear();positionSnapshot.clear();pendingStory=null;phase='preparing';active=true;lastPrepareAt=0;preparedAt=0;startAt=0;stopReason='';
  cameraSnapshot={position:C.position.clone(),quaternion:C.quaternion.clone(),up:C.up.clone(),fov:C.fov,zoom:C.zoom,player:{yaw:P.yaw,pitch:P.pitch}};
  for(const q of window.ISX||[]){if(q?.g){visibilitySnapshot.set(q,q.g.visible);positionSnapshot.set(q,q.g.position.clone());q.g.visible=false}}
  const hide=o=>{if(o){entityVisibility.push([o,o.visible]);o.visible=false}};
  hide(raft);hide(shark);hide(arm);hide(rain);hide(gpuRain);hide(localShadowCaster);for(const item of items||[])hide(item?.m);
  makeClouds();renderPanel(0,null);return {ok:true,message:'Menyiapkan 8 pulau acak…'};
 };
 const update=now=>{
  if(!active)return;
  if(phase==='preparing'){
   if(now-lastPrepareAt<110)return;lastPrepareAt=now;
   const entry=selected[prepared.length];if(!entry){phase='touring';startAt=now;preparedAt=now;renderPanel(0,null);return}
   try{const result=access.prepare(entry.id);if(!result?.q)throw new Error('Pulau '+entry.id+' tidak dapat dimuat');const q=result.q;if(!visibilitySnapshot.has(q))visibilitySnapshot.set(q,false);if(!positionSnapshot.has(q))positionSnapshot.set(q,q.g.position.clone());if(result.created)createdIds.push(q.index);q.g.visible=false;prepared.push({q,info:result.info,checks:islandChecks(q)});renderPanel(0,prepared[prepared.length-1]);}
   catch(error){prepared.push({q:{index:entry.id,name:entry.name,biome:entry.biome},info:entry,checks:[{name:'Pemuatan pulau',status:'FAIL',detail:String(error&&error.message||error)}]});renderPanel(0,prepared[prepared.length-1]);}
   if(prepared.length>=8){phase='touring';startAt=now;preparedAt=now;R.shadowMap.needsUpdate=true;}
   return;
  }
  if(phase!=='touring')return;
  const elapsed=Math.max(0,now-startAt);if(elapsed>=20000){stop('Showcase selesai.');return;}
  const slot=Math.min(7,Math.floor(elapsed/2500)),local=(elapsed-slot*2500)/2500,current=prepared[slot];
  if(!current?.q?.g){renderPanel(elapsed,current||null);return;}
  for(const q of window.ISX||[])if(q?.g)q.g.visible=false;
  current.q.g.visible=true;access.place(current.q.index);window.RAFT_TREE_SHOWCASE?.setIslandVisible?.(current.q.index,true);
  const radius=Math.max(24,Number(current.q.R)||Number(current.info?.radius)||40),pose=ISLAND_TEST_CORE.orbitPose(radius,local,slot*.61),cx=current.q.g.position.x,cz=current.q.g.position.z,baseY=window.RAFT_ISLAND_WORLD?.terrainHeight?.(current.q.index,0,0)||0;
  C.position.set(cx+pose.x,baseY+pose.height,cz+pose.z);
  const target=localTarget(cx,baseY+pose.lookY,cz);C.up.set(0,1,0);C.lookAt(target);C.updateMatrixWorld(true);
  sky.position.copy(C.position);W.position.set(Math.round(C.position.x/CS)*CS,0,Math.round(C.position.z/CS)*CS);
  cloudGroup.position.set(cx,baseY+radius*1.62,cz);cloudGroup.scale.setScalar(radius*2.45);cloudGroup.visible=true;
  const statusKey=slot+':'+current.q.index;if(current.lastStatusKey!==statusKey){current.lastStatusKey=statusKey;renderPanel(elapsed,current)}else if(now-(current.lastPanelAt||0)>280){current.lastPanelAt=now;renderPanel(elapsed,current)}
  try{R.shadowMap.needsUpdate=now-(R.shadowMap.__raftTestLastUpdate||0)>500;R.shadowMap.__raftTestLastUpdate=now}catch(_){}
 };
 document.addEventListener('keydown',event=>{if(!active)return;if(event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();stop('Showcase dihentikan dengan Esc.');return}if(!['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName)){event.preventDefault();event.stopImmediatePropagation()}},true);
 for(const type of ['click','pointerdown','touchstart'])document.addEventListener(type,event=>{if(!active||event.target?.closest?.('#raftAdminIslandTest'))return;event.preventDefault();event.stopImmediatePropagation()},true);
 return Object.freeze({start,stop,update,isActive:()=>active,queueStory:story=>{if(active&&story&&typeof story==='object')pendingStory=story;},setStoryApplier:fn=>{if(typeof fn==='function')storyApplier=fn;},get status(){return Object.freeze({active,phase,selected:selected.map(row=>row.id),prepared:prepared.length,stopReason})}});
}
let islandShowcaseController=null;
const getIslandShowcaseController=()=>{if(!islandShowcaseController)islandShowcaseController=makeIslandShowcaseController();return islandShowcaseController};
window.RAFT_ISLAND_SHOWCASE=Object.freeze({start(){const controller=getIslandShowcaseController();return controller?controller.start():{ok:false,message:'Island showcase core belum siap.'}},stop(reason){return getIslandShowcaseController()?.stop(reason)||false},update(now){getIslandShowcaseController()?.update(now)},isActive(){return !!getIslandShowcaseController()?.isActive()},queueStory(story){getIslandShowcaseController()?.queueStory(story)},setStoryApplier(fn){getIslandShowcaseController()?.setStoryApplier(fn)},get status(){return getIslandShowcaseController()?.status||Object.freeze({active:false,phase:'unavailable',selected:[],prepared:0})}});


// ===== LOOP =====
let last=performance.now(),raftFloatTimer=0,raftTargetY=0,raftTargetPitch=0,raftTargetRoll=0,raftSafeSurface=false;
function step(dt){tm+=dt;const ctl=started&&!menu&&!paused,adminState=window.RAFT_ADMIN||{},adminFlying=!!(ctl&&adminState.isAdmin&&adminState.flying);
W.position.set(Math.round(C.position.x/CS)*CS,0,Math.round(C.position.z/CS)*CS);
wf++;if(wf%3===0){const ox=W.position.x,oz=W.position.z,ws=WS,A=tm;for(let i=0;i<WB.length;i+=3){const X=WB[i]+ox,Z=WB[i+2]+oz,a1=X*.08+Z*.05+A*.6,a2=X*.21+A*1.1,a3=Z*.17+A*.9+1,a4=(X+Z)*.45+A*1.9,a5=(X-Z*.7)*.9+A*2.6,y=ws*(Math.sin(a1)*.4+Math.sin(a2)*.3+Math.sin(a3)*.25+Math.sin(a4)*.1+Math.sin(a5)*.045),
gx=ws*(Math.cos(a1)*.032+Math.cos(a2)*.063+Math.cos(a4)*.045+Math.cos(a5)*.0405),gz=ws*(Math.cos(a1)*.02+Math.cos(a3)*.0425+Math.cos(a4)*.045-Math.cos(a5)*.02835),il=1/Math.sqrt(gx*gx+gz*gz+1);
wp.array[i+1]=y;wn.array[i]=-gx*il;wn.array[i+1]=il;wn.array[i+2]=-gz*il;const k=cp((y+.8)/1.6,0,1),f=cp((y-.75)*1.5,0,.6);wc[i]=.004+k*.012+f*.1;wc[i+1]=.02+k*.05+f*.13+NG*.012;wc[i+2]=.1+k*.17+f*.16+NG*.006}}
if(wf%3===0){wp.needsUpdate=true;wn.needsUpdate=true;WG.attributes.color.needsUpdate=true}if(wf%(COARSE?6:4)===0)R.shadowMap.needsUpdate=true;nmT.offset.x+=dt*.012;nmT.offset.y+=dt*.008;
// rakit
raftFloatTimer-=dt;if(raftFloatTimer<=0){raftFloatTimer=.12;let cx=0,cz=0,hm=0;const n=cellSamples.length||1;for(let i=0;i<cellSamples.length;i++){const p=cellSamples[i],worldSample=vesselLocalToWorldPoint({x:p.x,y:raft.position.y,z:p.z});p.h=wh(worldSample.x,worldSample.z,tm);cx+=p.x;cz+=p.z;hm+=p.h}cx/=n;cz/=n;hm/=n;let sxx=0,szz=0,sxz=0,sxh=0,szh=0;for(let i=0;i<cellSamples.length;i++){const p=cellSamples[i],a=p.x-cx,b=p.z-cz,c=p.h-hm;sxx+=a*a;szz+=b*b;sxz+=a*b;sxh+=a*c;szh+=b*c}const det=sxx*szz-sxz*sxz||1,bx=(sxh*szz-szh*sxz)/det,bz=(szh*sxx-sxh*sxz)/det;let mx=0;for(let i=0;i<cellSamples.length;i++){const p=cellSamples[i];mx=Math.max(mx,p.h-(hm+bx*(p.x-cx)+bz*(p.z-cz)))}raftTargetY=hm-bx*cx-bz*cz+mx*.8+.03;raftTargetPitch=-Math.atan(bz);raftTargetRoll=Math.atan(bx)}
rs.vy+=((raftTargetY-raft.position.y)*40-rs.vy*7)*dt;raft.position.y+=rs.vy*dt;rs.vp+=((raftTargetPitch-raft.rotation.x)*28-rs.vp*5)*dt;raft.rotation.x+=rs.vp*dt;rs.vr+=((raftTargetRoll-raft.rotation.z)*28-rs.vr*5)*dt;raft.rotation.z+=rs.vr*dt


// pemain
const activeCave=window.RAFT_CAVE_RUNTIME?.getActive?.()||null,inCave=!!activeCave;const wy=wh(P.p.x,P.p.z,tm),inW=!inCave&&!adminFlying&&!drivingBoat&&P.p.y<wy-.15;let groundAtPlayer=null;
if(ctl){if(drivingBoat){const kx=(K.KeyD?1:0)-(K.KeyA?1:0)+js.x,ky=(K.KeyW?1:0)-(K.KeyS?1:0)+js.y,turn=cp(kx,-1,1),throttle=cp(ky,-1,1),level=drivingBoat.boatLevel||1,motor=level>=3&&(drivingBoat.boatFuel||0)>0;P.yaw+=turn*dt*(level>=2?1.85:1.5);const speed=(motor?9.2:level>=2?6.6:5.1)*(staggerTime>0?.72:1),vx=-Math.sin(P.yaw)*throttle*speed,vz=-Math.cos(P.yaw)*throttle*speed;P.v.x+=(vx-P.v.x)*Math.min(1,dt*5);P.v.z+=(vz-P.v.z)*Math.min(1,dt*5);P.p.x+=P.v.x*dt;P.p.z+=P.v.z*dt;P.p.y=wh(P.p.x,P.p.z,tm)+.9;P.vy=0;P.gr=1;P.sy=P.p.y;const bp=drivingBoat,off=boatCellOffset(bp),boatLocal=vesselWorldToLocalPoint(P.p);bp.x=boatLocal.x;bp.z=boatLocal.z;bp.rot=window.RAFT_VESSEL_NAV.heading(P.yaw+SG.H);bp.dx=Math.cos(bp.rot);bp.dz=-Math.sin(bp.rot);bp.o={x:bp.x,z:bp.z,hx:.66,hz:1.5,c:Math.cos(bp.rot),s:Math.sin(bp.rot)};bp.mesh.position.set(bp.x-off.i,wh(P.p.x,P.p.z,tm)-raft.position.y-.1,bp.z-off.j);bp.mesh.rotation.y=bp.rot;if(motor)bp.boatFuel=Math.max(0,(bp.boatFuel||0)-dt);sprintingNow=false;}else if(adminFlying){const kx=(K.KeyD?1:0)-(K.KeyA?1:0)+js.x,ky=(K.KeyW?1:0)-(K.KeyS?1:0)+js.y,sy=Math.sin(P.yaw),cy=Math.cos(P.yaw);let wx=-sy*ky+cy*kx,wz=-cy*ky-sy*kx;const l=Math.hypot(wx,wz);if(l>1){wx/=l;wz/=l}const speed=window.RAFT_ADMIN_CORE?.flightSpeed(4.2)||12.6;P.v.x+=(wx*speed-P.v.x)*Math.min(1,dt*9);P.v.z+=(wz*speed-P.v.z)*Math.min(1,dt*9);const vertical=cp((K.Space?1:0)-((K.ShiftLeft||K.ShiftRight)?1:0)+(Number(adminState.vertical)||0),-1,1);P.vy=vertical*speed;P.gr=0;sprintingNow=false;}else{const kx=(K.KeyD?1:0)-(K.KeyA?1:0)+js.x,ky=(K.KeyW?1:0)-(K.KeyS?1:0)+js.y,sy=Math.sin(P.yaw),cy=Math.cos(P.yaw);let wx=-sy*ky+cy*kx,wz=-cy*ky-sy*kx;const l=Math.hypot(wx,wz);if(l>1){wx/=l;wz/=l}const wantsSprint=!inW&&(K.ShiftLeft||K.ShiftRight)&&l>.1;sprintingNow=!!(wantsSprint&&SURVIVAL.canSprint(st));const sp=(inW?(gear.sepatu?4.4:2.6):(sprintingNow?6.3:4.2))*(staggerTime>0?.62:1);P.v.x+=(wx*sp-P.v.x)*Math.min(1,dt*9);P.v.z+=(wz*sp-P.v.z)*Math.min(1,dt*9);if((K.Space||jump)&&!inW&&P.gr){P.vy=6.5;P.gr=0}}}else if(!drivingBoat){sprintingNow=false;P.v.multiplyScalar(.8);if(adminFlying)P.vy=0}else{P.v.set(0,0,0);sprintingNow=false}
const swUp=ctl&&inW&&(K.Space||jump)?.6:1.15;   // di air: Space = berenang naik pelan, bukan lompat
if(!drivingBoat){P.p.x+=P.v.x*dt;P.p.z+=P.v.z*dt;if(inCave){const b=activeCave.bounds;P.p.x=cp(P.p.x,b.minX,b.maxX);P.p.z=cp(P.p.z,b.minZ,b.maxZ);P.p.y=activeCave.floorY+.04;P.vy=0;P.gr=1;P.sy=P.p.y;raftSafeSurface=false}else if(adminFlying){P.p.y+=P.vy*dt;P.gr=0;P.sy=P.p.y;raftSafeSurface=false}else{if(inW)P.vy+=((wy-swUp-P.p.y)*9-P.vy*3)*dt;else P.vy-=20*dt;P.p.y+=P.vy*dt;groundAtPlayer=ground(P.p.x,P.p.z,P.p.y);const gb=base(P.p.x,P.p.z);P.gr=0;if(groundAtPlayer!=null&&P.p.y<groundAtPlayer+.1&&P.vy<=.5){P.p.y=groundAtPlayer;P.vy=0;P.gr=1}raftSafeSurface=!inW&&groundAtPlayer!=null}}else{P.p.y=wh(P.p.x,P.p.z,tm)+.9;P.vy=0;P.gr=1;P.sy=P.p.y;raftSafeSurface=false}

const gb=base(P.p.x,P.p.z),vesselPlayerLocal=vesselWorldToLocalPoint(P.p);if(!inCave&&!adminFlying&&!drivingBoat&&gb!=null&&P.p.y<gb+8.4){const activeLevel=Math.max(0,Math.min(2,Math.floor((P.p.y-gb+.25)/3)));let px=vesselPlayerLocal.x,pz=vesselPlayerLocal.z;
for(const p of props){if((p.level||0)!==activeLevel||!p.r)continue;if(p.hx){const c=Math.cos(p.rot),sn=Math.sin(p.rot),wx=px-p.x,wz=pz-p.z;let lx=c*wx-sn*wz,lz=sn*wx+c*wz;const pd=.22,qx=Math.max(-p.hx,Math.min(p.hx,lx)),qz=Math.max(-p.hz,Math.min(p.hz,lz)),ex=lx-qx,ez=lz-qz,dd=Math.hypot(ex,ez);
if(dd<pd){if(dd>1e-5){lx=qx+ex/dd*pd;lz=qz+ez/dd*pd}else if(p.hx-Math.abs(lx)<p.hz-Math.abs(lz))lx=(lx<0?-1:1)*(p.hx+pd);else lz=(lz<0?-1:1)*(p.hz+pd);px=p.x+c*lx+sn*lz;pz=p.z-sn*lx+c*lz}continue}
const dx=px-p.x,dz=pz-p.z,d=Math.hypot(dx,dz);if(d<p.r&&d>0){px=p.x+dx/d*p.r;pz=p.z+dz/d*p.r}}
for(const p of props){if(p.t!=7||(p.level||0)!==activeLevel)continue;const u=(px-p.x)*p.dx+(pz-p.z)*p.dz,v=(pz-p.z)*p.dx-(px-p.x)*p.dz,pd=.22;if(Math.abs(u)>=1.5+pd||Math.abs(v)>=1.4+pd)continue;const n=Math.min(5,Math.max(0,Math.floor((Math.max(-1.49,Math.min(1.49,u))+1.5)/.5))),s=(n+1)*.5+(p.level||0)*3;if(s<=P.p.y-gb+.55)continue;
const eu=1.5+pd-Math.abs(u),ev=1.4+pd-Math.abs(v);let nu=u,nv=v;if(eu<ev)nu=(u<0?-1:1)*(1.5+pd);else nv=(v<0?-1:1)*(1.4+pd);px=p.x+nu*p.dx-nv*p.dz;pz=p.z+nu*p.dz+nv*p.dx}
for(const f of fences){if((f.level||0)!==activeLevel)continue;const a=f.ax?px:pz,b=f.ax?pz:px;if(f.t==5&&f.open>.55&&Math.abs(b-f.c)<.6)continue;if(Math.abs(b-f.c)<=1.55&&Math.abs(a-f.p)<.3){const n=f.p+(Math.sign(a-f.p)||1)*.3;f.ax?px=n:pz=n}}
const corrected=vesselLocalToWorldPoint({x:px,y:P.p.y,z:pz});P.p.x=corrected.x;P.p.z=corrected.z}
let shadowSurfaceY=groundAtPlayer,islandShadow=false;if(!inCave&&shadowSurfaceY==null){for(const island of(window.ISX||[])){if(!island?.g?.visible)continue;const ip=island.g.position;if(Math.hypot(P.p.x-ip.x,P.p.z-ip.z)<island.R*.98){shadowSurfaceY=window.RAFT_ISLAND_WORLD.terrainHeight(island.index,P.p.x-ip.x,P.p.z-ip.z);islandShadow=true;break}}}const shadowSupported=!inCave&&shadowSurfaceY!=null&&!inW&&!drivingBoat;localShadowCaster.visible=!!(started&&!menu&&!paused&&shadowSupported);if(localShadowCaster.visible){localShadowCaster.position.set(P.p.x,shadowSurfaceY+.02,P.p.z);localShadowCaster.rotation.y=P.yaw;}
const bob=P.gr?Math.sin(tm*9)*.035*Math.min(1,Math.hypot(P.v.x,P.v.z)/4):0;
if(P.gr&&Math.abs(P.p.y-P.sy)<1.2)P.sy+=(P.p.y-P.sy)*Math.min(1,dt*14);else P.sy=P.p.y;if(drivingBoat){C.position.set(P.p.x+Math.sin(P.yaw)*3.6,P.sy+2.35,P.p.z+Math.cos(P.yaw)*3.6);C.lookAt(P.p.x,P.sy+.58,P.p.z)}else{C.position.set(P.p.x,P.sy+1.6+bob,P.p.z);C.rotation.set(P.pitch,P.yaw,P.gr?raft.rotation.z*.4:0)}C.updateMatrixWorld();
if(thT>=0&&!thRel&&HB[hbA]!='hook')thT=-1;
{const W=.3,SG=.17,FT=.4,sm=x=>x<=0?0:x>=1?1:x*x*(3-2*x);let d=[0,0,0,0,0,0],gr=1,op=0;
if(thT>=0){thT+=dt;if(!thRel&&thT>=W+SG*.85){thRel=true;launchHook()}if(thT>=W+SG+FT)thT=-1}
if(thT>=0){const A=[.75,.25,-.3,.06,.16,.2],B=[-.65,-.12,.12,-.03,-.04,-.16];
if(thT<W){const k=sm(thT/W);d=A.map(v=>v*k)}
else if(thT<W+SG){const x=(thT-W)/SG,e=x*x*(1.5-.5*x);d=A.map((v,i)=>v+(B[i]-v)*e);gr=1-.55*sm((x-.5)*2);op=sm((x-.4)*2.5)}
else{const x=(thT-W-SG)/FT,e=1-Math.pow(1-x,3);d=B.map(v=>v*(1-e));gr=.45+.55*sm(x*2.5);op=1-sm(x*2)}}
armP+=((H.st==3?1:0)-armP)*Math.min(1,dt*6);armH+=((H.st==1||H.st==2?1:0)-armH)*Math.min(1,dt*5);
const wk=P.gr?Math.min(1,Math.hypot(P.v.x,P.v.z)/4):0,wb=Math.sin(tm*9)*wk,pc=Math.sin(tm*10),
rx=.35+d[0]+armP*(.12+.09*pc)-armH*.1+Math.sin(tm*1.3)*.012,ry=.2+d[1]-armP*.1+wb*.015,rz=d[2]+wb*.02,
px=.3+d[3]+wb*.006,py=-.34+d[4]+Math.sin(tm*1.5)*.004-Math.abs(wb)*.008,pz=-.5+d[5]+armP*(.05+.035*pc)-armH*.04;
arV=(rx-arm.rotation.x)/Math.max(dt,.001);const hid0=bm?'hammer':HB[hbA];if(hid0!==lastHid){lastHid=hid0;swP=0}const showHookHand=hid0==='hook'||H.st!==0;if(showHookHand!==viewmodelHandVisible){viewmodelHandVisible=showHookHand;handModelParts.forEach(o=>{o.visible=showHookHand})}swP=Math.min(1,swP+dt/.45);const sk1=1-Math.pow(1-swP,3),sd1=1-sk1;eatT=Math.max(0,eatT-dt);const hs=hamT>0?Math.sin((1-hamT/.35)*Math.PI):0;hamT=Math.max(0,hamT-dt);const ek=eatT>0?Math.sin((1-eatT/.6)*Math.PI):0;const PO=POSE[hid0]||POSE._;for(let i=0;i<6;i++)AP[i]+=(PO.a[i]-AP[i])*Math.min(1,dt*8);arm.rotation.set(rx-ek*.8-hs*.9+sd1*.6+AP[0],ry-ek*.15+AP[1],rz+AP[2]);arm.position.set(px-ek*.1+AP[3],py+ek*.16-sd1*.7+AP[4]+Math.sin(tm*1.8)*.014,pz+ek*.2+AP[5]);
{const br=Math.sin(tm*1.2)*.012;FR.forEach((f,fi)=>{f.gv+=(PO.f[fi]*gr-f.gv)*Math.min(1,dt*14);f.js.forEach((o,i)=>o.rotation.x=f.base[i]*(f.gv+br))})}
thS+=(PO.t-thS)*Math.min(1,dt*10);_q2.setFromAxisAngle(UP,op*.4+thS);TH.g.quaternion.copy(_q2).multiply(TH.q);
const hid=HB[hbA],hv=hid&&hid!='hook'&&inv[hid]>0;for(const k in held)held[k].visible=hid===k&&inv[k]>0;hk.visible=(hid=='hook'&&!bm)||H.st!=0;hdl.visible=hk.visible;arm.visible=true;glow.visible=!!hv&&!bm;if(bm)for(const k in held)held[k].visible=false;held.hammer.visible=bm;glow.material.opacity=.28+Math.sin(tm*2.4)*.08;if(hv&&held[hid]&&!bm){const hh=held[hid],u=hh.userData.h;if(u){hh.scale.setScalar(u[0]*(.5+.5*sk1));hh.rotation.set(u[1]+Math.sin(tm*1.7)*.035+ek*.4,u[2]+Math.sin(tm*1.1)*.1,u[3]+Math.sin(tm*1.4)*.03);hh.position.y=u[4]+Math.sin(tm*1.9)*.008}}}
// air bawah
const under=C.position.y<wh(C.position.x,C.position.z,tm);
tod+=dt/1200;if(tod>=1){tod-=1;dayN++}
const torchGlow=RAFT_TORCH.lightIntensity(tod);for(const p of props)if(p.t===22&&p.light){const flicker=.94+Math.sin(tm*7+p.x*.7+p.z)*.045+Math.sin(tm*13+p.z*.8)*.018;p.light.intensity=torchGlow*flicker;const flame=p.mesh?.userData?.torchFlame;if(flame){flame.scale.y=.92+flicker*.1;flame.rotation.y=Math.sin(tm*5+p.x)*.08}}
const ea=(tod-.25)*6.2832,se=Math.sin(ea);sunD.set(Math.cos(ea)*.8,se,-.55).normalize();
wtm-=dt;if(wtm<=0){let k;do k=WX[Math.random()*WX.length|0];while(k==wtgt);wtgt=k;wtm=rnd(70,130);0}
for(const p of['cv','rn','fg','ws'])wea[p]+=(wtgt[p]-wea[p])*Math.min(1,dt*.25);WS=wea.ws;
if(wtgt.n=='Badai'&&Math.random()<dt*.15)lg=1;lg*=Math.pow(.003,dt);
const dK=cp((se+.12)/.37,0,1),nK=1-dK,dsk=Math.exp(-Math.pow(se/.2,2)),grc=wea.cv*.75,U=sky.material.uniforms;
const biomeClimate=window.RAFT_BIOME_TRANSITION_CLIMATE?.sample?.(tm)||null,biomeWeather=biomeClimate?.weather||null,localFog=wea.fg+(biomeWeather?Math.max(0,(biomeWeather.fog||0)-.3)*.000035:0),localWind=wea.ws*(biomeWeather?(.94+(biomeWeather.wind||0)*.12):1);const atm=window.RAFT_ATMOSPHERE_LIGHTING?.evaluate({sunElevation:se,cloudCoverage:wea.cv,rain:wea.rn,fog:localFog,coarse:COARSE})||{shafts:0,horizonHaze:0,mieStrength:1,sunEnergy:1,ambientEnergy:1,warmth:0};
U.hz.value.copy(HZ.n).lerp(HZ.d,dK).lerp(HZ.s,dsk*(1-grc)*.9).lerp(HZ.g,grc*dK).addScalar(lg*.5);
U.zn.value.copy(ZN.n).lerp(ZN.d,dK).lerp(ZN.s,dsk*(1-grc)*.9).lerp(ZN.g,grc*dK).addScalar(lg*.4);
U.t.value=tm;U.cv.value=wea.cv;U.ng.value=nK;U.rn.value=wea.rn;U.fg.value=wea.fg;U.ws.value=wea.ws;U.sh.value=atm.shafts;U.ha.value=atm.horizonHaze;U.mi.value=atm.mieStrength;window.RAFT_TREE_RENDERER?.updateWind(tm,localWind,wea.cv);
NG=nK*(1-.7*wea.cv);
hemi.intensity=(.12+.62*dK*(1-.32*wea.cv)+lg*.9)*atm.ambientEnergy;
hemi.color.copy(U.hz.value).lerp(SUN_GOLD,.09*dK*(1-wea.cv));
hemi.groundColor.setRGB(.19+.06*dK,.25+.05*dK,.34+.08*nK).lerp(SHADOW_COOL,wea.cv*.22);
sun.intensity=1.68*cp(se*3,0,1)*(1-.72*wea.cv)*atm.sunEnergy;
{const on=se>.03&&GFX.shadowsOn();if(sun.castShadow!==on)sun.castShadow=on}
const sunWarm=cp(dsk*.78+(1-dK)*.14+atm.warmth*.055,0,1);sun.color.setRGB(1,.95-.22*sunWarm,.86-.36*sunWarm);
sun.position.set(1.5+sunD.x*40,Math.max(sunD.y,.05)*40,1.5+sunD.z*40);moon.position.set(1.5-sunD.x*40,Math.max(-sunD.y,.2)*40,1.5-sunD.z*40);moon.intensity=.45*nK*(1-.6*wea.cv);
rain.visible=wea.rn>.03&&!under&&!gpuRain;rain.material.opacity=.45*wea.rn;rain.position.copy(C.position);if(gpuRain)window.RAFT_GPU_PARTICLES.updateRain(gpuRain,tm,C,wea.ws,wea.rn,under);
if(rain.visible){for(let i=0;i<NR;i++){let y=rx[i*3+1]-26*dt;if(y<-4){y=14;rx[i*3]=rnd(-14,14);rx[i*3+2]=rnd(-14,14)}rx[i*3+1]=y;const x=rx[i*3],z=rx[i*3+2],o=i*6;rp[o]=x;rp[o+1]=y;rp[o+2]=z;rp[o+3]=x-.15;rp[o+4]=y-.65;rp[o+5]=z}rg.attributes.position.needsUpdate=true}
if(under!==uwS){uwS=under;$('uw').style.display=under?'block':'none'}sky.visible=!under;if(under)S.fog.color.set(0x0a2a5e).multiplyScalar(.15+.85*dK);else S.fog.color.copy(U.hz.value);S.fog.density=under?(gear.kacamata?.03:.09):Math.max(.000055,.30/(GFX.state?.().renderDistance||1000))+Math.min(.00012,Math.max(0,localFog)*.28);R.setClearColor(under?0x0a2a5e:U.hz.value);
const sg=cp((wea.ws-1.3)/.7,0,1);W.material.color.setRGB(1-.3*sg,1-.25*sg,1-.2*sg);
stx('tw',(HB[hbA]?nm(HB[hbA])+'  ·  ':'')+`Hari ${dayN} · ${String(Math.floor(tod*24)).padStart(2,'0')}:${String(Math.floor(tod*24%1*60)).padStart(2,'0')}`);
sky.position.copy(C.position);const skyScale=Math.max(.04,Math.min(1.2,(C.far*.92)/500));if(Math.abs(sky.scale.x-skyScale)>.001)sky.scale.setScalar(skyScale);
// barang
if(!ctl&&!started){}
for(const it of items){if(it.hooked){if(it.m.visible){it.m.position.copy(it.p);it.m.rotation.y+=dt*2}continue}if(it.attachment?.type==='vessel'){const q=vesselLocalToWorldPoint(it.attachment);it.p.set(q.x,q.y,q.z);if(it.m.visible)it.m.position.copy(it.p);continue}if(it.serverDropId){if(it.floating){const p=it.p;if(Number.isFinite(it.vx))p.x+=it.vx*dt;if(Number.isFinite(it.vz))p.z+=it.vz*dt;if(it.netTarget){const a=1-Math.exp(-dt*3.2);p.x+=(it.netTarget.x-p.x)*a;p.z+=(it.netTarget.z-p.z)*a;if(Math.hypot(it.netTarget.x-p.x,it.netTarget.z-p.z)<.15)it.netTarget=null}if(it.m.visible){const water=wh(p.x,p.z,tm);it.m.position.set(p.x,water+.13+Math.sin(tm*2.1+it.ph)*.035,p.z);it.m.rotation.y=it.ph+tm*.22;it.m.rotation.z=(wh(p.x+.55,p.z,tm)-wh(p.x-.55,p.z,tm))*.95;it.m.rotation.x=-(wh(p.x,p.z+.55,tm)-wh(p.x,p.z-.55,tm))*.95}}else if(it.m.visible)it.m.position.copy(it.p);continue}const p=it.p;p.x+=(Number.isFinite(it.vx)?it.vx:-.8)*dt;p.z+=(Number.isFinite(it.vz)?it.vz:0)*dt+Math.sin(tm*.3+it.ph)*.12*dt;
{const itemLocal=vesselWorldToLocalPoint(p);if(cells.has(Math.round(itemLocal.x/TS)+','+Math.round(itemLocal.z/TS))){const dx=itemLocal.x-cen.x,dz=itemLocal.z-cen.z,d=Math.hypot(dx,dz)||1,repelled=vesselLocalToWorldPoint({x:itemLocal.x+dx/d*3*dt,y:itemLocal.y,z:itemLocal.z+dz/d*3*dt});p.x=repelled.x;p.z=repelled.z}}
p.y+=(wh(p.x,p.z,tm)+.06-p.y)*Math.min(1,dt*7);if(it.m.visible){it.m.position.copy(p);it.m.rotation.y+=dt*.12;it.m.rotation.z=(wh(p.x+.5,p.z,tm)-wh(p.x-.5,p.z,tm));it.m.rotation.x=-(wh(p.x,p.z+.5,tm)-wh(p.x,p.z-.5,tm))}}
for(let i=items.length-1;i>=0;i--)if(!items[i].serverDropId&&(Math.hypot(items[i].p.x-cen.x,items[i].p.z-cen.z)>105||items[i].p.x<-180)&&!items[i].hooked){S.remove(items[i].m);items.splice(i,1)}
// Render culling is visual only: server/world items remain authoritative and pickup logic is unchanged.
const itemCullNow=performance.now(),itemCullInterval=ROE?.interval('itemCull')||100;if(itemCullNow-itemCullAt>itemCullInterval){itemCullAt=itemCullNow;const maxView=ROE?.distance('loot')||(COARSE?58:82),maxViewSq=maxView*maxView;for(const it of items){if(it.hooked||it.serverDropPending){it.m.visible=true;continue}const dx=it.p.x-C.position.x,dz=it.p.z-C.position.z;if(dx*dx+dz*dz>maxViewSq){it.m.visible=false;continue}it.m.visible=RLOD?RLOD.pointVisible(it.p.x,Number.isFinite(it.p.y)?it.p.y:0,it.p.z,it.floating?1.45:1.15,itemCullNow):true}}
itT-=dt;if(!window.RAFT_ITEM_TX?.online()&&itT<0&&items.length<LOCAL_ITEM_CAP){spawn();itT=rnd(7.5,12.5)}
// hiu
const sd=Math.hypot(P.p.x-shark.position.x,P.p.z-shark.position.z),chase=window.RAFT_HAZARD_CORE?.canSharkChase?.(inW,groundAtPlayer!=null,sd,DF.ch)??(inW&&groundAtPlayer==null&&sd<DF.ch),serverShark=!!window.RAFT_ITEM_TX?.online();sa+=dt*.4;
if(chase&&sd>5&&sd<DF.ch*.82)lunge=Math.min(1,lunge+dt*1.05);else lunge=Math.max(0,lunge-dt*.9);
const lead=chase?(.22+lunge*.52):0,orbit=chase&&sd>5?2.4*(1-lunge):0;
const tx=chase?P.p.x+P.v.x*lead+Math.cos(sa*1.8)*orbit:cen.x+Math.cos(sa)*16,tz2=chase?P.p.z+P.v.z*lead+Math.sin(sa*1.8)*orbit:cen.z+Math.sin(sa)*16,dx=tx-shark.position.x,dz=tz2-shark.position.z,dl=Math.hypot(dx,dz)||1,spd=(chase?5.1+2.7*lunge:3.2)*DF.ss;
{let da=Math.atan2(dx,dz)-shark.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));if(!serverShark){const motion=window.RAFT_SHARK_MOTION;if(motion){localSharkMotionPos.x=shark.position.x;localSharkMotionPos.z=shark.position.z;localSharkMotionPos.ry=shark.rotation.y;motion.stepTowards(localSharkMotionPos,localSharkVelocity,{x:tx,z:tz2},dt,spd,3.2,chase?3.8:2.4);shark.position.x=localSharkMotionPos.x;shark.position.z=localSharkMotionPos.z;shark.rotation.y=localSharkMotionPos.ry}else{shark.rotation.y+=da*Math.min(1,dt*(chase?5.2:1.6));shark.position.x+=Math.sin(shark.rotation.y)*spd*dt;shark.position.z+=Math.cos(shark.rotation.y)*spd*dt;}}else if(shark.userData.netTarget){const target=shark.userData.netTarget,motion=window.RAFT_SHARK_MOTION;shark.position.x=motion?motion.smoothValue(shark.position.x,target.x,dt,7.5):shark.position.x+(target.x-shark.position.x)*Math.min(1,dt*7.5);shark.position.z=motion?motion.smoothValue(shark.position.z,target.z,dt,7.5):shark.position.z+(target.z-shark.position.z)*Math.min(1,dt*7.5);shark.rotation.y=motion?motion.smoothAngle(shark.rotation.y,target.ry,dt,8):shark.rotation.y+da*Math.min(1,dt*8);if(Math.hypot(target.x-shark.position.x,target.z-shark.position.z)<.05)shark.userData.netTarget=null;}
const nearTarget=chase&&sd<5?1:0;shark.userData.attackBlend=(Number.isFinite(shark.userData.attackBlend)?shark.userData.attackBlend:0)+(nearTarget-(Number.isFinite(shark.userData.attackBlend)?shark.userData.attackBlend:0))*Math.min(1,dt*4.5);const sharkAttackBlend=shark.userData.attackBlend,near=sharkAttackBlend>.52,sy2=wh(shark.position.x,shark.position.z,tm)-.3+sharkAttackBlend*.25;shark.position.y+=(sy2-shark.position.y)*Math.min(1,dt*6);
// Shark AI/path/attack keeps ticking; only its decorative fin/jaw animation is frustum- and distance-scheduled.
const sharkVisualNow=performance.now(),sharkInView=shark.visible&&(!RLOD||RLOD.objectVisible(shark,8,sharkVisualNow)),sharkVisualCadence=ROE?.intervalForDistance('remotePlayer',sd)||0;
if(sharkInView&&(!ROE||ROE.shouldUpdate('shark-visual-lod',sharkVisualNow,sharkVisualCadence))){shark.userData.ph=(shark.userData.ph||0)+dt*(2.2+spd*.5);const ph=shark.userData.ph;SK.a.rotation.y=Math.sin(ph)*.05+Math.sin(tm*9)*.045*sharkAttackBlend;SK.b.rotation.y=Math.sin(ph-.8)*.16;SK.c.rotation.y=Math.sin(ph-1.6)*.3;SK.jaw.rotation.x+=( (.05+.9*sharkAttackBlend)-SK.jaw.rotation.x)*Math.min(1,dt*7);shark.rotation.x=-.22*sharkAttackBlend;shark.rotation.z=Math.sin(ph)*.04}}
sop('fear',cp(1-sd/19,0,.9));bite-=dt;if(!serverShark&&chase&&sd<3.2&&bite<=0){st.hp-=DF.bd*(lunge>.65?1.15:1);bite=1.55;lunge=0;toast('🦈 Hiu menerjang dari samping! Naik ke rakit!')}
// status
if(started){const result=SURVIVAL.advance(st,dt,{active:true,difficultyMultiplier:DF.df,hungerDrain:.12,hydrationDrain:gear.topi?.1:.18,starvationDamage:2,healthRegen:.8,moving:Math.hypot(P.v.x,P.v.z)>.6,sprintRequested:sprintingNow,inWater:inW,sprintDrain:18,regenMoving:9,regenIdle:18});Object.assign(st,result.status);if(result.fainted){sprintingNow=false;P.p.set(cen.x,3,cen.z);P.v.set(0,0,0);toast('Kamu pingsan… terbangun di rakit')}}
sw('bh',st.hp);sw('bf',st.f);sw('bw',st.w);stx('bht',Math.round(st.hp)+'/100');stx('bft',Math.round(st.f)+'/100');stx('bwt',Math.round(st.w)+'/100');
// bangun
if(bm&&gh){if(demolitionMode)gh.visible=false;else{const g=target();if(g){const materialsReady=can(B[bt].c),researchReady=!(B[bt].req||[]).some(k=>!researched[k]);gh.visible=true;gh.position.set(g.pos[0],.19+(g.level||0)*3,g.pos[2]);gh.rotation.y=g.rot;gm.color.set(!materialsReady?0xff3030:!researchReady?0xffa32f:g.ok?0x55ff88:0xffa32f);gm.opacity=materialsReady?.52:.78}else gh.visible=false}}
for(const d of doors){const wx=d.f.x,wz=d.f.z,near=Math.hypot(vesselPlayerLocal.x-wx,vesselPlayerLocal.z-wz)<2.4&&P.p.y<(gb==null?0:gb)+2.4?1:0;if(near||d.o>.001){d.o+=(near-d.o)*Math.min(1,dt*6);d.panel.rotation.y=-d.o*1.7}d.f.open=d.o}
const sorterNow=performance.now();for(let si=0;si<sorters.length;si++){const o=sorters[si],cog=o.userData.cog;if(!cog)continue;if(RLOD&&!RLOD.objectVisible(o,2,sorterNow))continue;const pos=o.getWorldPosition(worldPositionScratch);S.worldToLocal(pos);const distance=Math.hypot(pos.x-C.position.x,pos.y-C.position.y,pos.z-C.position.z),cadence=ROE?.intervalForDistance('vendor',distance)||0;if(!ROE||ROE.shouldUpdate('sorter-visual:'+si,sorterNow,cadence))cog.rotation.z+=dt*1.6}
{let found=null,bd=4.2;if(started&&!menu&&!bm)for(const p of props)if(STN.has(p.t)){const dd=Math.hypot(vesselPlayerLocal.x-p.x,vesselPlayerLocal.z-p.z);if(dd<bd){bd=dd;found=p}}const ns=!!found;nearStationProp=found||null;if(ns){nearStationType=found.t;const labels={1:'E · Buka Kerajinan',9:'E · Buka Penyaring',10:'Gunakan Pemurni Air',11:'Gunakan Panggangan',12:'Buka Meja Riset',13:'Buka Peti',14:'Gunakan Pelebur',15:'Info Jaring',16:'Gunakan Lahan Tanam',19:'Gunakan Panci Masak',20:'Gunakan Juicer',21:'Gunakan Rak Pengering',26:'Operasikan Mesin Kapal',27:'Buka Workshop Upgrade',28:'Isi Penyiram Otomatis',29:'Buka Gudang Panen',30:'Operasikan Roda Kemudi',31:'Naiki / Upgrade Perahu'};$('bSortLabel').textContent=labels[found.t]||'Gunakan Stasiun'}else{nearStationType=0;nearStationProp=null}if(ns!==nearS){nearS=ns;$('bSort').style.display=ns?'block':'none'}}
processStations(dt);autoNetCollect();
if(started&&!menu){autoSaveTick+=dt;if(autoSaveTick>=35){autoSaveTick=0;saveGame(true)}}
hookStep(dt,tm);
for(let i=0;i<NP;i++){if(pl[i]>0){pl[i]-=dt*1.4;pv[i*3+1]-=12*dt;pp[i*3]+=pv[i*3]*dt;pp[i*3+1]+=pv[i*3+1]*dt;pp[i*3+2]+=pv[i*3+2]*dt}else pp[i*3+1]=-100}pg.attributes.position.needsUpdate=true}
const GFX=RAFT.graphics||{gate:()=>true,frame(){},idle(){},shadowsOn:()=>true,attach(){},ui(){},disposeTree(){}},STN=new Set([1,9,10,11,12,13,14,15,16,19,20,21,26,27,28,29,30,31]);
const AMBIENT_AUDIO=window.RAFT_AMBIENT_AUDIO_CORE?.create?.({coarse:COARSE})||null;if(AMBIENT_AUDIO)window.RAFT_AMBIENT_AUDIO=AMBIENT_AUDIO;
const audioForward=V(),audioUp=V(0,1,0);
let nextFootstepAt=0,nextSwimCueAt=0,nextBoatCreakAt=0,lastAudioWaterState=null;
let acousticCanopySample={cover:0,nearby:0,trees:0,zone:'open_land'},acousticCanopySampleAt=-Infinity,acousticCanopyIsland=-2,acousticCanopyX=Infinity,acousticCanopyZ=Infinity;
function updateAmbientAudio(now){if(!AMBIENT_AUDIO)return;try{
 C.getWorldDirection(audioForward);
 let nearest=null,nearestDistance=Infinity;
 const px=P.p.x,pz=P.p.z;
 for(const island of(window.ISX||[])){if(!island?.g)continue;const dx=px-island.g.position.x,dz=pz-island.g.position.z,distance=Math.hypot(dx,dz);if(distance<nearestDistance){nearestDistance=distance;nearest=island}}
 let shorePosition=null,forestPosition=null,onLand=false,biome='ocean',radius=20;
 if(nearest){const dx=px-nearest.g.position.x,dz=pz-nearest.g.position.z,length=Math.max(1,Math.hypot(dx,dz)),ux=dx/length,uz=dz/length;radius=Math.max(8,Number(nearest.R)||20);const activeIslandIndex=window.RAFT_EXPLORATION?.getIsland?.();onLand=activeIslandIndex===nearest.index||nearestDistance<radius*.98;biome=nearest.biome||'ocean';shorePosition={x:nearest.g.position.x+ux*radius*.96,y:Math.max(.2,C.position.y*.15),z:nearest.g.position.z+uz*radius*.96};forestPosition={x:nearest.g.position.x+ux*radius*.28,y:3.2,z:nearest.g.position.z+uz*radius*.28}}
 const inCave=!!window.RAFT_CAVE_RUNTIME?.getActive?.();
 const waterSurface=wh(P.p.x,P.p.z,tm),waterDepth=Math.max(0,waterSurface-P.p.y);
 const inWater=!inCave&&!drivingBoat&&waterDepth>.15,underwater=inWater&&waterDepth>1.05;
 const canopyBiome=['tropical','lush','mangrove','coral','oasis','mysterious'].includes(biome);
 const localCanopyX=nearest?px-nearest.g.position.x:0,localCanopyZ=nearest?pz-nearest.g.position.z:0;
 const canopyIsland=Number.isSafeInteger(nearest?.index)?nearest.index:-1;
 const movedCanopy=Math.hypot(localCanopyX-acousticCanopyX,localCanopyZ-acousticCanopyZ);
 if(onLand&&canopyBiome&&canopyIsland>=0&&(now-acousticCanopySampleAt>=360||canopyIsland!==acousticCanopyIsland||movedCanopy>=2.6)){
  const sampled=window.RAFT_ACOUSTIC_CANOPY?.sample?.(canopyIsland,localCanopyX,localCanopyZ,P.p.y-(nearest?.g?.position.y||0));
  acousticCanopySample=sampled||{cover:0,nearby:0,trees:0,zone:'open_land'};
  acousticCanopySampleAt=now;acousticCanopyIsland=canopyIsland;acousticCanopyX=localCanopyX;acousticCanopyZ=localCanopyZ;
 }else if(!onLand||!canopyBiome||canopyIsland<0){acousticCanopySample={cover:0,nearby:0,trees:0,zone:'open_land'};acousticCanopySampleAt=now;acousticCanopyIsland=canopyIsland;acousticCanopyX=localCanopyX;acousticCanopyZ=localCanopyZ}
 const acousticOcclusion=inCave ? 0.76 : underwater ? 0.84 : 0;
 AMBIENT_AUDIO.update({now,gameTime:tm,position:C.position,forward:audioForward,up:audioUp,biome,rain:wea.rn,wind:wea.ws,night:tod<.2||tod>.78,onLand,inCave,underwater,occlusion:acousticOcclusion,canopyCover:onLand?acousticCanopySample.cover:0,canopyTreeCount:acousticCanopySample.nearby,acousticZone:inCave?'cave':underwater?'underwater':acousticCanopySample.zone,shorePosition,forestPosition,active:started&&!paused&&!menu,paused:paused||menu,hidden:!!document.hidden});
 const active=started&&!paused&&!menu&&!document.hidden;
 const cuePosition={x:P.p.x,y:P.p.y,z:P.p.z};
 const speed=Math.hypot(P.v.x,P.v.z);
 if(active){
  if(lastAudioWaterState===false&&inWater)AMBIENT_AUDIO.playCue('water_entry',{position:cuePosition,now});
  if(inWater&&speed>.7&&now>=nextSwimCueAt){AMBIENT_AUDIO.playCue('swim',{position:cuePosition,now});nextSwimCueAt=now+(gear.sepatu?820:980)}
  else if(!inWater&&P.gr&&!drivingBoat&&speed>.85&&now>=nextFootstepAt){
   const raftLocal=vesselWorldToLocalPoint(P.p),onDeck=!!onRaft(raftLocal.x,raftLocal.z,.42);
   const edgeRatio=nearestDistance/Math.max(1,radius),wetSurface=wea.rn>.42;
   let surface='wood';
   if(inCave)surface='stone';
   else if(onDeck)surface=wetSurface?'wet_wood':'wood';
   else if(onLand){
    if(biome==='mangrove')surface='mud';
    else if(biome==='cold')surface='snow';
    else if(biome==='rocky'||biome==='volcanic')surface=edgeRatio>.72?'gravel':'stone';
    else if(edgeRatio>.78)surface='wet_sand';
    else surface='grass';
   }
   AMBIENT_AUDIO.playCue('footstep_'+surface,{position:cuePosition,now});
   nextFootstepAt=now+(sprintingNow?285:410);
  }
  if(drivingBoat&&speed>1.25&&now>=nextBoatCreakAt){AMBIENT_AUDIO.playCue('boat_creak',{position:cuePosition,now});nextBoatCreakAt=now+1450}
 }
 lastAudioWaterState=inWater;
 }catch(error){reportRaftFrameError('ambient audio',error)}}
const ROE=window.RAFT?.optimizationCore?.create({coarse:COARSE,renderDistance:COARSE?1000:2000})||null;if(ROE)window.RAFT_OPTIMIZATION=ROE;
const RLOD=window.RAFT?.renderLodCore?.create({THREE:T,camera:C,refreshMs:80})||null;if(RLOD)window.RAFT_RENDER_LOD=RLOD;
let renderShadowLodAt=0;function updateRenderShadowLod(now,focus=null){const focusX=Number.isFinite(focus?.x)?focus.x:P.p.x,focusZ=Number.isFinite(focus?.z)?focus.z:P.p.z,renderBudget=RLOD?.budget?.(ROE?.state?.().tier,COARSE),interval=renderBudget?.shadowLodIntervalMs||620;if(!RLOD||now-renderShadowLodAt<interval)return;renderShadowLodAt=now;const cutoff=Math.max(28,Math.min(46,(GFX.state?.().renderDistance||900)*.14)),cutoffSq=cutoff*cutoff,receiveSq=48*48;S.updateMatrixWorld(true);function visitVisible(node){if(!node.visible)return;if(node.isMesh&&(node.castShadow||node.userData.raftShadowLod)&&!node.userData.raftAlwaysRender){const u=node.userData;if(!u.raftShadowLod)u.raftShadowLod={cast:!!node.castShadow,receive:!!node.receiveShadow};if(u.raftShadowLod.cast||u.raftShadowLod.receive){const e=node.matrixWorld.elements,dx=e[12]-(S.position.x||0)-focusX,dz=e[14]-(S.position.z||0)-focusZ,d2=dx*dx+dz*dz;node.castShadow=u.raftShadowLod.cast&&d2<=cutoffSq;node.receiveShadow=u.raftShadowLod.receive&&d2<=receiveSq;}}for(let i=0;i<node.children.length;i++)visitVisible(node.children[i]);}visitVisible(S);}
let shadowCX=NaN,shadowCZ=NaN,shadowSunX=NaN,shadowSunY=NaN,shadowSunZ=NaN;
function updateShadowAnchor(focus=null){
 if(!started||!sun.castShadow||!GFX.core||!GFX.core.snapShadowCenter)return;
 const half=48,map=sun.shadow.mapSize.x||512;
 // Geser pusat dalam kelipatan empat texel: stabil, tetapi tidak memaksa shadow map dirender setiap frame saat berjalan.
 const focusX=Number.isFinite(focus?.x)?focus.x:P.p.x,focusZ=Number.isFinite(focus?.z)?focus.z:P.p.z;
 const a=GFX.core.snapShadowCenter(focusX,focusZ,map/4,half);
 const moved=!Number.isFinite(shadowCX)||Math.abs(a.x-shadowCX)>1e-6||Math.abs(a.z-shadowCZ)>1e-6;
 const sunMoved=!Number.isFinite(shadowSunX)||Math.abs(sunD.x-shadowSunX)>.002||Math.abs(sunD.y-shadowSunY)>.002||Math.abs(sunD.z-shadowSunZ)>.002;
 if(moved||sunMoved){shadowCX=a.x;shadowCZ=a.z;shadowSunX=sunD.x;shadowSunY=sunD.y;shadowSunZ=sunD.z;R.shadowMap.needsUpdate=true;}
 // World-time mengubah arah matahari setiap tick; pertahankan posisi relatif terhadap target yang mengikuti pemain.
 sun.target.position.set(a.x,0,a.z);sun.position.set(a.x+sunD.x*40,Math.max(sunD.y,.05)*40,a.z+sunD.z*40);sun.target.updateMatrixWorld(true);sun.updateMatrixWorld(true);
}
function renderRaftScene(){const gpuMs=GPU_TIMER?.poll?.();if(Number.isFinite(gpuMs))RENDER_DIAG?.recordGpu(gpuMs);const renderStarted=RENDER_DIAG?performance.now():0,queryStarted=GPU_TIMER?.begin?.()===true;try{R.render(S,C);if(!raftFrameError)clearRaftFrameError()}catch(e){reportRaftFrameError('WebGL render',e)}finally{if(queryStarted)GPU_TIMER?.end?.();if(RENDER_DIAG)RENDER_DIAG.recordRender(R.info,performance.now()-renderStarted)}}
function loop(now){
 requestAnimationFrame(loop);
 if(!GFX.gate(now)){RENDER_DIAG?.recordSkippedFrame();return}
 const cpuStarted=RENDER_DIAG?performance.now():0;RENDER_DIAG?.beginFrame(now,cpuStarted);
 const dt=Math.min((now-last)/1000,.05);last=now;
 try{ROE?.sample(now,dt*1000,GFX.state?.())}catch(e){reportRaftFrameError('optimization engine',e)}
 const showcaseRunning=window.RAFT_ISLAND_SHOWCASE?.isActive?.()===true;
 if(showcaseRunning){
  try{window.RAFT_ISLAND_SHOWCASE.update(now)}catch(e){reportRaftFrameError('admin island showcase',e)}
  let stageAt=RENDER_DIAG?performance.now():0;
  try{RLOD?.update(now);updateRenderShadowLod(now,C.position);updateShadowAnchor(C.position);window.RAFT_TREE_LOD_UPDATE?.(now)}catch(e){reportRaftFrameError('showcase LOD',e)}
  if(RENDER_DIAG)RENDER_DIAG.recordStage('treeLodAnimation',performance.now()-stageAt);
  stageAt=RENDER_DIAG?performance.now():0;
  try{renderRaftScene();GFX.frame(now)}catch(e){reportRaftFrameError('showcase render',e)}
  if(RENDER_DIAG)RENDER_DIAG.recordStage('graphics',performance.now()-stageAt);
 }else{
  try{AMBIENT_EVENTS?.update(C,dt,{night:dayN<.22,weather:wea.rn>.2?'rain':'clear',enabled:!GFX.state?.()?.reducedMotion})}catch(e){reportRaftFrameError('ambient events',e)}
  try{updateAmbientAudio(now)}catch(e){reportRaftFrameError('ambient audio',e)}
  const shouldStep=(started&&!paused)||(!started&&warm++<20);
  if(shouldStep){
   let stageAt=RENDER_DIAG?performance.now():0;try{step(dt)}catch(e){reportRaftFrameError('simulation',e)}if(RENDER_DIAG)RENDER_DIAG.recordStage('simulation',performance.now()-stageAt);
   stageAt=RENDER_DIAG?performance.now():0;try{RLOD?.update(now);window.RAFT_TREE_LOD_UPDATE?.(now)}catch(e){reportRaftFrameError('tree LOD',e)}if(RENDER_DIAG)RENDER_DIAG.recordStage('treeLodAnimation',performance.now()-stageAt);
   stageAt=RENDER_DIAG?performance.now():0;try{if(typeof window.RAFT_TREE_SHAKE_UPDATE==='function')window.RAFT_TREE_SHAKE_UPDATE(dt)}catch(e){reportRaftFrameError('tree shake',e)}if(RENDER_DIAG)RENDER_DIAG.recordStage('treeShake',performance.now()-stageAt);
   stageAt=RENDER_DIAG?performance.now():0;try{updateRenderShadowLod(now);if(started)updateShadowAnchor()}catch(e){reportRaftFrameError('shadow update',e)}if(RENDER_DIAG)RENDER_DIAG.recordStage('shadow',performance.now()-stageAt);
   renderRaftScene();stageAt=RENDER_DIAG?performance.now():0;try{GFX.frame(now)}catch(e){reportRaftFrameError('graphics',e)}if(RENDER_DIAG)RENDER_DIAG.recordStage('graphics',performance.now()-stageAt);
  }else{renderRaftScene();GFX.idle()}
 }
 RENDER_DIAG?.endFrame(performance.now(),{tier:ROE?.state?.().tier||'balanced',coarse:COARSE,renderDistance:GFX.state?.().renderDistance||null,worldRender:window.RAFT_WORLD_RENDER_STATS||null});
}
window.RAFT_PERFORMANCE_DIAGNOSTICS=Object.freeze({snapshot:()=>RENDER_DIAG?.snapshot({tier:ROE?.state?.().tier||'balanced',coarse:COARSE,pixelRatio:R.getPixelRatio(),renderDistance:GFX.state?.().renderDistance||null,gpuFamily:GFX.gpu?.().budget?.gpuFamily||'unknown',gpuBudget:GFX.gpu?.().budget||null,worldRender:window.RAFT_WORLD_RENDER_STATS||null})||null,startBenchmark:(durationMs=15000,label='manual')=>RENDER_DIAG?.startBenchmark(performance.now(),durationMs,label)||null,stopBenchmark:()=>RENDER_DIAG?.stopBenchmark(performance.now(),{tier:ROE?.state?.().tier||'balanced',coarse:COARSE,pixelRatio:R.getPixelRatio(),gpuFamily:GFX.gpu?.().budget?.gpuFamily||'unknown',gpuBudget:GFX.gpu?.().budget||null})||null,reset:()=>RENDER_DIAG?.reset(),gpuTimerAvailable:!!GPU_TIMER?.available,gpuTimerBackend:GPU_TIMER?.backend||null});
// ===== MENU UTAMA =====
const DIFFS=[
{n:'Mudah',d:'Lapar dan haus menurun lebih lambat, gigitan hiu lemah, dan barang hanyut lebih banyak. Cocok untuk belajar membangun rakit.',df:.6,bd:8,ss:.85,lt:1.3,ch:15,k:0},
{n:'Normal',d:'Pengalaman seimbang. Cari kayu dan plastik yang hanyut, perluas rakitmu, lalu waspadai hiu yang mengitari.',df:1,bd:14,ss:1,lt:1,ch:20,k:1},
{n:'Sulit',d:'Kebutuhan makan dan minum menurun lebih cepat. Hiu lebih agresif dan menggigit lebih keras. Barang hanyut lebih sedikit.',df:1.4,bd:20,ss:1.15,lt:.9,ch:24,k:2},
{n:'Bertahan Hidup',d:'Setiap kelapa sangat berharga. Persediaan cepat habis, hiu cepat dan mematikan. Satu kesalahan bisa fatal.',df:1.9,bd:28,ss:1.3,lt:.75,ch:28,k:3},
{n:'Raja Hiu',d:'Hiu raksasa memburumu tanpa ampun. Tidak ada tempat aman di air. Hanya untuk yang benar-benar berani.',df:2.2,bd:40,ss:1.6,lt:.6,ch:34,k:4}];
const MENUS={main:{t:['RAKIT',''],lab:'MENU',items:[
['Game Baru','Mulai petualangan baru di tengah samudra. Pilih tingkat kesulitan, kumpulkan barang hanyut dengan kail, lalu bangun rakitmu menjadi rumah apung.',2],
['Cara Bermain','WASD / stik kiri: jalan. Mouse / geser kanan: lihat. Shift (PC): lari (pakai stamina). Klik / tombol kail: lempar kail. B: mode bangun, X: aktif/nonaktif mode bongkar. Arahkan titik tengah ke bangunan lalu tekan aksi untuk membongkar; fondasi rakit tetap aman. F: serang, G: ganti senjata, H: tebang pohon saat Kapak dipegang. HP punya tombol ⚔️ dan 🪓 terpisah. C: kerajinan. I: tas. Q: makan/minum. E: gunakan stasiun.',2],
['Lanjutkan','Muat simpanan terakhir dari perangkat ini. Simpanan otomatis diperbarui selama bermain.',2]],
ph:['MENU',' UTAMA'],foot:'Pilih menu untuk memulai.'},
diff:{t:['GAME BARU',''],lab:'MENU',items:DIFFS.map(x=>[x.n,x.d,x.k]),ph:['TINGKAT',' KESULITAN'],foot:'Pilih tingkat kesulitan permainanmu.'}};
let mscr='main',msel=0;
const svgU=s=>'url("data:image/svg+xml,'+encodeURIComponent(s)+'")';
function mrnd(seed){let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647}
function drawBg(){const c=$('mbg'),g=c.getContext('2d'),W=c.width,H=c.height,r=mrnd(7);g.fillStyle='#0d0d11';g.fillRect(0,0,W,H);
let gr=g.createRadialGradient(W*.55,H*.45,50,W*.5,H*.5,W*.7);gr.addColorStop(0,'#24242b');gr.addColorStop(1,'#07070a');g.fillStyle=gr;g.fillRect(0,0,W,H);
const im=g.getImageData(0,0,W,H),d=im.data;for(let i=0;i<d.length;i+=4){const n=(r()-.5)*22;d[i]+=n;d[i+1]+=n;d[i+2]+=n}g.putImageData(im,0,0);
for(let i=0;i<9;i++){const x=r()*W*.45,y=H*.1+r()*H*.5,rd=60+r()*160;gr=g.createRadialGradient(x,y,2,x,y,rd);gr.addColorStop(0,'rgba(0,0,0,.55)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-rd,y-rd,rd*2,rd*2)}
g.lineWidth=1;for(let i=0;i<70;i++){g.strokeStyle='rgba(255,255,255,'+(.02+r()*.06)+')';g.beginPath();const x=r()*W,y=r()*H;g.moveTo(x,y);g.lineTo(x+(r()-.5)*260,y+(r()-.5)*260);g.stroke()}
for(let i=0;i<260;i++){g.fillStyle='rgba(255,255,255,'+r()*.1+')';g.fillRect(r()*W,r()*H,1+r()*2,1+r()*2)}
gr=g.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,W*.65);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.75)');g.fillStyle=gr;g.fillRect(0,0,W,H)}
function drawPrev(k){const c=$('mpc'),g=c.getContext('2d'),W=c.width,H=c.height,r=mrnd(11+k);g.globalCompositeOperation='source-over';g.clearRect(0,0,W,H);
const hz=H*.5,tint=[[.35,.55,.55],[.28,.45,.5],[.3,.38,.42],[.34,.25,.28],[.38,.14,.16]][k]||[.3,.45,.5];
let gr=g.createLinearGradient(0,0,0,hz);gr.addColorStop(0,`rgb(${tint[0]*120|0},${tint[1]*150|0},${tint[2]*160|0})`);gr.addColorStop(1,`rgb(${tint[0]*330|0},${tint[1]*330|0},${tint[2]*330|0})`);g.fillStyle=gr;g.fillRect(0,0,W,hz);
gr=g.createLinearGradient(0,hz,0,H);gr.addColorStop(0,`rgb(${tint[0]*160|0},${tint[1]*200|0},${tint[2]*210|0})`);gr.addColorStop(1,`rgb(${tint[0]*30|0},${tint[1]*50|0},${tint[2]*60|0})`);g.fillStyle=gr;g.fillRect(0,hz,W,H-hz);
g.strokeStyle='rgba(255,255,255,.12)';g.lineWidth=2;for(let i=0;i<40;i++){const y=hz+8+r()*(H-hz),x=r()*W;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+14,y-5,x+30,y);g.stroke()}
const fin=(x,y,s)=>{g.fillStyle='#1b2630';g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+s*.15,y-s*.5,x+s*.5,y-s);g.quadraticCurveTo(x+s*.45,y-s*.4,x+s*.75,y);g.closePath();g.fill();g.strokeStyle='rgba(255,255,255,.25)';g.lineWidth=2;g.beginPath();g.moveTo(x-s*.2,y+3);g.lineTo(x+s*.95,y+3);g.stroke()};
const nf=[0,1,1,2,3][k]||1;for(let i=0;i<nf;i++)fin(60+i*105,hz+95+i*26,34+k*10+i*6);
g.save();g.translate(W/2+20,H*.7);g.transform(1,0,-.5,.38,0,0);for(let i=0;i<5;i++){g.fillStyle=['#8f693b','#7a5630','#9a7444','#6e4f2d','#85602f'][i];g.fillRect(-90+i*36,-60,34,120);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(-90+i*36+32,-60,2,120)}g.restore();
g.fillStyle='#5e4224';g.fillRect(W/2+110,H*.7-96,8,70);g.fillStyle='#d9d3b8';g.beginPath();g.moveTo(W/2+118,H*.7-96);g.lineTo(W/2+180,H*.7-66);g.lineTo(W/2+118,H*.7-40);g.closePath();g.fill();
const im=g.getImageData(0,0,W,H),d=im.data;for(let i=0;i<d.length;i+=4){const n=(r()-.5)*30;d[i]+=n;d[i+1]+=n;d[i+2]+=n}g.putImageData(im,0,0);
gr=g.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,H*.7);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.7)');g.fillStyle=gr;g.fillRect(0,0,W,H);
g.globalCompositeOperation='destination-out';for(let i=0;i<700;i++){const e=r()*4,x=e<1?r()*W:e<2?r()*W:e<3?0:W,y=e<1?0:e<2?H:r()*H,s=2+r()*9;g.globalAlpha=.4+r()*.6;g.fillRect(x-s/2+(r()-.5)*8*(e>=2),y-s/2+(r()-.5)*8*(e<2),s,s)}g.globalAlpha=1;g.globalCompositeOperation='source-over'}
function mr(){const M=MENUS[mscr];if(mscr==='main'&&M.items[2])M.items[2][0]=hasSave()?'Lanjutkan':'Lanjutkan (kosong)';$('mlab').textContent=M.lab;$('mti').textContent=M.t[0];
$('mli').innerHTML=M.items.map((it,i)=>'<div class="mi'+(i==msel?' on':'')+'" data-i="'+i+'">'+it[0]+'</div>').join('');
$('mpt').innerHTML='<i>'+M.ph[0]+'</i>'+M.ph[1];$('mpd').textContent=M.items[msel][1];$('mft').textContent=M.foot;drawPrev(M.items[msel][2]);
document.querySelectorAll('.mi').forEach(e=>{e.onclick=()=>{const i=+e.dataset.i;if(i==msel)mconf();else{msel=i;mr()}};e.onpointerenter=ev=>{if(ev.pointerType=='mouse'&&msel!=+e.dataset.i){msel=+e.dataset.i;mr()}}})}
function mconf(){if(mscr=='main'){if(msel==0){mscr='diff';msel=1;mr()}else if(msel==2)continueGame()}else{Object.assign(st,{hp:100,f:100,w:100,s:100});DF=DIFFS[msel];startGame();autoSaveTick=0}}
function mback(){if(mscr=='diff'){mscr='main';msel=0;mr()}}
function fitMenu(){const k=Math.min(innerWidth/736,innerHeight/414),s=$('ms').style;s.transform='scale('+k+')';s.left=(innerWidth-736*k)/2+'px';s.top=(innerHeight-414*k)/2+'px'}
function mainMenu(){if(window.RAFT_REQUIRE_ONLINE&&!window.MP&&!new URLSearchParams(location.search).has('mp')){const gate=document.createElement('div');gate.id='raftOnlineRequired';gate.style.cssText='position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;background:#071b26;color:#fff;padding:24px;text-align:center;font:600 15px/1.6 system-ui,sans-serif';gate.innerHTML='<div style="max-width:360px"><div style="font-size:48px">🛶</div><h2 style="margin:8px 0">Mode Offline Dinonaktifkan</h2><p>Raft sekarang dimainkan melalui server multiplayer. Buka game dari alamat server Raft, bukan file HTML atau hosting statis.</p><p style="font-size:12px;opacity:.72">Sambungan server diperlukan untuk masuk, menyimpan progres, dan berinteraksi dengan dunia.</p></div>';document.body.appendChild(gate);return}const f="<filter id='r' x='-10%' y='-30%' width='120%' height='160%'><feTurbulence baseFrequency='.07 .4' numOctaves='2' seed='5'/><feDisplacementMap in='SourceGraphic' scale='6'/></filter>",
st=document.documentElement.style;st.setProperty('--b1',svgU("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 14'>"+f+"<path filter='url(#r)' d='M2 10 C6 4 14 2 22 3 L19 7 C13 7 8 9 5 12 Z' fill='#d3182f'/></svg>"));
st.setProperty('--b2',svgU("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 150 26' preserveAspectRatio='none'>"+f+"<path filter='url(#r)' d='M3 9 C40 3 100 4 147 8 L143 14 C100 13 50 16 8 22 L3 18 Z' fill='#d3182f'/></svg>"));
drawBg();fitMenu();addEventListener('resize',fitMenu);mr();
$('mcf').onclick=mconf;$('mbk').onclick=mback;
addEventListener('keydown',e=>{if(started)return;const n=MENUS[mscr].items.length;if(e.code=='ArrowDown'||e.code=='KeyS'){msel=(msel+1)%n;mr()}else if(e.code=='ArrowUp'||e.code=='KeyW'){msel=(msel+n-1)%n;mr()}else if(e.code=='Enter'||e.code=='Space'){mconf()}else if(e.code=='Escape'||e.code=='Backspace'){mback()}})}

// ===== IKON GAYA GRUNGE (mengikuti gambar referensi) =====
const UG={
box:g=>{g.lineWidth=6;g.lineJoin='miter';g.strokeRect(13,17,38,32);g.fillRect(13,17,38,9);g.beginPath();g.moveTo(32,26);g.lineTo(32,49);g.stroke()},
hand:g=>{g.beginPath();g.arc(32,40,14,0,7);g.fill();for(let i=0;i<4;i++)g.fillRect(19+i*7.6,14+(i%3==1?-3:0),5.6,26);g.save();g.translate(14,40);g.rotate(-.7);g.fillRect(-3,-12,6,18);g.restore()},
chev:g=>{g.lineWidth=10;g.lineJoin='miter';g.beginPath();g.moveTo(41,11);g.lineTo(21,32);g.lineTo(41,53);g.stroke()},
chevR:g=>{g.lineWidth=10;g.lineJoin='miter';g.beginPath();g.moveTo(23,11);g.lineTo(43,32);g.lineTo(23,53);g.stroke()},
up:g=>{g.lineWidth=10;g.lineJoin='miter';g.beginPath();g.moveTo(11,41);g.lineTo(32,21);g.lineTo(53,41);g.stroke()},
pause:g=>{g.fillRect(17,13,12,38);g.fillRect(35,13,12,38)},
play:g=>{g.beginPath();g.moveTo(19,10);g.lineTo(19,54);g.lineTo(54,32);g.closePath();g.fill()},
x:g=>{g.lineWidth=10;g.beginPath();g.moveTo(15,15);g.lineTo(49,49);g.moveTo(49,15);g.lineTo(15,49);g.stroke()},
list:g=>{for(let i=0;i<3;i++){g.fillRect(11,13+i*14,9,9);g.fillRect(24,13+i*14,29,9)}},
rot:g=>{g.lineWidth=8;g.beginPath();g.arc(30,34,17,Math.PI*.1,Math.PI*1.7);g.stroke();const a=Math.PI*1.7,ex=30+17*Math.cos(a),ey=34+17*Math.sin(a),tx=-Math.sin(a),ty=Math.cos(a),nx=Math.cos(a),ny=Math.sin(a);g.beginPath();g.moveTo(ex+tx*13,ey+ty*13);g.lineTo(ex+nx*10,ey+ny*10);g.lineTo(ex-nx*10,ey-ny*10);g.closePath();g.fill()},
gear:g=>{for(let i=0;i<8;i++){g.save();g.translate(32,32);g.rotate(i*Math.PI/4);g.fillRect(-5,-27,10,12);g.restore()}g.beginPath();g.arc(32,32,19,0,7);g.fill();g.globalCompositeOperation='destination-out';g.beginPath();g.arc(32,32,8,0,7);g.fill();g.globalCompositeOperation='source-over'},
hammer:g=>{g.save();g.translate(33,32);g.rotate(-Math.PI/4);g.fillRect(-5,-6,10,40);g.fillRect(-17,-22,34,15);g.restore()},
pack:g=>{g.beginPath();g.moveTo(17,24);g.quadraticCurveTo(17,12,32,12);g.quadraticCurveTo(47,12,47,24);g.lineTo(49,53);g.lineTo(15,53);g.closePath();g.fill();g.fillRect(10,30,6,17);g.fillRect(48,30,6,17);g.lineWidth=4;g.beginPath();g.arc(32,11,5.5,Math.PI,0);g.stroke();
g.globalCompositeOperation='destination-out';g.lineWidth=2.4;g.strokeRect(22,36,20,12);g.beginPath();g.moveTo(19,27);g.lineTo(45,27);g.stroke();g.globalCompositeOperation='source-over'},
hook:g=>{g.lineWidth=6;g.lineCap='round';g.beginPath();g.moveTo(34,14);g.lineTo(34,40);g.arc(25,40,9,0,Math.PI*.92);g.stroke();g.beginPath();g.moveTo(8,36);g.lineTo(17,36);g.lineTo(15,46);g.closePath();g.fill();g.lineWidth=4;g.beginPath();g.arc(34,10,4.5,0,7);g.stroke()},
heart:g=>{g.beginPath();g.moveTo(32,56);g.bezierCurveTo(2,34,10,8,32,22);g.bezierCurveTo(54,8,62,34,32,56);g.fill()},
drop:g=>{g.beginPath();g.moveTo(32,6);g.bezierCurveTo(44,24,50,32,50,40);g.arc(32,40,18,0,Math.PI);g.bezierCurveTo(14,32,20,24,32,6);g.fill()},
food:g=>{for(const x of[13,19,25])g.fillRect(x,8,3.5,17);g.fillRect(13,22,15.5,6);g.fillRect(18,28,5.5,28);g.beginPath();g.moveTo(40,8);g.quadraticCurveTo(54,20,47,38);g.lineTo(41,38);g.closePath();g.fill();g.fillRect(41,36,6,20)},
bolt:g=>{g.beginPath();g.moveTo(36,5);g.lineTo(17,35);g.lineTo(29,35);g.lineTo(24,59);g.lineTo(48,25);g.lineTo(35,25);g.closePath();g.fill()},
sword:g=>{g.save();g.lineCap='round';g.lineWidth=6;g.beginPath();g.moveTo(15,49);g.lineTo(47,15);g.stroke();g.lineWidth=4;g.beginPath();g.moveTo(12,34);g.lineTo(30,51);g.stroke();g.beginPath();g.arc(11,51,4,0,Math.PI*2);g.fill();g.restore()},
axe:g=>{g.save();g.lineCap='round';g.lineWidth=6;g.beginPath();g.moveTo(22,52);g.lineTo(40,14);g.stroke();g.beginPath();g.moveTo(39,13);g.quadraticCurveTo(57,10,53,28);g.lineTo(42,34);g.lineTo(35,25);g.closePath();g.fill();g.restore()},
swap:g=>{g.save();g.lineCap='round';g.lineJoin='round';g.lineWidth=5;g.beginPath();g.moveTo(12,22);g.lineTo(48,22);g.lineTo(39,13);g.moveTo(48,22);g.lineTo(39,31);g.moveTo(52,43);g.lineTo(16,43);g.lineTo(25,34);g.moveTo(16,43);g.lineTo(25,52);g.stroke();g.restore()},
chat:g=>{g.save();g.lineWidth=5;g.lineJoin='round';g.beginPath();g.moveTo(12,15);g.quadraticCurveTo(12,10,18,10);g.lineTo(46,10);g.quadraticCurveTo(53,10,53,17);g.lineTo(53,39);g.quadraticCurveTo(53,45,46,45);g.lineTo(30,45);g.lineTo(18,55);g.lineTo(20,45);g.lineTo(18,45);g.quadraticCurveTo(12,45,12,39);g.closePath();g.stroke();g.beginPath();g.moveTo(21,25);g.lineTo(44,25);g.moveTo(21,34);g.lineTo(39,34);g.stroke();g.restore()},
lock:g=>{g.fillRect(16,28,32,26);g.lineWidth=6;g.beginPath();g.arc(32,28,10,Math.PI,0);g.stroke()}};
function roughSq(g,S,col,seed){const r=mrnd(seed),n=12,m=S*.06,P=[],C=[[m,m],[S-m,m],[S-m,S-m],[m,S-m]],j=S*.035;
for(let e=0;e<4;e++){const a=C[e],b=C[(e+1)%4];for(let i=0;i<n;i++){const t=i/n;P.push([a[0]+(b[0]-a[0])*t+(r()-.5)*j,a[1]+(b[1]-a[1])*t+(r()-.5)*j])}}
g.fillStyle=col;g.beginPath();g.moveTo(P[0][0],P[0][1]);for(const p of P)g.lineTo(p[0],p[1]);g.closePath();g.fill();
g.globalCompositeOperation='destination-out';for(let i=0;i<70;i++){const e=r()<.6,x=e?(r()<.5?m:S-m)+(r()-.5)*S*.07:r()*S,y=e?r()*S:(r()<.5?m:S-m)+(r()-.5)*S*.07,s=1+r()*S*.025;g.globalAlpha=.35+r()*.65;g.fillRect(x,y,s,s*(.5+r()))}g.globalAlpha=1;g.globalCompositeOperation='source-over'}
const UIC={};
function uiIc(n,m){m=m||'sq';const k=n+m;if(UIC[k])return UIC[k];const S=128,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');if(m=='sq'){g.fillStyle='#0a0a0c';g.beginPath();g.arc(S/2,S/2,S/2-3,0,7);g.fill();g.lineWidth=3;g.strokeStyle='rgba(255,255,255,.3)';g.stroke()}
const gc=document.createElement('canvas');gc.width=gc.height=S;const q=gc.getContext('2d');q.scale(S/64,S/64);q.fillStyle=q.strokeStyle='#f4f1ea';q.lineJoin='round';UG[n](q);
if(m=='sq')g.drawImage(gc,S*.2,S*.2,S*.6,S*.6);else g.drawImage(gc,0,0);return UIC[k]=c.toDataURL()}
let tpOpen=false,tpTm=0;
function tpUp(){$('bCraft').style.display=tpOpen?'block':'none';$('bSettings').style.display='block';$('bBuild').style.display='block';$('bBuild').classList.toggle('on',bm)}
function tpSet(v){tpOpen=v;$('tpT').style.backgroundImage='url('+uiIc(v?'chevR':'chev')+')';clearTimeout(tpTm);if(v)tpTm=setTimeout(()=>tpSet(false),5000);tpUp()}
let psel=0,psConf=false;
function renderPs(){const it=['Lanjutkan','Simpan Game','Muat Simpanan','Menu Utama'];$('psl').innerHTML=it.map((t,i)=>'<div class="mi'+(i==psel?' on':'')+'" data-i="'+i+'">'+t+'</div>').join('');document.querySelectorAll('#psl .mi').forEach(e=>{e.onclick=()=>{psel=+e.dataset.i;pauseAction(psel)}})}
function openPause(){if(!started||paused)return;if(menu)closeMenu();saveGame(true);tpSet(false);paused=true;menu=true;psel=0;psConf=false;renderPs();$('ps').style.display='flex';document.exitPointerLock&&document.exitPointerLock()}
function resumeGame(){paused=false;menu=false;$('ps').style.display='none';$('station').style.display='none';$('sp').style.display='none';if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock()}
function initIcons(){const bi=(id,n,label)=>{const e=$(id);if(!e)return;e.classList.add('ib');e.style.backgroundImage='url('+uiIc(n)+')';e.textContent='';if(label){e.title=label;e.setAttribute('aria-label',label)}};
bi('bSettings','gear','Pengaturan grafis');bi('bBuild','hammer','Mode bangun');bi('bRot','rot','Putar bangunan');bi('bCraft','list','Kerajinan');bi('bJ','up','Lompat');
bi('ma','sword','Serang');bi('bChop','axe','Tebang pohon');bi('mg2','swap','Ganti senjata');bi('mc','chat','Buka chat');actIc();tpSet(false);
document.querySelectorAll('.bar em').forEach((e,i)=>{const n=['heart','drop','food'][i];e.innerHTML='<img src="'+uiIc(n,'w')+'" alt="" style="width:13px;height:13px;display:block">'});
$('ivx').innerHTML='<img src="'+uiIc('x')+'" alt="" style="width:38px;height:38px;display:block">';$('spx').innerHTML='<img src="'+uiIc('x')+'" alt="" style="width:32px;height:32px;display:block">';
$('sgi').src=uiIc('gear','w');$('sbi').src=uiIc('gear','w');document.documentElement.style.setProperty('--lock','url('+uiIc('lock','w')+')');
$('tpT').onclick=()=>tpSet(!tpOpen);$('bCraft').onclick=()=>{if(!started||paused)return;tpSet(false);openMenu(2)};$('bBuild').onclick=()=>{tb();tpSet(false)}}

initIcons();mainMenu();chk();ui();
// The auth bootstrap releases the render/prewarm phase only after every game module
// (including death-core and f10.2-world) has loaded. This keeps the loading screen up
// and prevents shader warmup from racing later world modules.
window.RAFT_START_SHADER_PRELOAD=()=>{
 const shaderPreloader=window.RAFT_SHADER_PRELOADER;
 if(shaderPreloader)return shaderPreloader.prepare({renderer:R,scene:S,camera:C,prewarmAssets:onProgress=>window.RAFT_VISUAL_ASSETS?.prewarm?.(S,R,onProgress),onReady:()=>requestAnimationFrame(loop)});
 requestAnimationFrame(loop);return Promise.resolve(true);
};
if(window.RAFT_BOOT_MODULES_READY)window.RAFT_START_SHADER_PRELOAD();

/* ===== Script inline berikutnya ===== */

(()=>{
const NX={penerima:'📡 Penerima Radio',antena:'📶 Antena Pemandu',mesin:'⚙️ Mesin Motor',kemudi:'🎡 Roda Kemudi'};
Object.assign(NM,NX);
for(const k in NX){const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');g.font='128px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(NX[k].split(' ')[0],96,104);IC[k]=c.toDataURL()}
RC.push(
{id:'penerima',n:'Penerima Radio',cat:'Teknologi',d:'Menangkap siaran radio dari pulau-pulau di kejauhan. Dibutuhkan untuk melanjutkan perjalanan cerita.',c:{papanSirkuit:2,baterai:1,ingottembaga:2,kaca:1},tb:1,once:1},
{id:'antena',n:'Antena Pemandu',cat:'Teknologi',d:'Memperkuat sinyal agar rakit bisa menuju pulau yang lebih jauh.',c:{ingotbesi:3,ingottembaga:2,baut:2,tali:2},tb:1,once:1},
{id:'mesin',n:'Mesin Motor',cat:'Teknologi',d:'Mesin yang menambah kecepatan berlayar secara besar.',c:{ingotbesi:6,baut:4,engsel:2,baterai:2,papanSirkuit:1},tb:1,once:1},
{id:'kemudi',n:'Roda Kemudi',cat:'Perlengkapan',d:'Menjaga haluan rakit tetap lurus dan menambah laju pelayaran.',c:{kayu:10,ingotbesi:2,tali:3,baut:1},tb:1,once:1});
// nama, jarak, x, perlengkapan wajib, catatan, isi peti, radius
const IWC=window.RAFT_ISLAND_WORLD;
let biomeTransitionClimate=null,biomeTransitionClimateAt=0;
function sampleLocalBiomeTransitionClimate(now){
 if((IWC?.BIOME_BLEND_VERSION||1)<2||!IWC?.biomeFieldSample||now-biomeTransitionClimateAt<.8)return biomeTransitionClimate;
 biomeTransitionClimateAt=now;biomeTransitionClimate=null;
 const px=P?.p?.x,pz=P?.p?.z;if(!Number.isFinite(px)||!Number.isFinite(pz))return null;
 let best=null,bestDistance=Infinity;
 for(const island of(window.ISX||[])){if(!island?.g?.visible||!Number.isSafeInteger(island.index))continue;const dx=px-island.g.position.x,dz=pz-island.g.position.z,distance=Math.hypot(dx,dz);if(distance>island.R*.98||distance>=bestDistance)continue;bestDistance=distance;best={index:island.index,x:dx,z:dz}}
 if(best)biomeTransitionClimate=IWC.biomeFieldSample(best.index,best.x,best.z);
 return biomeTransitionClimate;
}
// The render loop is outside this IIFE; publish a narrow sampler instead of relying on a private binding.
window.RAFT_BIOME_TRANSITION_CLIMATE=Object.freeze({sample:sampleLocalBiomeTransitionClimate});
if(!IWC)throw new Error('Generator pulau F8 tidak dimuat');
const ST=[
['Menara Radio',150,-14,'','Menara baja berkarat berdiri di pulau kecil ini. Di dasarnya ada catatan: siaran radio samar datang dari jauh, berulang setiap malam. Bangun Penerima Radio di rakitmu untuk menangkapnya.',{bijihbesi:6,bijihtembaga:6,pasir:4,tanahliat:4,batu:4},38],
['Vasagatan',420,14,'penerima','Kapal Vasagatan terdampar setengah tenggelam. Jurnal sang kapten menyebut siaran yang berulang dan satu kata: Balboa.',{bijihbesi:8,ingotbesi:2,baut:2,kaca:2,kulit:2},42],
['Balboa',760,-14,'penerima','Pulau hijau dengan gubuk dan dermaga kecil. Penghuninya sudah lama pergi, tetapi lahan tanamnya masih subur. Peta menunjuk ke Caravan Island.',{tanahliat:6,rumputlaut:4,bunga:3,kelapa:4,bijihtembaga:6},44],
['Caravan Island',1160,14,'antena','Karavan tua berjajar di pasir. Sebuah radio memutar rekaman: kapal besar bernama Tangaroa membawa jawabannya. Pasang Antena Pemandu untuk menyusulnya.',{ingotbesi:3,ingottembaga:3,baterai:1,papanSirkuit:1,vinegoo:2},44],
['Tangaroa',1640,-14,'antena','Tangaroa adalah kapal raksasa yang kandas. Di anjungannya, peta navigasi menandai Varuna Point, lalu Temperance, lalu satu titik tanpa nama: Utopia.',{ingotbesi:4,baut:4,engsel:3,baterai:2,papanSirkuit:2},48],
['Varuna Point',2200,14,'mesin','Karang runcing dan mercusuar putih menyambut dari kejauhan. Catatan penjaganya: semua siaran berasal dari satu sumber yang sama. Mesin Motor akan mempercepat perjalananmu.',{ingottembaga:4,kaca:4,baterai:2,bijihbesi:8,batu:6},44],
['Temperance',2840,-14,'mesin','Pilar batu melingkari bola gelap. Di sini rute terakhir terungkap: lurus ke arah matahari terbit. Roda Kemudi akan menjaga haluan rakitmu.',{ingotbesi:5,ingottembaga:5,papanSirkuit:2,engsel:3,vinegoo:3},48],
['Utopia',3560,0,'kemudi','Kubah putih bersinar di tengah samudra. Sinyal yang kamu ikuti selama ini adalah suara orang-orang yang menunggu. Rakitmu akhirnya berlabuh di Utopia.',{kelapa:6,air:4,ikanmatang:3,bunga:4},52]];
const EXTRA=IWC.generateExtras(IWC.DEFAULT_SEED),MAP=IWC.allIslands(IWC.DEFAULT_SEED);
EXTRA.forEach(q=>ST.push([q.name,q.distance,q.x,'',q.description,{},q.radius]));
ST.forEach((row,index)=>{row[1]=MAP[index].distance;row[2]=MAP[index].x;row[6]=MAP[index].radius});
// Delapan pulau cerita membentuk campaign; grid procedural di luar katalog tetap dapat dijelajahi tanpa batas daftar.
const ACTIVE_ISLAND_COUNT=IWC.ACTIVE_ISLAND_COUNT||5,MAX_TREE_CUTS=IWC.MAX_STORED_TREE_CUTS||IWC.totalTreeCount?.()||0;
ST.splice(ACTIVE_ISLAND_COUNT);
window.RAFT_ACTIVE_ISLAND_COUNT=ACTIVE_ISLAND_COUNT;
const islandMaterialCache=new Map(),M=(c,g,x,y,z,e)=>{const key=String(c)+':'+String(e||0);let material=islandMaterialCache.get(key);if(!material){material=new T.MeshStandardMaterial({color:c,flatShading:true,roughness:.9});if(e)material.emissive.setHex(e);islandMaterialCache.set(key,material)}const m=new T.Mesh(g,material);m.position.set(x||0,y||0,z||0);m.castShadow=true;m.receiveShadow=true;return m};
const Y=(a,b,h,s)=>new T.CylinderGeometry(a,b,h,s||8),X=(w,h,d)=>new T.BoxGeometry(w,h,d),Q=Math.PI;
const PBRCore=window.RAFT&&window.RAFT.pbrCore;
const islandPbrTextureCache=new Map();
function islandPbrTexture(profile,channel,size,seed,repeat,clampUv){
 if(!PBRCore)return null;const key=[profile,channel,size,seed,repeat||1,clampUv?1:0].join(':');if(islandPbrTextureCache.has(key))return islandPbrTextureCache.get(key);
 const data=PBRCore.textureData(profile,channel,size,seed),texture=new T.DataTexture(data,size,size,T.RGBAFormat);texture.name='RAFT_ISLAND_'+profile.toUpperCase()+'_'+channel.toUpperCase();texture.wrapS=texture.wrapT=clampUv?T.ClampToEdgeWrapping:T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.anisotropy=maxTextureAnisotropy(4);texture.repeat.set(repeat||1,repeat||1);texture.encoding=channel==='albedo'?T.sRGBEncoding:T.LinearEncoding;texture.needsUpdate=true;islandPbrTextureCache.set(key,texture);return texture;
}
function islandPbrTileMaterial(profile,vertexColors=false,repeat){
 const key='tile:'+profile+':'+(vertexColors?1:0)+':'+(repeat||1);if(islandMaterialCache.has(key))return islandMaterialCache.get(key);
 const size=COARSE?64:128,repeatValue=repeat||PBRCore?.PROFILES?.[profile]?.repeat||2.5,albedo=islandPbrTexture(profile,'albedo',size,73,repeatValue,false),normal=islandPbrTexture(profile,'normal',size,73,repeatValue,false),roughness=islandPbrTexture(profile,'roughness',size,73,repeatValue,false),height=islandPbrTexture(profile,'height',size,73,repeatValue,false);
 const material=new T.MeshStandardMaterial({color:0xffffff,map:albedo,normalMap:normal,roughnessMap:roughness,roughness:PBRCore?.PROFILES?.[profile]?.roughness||.92,metalness:PBRCore?.PROFILES?.[profile]?.metalness||0,normalScale:new T.Vector2(PBRCore?.PROFILES?.[profile]?.normal||.25,PBRCore?.PROFILES?.[profile]?.normal||.25),vertexColors,side:T.DoubleSide});material.name='raft-pbr-'+profile;material.userData.raftPbrApplied=true;material.userData.raftPbrProfile=profile;material.userData.raftGeneratedBumpMap=height;islandMaterialCache.set(key,material);return material;
}
function islandTerrainMaterial(index,islandRadius,biome){
 if(!PBRCore?.terrainTextureData)return new T.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:0,side:T.DoubleSide});
 const size=COARSE?128:256,seed=0x7137+index*977,peaks=(PBRCore&&window.RAFT_ISLAND_WORLD.landscapeLayout(index).peaks||[]).map(p=>({x:p.x/Math.max(1,islandRadius),z:p.z/Math.max(1,islandRadius),width:p.width/Math.max(1,islandRadius)}));
 const make=(channel)=>{const data=PBRCore.terrainTextureData(biome,channel,size,seed,peaks),tex=new T.DataTexture(data,size,size,T.RGBAFormat);tex.name='RAFT_TERRAIN_'+index+'_'+channel.toUpperCase();tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=maxTextureAnisotropy(4);tex.encoding=channel==='albedo'?T.sRGBEncoding:T.LinearEncoding;tex.needsUpdate=true;return tex};
 const height=make('height'),material=new T.MeshStandardMaterial({color:0xffffff,map:make('albedo'),normalMap:make('normal'),roughnessMap:make('roughness'),roughness:.94,metalness:0,normalScale:new T.Vector2(.36,.36),vertexColors:true,side:T.DoubleSide});material.name='raft-island-terrain-'+biome;material.userData.raftPbrApplied=true;material.userData.raftPbrProfile='terrain';material.userData.raftGeneratedBumpMap=height;return material;
}
function terrainVertexColor(index,x,z,y){
 const info=IWC.getIsland(index)||MAP[index]||MAP[0],bio=IWC.BIOMES[info.biome]||IWC.BIOMES.tropical,R=info.radius,angle=Math.atan2(z,x),edge=IWC.coastRadius(index,angle)*.985,r=Math.hypot(x,z)/Math.max(1,edge);let tint=new T.Color(0xffffff);
 if(IWC.BEACH_VERSION>=2&&IWC.beachSample){
  const beach=IWC.beachSample(index,x,z);
  if(beach){
   const sand=new T.Color(beach.sandColor),wet=new T.Color(beach.wetColor);
   if(beach.zone==='wet-sand')tint.lerp(wet,.76);
   else if(beach.zone==='dry-sand')tint.lerp(sand,.78);
   else if(beach.zone==='dune')tint.lerp(sand,.42);
   else if(beach.zone==='cliff-edge')tint.lerp(new T.Color(0x777b7b),.24);
   else if(beach.zone==='tidal-shelf'||beach.zone==='shallow-shelf')tint.lerp(new T.Color(0x799b98),.10);
  }
 }else{
  const coast=IWC.coastProfile?.(index,angle);
  if(r>.79){if(coast?.type==='cliff')tint.lerp(new T.Color(0xb2b8b5),Math.min(.28,coast.cliffScore*.28));else if(coast?.type==='tidal-pool')tint.lerp(new T.Color(0xa9c9c4),.17);else if(coast?.type==='cove')tint.lerp(new T.Color(0xf1e4c7),.14);else tint.lerp(new T.Color(0xf5e5c6),Math.min(.2,(r-.79)*.95))}
 }
 if((IWC.BIOME_BLEND_VERSION||1)<2){const transition=IWC.biomeTransition?.(index,x,z);if(transition&&transition.weight>.035){const secondary=IWC.BIOMES[transition.secondary];if(secondary){const primary=new T.Color(bio.grass),other=new T.Color(secondary.grass),ratio=new T.Color(Math.max(.72,Math.min(1.3,other.r/Math.max(.001,primary.r))),Math.max(.72,Math.min(1.3,other.g/Math.max(.001,primary.g))),Math.max(.72,Math.min(1.3,other.b/Math.max(.001,primary.b))));tint.lerp(ratio,transition.weight*.32)}}}
 if(IWC.BIOME_VERSION>=2&&IWC.biomeFieldSample&&window.RAFT_BIOME_ARCHITECTURE){const field=IWC.biomeFieldSample(index,x,z),arch=window.RAFT_BIOME_ARCHITECTURE;if(field){if((IWC.BIOME_BLEND_VERSION||1)>=2&&field.surface){const surface=field.surface,grade=IWC.terrainSample?.(index,x,z),slope=Number.isFinite(grade?.slope)?grade.slope:0,ground=new T.Color(surface.groundTint),soil=new T.Color(surface.soilTint),rock=new T.Color(surface.rockTint);tint.lerp(ground,.075+field.moisture*.055);if(slope>.28)tint.lerp(rock,Math.min(.22,(slope-.28)*.28));if(field.wetness>.48)tint.lerp(soil,Math.min(.095,(field.wetness-.48)*.18));}else{const base=arch.getProfile(field.primaryBiome||info.biome),secondary=field.secondaryBiome?arch.getProfile(field.secondaryBiome):null,ground=new T.Color(base.surface.groundTint);if(secondary&&field.blend>0)ground.lerp(new T.Color(secondary.surface.groundTint),field.blend);tint.lerp(ground,.035+field.moisture*.035);if(field.wetness>.72)tint.lerp(new T.Color(base.surface.soilTint),Math.min(.035,(field.wetness-.72)*.12));}}}
 const mountain=Math.max(0,Math.min(.94,(y-R*.085)/(R*.22)));tint.lerp(new T.Color(0xc4c5c1),mountain*.18);
 if(IWC.TERRAIN_VERSION>=2&&IWC.terrainSample){const sample=IWC.terrainSample(index,x,z);if(sample?.geology){const legacyExposure=sample.grade==='cliff'?.27:sample.grade==='steep'?.19:sample.grade==='rolling'?.09:.035;const strataExposure=Number.isFinite(sample.geology.exposure)?Math.min(.29,sample.geology.exposure+(sample.slope||0)*.035):legacyExposure;tint.lerp(new T.Color(sample.geology.color),strataExposure)}if(sample?.mountain?.active){const palette=sample.mountain.palette||{},rockColor=sample.mountain.surface==='exposed-rock'?(palette.highlight||0xbabbb3):(palette.mid||0x858b89);const exposure=Math.min(.34,.12+(sample.mountain.normalized||0)*1.7+(sample.mountain.grade==='cliff'?.08:0));tint.lerp(new T.Color(rockColor),exposure)}if(sample?.volcanic){const volcanicColor=sample.volcanic.surface==='ash-slope'?0x726963:sample.volcanic.surface==='caldera-floor'?0x34302e:sample.volcanic.surface==='crater-rim'?0x4b4b49:sample.volcanic.surface==='volcanic-coast'?0x242a2b:0x3b3c3b;tint.lerp(new T.Color(volcanicColor),Math.min(.56,.20+sample.volcanic.thermalIndex*.22))}}return tint;
}
function makeIslandBeachBand(index,R,segments){
 if(IWC.BEACH_VERSION<2||!IWC.beachProfile||!IWC.beachSample)return null;
 const rows=4,positions=[],colors=[],uvs=[],indices=[];
 const color=new T.Color();
 for(let row=0;row<rows;row++)for(let side=0;side<segments;side++){
  const angle=side/segments*Math.PI*2,profile=IWC.beachProfile(index,angle),edge=IWC.coastRadius(index,angle)*.985;
  const width=profile.shoreType==='cliff'?0:profile.sandWidth+profile.duneWidth*.55;
  const inward=width*(1-row/(rows-1)),radial=Math.max(0,edge-inward),x=Math.cos(angle)*radial,z=Math.sin(angle)*radial,y=IWC.terrainHeight(index,x,z)+.026;
  const blend=row/(rows-1),base=color.setHex(profile.sandColor),wet=new T.Color(profile.wetColor);base.lerp(wet,blend*.48);
  const idx=positions.length/3;positions.push(x,y,z);colors.push(base.r,base.g,base.b);uvs.push(.5+x/(R*2),.5+z/(R*2));
  if(row>0){const prev=(row-1)*segments+side,next=(row-1)*segments+(side+1)%segments,here=row*segments+side,after=row*segments+(side+1)%segments;const adjacent=IWC.beachProfile(index,(side+1)/segments*Math.PI*2);if(width>.45&&adjacent.shoreType!=='cliff'&&adjacent.sandWidth+adjacent.duneWidth*.55>.45)indices.push(prev,here,next,next,here,after)}
 }
 if(!indices.length)return null;
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const material=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.98,metalness:0,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});material.name='raft-procedural-beach-surface';
 const mesh=new T.Mesh(geometry,material);mesh.name='raft-beach-band-'+index;mesh.castShadow=false;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.userData.raftBeachSurface=true;mesh.userData.raftBeachCoastVersion=IWC.COAST_VERSION;return mesh;
}
function makeIslandTerrain(index,R){
 const worldInfo=IWC.getIsland(index),largeWorld=worldInfo?.worldLayer==='large-procedural',giant=largeWorld&&IWC.islandSize?.(index)?.sizeClass==='giant';
 const shapeV2=IWC.SHAPE_VERSION>=2,segments=largeWorld?(COARSE?64:shapeV2?(giant?96:84):(giant?88:76)):(shapeV2?(COARSE?64:80):56),rings=largeWorld?(COARSE?22:shapeV2?(giant?30:28):(giant?30:26)):(shapeV2?(COARSE?20:22):20),positions=[0,IWC.terrainHeight(index,0,0),0],colors=[],uvs=[.5,.5],indices=[];
 const centerColor=terrainVertexColor(index,0,0,positions[1]);colors.push(centerColor.r,centerColor.g,centerColor.b);
 const ringRows=[];
 for(let ring=1;ring<=rings;ring++){
  const row=[];
  for(let side=0;side<segments;side++){
   const a=side/segments*Math.PI*2,edge=IWC.coastRadius(index,a)*.985,radial=edge*ring/rings,x=Math.cos(a)*radial,z=Math.sin(a)*radial,y=IWC.terrainHeight(index,x,z);
   row.push(positions.length/3);positions.push(x,y,z);const color=terrainVertexColor(index,x,z,y);colors.push(color.r,color.g,color.b);uvs.push(.5+x/(R*2),.5+z/(R*2));
  }
  ringRows.push(row);
 }
 for(let side=0;side<segments;side++)indices.push(0,ringRows[0][(side+1)%segments],ringRows[0][side]);
 for(let ring=0;ring<ringRows.length-1;ring++)for(let side=0;side<segments;side++){
  const a=ringRows[ring][side],b=ringRows[ring][(side+1)%segments],c=ringRows[ring+1][side],d=ringRows[ring+1][(side+1)%segments];indices.push(a,b,c,b,d,c);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
 const cliffPositions=[],cliffColors=[],cliffUvs=[],cliffIndices=[],cliffRows=[],levels=largeWorld?(COARSE?5:giant?8:7):5;
 for(let level=0;level<=levels;level++){
  const row=[],t=level/levels;
  for(let side=0;side<segments;side++){
   const a=side/segments*Math.PI*2,edgeR=IWC.coastRadius(index,a)*.985,edgeX=Math.cos(a)*edgeR,edgeZ=Math.sin(a)*edgeR,edgeY=IWC.terrainHeight(index,edgeX,edgeZ),shore=IWC.BEACH_VERSION>=2?IWC.beachProfile(index,a):null;
   let rad,y;if(shore&&shore.shoreType!=='cliff'){
    const split=.66,shelf=Math.max(3,shore.shelfWidth),u=t<=split?t/split:(t-split)/(1-split);
    rad=t<=split?edgeR+shelf*u:edgeR+shelf+R*.012*u;
    const eased=cp(u,0,1);y=t<=split?edgeY+(-1.85-edgeY)*(eased*eased*(3-2*eased)):-1.85+(-13+1.85)*u;
   }else{rad=edgeR+R*.035*t;y=edgeY+(-13-edgeY)*t}
   const x=Math.cos(a)*rad,z=Math.sin(a)*rad;
   row.push(cliffPositions.length/3);cliffPositions.push(x,y,z);const profile=IWC.coastProfile?.(index,a),base=shore?.shoreType==='pebble'?0x777b7a:shore?.shoreType==='mudflat'?0x625f50:shore?.shoreType==='black-sand'?0x34383a:profile?.type==='cliff'?0x777c79:profile?.type==='tidal-pool'?0x687e7b:profile?.type==='cove'?0x887e6c:0x827666;const geology=IWC.GEOLOGY_VERSION>=2&&IWC.geologySample?IWC.geologySample(index,Math.cos(a)*Math.max(0,edgeR-.2),Math.sin(a)*Math.max(0,edgeR-.2),Math.max(0,t*30),undefined,{includeMineral:false}):null;const geologicalBase=geology?.color||base,cc=new T.Color(geologicalBase).lerp(new T.Color(0x3b4b4c),t*.58);cliffColors.push(cc.r,cc.g,cc.b);cliffUvs.push(.5+x/(R*2),.5+z/(R*2));
  }
  cliffRows.push(row);
 }
 for(let level=0;level<levels;level++)for(let side=0;side<segments;side++){const a=cliffRows[level][side],b=cliffRows[level][(side+1)%segments],c=cliffRows[level+1][side],d=cliffRows[level+1][(side+1)%segments];cliffIndices.push(a,b,c,b,d,c)}
 const cliff=new T.BufferGeometry();cliff.setAttribute('position',new T.Float32BufferAttribute(cliffPositions,3));cliff.setAttribute('color',new T.Float32BufferAttribute(cliffColors,3));cliff.setAttribute('uv',new T.Float32BufferAttribute(cliffUvs,2));cliff.setIndex(cliffIndices);cliff.computeVertexNormals();cliff.computeBoundingSphere();
 const beach=makeIslandBeachBand(index,R,segments);
 return {surface:geo,cliff,beach};
}

function noShadow(object){object.traverse?.(mesh=>{if(mesh.isMesh){mesh.castShadow=false;mesh.receiveShadow=true}});if(object.isMesh){object.castShadow=false;object.receiveShadow=true}return object}
function makeAmbientVillager(index,slot,person){
 const g=new T.Group(),skin=new T.MeshStandardMaterial({color:[0xc99670,0xb77d5c,0xd7aa80,0x9f684e][slot%4],roughness:.9}),cloth=new T.MeshStandardMaterial({color:[0x477d70,0x9a6840,0x6d7896,0x8e8e60][(index+slot)%4],roughness:.92}),dark=new T.MeshStandardMaterial({color:0x302c28,roughness:1}),arms=[],legs=[];
 const torso=new T.Mesh(new T.CylinderGeometry(.35,.48,1.25,6),cloth);torso.position.y=.95;g.add(torso);
 const headPivot=new T.Group();headPivot.userData.keep=true;headPivot.position.set(0,1.78,0);
 const head=new T.Mesh(new T.SphereGeometry(.31,8,6),skin);head.position.y=0;headPivot.add(head);
 const hair=new T.Mesh(new T.SphereGeometry(.32,7,5,0,Math.PI*2,0,Math.PI*.58),dark);hair.position.set(0,.13,-.02);headPivot.add(hair);g.add(headPivot);
 for(const side of[-1,1]){
  const legPivot=new T.Group();legPivot.userData.keep=true;legPivot.position.set(side*.17,.62,0);
  const leg=new T.Mesh(new T.CylinderGeometry(.11,.13,.65,5),dark);leg.position.y=-.31;legPivot.add(leg);g.add(legPivot);legs.push(legPivot);
  const armPivot=new T.Group();armPivot.userData.keep=true;armPivot.position.set(side*.43,1.32,0);
  const arm=new T.Mesh(new T.CylinderGeometry(.09,.12,.75,5),skin);arm.position.y=-.34;arm.rotation.z=side*.16;armPivot.add(arm);g.add(armPivot);arms.push(armPivot);
 }
 bake(g);noShadow(g);g.position.set(person.x,IWC.terrainHeight(index,person.x,person.z),person.z);g.rotation.y=person.yaw;
 g.userData.ambientVillager={phase:index*.73+slot*1.31,homeY:g.position.y,homeX:person.x,homeZ:person.z,homeYaw:person.yaw,targetX:person.x,targetZ:person.z,targetYaw:person.yaw,action:'rest',role:person.role,head:headPivot,arms,legs};return g
}
window.RAFT_VILLAGE_SYNC=Object.freeze({apply(packet){if(!packet||!Number.isSafeInteger(packet.i)||!Array.isArray(packet.people))return false;const island=getRuntimeIsland(packet.i);if(!island?.g)return false;const people=island.g.userData.ambientVillagers||[];for(const row of packet.people){if(!row||!Number.isInteger(row.slot)||row.slot<0||row.slot>=people.length||!Number.isFinite(row.x)||!Number.isFinite(row.z)||!Number.isFinite(row.yaw))continue;const person=people[row.slot],state=person?.userData?.ambientVillager;if(!state)continue;state.targetX=row.x;state.targetZ=row.z;state.targetYaw=row.yaw;state.action=['rest','social','work','market','return'].includes(row.action)?row.action:'rest';state.role=['scout','gatherer','builder'].includes(row.role)?row.role:'gatherer';}return true}});
function buildCivilization(index,g,R){const layout=IWC.landscapeLayout(index),people=[],structures=new T.Group(),colliders=[],villageStyle=layout.village?.style||'coastal';
 const palettes={
  stilt:{walls:[0x9c805d,0x82694e,0xb79c70],roofs:[0x654832,0x76543b,0x8c6847]},
  'cold-coastal':{walls:[0xa3aaa8,0x818c91,0xb4b8b2],roofs:[0x4e5b62,0x626b6d,0x7a7770]},
  'urban-remnant':{walls:[0x8b918e,0x737c7c,0xa0a39c],roofs:[0x515b61,0x626a6a,0x777b75]},
  oasis:{walls:[0xd0b987,0xc1a977,0xe0c99a],roofs:[0x8b5737,0x9b6a40,0x75523b]}
 };
 const palette=palettes[villageStyle],wallColors=palette?.walls||[0xb99b70,0xa89d83,0x8e918a,0x987b58],roofColors=palette?.roofs||[0x76503b,0x665b50,0x8c6b48];
 layout.buildings.forEach((b,slot)=>{const baseY=IWC.terrainHeight(index,b.x,b.z),wall=wallColors[index%wallColors.length],roof=roofColors[(index+slot)%roofColors.length],radius=Math.min(b.width,b.depth)*.52;
  const foundation=M(0x625c52,new T.CylinderGeometry(radius*.98,radius*1.08,.48,9),b.x,baseY+.24,b.z),walls=M(wall,new T.CylinderGeometry(radius*.84,radius,b.height,9,1,false),b.x,baseY+.48+b.height/2,b.z),cap=M(roof,new T.ConeGeometry(radius*1.16,3.7,9),b.x,baseY+.48+b.height+1.65,b.z);
  foundation.rotation.y=b.yaw*.35;walls.rotation.y=b.yaw;cap.rotation.y=b.yaw+.18;noShadow(foundation);noShadow(walls);noShadow(cap);structures.add(foundation,walls,cap);
  if(villageStyle==='stilt')for(const sx of[-1,1])for(const sz of[-1,1]){const leg=M(0x634b32,Y(.16,.20,1.8,5),b.x+sx*radius*.68,baseY+.9,b.z+sz*radius*.68);noShadow(leg);structures.add(leg)}
  const eave=M(0x6a4b32,new T.TorusGeometry(radius*.86,.12,5,18),b.x,baseY+.52+b.height,b.z);eave.rotation.x=Math.PI/2;eave.rotation.y=b.yaw;noShadow(eave);structures.add(eave);
  const door=M(0x493629,new T.BoxGeometry(1.05,2.25,.14),b.x,baseY+1.52,b.z+radius*.88);door.rotation.y=b.yaw;noShadow(door);structures.add(door);
  for(const side of[-1,1]){const window=new T.Mesh(new T.SphereGeometry(.28,8,6),new T.MeshStandardMaterial({color:0x9bc9d2,roughness:.28,metalness:.08,emissive:0x284956,emissiveIntensity:.12}));window.scale.set(1,.8,.3);window.position.set(b.x+Math.cos(b.yaw+side*.92)*radius*.82,baseY+2.35,b.z+Math.sin(b.yaw+side*.92)*radius*.82);noShadow(window);structures.add(window)}
  if(slot%2===0){const crate=M(0x76502f,X(1.6,1.1,1.3),b.x+Math.cos(b.yaw)*radius*.72,baseY+.58,b.z+Math.sin(b.yaw)*radius*.72);crate.rotation.y=b.yaw*.7;noShadow(crate);structures.add(crate)}
  if(b.state==='ruined'){const broken=M(wall,new T.CylinderGeometry(radius*.45,radius*.55,1.2,7),b.x-radius*.26,baseY+.62,b.z+radius*.45);broken.rotation.z=.22;noShadow(broken);structures.add(broken)}
  colliders.push({x:b.x,z:b.z,hx:radius*.91,hz:radius*.91,yaw:b.yaw,baseY,topY:baseY+b.height+3.6,kind:'village-house'});
 });
 layout.ruins.forEach((r,slot)=>{const y=IWC.terrainHeight(index,r.x,r.z),stone=wallColors[(index+slot)%wallColors.length],base=M(0x625f58,X(4.8,.7,4.8),r.x,y+.35,r.z);noShadow(base);structures.add(base);if(r.type===0){const col=M(stone,Y(.45,.68,r.height,6),r.x,y+r.height/2+.6,r.z);noShadow(col);structures.add(col);const capital=M(stone,X(1.8,.6,1.8),r.x,y+r.height+.8,r.z);noShadow(capital);structures.add(capital);colliders.push({x:r.x,z:r.z,hx:.66,hz:.66,yaw:0,baseY:y,topY:y+r.height+1.5,kind:'ruin-pillar'})}else{for(const side of[-1,1]){const px=r.x+side*1.7,pz=r.z;const col=M(stone,Y(.32,.48,r.height*.72,6),px,y+r.height*.36+.4,pz);noShadow(col);structures.add(col);colliders.push({x:px,z:pz,hx:.42,hz:.42,yaw:r.yaw,baseY:y,topY:y+r.height*.8+1,kind:'ruin-pillar'})}const beam=M(stone,X(4.1,.65,.85),r.x,y+r.height*.72+.5,r.z);beam.rotation.y=r.yaw;noShadow(beam);structures.add(beam);colliders.push({x:r.x,z:r.z,hx:2.05,hz:.44,yaw:r.yaw,baseY:y+r.height*.72,topY:y+r.height+1.2,kind:'ruin-beam'})}});
 layout.people.forEach((person,slot)=>{const npc=makeAmbientVillager(index,slot,person);g.add(npc);people.push(npc)});
 // The original 15-stone trail stays intact for legacy catalogue layouts.
 // New large/giant islands receive a full settlement loop and a central plaza.
 if(layout.village?.eligible&&layout.village.plaza){const p=layout.village.plaza,y=IWC.terrainHeight(index,p.x,p.z),size=layout.village.sizeClass==='giant'?16:12;
  const plaza=M(0x817b6b,X(size,.3,size),p.x,y+.16,p.z);noShadow(plaza);structures.add(plaza);
  const marker=M(villageStyle==='oasis'?0xd7b66c:0x6d6657,new T.CylinderGeometry(size*.18,size*.22,1.2,8),p.x,y+.85,p.z);noShadow(marker);structures.add(marker);
 }
 if(layout.village?.eligible){const segments=Math.max(15,layout.village.pathSegments||15);if(segments===15){for(let step=0;step<15;step++){const a=index*.41+step*.19,r=layout.settlementRadius*(.22+step*.082),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!IWC.isLand(index,x,z)||IWC.terrainHeight(index,x,z)<1.5)continue;const y=IWC.terrainHeight(index,x,z),stone=M(0x8d887b,X(2.4,.22,1.65),x,y+.12,z);stone.rotation.y=a+.7;noShadow(stone);structures.add(stone)}}else{for(let step=0;step<segments;step++){const a=step/segments*Math.PI*2,r=layout.settlementRadius*.78,x=Math.cos(a)*r,z=Math.sin(a)*r;if(!IWC.isLand(index,x,z)||IWC.terrainHeight(index,x,z)<1.5)continue;const y=IWC.terrainHeight(index,x,z),stone=M(0x8d887b,X(3.1,.25,2.2),x,y+.13,z);stone.rotation.y=a+Math.PI/2;noShadow(stone);structures.add(stone)}}}
 bake(structures);noShadow(structures);g.add(structures);
 return {layout,people,colliders};
}

function addWaterfalls(index,g){const layout=IWC.landscapeLayout(index),water=new T.MeshStandardMaterial({color:0x74cbdc,transparent:true,opacity:.62,roughness:.18,metalness:.04,side:T.DoubleSide,depthWrite:false});for(let slot=0;slot<layout.waterfalls.length;slot++){const w=layout.waterfalls[slot],x=Math.cos(w.angle)*w.radius,z=Math.sin(w.angle)*w.radius,top=IWC.terrainHeight(index,x,z),fall=Math.max(10,Math.min(w.fall,top+18)),sheet=new T.Mesh(new T.PlaneGeometry(w.width,fall,2,10),water.clone());sheet.position.set(x,top-fall/2,z);sheet.rotation.y=Math.PI/2-w.angle;sheet.userData.waterfallFlow={baseY:sheet.position.y,phase:index*.8+slot*1.7};sheet.castShadow=false;sheet.receiveShadow=false;g.add(sheet);const pool=new T.Mesh(new T.CircleGeometry(w.width*.8,12),new T.MeshStandardMaterial({color:0x4daabd,transparent:true,opacity:.52,roughness:.2,side:T.DoubleSide}));pool.rotation.x=-Math.PI/2;pool.position.set(x,Math.max(.05,top-fall)+.04,z);pool.castShadow=false;g.add(pool)}}
function addCentralLake(index,g){const lake=IWC.lakeInfo?.(index);if(!lake)return null;const material=new T.MeshStandardMaterial({color:0x286f78,roughness:.2,metalness:.08,side:T.DoubleSide});material.name='raft-freshwater-lake';const surface=new T.Mesh(new T.CircleGeometry(lake.waterRadius,72),material);surface.rotation.x=-Math.PI/2;surface.position.set(0,lake.surfaceY+.035,0);surface.castShadow=false;surface.receiveShadow=true;surface.frustumCulled=false;surface.renderOrder=2;surface.userData.raftCentralLake=true;g.add(surface);g.userData.raftCentralLake=surface;return surface}
function addNaturalLakes(index,g){const rows=IWC.naturalLakeLayout?.(index)||[],material=new T.MeshStandardMaterial({color:0x347f89,roughness:.16,metalness:.08,transparent:true,opacity:.84,side:T.DoubleSide,depthWrite:false});for(const lake of rows){const surface=new T.Mesh(new T.CircleGeometry(lake.waterRadius,40),material.clone());surface.rotation.x=-Math.PI/2;surface.position.set(lake.x,lake.surfaceY+.045,lake.z);surface.castShadow=false;surface.receiveShadow=true;surface.frustumCulled=false;surface.renderOrder=2;surface.userData.raftNaturalLake=lake.id;g.add(surface);const shore=new T.Mesh(new T.TorusGeometry(lake.radius*1.02,Math.max(.28,lake.radius*.035),5,36),new T.MeshStandardMaterial({color:lake.type==='glacial'?0xb7c8c9:0x9f9a72,roughness:.96,side:T.DoubleSide}));shore.rotation.x=Math.PI/2;shore.position.set(lake.x,lake.surfaceY-.02,lake.z);shore.castShadow=false;shore.receiveShadow=true;g.add(shore)}return rows.length}
function addRivers(index,g){const rivers=IWC.waterwayLayout?.(index)||[],material=new T.MeshStandardMaterial({color:0x287f91,roughness:.16,metalness:.09,transparent:true,opacity:.86,side:T.DoubleSide,depthWrite:false});for(const river of rivers){const points=river.points,positions=[],uvs=[],indices=[];let travelled=0;for(let slot=0;slot<points.length;slot++){const point=points[slot],before=points[Math.max(0,slot-1)],after=points[Math.min(points.length-1,slot+1)],dx=after.x-before.x,dz=after.z-before.z,len=Math.hypot(dx,dz)||1,sx=-dz/len,sz=dx/len,half=point.width*.72;if(slot>0)travelled+=Math.hypot(point.x-before.x,point.z-before.z);const y=point.surfaceY+.035;positions.push(point.x+sx*half,y,point.z+sz*half,point.x-sx*half,y,point.z-sz*half);uvs.push(0,travelled/26,1,travelled/26);if(slot<points.length-1){const a=slot*2,b=a+1,c=a+2,d=a+3;indices.push(a,c,b,b,c,d)}}const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();const mesh=new T.Mesh(geometry,material.clone());mesh.name='raft-procedural-river-'+river.id;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=2;mesh.userData.raftRiverFlow={id:river.id,speed:river.flowSpeed,phase:index*.7};g.add(mesh)}return rivers.length}
function addCaveEntrances(index,g){
 const caves=IWC.caveLayout?.(index)||[],records=[];g.userData.raftCaves=records;
 const rock=new T.MeshStandardMaterial({color:0x4b4b49,roughness:.98,flatShading:true}),dark=new T.MeshStandardMaterial({color:0x10191b,roughness:1,side:T.DoubleSide});
 for(const cave of caves){
  const yaw=Math.PI/2-cave.angle,nx=Math.cos(cave.angle),nz=Math.sin(cave.angle),group=new T.Group();group.position.set(cave.x,cave.y,cave.z);group.rotation.y=yaw;
  const mouth=new T.Mesh(new T.CircleGeometry(cave.entranceRadius*.78,18),dark);mouth.position.set(0,0,-.18);mouth.castShadow=false;mouth.receiveShadow=false;group.add(mouth);
  const arch=new T.Mesh(new T.TorusGeometry(cave.entranceRadius*.83,cave.entranceRadius*.16,7,24,Math.PI*2),rock);arch.position.z=.05;arch.castShadow=true;arch.receiveShadow=true;group.add(arch);
  for(const side of[-1,1]){const boulder=new T.Mesh(new T.DodecahedronGeometry(cave.entranceRadius*.3,1),rock);boulder.position.set(side*cave.entranceRadius*.78,-cave.entranceRadius*.32,.42);boulder.scale.set(1,.9,1.2);boulder.rotation.set(.15*side,.3*side,.08);boulder.castShadow=true;boulder.receiveShadow=true;group.add(boulder)}
  const lintel=new T.Mesh(new T.DodecahedronGeometry(cave.entranceRadius*.38,1),rock);lintel.position.set(0,cave.entranceRadius*.78,.18);lintel.scale.set(1.35,.56,1);lintel.castShadow=true;lintel.receiveShadow=true;group.add(lintel);
  const throat=new T.Mesh(new T.CylinderGeometry(cave.entranceRadius*.73,cave.entranceRadius*.62,cave.depth,12,1,true),new T.MeshStandardMaterial({color:0x293234,roughness:1,side:T.DoubleSide}));throat.rotation.x=Math.PI/2;throat.position.z=-cave.depth*.48;throat.castShadow=false;throat.receiveShadow=false;group.add(throat);
  group.userData.raftCave={id:cave.id,type:cave.type,normal:{x:nx,z:nz}};g.add(group);
  const core=window.RAFT_CAVE_CORE,room=core?.roomLayout(cave);if(!room)continue;
  const roomGroup=new T.Group(),floorColor=cave.type==='ice-cave'?0x53636a:cave.type==='sea-cave'?0x344541:0x46413a,wallColor=cave.type==='ice-cave'?0x6b7b82:cave.type==='sea-cave'?0x52675d:0x55514a,crystalColor=cave.type==='ice-cave'?0x9ee8ed:cave.type==='sea-cave'?0x72d8af:0xd8ad79,crystalGlow=cave.type==='ice-cave'?0x1b7a87:cave.type==='sea-cave'?0x176f48:0x70451d,floorMat=new T.MeshStandardMaterial({color:floorColor,roughness:.95}),wallMat=new T.MeshStandardMaterial({color:wallColor,roughness:.98}),ceilingMat=new T.MeshStandardMaterial({color:cave.type==='sea-cave'?0x1c2926:0x252a2c,roughness:1}),crystalMat=new T.MeshStandardMaterial({color:crystalColor,emissive:crystalGlow,emissiveIntensity:.42,roughness:.28,metalness:.12});
  const slab=(w,h,d,x,y,z,mat)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;roomGroup.add(mesh);return mesh};
  const hw=room.width/2,hd=room.depth/2,fy=room.floorY;
  slab(room.width,.65,room.depth,room.centerX,fy-.33,room.centerZ,floorMat);
  slab(room.width,.7,room.depth,room.centerX,fy+room.height+.35,room.centerZ,ceilingMat);
  slab(room.width,room.height,room.wall,room.centerX,fy+room.height/2,room.centerZ-hd,wallMat);
  slab(room.width,room.height,room.wall,room.centerX,fy+room.height/2,room.centerZ+hd,wallMat);
  slab(room.wall,room.height,room.depth,room.centerX-hw,fy+room.height/2,room.centerZ,wallMat);
  slab(room.wall,room.height,room.depth,room.centerX+hw,fy+room.height/2,room.centerZ,wallMat);
  // A visible sloped shaft links the deep chamber to the actual cliff mouth.
  // The ladder landing is a real in-room destination, not an anywhere-exit shortcut.
  const shaftBottom=new T.Vector3(room.exitPoint.x,room.exitPoint.y+.65,room.exitPoint.z);
  const shaftTop=new T.Vector3(room.exit.x,room.exit.y,room.exit.z);
  const shaftMiddleA=shaftBottom.clone().lerp(shaftTop,.34),shaftMiddleB=shaftBottom.clone().lerp(shaftTop,.72);
  const shaftMat=new T.MeshStandardMaterial({color:cave.type==='ice-cave'?0x35454a:cave.type==='sea-cave'?0x263a32:0x302c27,roughness:1,side:T.DoubleSide});
  if(T.TubeGeometry&&T.CatmullRomCurve3){const shaftCurve=new T.CatmullRomCurve3([shaftBottom,shaftMiddleA,shaftMiddleB,shaftTop]);const shaft=new T.Mesh(new T.TubeGeometry(shaftCurve,18,room.shaftRadius,8,false),shaftMat);shaft.castShadow=false;shaft.receiveShadow=true;roomGroup.add(shaft)}
  const ladderWood=new T.MeshStandardMaterial({color:0x795638,roughness:.95});
  const shaftVector=shaftTop.clone().sub(shaftBottom),shaftLength=shaftVector.length(),shaftAxis=shaftVector.clone().normalize();
  const ladderSide=new T.Vector3(-shaftAxis.z,0,shaftAxis.x);if(ladderSide.lengthSq()<.01)ladderSide.set(1,0,0);else ladderSide.normalize();
  const railGeo=new T.CylinderGeometry(.075,.075,shaftLength,5);
  for(const side of[-1,1]){const rail=new T.Mesh(railGeo,ladderWood);rail.position.copy(shaftBottom.clone().add(shaftTop).multiplyScalar(.5).addScaledVector(ladderSide,side*.66));rail.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),shaftAxis);rail.castShadow=true;roomGroup.add(rail)}
  if(T.InstancedMesh&&T.Object3D){
   const rungCount=13,rungs=new T.InstancedMesh(new T.BoxGeometry(1.25,.13,.16),ladderWood,rungCount),dummy=new T.Object3D();
   for(let rung=0;rung<rungCount;rung++){dummy.position.copy(shaftBottom).lerp(shaftTop,(rung+.5)/rungCount);dummy.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),ladderSide);dummy.updateMatrix();rungs.setMatrixAt(rung,dummy.matrix)}
   rungs.instanceMatrix.needsUpdate=true;rungs.castShadow=true;roomGroup.add(rungs);
  }
  const exitMarkerMat=new T.MeshStandardMaterial({color:0xe2bd7b,emissive:0x593b13,emissiveIntensity:.28,roughness:.55});
  const exitMarker=new T.Mesh(new T.TorusGeometry(1.35,.09,5,18),exitMarkerMat);exitMarker.rotation.x=Math.PI/2;exitMarker.position.set(room.exitPoint.x,fy+.08,room.exitPoint.z);roomGroup.add(exitMarker);
  // Low-poly support ribs and instanced rock formations keep draw calls modest for Mali.
  for(const dx of[-hw+1.5,hw-1.5])for(const dz of[-hd+1.5,hd-1.5]){const pillar=new T.Mesh(new T.DodecahedronGeometry(.78,0),wallMat);pillar.position.set(room.centerX+dx,fy+2.2,room.centerZ+dz);pillar.scale.set(.9,3.1,.9);pillar.castShadow=true;pillar.receiveShadow=true;roomGroup.add(pillar)}
  if(T.InstancedMesh&&T.Object3D){
   const formations=[[-7,-6],[7,-6],[-7,7],[7,7],[0,-11]],dummy=new T.Object3D();
   const stalactites=new T.InstancedMesh(new T.ConeGeometry(.34,1.65,5),wallMat,formations.length);
   const stalagmites=new T.InstancedMesh(new T.ConeGeometry(.42,1.25,5),wallMat,formations.length);
   formations.forEach(([dx,dz],i)=>{dummy.position.set(room.centerX+dx,fy+room.height-.82,room.centerZ+dz);dummy.rotation.set(.04*(i-2),.37*i,.08*(i%2?1:-1));dummy.updateMatrix();stalactites.setMatrixAt(i,dummy.matrix);dummy.position.set(room.centerX+dx,fy+.62,room.centerZ+dz);dummy.rotation.set(0,.31*i,.02*i);dummy.updateMatrix();stalagmites.setMatrixAt(i,dummy.matrix)});
   stalactites.instanceMatrix.needsUpdate=true;stalagmites.instanceMatrix.needsUpdate=true;stalactites.castShadow=true;stalagmites.castShadow=true;roomGroup.add(stalactites,stalagmites);
  }
  const nodes=[];for(const spec of core.nodeLayout(index,cave)){
   const nodeMaterial=new T.MeshStandardMaterial({color:spec.itemId==='bijihbesi'?0x6d7078:0x9a744b,emissive:spec.itemId==='bijihbesi'?0x171d24:0x2b1707,emissiveIntensity:.08,roughness:.92,metalness:.08,flatShading:true});
   const mesh=new T.Mesh(new T.DodecahedronGeometry(1.05,0),nodeMaterial);mesh.position.set(spec.x,spec.y,spec.z);mesh.scale.set(1.25,1.05,1.1);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.raftCaveNode={island:index,caveId:cave.id,nodeId:spec.id};roomGroup.add(mesh);
   const crystals=[];for(let crystal=0;crystal<3;crystal++){const shard=new T.Mesh(new T.OctahedronGeometry(.24+(crystal%2)*.1,0),crystalMat);shard.position.set(spec.x+(crystal-1)*.28,spec.y+.55+crystal*.08,spec.z+(crystal%2?-.18:.18));shard.rotation.set(.2*crystal,.7*crystal,.25);shard.castShadow=false;shard.receiveShadow=false;roomGroup.add(shard);crystals.push(shard)}
   nodes.push({spec,mesh,crystals});
  }
  const lamp=new T.Mesh(new T.OctahedronGeometry(.32,0),crystalMat);lamp.position.set(room.centerX,fy+room.height-1.25,room.centerZ);roomGroup.add(lamp);
  // Use one low-intensity light per room to avoid expensive point-light proliferation.
  const light=new T.PointLight(cave.type==='ice-cave'?0x9bd7e5:cave.type==='sea-cave'?0x84d5ac:0xffc98a,.42,25,2);light.position.copy(lamp.position);roomGroup.add(light);
  roomGroup.visible=false;g.add(roomGroup);
  const record={island:index,cave,room,entrance:group,roomGroup,nodes};records.push(record);
  window.RAFT_CAVE_RUNTIME?.applyRecord?.(record);
 }
 return caves.length
}
function addIslandGeography(index,g){const rivers=addRivers(index,g),lakes=addNaturalLakes(index,g),caves=addCaveEntrances(index,g),resources=addSurfaceResourceNodes(index,g);g.userData.raftGeography={rivers,lakes,caves,resources,coastProfiles:16,biomePatches:(IWC.biomeTransitionLayout?.(index)||[]).length};return g.userData.raftGeography}

(function installCaveRuntime(){
 const Core=window.RAFT_CAVE_CORE;if(!Core)return;
 let active=null,progress=Object.create(null);
 try{const saved=JSON.parse(localStorage.getItem('raft_cave_mining_v1')||'{}');if(Core.validateSnapshot(saved))progress=saved}catch(_){progress=Object.create(null)}
 const islands=()=>window.ISX||[];
 const recordFor=(island,caveId)=>{const row=islands().find(x=>x.index===island);return row?.g?.userData?.raftCaves?.find(c=>c.cave.id===caveId)||null};
 function applyRecord(record){for(const node of record.nodes||[]){const state=progress[Core.keyFor(record.island,record.cave.id,node.spec.id)];if(!state)continue;const visible=!state.depleted,damage=Math.min(1,state.hits/Math.max(1,node.spec.hitsRequired));node.mesh.visible=visible;(node.crystals||[]).forEach(shard=>{shard.visible=visible});node.mesh.material.color.setHex(damage>.55?0x3c4648:(node.spec.itemId==='bijihbesi'?0x6d7078:0x9a744b));node.mesh.material.emissiveIntensity=.08+damage*.2;node.mesh.scale.setScalar(Math.max(.35,1-damage*.22))}}
 function applyMining(update){if(!update||!Number.isSafeInteger(update.island)||typeof update.caveId!=='string'||typeof update.nodeId!=='string')return false;const key=Core.keyFor(update.island,update.caveId,update.nodeId);progress[key]={hits:update.hits,depleted:!!update.depleted};const record=recordFor(update.island,update.caveId);if(record)applyRecord(record);if(!window.RAFT_ITEM_TX?.online()){try{localStorage.setItem('raft_cave_mining_v1',JSON.stringify(progress))}catch(_){}}return true}
 function hydrate(snapshot){if(Core.validateSnapshot(snapshot))progress={...snapshot};for(const island of islands())for(const record of island?.g?.userData?.raftCaves||[])applyRecord(record)}
 function nearestCave(){if(active)return active;let best=null,d=Infinity;for(const island of islands()){if(!island?.g||!island.g.visible)continue;for(const record of island.g.userData.raftCaves||[]){const cave=record.cave,x=island.g.position.x+cave.x,z=island.g.position.z+cave.z,y=island.g.position.y+cave.y,dist=Math.hypot(P.p.x-x,P.p.z-z),reach=Math.max(5.2,Math.min(15,cave.entranceRadius*.92)),verticalReach=Math.max(8,cave.entranceRadius*.78);if(dist<reach&&dist<d&&Math.abs(P.p.y-y)<verticalReach){d=dist;best={island:island.index,islandGroup:island.g,record,dist}}}}return best}
 function enter(){if(active)return false;const found=nearestCave();if(!found)return false;const {record,islandGroup}=found,room=record.room,root=islandGroup.position,terrain=islandGroup.userData.raftFallbackTerrain||[],returnPosition=P.p.clone();record.roomGroup.visible=true;const terrainVisibility=terrain.map(mesh=>mesh.visible);terrain.forEach(mesh=>mesh.visible=false);const floorY=root.y+room.floorY;
  active={island:record.island,cave:record.cave,record,islandGroup,room,floorY,returnPosition,terrain,terrainVisibility,bounds:{minX:root.x+room.centerX-room.width/2+1.1,maxX:root.x+room.centerX+room.width/2-1.1,minZ:root.z+room.centerZ-room.depth/2+1.1,maxZ:root.z+room.centerZ+room.depth/2-1.1}};
  P.p.set(root.x+room.entry.x,floorY+.04,root.z+room.entry.z);P.v.set(0,0,0);P.vy=0;P.gr=1;P.sy=P.p.y;raftSafeSurface=false;toast('🕳️ Memasuki goa bawah tanah · cari urat mineral dan tangga keluar.');return true
 }
 function canExit(){if(!active)return false;const root=active.islandGroup.position;return Core.canExitAt(active.island,active.cave.id,P.p.x-root.x,P.p.y-root.y,P.p.z-root.z)}
 function exit(){if(!active)return false;if(!canExit()){toast('Cari tangga kayu di ujung ruang goa untuk naik ke permukaan.');return false}const a=active,root=a.islandGroup.position,nx=Math.cos(a.cave.angle),nz=Math.sin(a.cave.angle),x=a.cave.x+nx*4.5,z=a.cave.z+nz*4.5,y=root.y+IWC.terrainHeight(a.island,a.cave.x+nx*3.4,a.cave.z+nz*3.4)+.08;a.record.roomGroup.visible=false;a.terrain.forEach((mesh,i)=>mesh.visible=a.terrainVisibility[i]!==false);P.p.set(root.x+x,y,root.z+z);P.v.set(0,0,0);P.vy=0;P.gr=1;P.sy=P.p.y;raftSafeSurface=true;active=null;toast('Keluar dari goa.');return true}
 const miningRaycaster=new T.Raycaster(),miningCenter=new T.Vector2(0,0);
 function nearestNode(){if(!active)return null;C.updateMatrixWorld();miningRaycaster.setFromCamera(miningCenter,C);const meshes=active.record.nodes.filter(n=>n.mesh.visible).map(n=>n.mesh),hit=miningRaycaster.intersectObjects(meshes,false)[0];if(!hit||hit.distance>5.6)return null;return active.record.nodes.find(n=>n.mesh===hit.object)||null}
 function activeInfo(){if(!active)return null;return {island:active.island,cave:active.cave,room:active.room,floorY:active.floorY,bounds:active.bounds,islandGroup:active.islandGroup,record:active.record}}
 window.RAFT_CAVE_RUNTIME=Object.freeze({getActive:activeInfo,isInside:island=>!!active&&(island===undefined||active.island===island),nearestCave,nearestNode,canExit,enter,exit,applyMining,hydrate,applyRecord,get progress(){return {...progress}}});
})();

function addSurfaceResourceNodes(index,g){
 const Core=window.RAFT_RESOURCE_NODE_CORE;if(!Core)return 0;
 const specs=Core.nodeLayout(index),nodes=[],palette={bijihbesi:0x707b84,bijihtembaga:0xb97845,tanahliat:0x8b684a,kerang:0xd7c9a5,batu:0x85847d};
 for(const spec of specs){
  const rareTint=spec.rarity==='epic'?0x9870dc:spec.rarity==='rare'?0x6689c4:0x000000;
  const material=new T.MeshStandardMaterial({color:palette[spec.itemId]||palette.batu,emissive:rareTint,emissiveIntensity:spec.rarity==='epic'?.22:spec.rarity==='rare'?.10:0,roughness:.94,metalness:spec.itemId==='bijihbesi'||spec.itemId==='bijihtembaga'?.12:0,flatShading:true});
  const group=new T.Group();group.position.set(spec.x,spec.y,spec.z);group.rotation.y=(spec.island*1.73+spec.id.length*.31)%Math.PI;
  const mesh=new T.Mesh(new T.DodecahedronGeometry(spec.radius,0),material);mesh.scale.set(1.16,.72,.98);mesh.position.y=spec.radius*.26;mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.raftResourceNode={island:index,nodeId:spec.id};group.add(mesh);
  if(spec.itemId==='bijihbesi'||spec.itemId==='bijihtembaga'){
   const accent=new T.Mesh(new T.OctahedronGeometry(spec.radius*.23,0),new T.MeshStandardMaterial({color:spec.itemId==='bijihbesi'?0xb5c0c8:0xe7a06a,roughness:.48,metalness:.18}));
   accent.position.set(spec.radius*.33,spec.radius*.53,-spec.radius*.12);accent.rotation.set(.3,.5,.2);accent.castShadow=false;accent.receiveShadow=false;group.add(accent);
  }
  g.add(group);nodes.push({spec,group,mesh});
 }
 g.userData.raftResourceNodes=nodes;
 window.RAFT_RESOURCE_RUNTIME?.applyRecord?.({island:index,nodes});
 return nodes.length;
}

(function installResourceNodeRuntime(){
 const Core=window.RAFT_RESOURCE_NODE_CORE;if(!Core)return;
 let progress=Object.create(null);
 try{const saved=JSON.parse(localStorage.getItem('raft_resource_node_mining_v1')||'{}');if(Core.validateSnapshot(saved))progress=saved}catch(_){progress=Object.create(null)}
 const islands=()=>window.ISX||[];
 const recordFor=island=>islands().find(row=>row.index===island)?.g?.userData?.raftResourceNodes||[];
 function applyRecord(record){for(const node of record.nodes||[]){const state=progress[Core.keyFor(record.island,node.spec.id)],hits=state?.hits||0,visible=!state?.depleted,damage=Math.min(1,hits/Math.max(1,node.spec.hitsRequired));node.group.visible=visible;node.mesh.material.color.setHex(visible?(node.spec.itemId==='bijihbesi'?0x707b84:node.spec.itemId==='bijihtembaga'?0xb97845:node.spec.itemId==='tanahliat'?0x8b684a:node.spec.itemId==='kerang'?0xd7c9a5:0x85847d):0x464646);node.mesh.scale.set(1.16*(1-damage*.16),.72*(1-damage*.16),.98*(1-damage*.16));}}
 function applyMining(update){if(!update||!Number.isSafeInteger(update.island)||typeof update.nodeId!=='string'||!Core.getNode(update.island,update.nodeId)||!Number.isInteger(update.hits)||update.hits<1||typeof update.depleted!=='boolean')return false;const key=Core.keyFor(update.island,update.nodeId);progress[key]={hits:update.hits,depleted:update.depleted};const nodes=recordFor(update.island);if(nodes.length)applyRecord({island:update.island,nodes});if(!window.RAFT_ITEM_TX?.online()){try{localStorage.setItem('raft_resource_node_mining_v1',JSON.stringify(progress))}catch(_){}}return true}
 function hydrate(snapshot){if(Core.validateSnapshot(snapshot))progress={...snapshot};for(const island of islands()){const nodes=island?.g?.userData?.raftResourceNodes||[];if(nodes.length)applyRecord({island:island.index,nodes})}}
 const raycaster=new T.Raycaster(),center=new T.Vector2(0,0);
 function nearestNode(){if(window.RAFT_CAVE_RUNTIME?.getActive?.())return null;C.updateMatrixWorld();raycaster.setFromCamera(center,C);const candidates=[];for(const island of islands()){if(!island?.g?.visible)continue;for(const node of island.g.userData.raftResourceNodes||[])if(node.group.visible)candidates.push(node.mesh)}const hit=raycaster.intersectObjects(candidates,false)[0];if(!hit||hit.distance>5.8)return null;for(const island of islands()){if(!island?.g?.visible)continue;const node=(island.g.userData.raftResourceNodes||[]).find(row=>row.mesh===hit.object);if(node)return {island:island.index,islandGroup:island.g,node,dist:hit.distance}}return null}
 window.RAFT_RESOURCE_RUNTIME=Object.freeze({nearestNode,applyMining,hydrate,applyRecord,get progress(){return {...progress}}});
})();

function mk(i,descriptor=IWC.getIsland(i)){const info=descriptor||MAP[i]||MAP[0],R=info.radius,story=ST[i],g=new T.Group(),A=(...m)=>g.add(...m),biome=IWC.BIOMES[info.biome]||IWC.BIOMES.tropical,terrain=makeIslandTerrain(i,R),surface=new T.Mesh(terrain.surface,islandTerrainMaterial(i,R,info.biome)),cliffs=new T.Mesh(terrain.cliff,islandPbrTileMaterial('rock',true,5));window.RAFT_ISLAND_SCENERY?.attach(IWC,i,info,g,surface,cliffs);window.RAFT_RUINS?.build(T,IWC,i,info,g);const geologyFoundation=IWC.TERRAIN_VERSION>=2?IWC.geologyProfile?.(i):null;g.userData.raftTerrainFoundation={version:IWC.TERRAIN_VERSION,coastVersion:IWC.COAST_VERSION,geologyVersion:IWC.GEOLOGY_VERSION||1,biomeVersion:IWC.BIOME_VERSION||1,biome:IWC.biomeArchitectureProfile?.(i)||null,geology:geologyFoundation?.bedrock||null,formation:IWC.GEOLOGY_VERSION>=2?geologyFoundation?.formations?.[0]||null:null,strataCount:IWC.GEOLOGY_VERSION>=2?geologyFoundation?.layers?.length||0:4};g.frustumCulled=false;surface.frustumCulled=false;cliffs.frustumCulled=false;surface.castShadow=true;surface.receiveShadow=true;cliffs.castShadow=true;cliffs.receiveShadow=true;A(surface,cliffs);if(terrain.beach)A(terrain.beach);g.userData.raftFallbackTerrain=[surface,cliffs,...(terrain.beach?[terrain.beach]:[])];
 const civilization=buildCivilization(i,g,R);g.userData.structureColliders=civilization.colliders||[];addWaterfalls(i,g);if(story)addCentralLake(i,g);addIslandGeography(i,g);
 // Ikon landmark cerita lama tetap dipertahankan, sekarang mengikuti tinggi terrain.
 const H=(x,z)=>IWC.terrainHeight(i,x,z);
 if(i===0){const x=-30,z=-4,y=H(x,z);A(M(0x9a9a9a,Y(.5,.9,28,6),x,y+14,z),M(0xc0392b,Y(.62,.7,3,6),x,y+29.5,z),M(0xdddddd,new T.SphereGeometry(2,8,6,0,6.3,0,1.2),x,y+32,z))}
 if(i===1){const x=R*.43,z=7,y=H(x,z),h=M(0x6b4a3a,X(22,7,7),x,y+3.5,z);h.rotation.z=.25;A(h,M(0x555555,Y(.25,.25,16,5),x-4,y+11,z),M(0x555555,Y(.25,.25,12,5),x+4,y+9,z))}
 if(i===2){const y=H(-6,5),f=M(0x8a3a2a,new T.ConeGeometry(4.2,2.4,4),-6,y+4.6,5);f.rotation.y=.78;A(M(0xb08a5a,X(5,3,5),-6,y+1.5,5),f,M(0x7a5632,X(10,.3,2),R*.38,H(R*.38,0)+.2,0))}
 if(i===3)for(let k=0;k<3;k++){const x=-9+k*8,z=6-k*2;A(M(0xf0efe8,X(6,3,3),x,H(x,z)+1.5,z))}
 if(i===4){const x=R*.42,z=10,y=H(x,z);A(M(0x884433,X(30,9,9),x,y+4.5,z),M(0xcccccc,X(8,6,7),x+8,y+10,z),M(0xc03030,Y(1.4,1.4,6,8),x-4,y+12,z))}
 if(i===5){for(let k=0;k<4;k++){const x=Math.cos(k*1.6+.4)*R*.85,z=Math.sin(k*1.6+.4)*R*.85;A(M(0x77777a,new T.ConeGeometry(4,12,6),x,H(x,z)+6,z))}const y=H(-8,-6);A(M(0xffffff,Y(1.4,2,14,8),-8,y+7,-6),M(0xc0392b,Y(1.7,1.7,2,8),-8,y+15.5,-6))}
 if(i===6){for(let k=0;k<8;k++){const x=Math.cos(k*.785)*14,z=Math.sin(k*.785)*14;A(M(0x8d8f93,Y(.9,1,9,6),x,H(x,z)+4.5,z))}A(M(0x2a1a3a,new T.SphereGeometry(3,10,8),0,H(0,0)+7,0,0x331155))}
 if(i===7){const y=H(0,0),r=M(0xffd27a,new T.TorusGeometry(11,.4,6,24),0,y+1.8,0,0xaa7a20);r.rotation.x=Q/2;A(M(0xf4f1e6,new T.SphereGeometry(10,16,10,0,6.3,0,1.57),0,y+1.6,0,0x222018),r);for(let k=0;k<4;k++){const x=Math.cos(k*1.57+.8)*14,z=Math.sin(k*1.57+.8)*14;A(M(0xffffff,Y(1.2,1.5,16,8),x,H(x,z)+8,z))}}
 g.userData.ambientVillagers=civilization.people;g.userData.waterfalls=[];g.traverse(o=>{if(o.userData?.waterfallFlow)g.userData.waterfalls.push(o)});return g}
const IS=ST.map((s,i)=>{const info=IWC.getIsland(i),g=mk(i,info),R=info.radius,nx=0,nz=IWC.coastRadius(i,Math.PI/2)*.78,q={g,R,ch:[],nx,nz,ny:IWC.terrainHeight(i,nx,nz)+3,biome:info.biome,index:i,infinite:false,distance:info.distance,worldX:info.x,name:info.name};g.visible=false;S.add(g);
for(let k=0;k<3;k++){const off=IWC.cacheOffsets(i)[k],x=off.x,z=off.z,y=IWC.terrainHeight(i,x,z),m=M(0x8a5a2b,X(1.8,1.2,1.4),x,y+.8,z,0x553300);m.castShadow=false;g.add(m);q.ch.push({x,z,m,index:k})}
const n=M(0x66e0ff,Y(.45,.45,3.2,8),q.nx,q.ny,q.nz,0x2aa8cc);n.material.transparent=true;n.material.opacity=.65;g.add(n);return q});
const ISLAND_BY_ID=new Map(IS.map(q=>[q.index,q]));const getRuntimeIsland=id=>ISLAND_BY_ID.get(id)||null;window.RAFT_GET_ISLAND=getRuntimeIsland;
// Import the five CC0 island terrain models. Procedural vegetation/resources/fauna,
// landmarks and collision stay owned by Raft and use the same model-derived heightmaps.
// All current gameplay islands are generated from the shared seeded formula world.
// GLB files/loaders stay in the project as legacy assets but are no longer used for island terrain.
window.RAFT_ISLAND_MODELS_READY=Promise.resolve(IS.map(island=>({index:island.index,loaded:false,procedural:true,source:'seeded-noise-formula'}))).then(results=>{
 window.RAFT_ISLAND_MODELS_STATUS=results;
 if(window.console?.info)console.info('[RAFT] Pulau procedural siap: '+results.length+'/'+results.length);
 return results;
});
const SG=window.SGX={D:0,i:0,r:[],cut:[],e:[],pc:{},X:0,H:0,rd:0,tr:.5,th:1,rv:2};let raftRouteMigrationInitialized=false,raftRouteMigrationOffset=0,adminDockTarget=-1;
let lastAppliedVesselHeading=0;
globalThis.vesselFrameFor=function vesselFrameFor(heading=SG.H){return window.RAFT_VESSEL_COORDINATES?.frame({x:cen.x,y:raft.position.y,z:cen.z,heading})||{x:cen.x,y:raft.position.y,z:cen.z,heading};};
globalThis.vesselWorldToLocalPoint=function vesselWorldToLocalPoint(point,heading=SG.H){const f=vesselFrameFor(heading),q=window.RAFT_VESSEL_COORDINATES?.worldToLocal(point,f);if(q)return{x:q.x+cen.x,y:q.y+raft.position.y,z:q.z+cen.z};const a=Number(heading)||0,c=Math.cos(a),sn=Math.sin(a),dx=(Number(point.x)||0)-cen.x,dz=(Number(point.z)||0)-cen.z;return{x:cen.x+c*dx+sn*dz,y:Number(point.y)||0,z:cen.z-sn*dx+c*dz};};
globalThis.vesselLocalToWorldPoint=function vesselLocalToWorldPoint(point,heading=SG.H){const f=vesselFrameFor(heading),q=window.RAFT_VESSEL_COORDINATES?.localToWorld({x:(Number(point.x)||0)-cen.x,y:(Number(point.y)||0)-raft.position.y,z:(Number(point.z)||0)-cen.z},f);if(q)return{x:q.x,y:q.y+raft.position.y,z:q.z};const a=Number(heading)||0,c=Math.cos(a),sn=Math.sin(a),x=(Number(point.x)||0)-cen.x,z=(Number(point.z)||0)-cen.z;return{x:cen.x+c*x-sn*z,y:Number(point.y)||0,z:cen.z+sn*x+c*z};};
globalThis.vesselWorldDirectionToLocal=function vesselWorldDirectionToLocal(direction,heading=SG.H){return window.RAFT_VESSEL_COORDINATES?.worldDirectionToLocal(direction,vesselFrameFor(heading))||{x:direction.x,z:direction.z};};
function vesselOnDeckWorld(point,heading=SG.H){const local=vesselWorldToLocalPoint(point,heading);return !!onRaft(local.x,local.z,.12);}
function applyVesselFrame(){const next=window.RAFT_VESSEL_NAV?.heading(SG.H)||0,old=lastAppliedVesselHeading,delta=window.RAFT_VESSEL_NAV?.angleDelta(old,next)||0;if(Math.abs(delta)>1e-9){const local=vesselWorldToLocalPoint(P.p,old);if(onRaft(local.x,local.z,.18)){const world=vesselLocalToWorldPoint(local,next);P.p.x=world.x;P.p.z=world.z;const c=Math.cos(delta),sn=Math.sin(delta),vx=P.v.x,vz=P.v.z;P.v.x=c*vx-sn*vz;P.v.z=sn*vx+c*vz;P.yaw=window.RAFT_VESSEL_NAV?.heading(P.yaw-delta)??(P.yaw-delta);}window.RAFT_REMOTE_VESSEL_FRAME?.(old,next);lastAppliedVesselHeading=next;}else lastAppliedVesselHeading=next;raft.rotation.y=-next;const pivot=new T.Vector3(cen.x,0,cen.z).applyEuler(raft.rotation);raft.position.x=cen.x-pivot.x;raft.position.z=cen.z-pivot.z;}
window.RAFT_VESSEL_FRAME=Object.freeze({toLocal:vesselWorldToLocalPoint,toWorld:vesselLocalToWorldPoint,toLocalDirection:vesselWorldDirectionToLocal,isOnDeck:vesselOnDeckWorld,apply:applyVesselFrame});
function updateVesselVisuals(dt,windValue){
 const visualCore=window.RAFT_VESSEL_VISUAL_CORE,navCore=window.RAFT_VESSEL_NAV;if(!visualCore||!navCore)return;
 if(vesselHeadingVisual.parent!==raft)raft.add(vesselHeadingVisual);
 vesselHeadingVisual.position.set(cen.x,.2,cen.z);
 const wind=windValue||navCore.sampleWind(SG.X,-SG.D);
 const visual=visualCore.computeVisualState({heading:SG.H,rudder:SG.rd,trim:SG.tr},wind,tm,spd);
 vesselHeadingVisual.rotation.y=0;
 vesselHeadingVisual.userData.wakeStrength=visual.wakeStrength;
 const rudder=vesselHeadingVisual.userData.rudderPivot;if(rudder)rudder.rotation.y=visual.rudderYaw;
 const frameDt=visualCore.clamp(dt,0,.05);
 for(const prop of props){
  const model=prop.mesh;if(!model)continue;
  if(prop.t===17){const pivot=model.userData?.sailPivot,cloth=model.userData?.sailCloth;if(pivot){const current=pivot.rotation.y,target=visual.sailYaw,delta=Math.atan2(Math.sin(target-current),Math.cos(target-current));pivot.rotation.y=current+delta*Math.min(1,frameDt*4.2)}if(cloth)cloth.rotation.z=-.035+visual.sailFlex;}
  else if(prop.t===30){const wheel=model.userData?.helmWheel;if(wheel)wheel.rotation.z+=visual.helmRate*frameDt;}
 }
}
const syncWorldOrigin=()=>{const origin=window.RAFT_NAV_CORE?.worldOriginForRoute(SG.D,SG.X)||{x:SG.X||0,y:0,z:-(SG.D||0)};S.position.set(origin.x,origin.y,origin.z);};
let spd=0,hold=0,lastTxt='';syncWorldOrigin();window.RAFT_ROUTE_ORIGIN=Object.freeze({sync:syncWorldOrigin});window.STX=ST;window.ISX=IS;window.RAFT_ADMIN_ROUTE=Object.freeze({setDockTarget(index){if(!Number.isInteger(index)||index< -1||index>=ST.length)return false;adminDockTarget=index;if(index>=0){SG.i=index;lastTxt='';toast('Admin: rakit diarahkan ke '+ST[index][0]+'.')}return true},getDockTarget(){return adminDockTarget}});
const nav=$('nav')||(()=>{const el=document.createElement('div');el.id='nav';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.appendChild(el);return el})(),sailN=()=>props.filter(p=>p.t===17).length,anchored=()=>props.some(p=>p.t===18);
const loot=(j,c)=>{const L=IWC.cacheReward(j,c),o=[];if(!L)return;for(const k in L){give(k,L[k]);o.push(nm(k)+' ×'+L[k])}toast('Peti: '+o.join(', '));ui()};
let proceduralCacheFlags=Object.create(null);
const syncCacheFlags=(flags,dynamicFlags)=>{if(Array.isArray(flags))SG.e=flags.slice(0,ST.length*3).map(v=>v?1:0);if(dynamicFlags&&typeof dynamicFlags==='object'&&!Array.isArray(dynamicFlags))proceduralCacheFlags=Object.assign(Object.create(null),dynamicFlags);else if(!window.MP&&SG.pc)proceduralCacheFlags=Object.assign(Object.create(null),SG.pc);for(const island of IS){if(!island)continue;for(let c=0;c<3;c++){const chest=island.ch[c];if(!chest)continue;const got=island.index<ST.length?!!SG.e[island.index*3+c]:!!proceduralCacheFlags[island.index+':'+c];chest.m.userData.got=got;chest.m.userData.pending=0;chest.m.visible=!got}}};
window.RAFT_CACHE_SYNC=Object.freeze({apply:syncCacheFlags});
const end=()=>{const e=$('en');e.style.display='flex';e.innerHTML='<h1>TAMAT</h1><p>Kubah Utopia terbuka. Di dalam ada kebun, air jernih, dan ribuan tabung tidur. Suara di radio ternyata mesin yang sama dengan rekaman Dr. Halden, terus memanggil penyintas agar Utopia tidak pernah kosong. Di dinding ada satu tuas: bangunkan semuanya, atau biarkan mereka bermimpi. Rakitmu menunggu di dermaga. Lautan masih terbuka.</p><p>Hari ke-'+dayN+'</p><div><button>Lanjut bermain</button><button>Simpan dan ke menu</button></div>';const b=e.querySelectorAll('button');b[0].onclick=()=>e.style.display='none';b[1].onclick=()=>{saveGame(true);location.reload()}};
const note=j=>{if(SG.r[j])return;SG.r[j]=1;if(j<ST.length)SG.i=Math.max(SG.i,j+1);if(adminDockTarget===j)adminDockTarget=-1;const finalPhase=j===ST.length-1;const e=$('nt');e.innerHTML='<b>'+ST[j][0]+'</b>'+ST[j][4]+(j===0?'<br><br><b>🗺️ PETA NAVIGASI DIPEROLEH</b> · Sekarang peta menampilkan posisi kamu dan pulau-pulau tujuan. Tekan M atau tombol Peta.':'')+(finalPhase?'<br><br><b>ALUR CERITA SELESAI</b> · Delapan pulau cerita sudah dijelajahi. Samudra procedural tetap terbuka dan pulau baru terus dibuat saat kamu berlayar.':'')+'<br><button>Tutup</button>';e.style.display='block';e.querySelector('button').onclick=()=>{e.style.display='none';if(j===7)end()};toast(finalPhase?'🌍 Cerita utama selesai · samudra open world terbuka!':j===0?'🗺️ Peta Navigasi diperoleh!':'Pulau ditemukan · '+ST[j][0]);window.RAFT_EXPLORATION?.publishStory();saveGame(true);if(j===0)refreshMapAccess()};
const nextIslandBlocker=()=>{
 let best=null;
 for(let k=0;k<ST.length;k++){
  if(SG.r[k]&&adminDockTarget!==k)continue;
  const lateral=ST[k][2]-(SG.X||0),clearance=IWC.dockClearance(k,lateral,8);
  if(clearance===null)continue;
  const progress=Math.max(0,ST[k][1]-clearance);
  // Admin travel may skip previous islands without marking their discovery flags.
  if(progress<SG.D-.5&&adminDockTarget!==k)continue;
  if(!best||progress<best.progress)best={index:k,progress,clearance};
 }
 return best;
};
const dockedIslandForPlayer=()=>{
 if(Math.hypot(P.p.x,P.p.z)<=14)return null;
 for(let k=0;k<IS.length;k++){
  const q=IS[k],info=IWC.getIsland(q.index);if(!info)continue;
  if(!q.infinite&&!SG.r[q.index])continue;
  const gx=info.x-(SG.X||0),z=SG.D-info.distance;
  if(IWC.isLand(q.index,P.p.x-gx,P.p.z-z))return q.index;
 }
 return null;
};
const disposeInfiniteIsland=id=>{
 const q=getRuntimeIsland(id);if(!q||!q.infinite)return false;
 window.RAFT_INFINITE_FOLIAGE?.detach?.(id);
 S.remove(q.g);ISLAND_BY_ID.delete(id);const at=IS.indexOf(q);if(at>=0)IS.splice(at,1);
 q.g.traverse?.(o=>{if(o.geometry&&!o.userData?.raftTreeForest&&!o.userData?.decorativeFoliage&&!o.userData?.islandRocks){try{o.geometry.dispose()}catch(_){}}});
 return true;
};
const createInfiniteIsland=(id,info)=>{const g=mk(id,info),q={g,R:info.radius,ch:[],nx:0,nz:0,ny:IWC.terrainHeight(id,0,0)+3,biome:info.biome,index:id,infinite:true,distance:info.distance,worldX:info.x,name:info.name};g.visible=false;g.userData.structureColliders=[];g.userData.ambientVillagers=g.userData.ambientVillagers||[];for(let cacheSlot=0;cacheSlot<3;cacheSlot++){const off=IWC.cacheOffsets(id)[cacheSlot];if(!off)continue;const x=off.x,z=off.z,y=IWC.terrainHeight(id,x,z),mesh=M(0x8a5a2b,X(1.8,1.2,1.4),x,y+.8,z,0x553300);mesh.castShadow=false;g.add(mesh);const claimed=!!proceduralCacheFlags[id+':'+cacheSlot];mesh.userData.got=claimed;mesh.visible=!claimed;q.ch.push({x,z,m:mesh,index:cacheSlot})}S.add(g);IS.push(q);ISLAND_BY_ID.set(id,q);try{window.RAFT_INFINITE_FOLIAGE?.attach?.(q)}catch(error){ISLAND_BY_ID.delete(id);const at=IS.indexOf(q);if(at>=0)IS.splice(at,1);S.remove(g);g.traverse?.(o=>{if(o.geometry)try{o.geometry.dispose()}catch(_){}});throw error}return q};
const openWorldStreaming=window.RAFT_OPEN_WORLD_STREAMING?.create({world:IWC,getCenter:()=>({x:SG.X||0,d:SG.D||0}),getLoaded:()=>IS,isLoaded:id=>ISLAND_BY_ID.has(id),
 createIsland:createInfiniteIsland,
 disposeIsland:disposeInfiniteIsland,intervalMs:850,rangeX:5200,rangeD:5800,maxKeepDistance:9000,maxLoaded:40,maxAddPerTick:1,seed:IWC.DEFAULT_SEED});
if(!openWorldStreaming)throw new Error('open-world-streaming-core.js belum dimuat');
const islandTestCandidates=()=>{const rows=new Map();for(const q of IS){const info=IWC.getIsland(q.index);if(info)rows.set(q.index,info)}const centerX=Number(SG.X)||0,centerD=Number(SG.D)||0;for(const dx of[-12000,-6000,0,6000,12000])for(const dd of[-24000,-16000,-8000,0,8000,16000,24000]){const ids=IWC.nearbyInfiniteIslands(centerX+dx,centerD+dd,6200,6600,IWC.DEFAULT_SEED);for(const id of ids){const info=IWC.getIsland(id);if(info?.infinite)rows.set(id,info)}}return Array.from(rows.values()).map(info=>({id:info.index,index:info.index,name:info.name,biome:info.biome,radius:info.radius,infinite:!!info.infinite}));};
const prepareIslandForTest=id=>{const info=IWC.getIsland(id);if(!info)return null;let q=getRuntimeIsland(id),created=false;if(!q){if(!info.infinite)return null;q=createInfiniteIsland(id,info);created=true}q.g.position.set(info.x-(SG.X||0),(0), (SG.D||0)-info.distance);return {q,info,created};};
window.RAFT_ISLAND_TEST_ACCESS=Object.freeze({candidates:islandTestCandidates,prepare:prepareIslandForTest,restoreCreated(ids){for(const id of Array.isArray(ids)?ids:[])disposeInfiniteIsland(id);},place(id){const info=IWC.getIsland(id),q=getRuntimeIsland(id);if(!info||!q)return false;q.g.position.set(info.x-(SG.X||0),0,(SG.D||0)-info.distance);return true;},get center(){return {x:SG.X||0,d:SG.D||0}},get loadedCount(){return IS.length}});
let streamingBudgetKey='';const ensureInfiniteIslands=()=>{const profile=ROE?.state?.().tier||(COARSE?'balanced':'quality'),budget=RLOD?.budget?.(profile,COARSE);if(budget){const key=[budget.streamingIntervalMs,budget.maxLoadedIslands].join(':');if(key!==streamingBudgetKey){openWorldStreaming.setBudget({intervalMs:budget.streamingIntervalMs,maxLoaded:budget.maxLoadedIslands,maxAddPerTick:1});streamingBudgetKey=key}}return openWorldStreaming.update(performance.now())};
const mod=dt=>{if(!started||paused)return;
 ensureInfiniteIslands();
 const j=Math.min(SG.i,ST.length-1),t=ST[j],campaign=SG.i<ST.length,need=campaign&&t[3]&&!gear[t[3]],blocker=campaign?nextIslandBlocker():null,docked=dockedIslandForPlayer();
 if(blocker&&SG.D>blocker.progress+.5)SG.D=blocker.progress;
 hold=!!docked;
 const engineProp=props.find(p=>p.t===26),engineOn=!!(engineProp&&engineProp.fuel>0),navCore=window.RAFT_VESSEL_NAV;
 const wind=navCore?.sampleWind(SG.X,-SG.D)||{direction:0,speed:5};
 const vessel=navCore?.advance({heading:SG.H,rudder:SG.rd,trim:SG.tr,throttle:SG.th},dt,wind,{sails:sailN(),engineAvailable:engineOn,engineFuel:engineProp?.fuel||0,anchored:anchored()||need||hold,worldX:SG.X,worldD:SG.D});
 let v=vessel?.speed??0;
 const routeAuthority=!window.MP;
 if(vessel&&routeAuthority){
  SG.H=vessel.state.heading;SG.rd=vessel.state.rudder;SG.tr=vessel.state.trim;SG.th=vessel.state.throttle;
  const limit=IWC.INFINITE_WORLD_LIMIT||1450000260;
  SG.X=window.RAFT_NAV_CORE.courseX(SG.X+vessel.dx);
  const nextD=SG.D+vessel.dd;SG.D=Math.max(-limit,Math.min(limit,blocker?Math.min(blocker.progress,nextD):nextD));
  if(engineOn&&vessel.fuelUsed>0)engineProp.fuel=Math.max(0,engineProp.fuel-vessel.fuelUsed);
 }
 syncWorldOrigin();spd=v;applyVesselFrame();updateVesselVisuals(dt,wind);
 for(let n=0;n<IS.length;n++){
  const q=IS[n],info=IWC.getIsland(q.index);if(!info)continue;const id=q.index,z=SG.D-info.distance,gx=info.x-(SG.X||0);q.g.position.set(gx,0,z);
  const islandRange=ROE?.distance('island')||420,camDistance=Math.hypot(gx-C.position.x,z-C.position.z),inRange=camDistance<islandRange+q.R*1.1;
  const lodVisible=!RLOD||RLOD.pointVisible(gx,q.R*.45,z,q.R*1.9,performance.now());q.g.visible=inRange&&(camDistance<q.R*1.35||lodVisible);
  const d=Math.hypot(P.p.x-gx,P.p.z-z),lx=P.p.x-gx,lz=P.p.z-z;
  if(!window.RAFT_CAVE_RUNTIME?.isInside?.(id)&&IWC.isLand(id,lx,lz)){const h=IWC.terrainHeight(id,lx,lz);if(P.p.y<h+.18&&P.vy<=.8){P.p.y=h;P.vy=0;P.gr=1}}
  if(d<q.R){
   if(!q.infinite)for(const c of q.ch)if(!c.m.userData.got&&!c.m.userData.pending&&Math.hypot(P.p.x-gx-c.x,P.p.z-z-c.z)<2.8)window.CN={c,k:id,ci:c.index};
   if(!q.infinite&&!SG.r[id]&&Math.hypot(P.p.x-gx-q.nx,P.p.z-z-q.nz)<3.2)note(id);
   if(q.infinite&&d<q.R*.72&&!q.g.userData.discovered){q.g.userData.discovered=true;toast('🏝 Pulau procedural ditemukan · '+q.name+' · '+(IWC.BIOMES[q.biome]?.name||q.biome));}
  }
 }
 // Village huts and ruin columns are solid to players; admin flight remains noclip.
 if(!(window.RAFT_ADMIN?.isAdmin&&window.RAFT_ADMIN?.flying)&&window.RAFT_ISLAND_COLLISION){
  for(let n=0;n<IS.length;n++){const q=IS[n],gx=q.g.position.x,gz=q.g.position.z,colliders=q.g.userData.structureColliders||[];if(!colliders.length||Math.hypot(P.p.x-gx,P.p.z-gz)>q.R*.98)continue;let lx=P.p.x-gx,lz=P.p.z-gz;for(let pass=0;pass<2;pass++){let changed=false;for(const box of colliders){if(P.p.y>box.topY+.2||P.p.y<box.baseY-.5)continue;const corrected=window.RAFT_ISLAND_COLLISION.resolveCircleAgainstObb(lx,lz,box,.34);if(corrected){lx=corrected.x;lz=corrected.z;changed=true}}if(!changed)break}P.p.x=gx+lx;P.p.z=gz+lz;}
 }
}
const hud=()=>{if(!started){nav.style.display='none';return}refreshMapAccess();const j=Math.min(SG.i,ST.length-1),t=ST[j],go=SG.i<ST.length,need=go&&t[3]&&!gear[t[3]];const blocker=go?nextIslandBlocker():null;
const navCore=window.RAFT_VESSEL_NAV,compass=navCore?.compass(SG.H),wind=navCore?.sampleWind(SG.X,-SG.D);let s='⛵ '+spd.toFixed(1)+' m/d · Haluan '+(compass?.label||'U')+' '+Math.round(compass?.degrees||0)+'° · Angin '+Math.round((wind?.speed||0)*10)/10+' m/s'+(anchored()?' · ⚓ Jangkar':'');
const dock=IWC.dockingProgress(j,ST[j][2]-(SG.X||0),8);s+=go?(need?'\n📡 Butuh '+nm(t[3])+' untuk melanjutkan':'\n🏝 '+t[0]+' · '+Math.max(0,((dock??t[1])-SG.D)|0)+' m ke pantai'+(hold?'\nBerlabuh: jelajahi pulau, baca catatan, lalu kembali ke rakit':(blocker&&SG.D>=blocker.progress-.02?'\nKemudikan ke samping untuk mencapai pantai':(sailN()||gear.mesin?'':'\nBangun Layar atau Mesin agar lebih cepat')))): '\n🌅 Dunia terbuka · pulau procedural tanpa batas · jelajahi samudra';
if(s!==lastTxt){lastTxt=s;nav.textContent=s}nav.style.display='block'};

// F11.9+: peta navigasi 360° dengan pan/zoom lintas wilayah dunia procedural.
let mapOpen=false,mapCanvas=null,mapCtx=null,mapStatus=null,mapCenterX=0,mapCenterD=0,mapZoom=1,mapHasOpened=false,mapDrag=null;
const mapButton=document.createElement('button');mapButton.id='raftMapButton';mapButton.type='button';mapButton.textContent='🗺️';mapButton.setAttribute('aria-label','Buka peta navigasi');mapButton.title='Peta Navigasi';mapButton.style.cssText='display:none;pointer-events:auto;padding:0;border:1px solid #d8bd78;border-radius:14px;background:#123b4b;color:#fff;font:700 22px system-ui;box-shadow:0 4px 14px #0008';document.getElementById('tp')?.appendChild(mapButton);
const mapOverlay=document.createElement('div');mapOverlay.id='raftMapOverlay';mapOverlay.style.cssText='position:fixed;inset:0;z-index:100130;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(0,8,16,.86);font:14px system-ui;color:#fff;pointer-events:auto';
mapOverlay.innerHTML='<section style="width:min(560px,96vw);max-height:94dvh;display:flex;flex-direction:column;gap:8px;background:#102b39;border:1px solid #d3b46d;border-radius:18px;padding:12px;box-shadow:0 18px 55px #000b"><header style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>🗺️ PETA SAMUDRA 360°</b><div style="display:flex;gap:5px;align-items:center"><button id="raftMapZoomOut" type="button" aria-label="Perkecil peta" style="border:0;border-radius:8px;padding:8px 11px;background:#315366;color:white;font-weight:700">−</button><button id="raftMapZoomIn" type="button" aria-label="Perbesar peta" style="border:0;border-radius:8px;padding:8px 11px;background:#315366;color:white;font-weight:700">+</button><button id="raftMapCenter" type="button" style="border:0;border-radius:8px;padding:8px 11px;background:#315366;color:white;font-weight:700">Kapal</button><button id="raftMapClose" type="button" style="border:0;border-radius:9px;padding:8px 12px;background:#315366;color:white;font-weight:700">Tutup ✕</button></div></header><canvas id="raftMapCanvas" width="560" height="650" style="width:100%;max-height:68dvh;object-fit:contain;border-radius:10px;background:#082638;touch-action:none;cursor:grab"></canvas><div id="raftMapStatus" style="font-size:12px;opacity:.86;text-align:center">Geser peta dengan jari atau mouse · zoom dengan roda atau tombol.</div></section>';
document.body.appendChild(mapOverlay);mapCanvas=mapOverlay.querySelector('#raftMapCanvas');mapCtx=mapCanvas.getContext('2d');mapStatus=mapOverlay.querySelector('#raftMapStatus');
function refreshMapAccess(){mapButton.style.display=SG.r[0]?'block':'none';if(!SG.r[0]&&mapOpen)closeMap()}
function drawMap(){if(!mapCtx)return;const g=mapCtx,w=mapCanvas.width,h=mapCanvas.height;g.clearRect(0,0,w,h);g.fillStyle='#082638';g.fillRect(0,0,w,h);for(let x=35;x<w-20;x+=48){g.strokeStyle='rgba(160,210,220,.08)';g.beginPath();g.moveTo(x,18);g.lineTo(x,h-20);g.stroke()}for(let y=35;y<h-20;y+=48){g.strokeStyle='rgba(160,210,220,.08)';g.beginPath();g.moveTo(18,y);g.lineTo(w-18,y);g.stroke()}
 const pos=window.RAFT_NAV_CORE?.mapPosition(SG.D,P.p.z,P.p.x,SG.X)||{x:P.p.x+SG.X,d:SG.D-P.p.z},centerX=mapCenterX,centerD=mapCenterD,halfX=5200/mapZoom,halfD=6000/mapZoom,minX=centerX-halfX,maxX=centerX+halfX,minD=centerD-halfD,maxD=centerD+halfD,px=x=>30+(x-minX)/(maxX-minX)*(w-60),py=d=>h-34-(Math.max(minD,Math.min(maxD,d))-minD)/(maxD-minD)*(h-76);
 g.strokeStyle='rgba(95,197,218,.3)';g.lineWidth=2;g.setLineDash([5,8]);g.beginPath();g.moveTo(px(centerX),18);g.lineTo(px(centerX),h-20);g.stroke();g.setLineDash([]);
 for(let k=0;k<ST.length;k++){const info=IWC.getIsland(k),x=info.x,d=info.distance;if(x<minX||x>maxX||d<minD||d>maxD)continue;const visited=!!SG.r[k],target=k===Math.min(SG.i,ST.length-1);g.beginPath();g.arc(px(x),py(d),target?8:visited?6:4,0,6.283);g.fillStyle=visited?'#62d6a4':target?'#ffd36a':'#7898a7';g.fill();g.strokeStyle=target?'#fff1bd':'rgba(255,255,255,.55)';g.lineWidth=target?2:1;g.stroke();g.fillStyle='#eaf7ff';g.font=target?'bold 12px system-ui':'10px system-ui';g.fillText(ST[k][0],px(x)+9,py(d)+3)}
 const nearby=IWC.nearbyInfiniteIslands(centerX,centerD,halfX,halfD,IWC.DEFAULT_SEED);for(const id of nearby){const island=IWC.getIsland(id);if(!island||island.x<minX||island.x>maxX||island.distance<minD||island.distance>maxD)continue;const size=IWC.islandSize(id),giant=size.sizeClass==='giant',large=size.sizeClass==='large',marker=giant?8:large?7:5;g.beginPath();g.arc(px(island.x),py(island.distance),marker,0,Math.PI*2);g.fillStyle=giant?'#e6b95f':large?'#91c98e':'#4fb7c8';g.fill();g.strokeStyle=giant?'#fff0bc':large?'#d7f0c8':'#bceef4';g.lineWidth=1;g.stroke()}
 if(pos.x>=minX&&pos.x<=maxX&&pos.d>=minD&&pos.d<=maxD){g.save();g.translate(px(pos.x),py(pos.d));g.rotate(SG.H||0);g.fillStyle='#ff5d5d';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(0,-12);g.lineTo(9,9);g.lineTo(0,5);g.lineTo(-9,9);g.closePath();g.fill();g.stroke();g.restore();g.fillStyle='#fff';g.font='bold 11px system-ui';g.fillText('KAMU',px(pos.x)+12,py(pos.d)-8)}
 mapStatus.textContent='Peta 360° dapat digeser · '+nearby.length+' pulau dalam area · zoom '+mapZoom.toFixed(2)+'× · pusat '+Math.round(centerX)+' X / '+Math.round(centerD)+' m · kapal '+Math.round(pos.x)+' / '+Math.round(pos.d);}
function openMap(){if(!SG.r[0])return toast('Peta ditemukan di Menara Radio, pulau pertama.');if(!mapHasOpened){mapCenterX=SG.X||0;mapCenterD=SG.D||0;mapHasOpened=true}mapOpen=true;mapOverlay.style.display='flex';drawMap()}
function closeMap(){mapOpen=false;mapDrag=null;mapCanvas.style.cursor='grab';mapOverlay.style.display='none'}
const setMapZoom=value=>{mapZoom=Math.max(.25,Math.min(12,value));drawMap()};
mapCanvas.addEventListener('pointerdown',e=>{if(e.button!==undefined&&e.button!==0)return;mapDrag={x:e.clientX,y:e.clientY};mapCanvas.setPointerCapture?.(e.pointerId);mapCanvas.style.cursor='grabbing'});
mapCanvas.addEventListener('pointermove',e=>{if(!mapDrag)return;const rect=mapCanvas.getBoundingClientRect(),dx=e.clientX-mapDrag.x,dy=e.clientY-mapDrag.y;mapCenterX-=dx*(10400/mapZoom)/Math.max(1,rect.width-60);mapCenterD+=dy*(12000/mapZoom)/Math.max(1,rect.height-76);mapDrag={x:e.clientX,y:e.clientY};drawMap()});
const stopMapDrag=()=>{mapDrag=null;mapCanvas.style.cursor='grab'};mapCanvas.addEventListener('pointerup',stopMapDrag);mapCanvas.addEventListener('pointercancel',stopMapDrag);mapCanvas.addEventListener('lostpointercapture',stopMapDrag);
mapCanvas.addEventListener('wheel',e=>{e.preventDefault();setMapZoom(mapZoom*Math.exp(-e.deltaY*.0012))},{passive:false});
mapOverlay.querySelector('#raftMapZoomIn').addEventListener('click',()=>setMapZoom(mapZoom*1.35));mapOverlay.querySelector('#raftMapZoomOut').addEventListener('click',()=>setMapZoom(mapZoom/1.35));mapOverlay.querySelector('#raftMapCenter').addEventListener('click',()=>{mapCenterX=SG.X||0;mapCenterD=SG.D||0;drawMap()});
mapButton.addEventListener('click',openMap);mapOverlay.querySelector('#raftMapClose').addEventListener('click',closeMap);mapOverlay.addEventListener('click',e=>{if(e.target===mapOverlay)closeMap()});
const targetCourse=()=>{const j=Math.min(SG.i,ST.length-1);return SG.i<ST.length?(ST[j]?.[2]||0):SG.X||0};
const canPilot=()=>window.RAFT_EXPLORATION?.isHost?.()!==false;
const publishVessel=(course,replaceCourse=false)=>{window.RAFT_EXPLORATION?.publishNavigation?.(course,replaceCourse);window.RAFT_EXPLORATION?.publishStory?.();saveGame(true)};
const setCourse=value=>{if(!canPilot())return toast('Hanya kapten/host yang dapat mengendalikan kapal.');SG.H=window.RAFT_VESSEL_NAV.heading(value);SG.rd=0;publishVessel(SG.H,true);drawMap();return SG.H};
const setRudder=value=>{if(!canPilot())return false;SG.rd=window.RAFT_VESSEL_NAV?.clamp(value,-1,1)||0;publishVessel(null,true);return SG.rd};
const setTrim=value=>{if(!canPilot())return false;SG.tr=window.RAFT_VESSEL_NAV?.clamp(value,0,1)??.5;publishVessel();toast('Trim layar '+Math.round(SG.tr*100)+'%.');return SG.tr};
const setThrottle=value=>{if(!canPilot())return false;SG.th=window.RAFT_VESSEL_NAV?.clamp(value,0,1)??1;publishVessel();toast('Throttle mesin '+Math.round(SG.th*100)+'%.');return SG.th};
window.RAFT_NAV=Object.freeze({canControl:canPilot,setCourse,steer(direction){if(!canPilot())return false;const next=setRudder(Number(direction)<0?-1:1);toast('Kemudi '+(next<0?'kiri':'kanan')+' · tahan sampai kapal mengarah sesuai tujuan.');return true},center(){if(!canPilot())return false;setRudder(0);toast('Kemudi diluruskan.');return true},setRudder,setTrim,setThrottle,align(){if(SG.i>=ST.length){toast('Jelajah bebas aktif · arahkan kapal dengan kemudi.');return true}const j=Math.min(SG.i,ST.length-1),target=ST[j],next=window.RAFT_VESSEL_NAV.courseTo(SG.X,SG.D,target[2],target[1]);if(!canPilot())return false;SG.H=next;SG.rd=0;publishVessel(SG.H,true);toast('Haluan diarahkan ke '+target[0]+'.');return true},getStatus(){const j=Math.min(SG.i,ST.length-1),c=window.RAFT_VESSEL_NAV.compass(SG.H),wind=window.RAFT_VESSEL_NAV.sampleWind(SG.X,-SG.D);return 'Tujuan: '+(SG.i<ST.length?(ST[j]?.[0]||'Samudra'):'Jelajah bebas')+' · '+c.label+' '+Math.round(c.degrees)+'° · angin '+Math.round(wind.speed*10)/10+' m/s · layar '+Math.round(SG.tr*100)+'% · mesin '+Math.round(SG.th*100)+'%'},getCourse(){return SG.H},getState(){return {heading:SG.H,rudder:SG.rd,trim:SG.tr,throttle:SG.th}},getWind(){return window.RAFT_VESSEL_NAV.sampleWind(SG.X,-SG.D)}});
const mapTimer=setInterval(()=>{if(mapOpen)drawMap()},650);
document.addEventListener('keydown',e=>{if(mapOpen){if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeMap()}return}if(e.code==='KeyM'&&SG.r[0]&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();openMap();return}const station=document.getElementById('station'),title=document.getElementById('stationTitle')?.textContent||'';if(station?.style.display==='flex'&&/RODA KEMUDI/.test(title)){if(e.code==='KeyA'||e.code==='ArrowLeft'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)window.RAFT_NAV.steer(-1)}else if(e.code==='KeyD'||e.code==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)window.RAFT_NAV.steer(1)}}},true);
document.addEventListener('keyup',e=>{const station=document.getElementById('station'),title=document.getElementById('stationTitle')?.textContent||'';if(station?.style.display==='flex'&&/RODA KEMUDI/.test(title)&&(e.code==='KeyA'||e.code==='KeyD'||e.code==='ArrowLeft'||e.code==='ArrowRight'))window.RAFT_NAV?.center?.()},true);
const _sd=saveData,_lg=loadGame,_sg=startGame,_st=step;
saveData=function(){const o=_sd();o.vesselFrameVersion=1;SG.rv=2;o.story=JSON.parse(JSON.stringify(SG));return o};
loadGame=function(){const r=_lg.apply(this,arguments);if(r){let d=null,stored=null;try{stored=JSON.parse(localStorage.getItem(SAVE_KEY));d=stored&&stored.story}catch(e){}SG.D=d?+d.D||0:0;SG.i=d?+d.i||0:0;SG.r=d&&Array.isArray(d.r)?d.r.slice(0,ST.length):[];SG.cut=d&&Array.isArray(d.cut)?d.cut.slice(0,MAX_TREE_CUTS):[];SG.e=d&&Array.isArray(d.e)?d.e.slice(0,ST.length*3):[];SG.pc=d&&d.pc&&typeof d.pc==='object'&&!Array.isArray(d.pc)?{...d.pc}:{};SG.X=window.RAFT_NAV_CORE?.courseX(d&&Number.isFinite(d.X)?d.X:0)||0;SG.H=window.RAFT_VESSEL_NAV?.heading(d&&Number.isFinite(d.H)?d.H:0)||0;SG.rd=window.RAFT_VESSEL_NAV?.clamp(d&&Number.isFinite(d.rd)?d.rd:0,-1,1)||0;SG.tr=window.RAFT_VESSEL_NAV?.clamp(d&&Number.isFinite(d.tr)?d.tr:.5,0,1)??.5;SG.th=window.RAFT_VESSEL_NAV?.clamp(d&&Number.isFinite(d.th)?d.th:1,0,1)??1;SG.rv=2;lastAppliedVesselHeading=stored?.vesselFrameVersion===1?SG.H:0;applyVesselFrame();syncWorldOrigin();if(d&&d.rv!==2&&window.RAFT_ISLAND_WORLD?.migrateStory){const migrated=window.RAFT_ISLAND_WORLD.migrateStory(d,P.p.x,P.p.z,SG.X);SG.D=migrated.story.D;raftRouteMigrationOffset=migrated.offset;raftRouteMigrationInitialized=true;try{stored.story={...d,...migrated.story};localStorage.setItem(SAVE_KEY,JSON.stringify(stored))}catch(_){}}else if(d){raftRouteMigrationOffset=0;raftRouteMigrationInitialized=true}else{raftRouteMigrationOffset=0;raftRouteMigrationInitialized=false}syncWorldOrigin();syncCacheFlags(SG.e,SG.pc);refreshMapAccess();window.RAFT_TREE_SYNC?.apply();if(d&&d.rv!==2)saveGame(true)}return r};
startGame=function(){SG.D=0;SG.i=0;SG.r=[];SG.cut=[];SG.e=[];SG.pc={};proceduralCacheFlags=Object.create(null);SG.X=0;SG.H=0;SG.rd=0;SG.tr=.5;SG.th=1;SG.rv=2;lastAppliedVesselHeading=0;raft.rotation.y=0;raft.position.x=0;raft.position.z=0;applyVesselFrame();adminDockTarget=-1;syncWorldOrigin();raftRouteMigrationOffset=0;raftRouteMigrationInitialized=false;closeMap();refreshMapAccess();for(const q of IS)for(const c of q.ch){c.m.userData.got=0;c.m.userData.pending=0;c.m.visible=true}return _sg.apply(this,arguments)};
step=function(dt){_st(dt);try{mod(dt);hud()}catch(e){if(!step.err){step.err=1;console.error(e)}}};
})();

/* ===== Script inline berikutnya ===== */

(()=>{
const NI={tangan:['👊','Tangan Kosong'],belati:['🔪','Belati'],pedang:['🗡️','Pedang Kayu'],pedangbesi:['⚔️','Pedang Besi'],kerangbakar:['🐚','Kerang Bakar'],pepesikan:['🍲','Pepes Ikan'],supkentang:['🥣','Sup Kentang'],nasikelapa:['🍚','Nasi Kelapa'],saladbuah:['🥗','Salad Buah'],ikanasap:['🍢','Ikan Asap'],bahanbakar:['⛽','Bahan Bakar'],panah:['🏹','Anak Panah'],panahbesi:['🎯','Panah Baja'],parang:['🔪','Parang'],tombak:['🔱','Tombak'],kapak:['🪓','Kapak'],kapakbesi:['🪓','Kapak Baja'],beliung:['⛏️','Beliung'],beliungbesi:['⛏️','Beliung Besi'],tombakbesi:['🗡️','Tombak Besi'],busur:['🏹','Busur'],zirah:['🛡️','Zirah Rakit'],zirahkuat:['🛡️','Zirah Tebal']};
for(const k in NI){NM[k]=NI[k][0]+' '+NI[k][1];const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');g.font='128px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(NI[k][0],96,104);IC[k]=c.toDataURL()}
Object.assign(CAT,{kerangbakar:'c',pepesikan:'c',supkentang:'c',nasikelapa:'c',saladbuah:'c',ikanasap:'c',bahanbakar:'a',panah:'d',panahbesi:'d'});
Object.assign(FOOD,{kerangbakar:[20,0,'Kerang bakar gurih!',4,8],pepesikan:[48,10,'Pepes ikan harum!',14,18],supkentang:[38,25,'Sup kentang hangat!',8,18],nasikelapa:[55,30,'Nasi kelapa mengenyangkan!',12,22],saladbuah:[30,25,'Salad buah segar!',5,16],ikanasap:[26,0,'Ikan asap awet!',4,12]});
const R2=(id,n,cat,d,c,o)=>RC.push(Object.assign({id,n,cat,d,c},o)),F='Food & Water',G=(id,n,d,c)=>R2(id,n,'Perlengkapan',d,c,{tb:1,once:1});
R2('kerangbakar','Kerang Bakar',F,'Kerang yang dipanggang di atas api kecil.',{kerang:1,kayu:1});
R2('pepesikan','Pepes Ikan',F,'Ikan dibungkus daun lalu dikukus. Sangat mengenyangkan.',{ikan:2,daun:2,kayu:1});
R2('supkentang','Sup Kentang',F,'Sup hangat dari kentang dan bit.',{kentang:2,bit:1,air:1,kayu:1});
R2('nasikelapa','Nasi Kelapa',F,'Hidangan berat penambah tenaga.',{kelapa:2,ikanmatang:1});
R2('saladbuah','Salad Buah',F,'Buah segar yang menyegarkan.',{nanas:1,mangga:2});
R2('ikanasap','Ikan Asap ×2',F,'Ikan awet hasil pengasapan.',{ikan:2,kayu:1},{out:2});
R2('bahanbakar','Bahan Bakar ×2','Teknologi','Bahan bakar nabati untuk Mesin Kapal.',{rumputlaut:2,kelapa:1},{out:2,tb:1});
R2('kapakbesi','Kapak Baja','Perlengkapan','Kapak upgrade untuk workshop.',{kayu:2,ingotbesi:3,tali:2},{tb:1,once:1});
R2('beliung','Beliung','Perlengkapan','Beliung untuk menambang mineral di goa.',{kayu:3,ingotbesi:2,tali:2},{tb:1,once:1});
R2('beliungbesi','Beliung Besi','Perlengkapan','Beliung yang lebih awet untuk menambang.',{kayu:2,ingotbesi:4,tali:2},{tb:1,once:1,reqGear:['beliung']});
R2('panah','Anak Panah ×5','Perlengkapan','Amunisi untuk Busur.',{kayu:2,besi:1,bulu:1},{out:5,tb:1});
R2('panahbesi','Panah Baja ×4','Perlengkapan','Amunisi Busur yang lebih kuat.',{kayu:2,ingotbesi:1,bulu:2},{out:4,tb:1});
G('parang','Parang','Senjata jarak dekat yang cepat.',{kayu:3,besi:2,tali:1});
G('tombak','Tombak','Jangkauan panjang untuk menusuk hiu.',{kayu:4,besi:2,tali:2});
G('kapak','Kapak','Pukulan berat, lambat.',{kayu:3,ingotbesi:2,tali:2});G('belati','Belati','Cepat, damage kecil.',{kayu:2,besi:2,tali:1});G('pedang','Pedang Kayu','Seimbang, jangkauan sedang.',{kayu:5,besi:2,tali:2});G('pedangbesi','Pedang Besi','Tajam dan kuat.',{kayu:3,ingotbesi:4,tali:2});
G('tombakbesi','Tombak Besi','Tombak terkuat dengan mata logam.',{kayu:3,ingotbesi:3,tali:2});
G('busur','Busur','Senjata jarak jauh. Butuh Anak Panah.',{kayu:3,tali:4,daun:2});
G('zirah','Zirah Rakit','Mengurangi 40% kerusakan gigitan hiu.',{plastik:10,besi:6,tali:4});
if(!ItemSystem.registerRecipes(RC.map(r=>({id:r.id,out:r.id,cost:r.c,quantity:r.out||1,equipment:!!r.once,category:r.cat,station:r.tb?'workbench':'hand',requiresGear:r.reqGear||[]}))))console.error('[Bagian 2] Ada resep yang tidak cocok dengan katalog item.');
// senjata: id, damage, jangkauan, jeda
const FIST=['tangan',8,2.8,.6],WP=[['parang',14,3.4,.45],['tombak',20,4.6,.7],['kapak',26,3.4,.9],['kapakbesi',32,3.5,.85],['beliung',9,2.9,.75],['beliungbesi',13,3.0,.68],['tombakbesi',34,4.8,.8],['busur',0,0,.9],['belati',10,2.8,.28],['pedang',22,3.8,.45],['pedangbesi',36,4.0,.5]];
const caveEnterButton=document.createElement('button');caveEnterButton.id='raftCaveEnter';caveEnterButton.type='button';caveEnterButton.textContent='🕳️ Masuk Goa [E]';caveEnterButton.style.cssText='position:fixed;z-index:100003;left:50%;bottom:calc(202px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;pointer-events:auto;padding:10px 15px;border:1px solid #9b9b91;border-radius:12px;background:#273239;color:#fff;font:700 14px system-ui';document.body.appendChild(caveEnterButton);
const caveMineButton=document.createElement('button');caveMineButton.id='raftCaveMine';caveMineButton.type='button';caveMineButton.textContent='⛏️ Pukul Urat [J]';caveMineButton.style.cssText='position:fixed;z-index:100003;left:50%;bottom:calc(148px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;pointer-events:auto;padding:10px 15px;border:1px solid #d6b36b;border-radius:12px;background:#4a3822;color:#fff;font:700 14px system-ui';document.body.appendChild(caveMineButton);
const resourceMineButton=document.createElement('button');resourceMineButton.id='raftResourceMine';resourceMineButton.type='button';resourceMineButton.textContent='⛏️ Tambang Singkapan [J]';resourceMineButton.style.cssText='position:fixed;z-index:100003;left:50%;bottom:calc(148px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;pointer-events:auto;padding:10px 15px;border:1px solid #c2a36f;border-radius:12px;background:#39362b;color:#fff;font:700 14px system-ui';document.body.appendChild(resourceMineButton);
const caveInfo=document.createElement('div');caveInfo.id='raftCaveInfo';caveInfo.style.cssText='position:fixed;z-index:100002;top:calc(64px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);display:none;max-width:min(86vw,330px);padding:8px 12px;border:1px solid #72817b;border-radius:10px;background:#111b1de8;color:#edf4ed;text-align:center;font:600 12px/1.4 system-ui;white-space:pre-line;pointer-events:none;box-shadow:0 4px 16px #0006';document.body.appendChild(caveInfo);
let nextCaveMineAt=0;
const caveAction=()=>{const active=window.RAFT_CAVE_RUNTIME?.getActive?.();if(active)return window.RAFT_CAVE_RUNTIME.exit();return window.RAFT_CAVE_RUNTIME?.enter?.()};
const mineCave=()=>{if(!started||menu||paused)return;const now=performance.now();if(now<nextCaveMineAt)return;const active=window.RAFT_CAVE_RUNTIME?.getActive?.();if(!active)return toast('Masuk ke goa terlebih dahulu.');const target=window.RAFT_CAVE_RUNTIME.nearestNode();if(!target)return toast('Arahkan crosshair ke urat mineral yang dekat.');const list=owned(),weapon=list.length?list[cur%list.length][0]:null;if(!['beliung','beliungbesi'].includes(weapon)||!gear[weapon])return toast('Pilih Beliung atau Beliung Besi dengan tombol G.');const payload={island:active.island,caveId:active.cave.id,nodeId:target.spec.id,weapon};if(window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('mineCave',payload);if(!request)return toast('Inventaris server belum siap.');nextCaveMineAt=now+window.RAFT_CAVE_CORE.MINING_COOLDOWN_MS;toast('⛏️ Mengayunkan beliung…');return}const state=window.RAFT_CAVE_RUNTIME.progress||{},hit=window.RAFT_CAVE_CORE.applyHit(state,payload.island,payload.caveId,payload.nodeId);if(!hit.ok)return toast(hit.reason);if(hit.reward){const added=ItemSystem.pickup(inv,hit.reward.itemId,hit.reward.quantity,{capacity:ItemSystem.DEFAULT_CAPACITY});if(!added.ok)return toast('Tas penuh. Kosongkan ruang sebelum menambang urat ini.');Object.keys(inv).forEach(id=>{if(!Object.prototype.hasOwnProperty.call(added.inventory,id))delete inv[id]});Object.assign(inv,added.inventory)}nextCaveMineAt=now+window.RAFT_CAVE_CORE.MINING_COOLDOWN_MS;window.RAFT_CAVE_RUNTIME.applyMining(hit.update);wearEquipment(weapon,1);if(hit.reward)toast('⛏️ Mendapat '+NM[hit.reward.itemId]+' ×'+hit.reward.quantity);else toast('⛏️ Urat mineral retak · pukulan '+hit.update.hits+'/'+hit.update.hitsRequired);ui()};
const mineResource=()=>{if(!started||menu||paused)return;const now=performance.now();if(now<nextCaveMineAt)return;const target=window.RAFT_RESOURCE_RUNTIME?.nearestNode();if(!target)return toast('Arahkan crosshair ke singkapan mineral yang dekat.');const list=owned(),weapon=list.length?list[cur%list.length][0]:null;if(!['beliung','beliungbesi'].includes(weapon)||!gear[weapon])return toast('Pilih Beliung atau Beliung Besi dengan tombol G.');const payload={island:target.island,nodeId:target.node.spec.id,weapon};if(window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('mineResource',payload);if(!request)return toast('Inventaris server belum siap.');nextCaveMineAt=now+window.RAFT_RESOURCE_NODE_CORE.MINING_COOLDOWN_MS;toast('⛏️ Menambang singkapan mineral…');return}const state=window.RAFT_RESOURCE_RUNTIME.progress||{},hit=window.RAFT_RESOURCE_NODE_CORE.applyHit(state,payload.island,payload.nodeId);if(!hit.ok)return toast(hit.reason);if(hit.reward){const added=ItemSystem.pickup(inv,hit.reward.itemId,hit.reward.quantity,{capacity:ItemSystem.DEFAULT_CAPACITY});if(!added.ok)return toast('Tas penuh. Kosongkan ruang sebelum mengambil mineral.');Object.keys(inv).forEach(id=>{if(!Object.prototype.hasOwnProperty.call(added.inventory,id))delete inv[id]});Object.assign(inv,added.inventory)}nextCaveMineAt=now+window.RAFT_RESOURCE_NODE_CORE.MINING_COOLDOWN_MS;window.RAFT_RESOURCE_RUNTIME.applyMining(hit.update);wearEquipment(weapon,1);if(hit.reward)toast('⛏️ Mendapat '+NM[hit.reward.itemId]+' ×'+hit.reward.quantity);else toast('⛏️ Singkapan retak · pukulan '+hit.update.hits+'/'+hit.update.hitsRequired);ui()};
caveEnterButton.addEventListener('click',caveAction);caveMineButton.addEventListener('click',mineCave);resourceMineButton.addEventListener('click',mineResource);
addEventListener('keydown',event=>{if(event.repeat||!started||menu||paused)return;if(event.code==='KeyE'){const active=window.RAFT_CAVE_RUNTIME?.getActive?.(),near=window.RAFT_CAVE_RUNTIME?.nearestCave?.();if(active||near){event.preventDefault();event.stopImmediatePropagation();caveAction()}}else if(event.code==='KeyJ'&&window.RAFT_CAVE_RUNTIME?.getActive?.()){event.preventDefault();event.stopImmediatePropagation();mineCave()}else if(event.code==='KeyJ'){event.preventDefault();event.stopImmediatePropagation();mineResource()}},true);
setInterval(()=>{const active=window.RAFT_CAVE_RUNTIME?.getActive?.(),near=window.RAFT_CAVE_RUNTIME?.nearestCave?.(),node=active?window.RAFT_CAVE_RUNTIME.nearestNode():null,canExit=!!(active&&window.RAFT_CAVE_RUNTIME.canExit?.());const ready=!!(started&&!menu&&!paused);caveEnterButton.style.display=ready&&(active?canExit:!!near)?'block':'none';caveEnterButton.textContent=active?'↥ Naik Terowongan [E]':'🕳️ Masuk Goa [E]';caveMineButton.style.display=ready&&!!active&&!!node?'block':'none';const resourceNode=ready&&!active?window.RAFT_RESOURCE_RUNTIME?.nearestNode?.():null;resourceMineButton.style.display=!!resourceNode?'block':'none';resourceMineButton.disabled=performance.now()<nextCaveMineAt;caveMineButton.disabled=performance.now()<nextCaveMineAt;
 if(ready&&active){caveInfo.style.display='block';if(node){const key=window.RAFT_CAVE_CORE.keyFor(active.island,active.cave.id,node.spec.id),state=window.RAFT_CAVE_RUNTIME.progress[key]||{hits:0};const item=window.RAFT_ITEMS?.items?.[node.spec.itemId],label=item?.name||NM[node.spec.itemId]||node.spec.itemId;caveInfo.textContent='⛏️ '+label+' · Retak '+state.hits+'/'+node.spec.hitsRequired+'\nKetuk tombol gali beberapa kali untuk mengambil mineral.'}else caveInfo.textContent='GOA BAWAH TANAH\nArahkan crosshair ke urat mineral. '+(canExit?'Tangga keluar siap digunakan.':'Cari tangga kayu di ujung ruang untuk kembali ke permukaan.')}else if(resourceNode){const spec=resourceNode.node.spec,key=window.RAFT_RESOURCE_NODE_CORE.keyFor(resourceNode.island,spec.id),state=window.RAFT_RESOURCE_RUNTIME.progress[key]||{hits:0};const item=window.RAFT_ITEMS?.items?.[spec.itemId],label=item?.name||NM[spec.itemId]||spec.itemId;caveInfo.style.display='block';caveInfo.textContent='🪨 '+label+' · '+(spec.rarity||spec.grade)+' · Retak '+state.hits+'/'+spec.hitsRequired+'\n'+spec.biome+' / '+spec.hostRock+' · Gunakan beliung untuk menambang.'}else caveInfo.style.display='none'
},220);

let cur=0,cd=0,pb=0,fT=0,sT=0,mg=null,mf=0,ws=null,ct=0,fr=0;const sh={hp:100,dead:0,flee:0},AR=[],RP={},CH=[];
// Chat input is part of the game HUD. Create a safe fallback for stale/custom HTML pages.
const ci=$('ci')||(()=>{const input=document.createElement('input');input.id='ci';input.type='text';input.maxLength=120;input.placeholder='Ketik pesan lalu Enter';input.setAttribute('aria-label','Pesan chat');document.body.appendChild(input);return input})();
const touch2=document.body.classList.contains('t');
const M=(c,g,x,y,z)=>{const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m},owned=()=>[FIST,...WP.filter(w=>gear[w[0]])],mx=()=>80+40*(DF.k||1);
const hit=d=>{if(window.RAFT_ITEM_TX?.online())return;sh.hp-=d;sh.flee=4;toast('Kena! −'+d);if(sh.hp<=0){sh.dead=75;shark.visible=false;give('ikan',3);give('kulit',1);ui();toast('🦈 Hiu tumbang! Dapat Ikan ×3 dan Kulit ×1')}};
window.RAFT_SHARK_SYNC={apply(state){if(!state)return;const target={x:Number(state.x)||0,z:Number(state.z)||0,ry:Number(state.ry)||0};if(!shark.userData.netReady){shark.position.x=target.x;shark.position.z=target.z;shark.rotation.y=target.ry;shark.userData.netReady=true}else shark.userData.netTarget=target;sh.hp=Number.isFinite(state.hp)?state.hp:100;sh.dead=state.deadUntil>Date.now()?(state.deadUntil-Date.now())/1000:0;shark.visible=sh.dead<=0},attack:()=>false};
const atk=()=>{if(!started||paused||menu||cd>0)return;const o=owned(),w=o[cur%o.length],dir=C.getWorldDirection(V());cd=w[3];
if(w[0]=='busur'){const a=inv.panahbesi>0?'panahbesi':inv.panah>0?'panah':0;if(!a){cd=0;return toast('Anak panah habis.')}const online=!!window.RAFT_ITEM_TX?.online();if(!online){inv[a]--;wearEquipment('busur',1)}ui();const m=M(0xd9c08a,new T.BoxGeometry(.04,.04,.9),C.position.x,C.position.y,C.position.z);m.position.addScaledVector(dir,1);S.add(m);AR.push({m,v:dir.clone().multiplyScalar(42),dmg:a=='panahbesi'?30:18,weapon:'busur',ammo:a,t:3});return}
const mobHit=!!(window.MON&&MON.melee(C.position,dir,w[2],w[1],w[0]));const to=shark.position.clone().sub(C.position),d=to.length(),sharkHit=!!(shark.visible&&d<w[2]+1.3&&to.normalize().dot(dir)>.5);if(sharkHit){if(window.RAFT_ITEM_TX?.online())window.RAFT_SHARK_SYNC?.attack(w[0]);else hit(w[1])}if(!mobHit&&!sharkHit)toast(w[0]==='tangan'?'👊 Tidak ada target di depanmu.':'Tidak ada target dalam jangkauan.');else if(sharkHit&&!mobHit)wearEquipment(w[0],1);else if(!window.RAFT_ITEM_TX?.online())wearEquipment(w[0],1);return mobHit||sharkHit};
const cyc=()=>{const o=owned();if(!o.length)return;cur=(cur+1)%o.length;toast('Senjata: '+nm(o[cur][0]))};
// motor
const mkM=()=>{const g=new T.Group(),p=new T.Group();g.add(M(0x2b2f35,new T.BoxGeometry(.6,.6,.6),0,.5,0),M(0xc0392b,new T.BoxGeometry(.64,.25,.64),0,.9,0),M(0x555a60,new T.CylinderGeometry(.06,.06,1.1,6),0,-.1,.1));for(let k=0;k<3;k++){const b=M(0x888d93,new T.BoxGeometry(.7,.08,.18),0,0,0);b.rotation.z=k*2.09;p.add(b)}p.position.set(0,-.65,.1);g.add(p);g.userData.p=p;return g};
const mtr=()=>{if(!mg)mg=mkM();if(mg.parent!==raft)raft.add(mg);let b=null;cells.forEach((_,k)=>{const[i,j]=k.split(',').map(Number);if(!b||j>b[1])b=[i,j]});if(b)mg.position.set(b[0]*TS,.2,b[1]*TS+TS/2+.35)};
// multiplayer
const log=m=>{CH.push(m);if(CH.length>5)CH.shift();$('cl2').textContent=CH.join('\n');clearTimeout(ct);ct=setTimeout(()=>{CH.length=0;$('cl2').textContent=''},15000)};
const av=(id,n)=>{const g=new T.Group();g.add(M(new T.Color('hsl('+(id*47)%360+',60%,50%)'),new T.CylinderGeometry(.28,.28,.8,8),0,.85,0),M(0x2b3a55,new T.CylinderGeometry(.1,.1,.45,6),-.13,.225,0),M(0x2b3a55,new T.CylinderGeometry(.1,.1,.45,6),.13,.225,0),M(0xf1c9a0,new T.SphereGeometry(.24,8,6),0,1.5,0));const cv=document.createElement('canvas');cv.width=256;cv.height=64;const x=cv.getContext('2d');x.font='700 30px system-ui';x.textAlign='center';x.lineWidth=5;x.strokeStyle='#000';x.fillStyle='#fff';x.strokeText(n,128,42);x.fillText(n,128,42);const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(cv),depthTest:false}));s.scale.set(2,.5,1);s.position.y=2.2;g.add(s);S.add(g);return g};
const up=m=>{let r=RP[m.id];if(!r)r=RP[m.id]={g:av(m.id,String(m.n||'Pemain').slice(0,16))};r.x=+m.x||0;r.y=+m.y||0;r.z=+m.z||0;if(r.g.position.lengthSq()==0)r.g.position.set(r.x,r.y,r.z)};
window.RAFT_REMOTE_VESSEL_FRAME=(oldHeading,newHeading)=>{const frame=window.RAFT_VESSEL_FRAME;if(!frame)return;for(const id in RP){const r=RP[id],point={x:r.x,y:r.y,z:r.z};if(!frame.isOnDeck(point,oldHeading))continue;const local=frame.toLocal(point,oldHeading),world=frame.toWorld(local,newHeading);r.x=world.x;r.z=world.z;r.g.position.x=world.x;r.g.position.z=world.z;r._roePosAt=performance.now()}};
const drop=()=>{for(const k in RP){S.remove(RP[k].g);GFX.disposeTree(RP[k].g);delete RP[k]}};
function conn(){const u=new URLSearchParams(location.search),q=u.get('mp');if(!(window.MP||q!==null))return;
// WebSocket harus memakai endpoint Raft yang sama dengan route yang diizinkan server.
// Sebelumnya klien memakai root '/' sehingga server menolak handshake dan overlay terus menunggu.
const endpoint=q&&/^wss?:/.test(q)?q:(location.protocol=='https:'?'wss://':'ws://')+location.host+'/game/raft/';
try{ws=new WebSocket(endpoint)}catch(e){ws=null;return}
ws.onopen=()=>{const n=u.get('name');if(n)ws.send(JSON.stringify({t:'n',n}))};
ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}if(m.t=='hi')(m.o||[]).forEach(up);else if(m.t=='p')up(m);else if(m.t=='q'){const r=RP[m.id];if(r){S.remove(r.g);GFX.disposeTree(r.g);delete RP[m.id]}}else if(m.t=='c')log(String(m.n).slice(0,16)+': '+String(m.m).slice(0,120))};
ws.onclose=()=>{ws=null;drop();setTimeout(conn,4000)};ws.onerror=()=>{}}
window.WSX=()=>ws;const online=()=>ws&&ws.readyState==1,openC=()=>{if(!online())return toast('Multiplayer tidak terhubung.');ci.style.display='block';ci.focus()};
ci.onkeydown=e=>{e.stopPropagation();if(e.key=='Enter'){const t=ci.value.trim();if(t&&online()){if(t.startsWith('/'))ws.send(JSON.stringify({t:'A',cmd:t}));else ws.send(JSON.stringify({t:'c',m:t}))}else if(t.startsWith('/'))toast('Command admin membutuhkan koneksi server.');ci.value='';ci.style.display='none';ci.blur()}else if(e.key=='Escape'){ci.style.display='none';ci.blur()}};
window.RAFT_COMBAT=Object.freeze({currentWeapon:()=>{const list=owned();return list.length?list[cur%list.length][0]:null},hasWeapon:id=>!!gear[id]});
addEventListener('keydown',e=>{if(!started||paused||menu||e.target===ci)return;if(e.code=='KeyF')atk();else if(e.code=='KeyG')cyc();else if(e.code=='KeyT'){e.preventDefault();openC()}});
$('ma').onclick=atk;$('mg2').onclick=cyc;$('mc').onclick=openC;
const wp=$('wp');let last='';
const hd=()=>{if(!started){wp.style.display='none';return}const o=owned(),w=o.length?o[cur%o.length][0]:0,axeReady=w==='kapak'||w==='kapakbesi';let s=w?NI[w][0]+' '+NI[w][1]+(w=='busur'?'  🏹 '+((inv.panah|0)+(inv.panahbesi|0)):'')+(touch2?'':'  [F] serang · [G] ganti'+(axeReady?' · [H] tebang':(w==='beliung'||w==='beliungbesi'?' · [J] gali mineral':''))):'';
if(gear.mesin){const engineFuel=Math.max(0,Number(props.find(p=>p.t===26)?.fuel)||0);s+='\n⛽ Mesin '+Math.ceil(engineFuel)+' dtk'+(mf?'':' · mesin mati')}if(online())s+='\n👥 '+(Object.keys(RP).length+1)+' pemain'+(touch2?'':' · [T] chat');if(sh.dead)s+='\n🦈 Hiu muncul lagi '+Math.ceil(sh.dead)+'d';
if(s!==last){last=s;wp.textContent=s}wp.style.display=s?'block':'none';for(const b of['ma','mg2'])$(b).style.display=touch2&&o.length?'block':'none';const chopButton=$('bChop');if(chopButton)chopButton.style.display=touch2&&axeReady?'block':'none';$('mc').style.display=touch2&&online()?'block':'none'};
const _s2=step;
step=function(dt){_s2(dt);try{if(!started||paused){hd();return}
cd=Math.max(0,cd-dt);const activeEngine=props.find(p=>p.t===26);mf=!!(gear.mesin&&activeEngine&&Number(activeEngine.fuel)>0&&!props.some(p=>p.t===18));window.MO=mf?1:0;
if(gear.mesin){if(!mg||(++fr%60==0))mtr();mg.visible=true;mg.userData.p.rotation.z+=dt*(mf?30:0)}else if(mg)mg.visible=false;
if(!window.RAFT_ITEM_TX?.online()&&sh.dead>0){sh.dead-=dt;if(sh.dead<=0){sh.dead=0;sh.hp=mx();shark.visible=true}}if(!window.RAFT_ITEM_TX?.online()&&sh.flee>0)sh.flee-=dt;
if(!window.RAFT_ITEM_TX?.online()&&(sh.dead>0||sh.flee>0)){const dx=shark.position.x-P.p.x,dz=shark.position.z-P.p.z,d=Math.hypot(dx,dz)||1,r=Math.max(d,sh.dead>0?260:24);shark.position.x=P.p.x+dx/d*r;shark.position.z=P.p.z+dz/d*r}
if(gear.zirah&&bite>1.15&&pb<=1.15)st.hp=Math.min(100,st.hp+DF.bd*.4);pb=bite;
for(let i=AR.length-1;i>=0;i--){const a=AR[i];a.v.y-=9*dt;a.m.position.addScaledVector(a.v,dt);a.m.lookAt(a.m.position.clone().add(a.v));a.t-=dt;if(window.MON&&MON.arrow(a.m.position,a.dmg,a.weapon,a.ammo))a.t=0;if(shark.visible&&a.m.position.distanceTo(shark.position)<1.7){if(window.RAFT_ITEM_TX?.online())window.RAFT_SHARK_SYNC?.attack('busur',a.ammo);else hit(a.dmg);a.t=0}if(a.t<=0||a.m.position.y<-.4){S.remove(a.m);AR.splice(i,1)}}
for(const k in RP){const r=RP[k],remoteNow=performance.now(),distance=Math.hypot(r.x-P.p.x,r.z-P.p.z),inRange=!ROE||distance<=ROE.distance('remotePlayer');r.g.visible=inRange;if(!inRange)continue;if(RLOD&&!RLOD.objectVisible(r.g,1.8))continue;const cadence=ROE?.intervalForDistance('remotePlayer',distance)||0;if(ROE&&!ROE.shouldUpdate('remote-position:'+k,remoteNow,cadence))continue;const elapsed=r._roePosAt?Math.min(.25,(remoteNow-r._roePosAt)/1000):dt;r._roePosAt=remoteNow;const e=1-Math.exp(-Math.max(.001,elapsed)*10);r.g.position.x+=(r.x-r.g.position.x)*e;r.g.position.y+=(r.y-r.g.position.y)*e;r.g.position.z+=(r.z-r.g.position.z)*e}
sT+=dt;if(sT>.1&&online()){sT=0;ws.send(JSON.stringify({t:'s',x:+P.p.x.toFixed(2),y:+P.p.y.toFixed(2),z:+P.p.z.toFixed(2),r:+P.yaw.toFixed(2),safe:raftSafeSurface}))}
hd()}catch(e){if(!step.e2){step.e2=1;console.error(e)}}};
conn();
})();

/* ===== Script inline berikutnya ===== */

// ===== MULTIPLAYER v2: nama + cookie, rakit bersama, monster pulau =====
(()=>{
if(!window.MP)return;
const $$=i=>document.getElementById(i),gc=k=>{const m=document.cookie.split('; ').find(c=>c.startsWith(k+'='));return m?decodeURIComponent(m.slice(k.length+1)):''};
{const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');g.font='128px serif';g.textAlign='center';g.textBaseline='middle';g.fillText('🥩',96,104);IC.daging=c.toDataURL();NM.daging='🥩 Daging Mentah';CAT.daging='c';FOOD.daging=[22,0,'Daging mentah, lumayan mengenyangkan!',2,4]}
let sock=null,joined=false,mt={},MN={},isl=-1,sentIsl=false,lh='',seen=0,a1=0,a2=0,a3=0,a4=0,a5=0,worldRev=0,hostId=0,selfId=0;
const send=o=>{if(sock&&sock.readyState==1)sock.send(JSON.stringify(o))};
if(window.RAFT_SHARK_SYNC)window.RAFT_SHARK_SYNC.attack=(weapon,ammo)=>send({t:'h',target:'shark',weapon,ammo});
let serverInventoryState=null,serverInventoryRevision=0,serverInventoryReady=false,itemTxInFlight=null,itemTxLastSent=0,itemTxTimer=0;
const itemTxPending=new Map(),itemTxQueue=[];
const itemRequestId=()=>{try{return crypto.randomUUID().replace(/-/g,'')}catch(_){return 'rq'+Date.now().toString(36)+Math.random().toString(36).slice(2,20)}};
function flushItemTxQueue(){if(itemTxInFlight||!joined||!sock||sock.readyState!==1||!serverInventoryReady||!itemTxQueue.length)return;const wait=190-(Date.now()-itemTxLastSent);if(wait>0){if(!itemTxTimer)itemTxTimer=setTimeout(()=>{itemTxTimer=0;flushItemTxQueue()},wait);return}const request=itemTxQueue.shift();if(!Number.isSafeInteger(request.baseRevision))request.baseRevision=serverInventoryRevision;itemTxInFlight=request.requestId;itemTxLastSent=Date.now();const pending=itemTxPending.get(request.requestId);if(pending)pending.request=request;send(request)}
function applyServerInventory(message){if(!message||typeof message!=='object')return false;const state=message.inventoryState;if(state&&window.RAFT_ITEM_INVENTORY?.validate(state)){serverInventoryState=state;serverInventoryRevision=state.revision;serverInventoryReady=true}if(message.inventory&&typeof message.inventory==='object'){Object.keys(inv).forEach(k=>delete inv[k]);Object.assign(inv,message.inventory)}if(message.durability&&typeof message.durability==='object'){Object.keys(durability).forEach(k=>delete durability[k]);Object.assign(durability,message.durability)}if(message.gear&&typeof message.gear==='object')Object.assign(gear,message.gear);if(Number.isSafeInteger(message.revision))serverInventoryRevision=message.revision;if(message.inventoryState||message.inventory){saveGame(true);ui();flushItemTxQueue()}return true}
function requestItemTransaction(action,payload={}){if(!joined||!sock||sock.readyState!==1||!serverInventoryReady||itemTxQueue.length>=64)return false;const requestId=itemRequestId();const request={t:'IT',requestId,baseRevision:null,action,...payload};if(itemTxPending.has(requestId))return false;itemTxPending.set(requestId,{action,createdAt:Date.now(),dropId:payload.dropId,pickupMethod:payload.pickupMethod,island:payload.island,slot:payload.slot,foodEffect:Array.isArray(payload.foodEffect)?payload.foodEffect.slice(0,5):null,cleanseVenom:payload.cleanseVenom===true,request:null});itemTxQueue.push(request);flushItemTxQueue();return requestId}
window.RAFT_ITEM_TX=Object.freeze({online:()=>joined&&!!sock&&sock.readyState===1,state:()=>serverInventoryState,revision:()=>serverInventoryRevision,ready:()=>serverInventoryReady,request:requestItemTransaction});
window.RAFT_EXPLORATION=Object.freeze({isHost:()=>joined&&selfId>0&&selfId===hostId,claim:(i,c)=>{if(!joined||!sock||sock.readyState!==1)return false;if(!serverInventoryReady)send({t:'P',me:pers()});send({t:'E',i,c});return true},publishNavigation:(course,replaceCourse=false)=>{const g=window.SGX;if(!g||!joined||!sock||sock.readyState!==1||selfId!==hostId)return false;const v={rd:g.rd||0,tr:g.tr??.5,th:g.th??1};if(replaceCourse)v.course=Number.isFinite(course)?window.RAFT_VESSEL_NAV.heading(course):null;send({t:'N',v});return true},publishStory:()=>{const g=window.SGX;if(g&&joined&&sock&&sock.readyState===1)send({t:'S',s:{D:g.D,i:g.i,r:g.r,cut:g.cut||[],X:window.RAFT_NAV_CORE?.courseX(g.X)||0,H:window.RAFT_VESSEL_NAV?.heading(g.H)||0,rd:g.rd||0,tr:g.tr??.5,th:g.th??1,rv:2}})},getIsland:()=>isl,requestDeath:y=>{if(!joined||!sock||sock.readyState!==1)return false;const me=pers();if(!me||!me.status||me.status.hp>0)return false;send({t:'X',me,y:Number.isFinite(y)?y:1.6});return true},claimDrop:id=>{if(!joined||!sock||sock.readyState!==1)return false;send({t:'Y',id});return true}});
const ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#06202e;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:20px';
ov.innerHTML='<div style="max-width:360px;width:100%;background:#0e3040;border:1px solid #477989;border-radius:18px;padding:22px;box-shadow:0 18px 60px #0008"><div style="font-size:48px">🛶</div><h2 style="margin:5px 0 12px">Rakit Bersama</h2><p id="mpm" style="opacity:.9;font-size:14px">Memeriksa akun…</p><div id="mpauthfields"><input id="mpu" maxlength="16" autocomplete="username" placeholder="Nama akun" style="width:100%;box-sizing:border-box;padding:12px;font-size:16px;border-radius:10px;border:0;margin:7px 0;text-align:center"><input id="mpp" type="password" maxlength="128" autocomplete="current-password" placeholder="Password" style="width:100%;box-sizing:border-box;padding:12px;font-size:16px;border-radius:10px;border:0;margin:7px 0;text-align:center"></div><button id="mpb" type="button" style="display:none;width:100%;padding:12px;font-size:17px;border:0;border-radius:10px;background:#2fb4d6;color:#fff;font-weight:700;margin-top:8px">Masuk</button><button id="mpt" type="button" style="width:100%;padding:10px;font-size:13px;border:0;background:transparent;color:#bfe9f4;margin-top:8px">Belum punya akun? Daftar</button></div>';
document.body.appendChild(ov);
const msg=t=>{const n=$$('mpm');if(n)n.textContent=String(t)};
let authRegisterMode=false;
function showAuthFields(show=true){const f=$$('mpauthfields'),b=$$('mpb'),t=$$('mpt');if(f)f.style.display=show?'block':'none';if(b)b.style.display=show?'block':'none';if(t)t.style.display=show?'block':'none'}
function form(register=false){
 authRegisterMode=!!register;showAuthFields(true);
 const u=$$('mpu'),p=$$('mpp'),b=$$('mpb'),t=$$('mpt');
 u.autocomplete='username';p.autocomplete=register?'new-password':'current-password';p.value='';
 b.textContent=register?'Buat Akun':'Masuk';t.textContent=register?'Sudah punya akun? Masuk':'Belum punya akun? Daftar';
 msg(register?'Daftar menggunakan nama akun dan password. Password minimal 8 karakter.':'Masuk menggunakan nama akun dan password.');
 t.onclick=()=>form(!authRegisterMode);
 const submit=async()=>{
  const username=u.value.trim(),password=p.value;
  if(!username||!password)return msg('Nama akun dan password harus diisi.');
  b.disabled=true;b.textContent='Memeriksa…';
  try{
   const response=await fetch('/api/raft/auth/'+(authRegisterMode?'register':'login'),{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
   const result=await response.json().catch(()=>({error:'Respons server tidak valid.'}));
   if(!response.ok)throw new Error(result.error||'Autentikasi gagal.');
   if(result.account?.mustChangePassword){passwordForm();return}
   msg('Berhasil. Menghubungkan ke dunia…');location.reload();
  }catch(error){msg(error.message||'Gagal menghubungi server.');b.disabled=false;b.textContent=authRegisterMode?'Buat Akun':'Masuk'}
 };
 b.onclick=submit;[u,p].forEach(el=>{el.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')submit()};el.onkeyup=el.onkeypress=e=>e.stopPropagation()});
}
function passwordForm(){
 const card=ov.firstElementChild;
 card.innerHTML='<div style="font-size:42px">🔐</div><h2>Ganti Password Admin</h2><p id="mpm" style="opacity:.9;font-size:14px">Akun ini wajib memakai password baru sebelum masuk ke dunia.</p><input id="mpold" type="password" autocomplete="current-password" placeholder="Password saat ini" style="width:100%;box-sizing:border-box;padding:12px;font-size:16px;border-radius:10px;border:0;margin:7px 0;text-align:center"><input id="mpnew" type="password" autocomplete="new-password" maxlength="128" placeholder="Password baru (minimal 10 karakter)" style="width:100%;box-sizing:border-box;padding:12px;font-size:16px;border-radius:10px;border:0;margin:7px 0;text-align:center"><input id="mpconfirm" type="password" autocomplete="new-password" maxlength="128" placeholder="Ulangi password baru" style="width:100%;box-sizing:border-box;padding:12px;font-size:16px;border-radius:10px;border:0;margin:7px 0;text-align:center"><button id="mpchange" type="button" style="width:100%;padding:12px;font-size:17px;border:0;border-radius:10px;background:#2fb4d6;color:#fff;font-weight:700;margin-top:8px">Simpan Password Baru</button>';
 const submit=async()=>{const oldPassword=$$('mpold').value,newPassword=$$('mpnew').value,confirm=$$('mpconfirm').value,b=$$('mpchange');if(newPassword!==confirm)return msg('Konfirmasi password belum sama.');if(newPassword.length<10)return msg('Password admin minimal 10 karakter.');b.disabled=true;b.textContent='Menyimpan…';try{const response=await fetch('/api/raft/auth/change-password',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({oldPassword,newPassword})});const result=await response.json().catch(()=>({error:'Respons server tidak valid.'}));if(!response.ok)throw new Error(result.error||'Password gagal diganti.');msg('Password berhasil diperbarui. Memuat dunia…');location.reload()}catch(error){msg(error.message||'Gagal menyimpan password.');b.disabled=false;b.textContent='Simpan Password Baru'}};
 $$('mpchange').onclick=submit;['mpold','mpnew','mpconfirm'].forEach(id=>{$$(id).onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')submit()};$$(id).onkeyup=$$(id).onkeypress=e=>e.stopPropagation()});
}
async function checkRaftAuth(){
 try{const response=await fetch('/api/raft/auth/me',{credentials:'same-origin',cache:'no-store'});if(response.ok){const result=await response.json();if(result.account?.mustChangePassword){passwordForm();return}showAuthFields(false);msg('Akun '+result.account.username+' terverifikasi. Menghubungkan ke server…');return}form(false)}
 catch(_){form(false);msg('Server autentikasi belum dapat dihubungi. Periksa koneksi lalu coba lagi.')}
}
function formFallback(){form(false)}
function setAdminRole(m){
 const isAdmin=!!(m&&m.isAdmin===true&&m.role==='admin');
 const state=window.RAFT_ADMIN||{isAdmin:false,flying:false,vertical:0};state.isAdmin=isAdmin;if(!isAdmin){state.flying=false;state.vertical=0;document.getElementById('raftAdminFlight')?.remove();window.RAFT_ADMIN=state;return}
 window.RAFT_ADMIN=state;if(!started){document.getElementById('raftAdminFlight')?.remove();return}if(document.getElementById('raftAdminFlight'))return;
 const panel=document.createElement('div');panel.id='raftAdminFlight';panel.style.cssText='position:fixed;left:12px;top:calc(12px + env(safe-area-inset-top));z-index:100120;display:flex;flex-direction:column;gap:6px;padding:9px;background:rgba(7,33,45,.92);border:1px solid #e2c36e;border-radius:12px;color:#fff;font:700 12px system-ui;pointer-events:auto;max-width:190px';
 const heading=document.createElement('b');heading.textContent='ADMIN · FLIGHT';
 const toggle=document.createElement('button');toggle.type='button';toggle.textContent=state.flying?'Matikan Terbang (U)':'Aktifkan Terbang (U)';toggle.style.cssText='border:0;border-radius:8px;padding:9px;background:#2d8294;color:white;font-weight:700';
 const hint=document.createElement('small');hint.textContent='WASD/joystick bergerak · Space naik · Shift turun · 3× kecepatan jalan';hint.style.cssText='line-height:1.35;opacity:.9';
 const vertical=document.createElement('div');vertical.style.cssText='display:flex;gap:6px';
 const makeVertical=(label,value)=>{const button=document.createElement('button');button.type='button';button.textContent=label;button.style.cssText='flex:1;border:0;border-radius:8px;padding:9px;background:#31576a;color:#fff;font-weight:700;touch-action:none';const down=e=>{e.preventDefault();state.vertical=value};const up=e=>{e.preventDefault();if(state.vertical===value)state.vertical=0};button.addEventListener('pointerdown',down);['pointerup','pointercancel','pointerleave','lostpointercapture'].forEach(type=>button.addEventListener(type,up));return button};
 vertical.append(makeVertical('▲ Naik',1),makeVertical('▼ Turun',-1));
 toggle.onclick=()=>{state.flying=!state.flying;state.vertical=0;toggle.textContent=state.flying?'Matikan Terbang (U)':'Aktifkan Terbang (U)';toast(state.flying?'Mode terbang admin aktif · kecepatan 3× jalan.':'Mode terbang admin nonaktif.')};
 panel.append(heading,toggle,hint,vertical);document.body.appendChild(panel);
 addEventListener('keydown',e=>{if(e.code==='KeyU'&&!e.repeat&&!['INPUT','TEXTAREA'].includes(e.target?.tagName)){state.flying=!state.flying;state.vertical=0;toggle.textContent=state.flying?'Matikan Terbang (U)':'Aktifkan Terbang (U)';toast(state.flying?'Mode terbang admin aktif · WASD/joystick, Space naik, Shift turun.':'Mode terbang admin nonaktif.')}});
}
checkRaftAuth();
// ----- data dunia & pribadi -----
const RG=['penerima','antena','mesin','kemudi'],rg=()=>{const o={};for(const k of RG)if(gear[k])o[k]=1;return o};
const wsn=()=>{const d=saveData();return{cells:d.cells,floors:d.floors,decks:d.decks,fences:d.fences,props:d.props,rg:rg()}};
const pers=()=>RAFT_PLAYER_STATE.snapshot(saveData());
const hs=()=>{const w=wsn();w.props=(w.props||[]).map(p=>{const q={...p};for(const key of ['storage','crop','job','dryJob','cook','tank','fuel'])delete q[key];return q});return RAFT_WORLD_STATE.signature(w)};
function applyWorld(w){try{w=JSON.parse(JSON.stringify(w));w.props=RAFT_WORLD_STATE.mergeMissingProps(w.props||[],props);
 const it=items.map(i=>({k:i.k,id:i.dropId||undefined,quantity:i.dropId?i.dropQuantity||1:undefined,serverDropId:i.serverDropId||undefined,floating:!!i.floating,x:i.p.x,y:i.p.y,z:i.p.z,ry:i.m.rotation.y,ph:i.ph})),px=P.p.x,py=P.p.y,pz=P.p.z;
 restoreWorld({cells:w.cells,floors:w.floors,decks:w.decks,fences:w.fences,props:w.props,items:it,raft:{y:raft.position.y,rx:raft.rotation.x,ry:raft.rotation.y,rz:raft.rotation.z}});
 P.p.set(px,py,pz);for(const k in w.rg||{})gear[k]=true;ui();lh=hs();return true}catch(e){console.error(e);return false}}
const tradeOverlay=document.createElement('div');tradeOverlay.id='raftTradeOverlay';tradeOverlay.style.cssText='position:fixed;inset:0;z-index:100002;display:none;align-items:center;justify-content:center;background:rgba(0,10,20,.76);padding:16px;font-family:system-ui,sans-serif;color:#fff';document.body.appendChild(tradeOverlay);
let tradePanel=false,tradeOfferPending=false;
function renderTradePanel(){if(!tradePanel){tradeOverlay.style.display='none';return}tradeOverlay.style.display='flex';tradeOverlay.innerHTML='<section style="max-width:390px;width:100%;max-height:82vh;overflow:auto;background:#102f3d;border:1px solid #547d83;border-radius:18px;padding:16px;box-shadow:0 18px 60px #0009"><header style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b>🧑‍🌾 Pedagang Pulau</b><button id="tradeClose">Tutup</button></header><p style="opacity:.8;font-size:13px">Barter material langka dengan koin dan hasil berburu.</p><div id="tradeOffers"></div><small style="opacity:.65">Transaksi multiplayer divalidasi server.</small></section>';const list=tradeOverlay.querySelector('#tradeOffers');for(const offer of window.RAFT_NPC?.OFFERS||[]){const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-top:1px solid #ffffff22';const info=document.createElement('div'),title=document.createElement('b'),desc=document.createElement('small'),button=document.createElement('button');title.textContent=offer.name;desc.textContent=offer.detail+' · Biaya: '+Object.entries(offer.cost).map(([k,v])=>v+' '+(NM[k]||k)).join(' + ');desc.style.display='block';desc.style.fontSize='12px';info.append(title,desc);button.textContent=tradeOfferPending?'Memproses…':'Tukar';button.disabled=tradeOfferPending||!Object.entries(offer.cost).every(([k,v])=>(inv[k]||0)>=v);button.onclick=()=>requestTrade(offer.id);row.append(info,button);list.appendChild(row)}tradeOverlay.querySelector('#tradeClose').onclick=()=>{tradePanel=false;renderTradePanel()}}
function requestTrade(offerId){if(tradeOfferPending)return;const offer=window.RAFT_NPC?.findOffer(offerId);if(!offer)return;if(!Object.entries(offer.cost).every(([k,v])=>(inv[k]||0)>=v))return toast('Bahan barter belum cukup.');if(joined&&sock&&sock.readyState===1){if(!serverInventoryReady)return toast('Inventaris server sedang disinkronkan. Coba lagi.');tradeOfferPending=true;renderTradePanel();const request=requestItemTransaction('trade',{offerId});if(!request){tradeOfferPending=false;renderTradePanel();return toast('Transaksi barter belum dapat dikirim.')}setTimeout(()=>{if(tradeOfferPending){tradeOfferPending=false;renderTradePanel();toast('Permintaan barter tidak mendapat jawaban.')}} ,5000)}else{const result=window.RAFT_NPC?.applyTrade(inv,offerId);if(!result?.ok)return toast(result?.reason||'Barter gagal.');Object.keys(inv).forEach(k=>inv[k]=0);Object.assign(inv,result.inventory);saveGame(true);ui();renderTradePanel();toast('Barter berhasil: '+result.offer.name)}}
function syncVendorModels(){
 if(!window.ISX||!window.RAFT_NPC)return;
 for(const index of window.RAFT_NPC.VENDOR_ISLANDS){
  const island=window.ISX[index];if(!island?.g||island.g.userData.vendorBuilt)continue;
  const g=new T.Group(),wood=new T.MeshStandardMaterial({color:0x93643b}),cloth=new T.MeshStandardMaterial({color:0x397f72}),skin=new T.MeshStandardMaterial({color:0xd1a078}),dark=new T.MeshStandardMaterial({color:0x322b26}),trim=new T.MeshStandardMaterial({color:0xd2ad69,metalness:.25,roughness:.6});
  const box=(w,h,d,mat,x,y,z)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=true;g.add(mesh);return mesh};
  const sph=(mat,x,y,z,sx,sy,sz)=>{const mesh=new T.Mesh(new T.SphereGeometry(.5,10,8),mat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;g.add(mesh);return mesh};
  box(1.8,.12,1.2,wood,0,.85,1.1);for(const x of[-.78,.78])box(.1,1,.1,wood,x,.42,1.1);
  box(1.95,.12,1.35,cloth,0,1.55,1.1);box(.12,.15,1.35,trim,0,1.56,.4);
  const npc=new T.Group();npc.position.set(0,0,.1);g.add(npc);
  const torso=new T.Mesh(new T.CylinderGeometry(.22,.34,.78,7),cloth);torso.position.y=.64;torso.castShadow=true;npc.add(torso);
  const belt=new T.Mesh(new T.CylinderGeometry(.31,.31,.09,8),trim);belt.position.y=.56;npc.add(belt);
  const headPivot=new T.Group();headPivot.position.set(0,1.18,.08);npc.add(headPivot);
  const head=sph(skin,0,1.18,.08,.42,.46,.4);g.remove(head);head.position.set(0,0,0);headPivot.add(head);
  const hat=new T.Mesh(new T.CylinderGeometry(.28,.36,.14,8),wood);hat.position.y=.28;headPivot.add(hat);
  const brim=new T.Mesh(new T.CylinderGeometry(.42,.42,.055,8),trim);brim.position.y=.2;headPivot.add(brim);
  for(const x of[-.15,.15]){const eye=new T.Mesh(new T.SphereGeometry(.035,6,5),dark);eye.position.set(x,.04,.34);headPivot.add(eye)}
  const arms=[];for(const side of[-1,1]){const arm=new T.Group();arm.position.set(side*.28,.91,.05);npc.add(arm);const limb=new T.Mesh(new T.CylinderGeometry(.075,.09,.56,6),skin);limb.position.y=-.22;limb.rotation.z=side*.18;arm.add(limb);arms.push(arm)}
  for(const side of[-1,1]){const leg=new T.Mesh(new T.BoxGeometry(.14,.38,.17),dark);leg.position.set(side*.13,.16,0);npc.add(leg)}
  box(.42,.72,.32,cloth,0,.57,.12);box(.38,.38,.34,skin,0,1.12,.12);box(.4,.16,.36,dark,0,1.36,.12);box(.48,.12,.4,wood,0,1.58,.12);for(const x of[-.18,.18])box(.05,.05,.04,dark,x,1.17,-.055);
  const sign=box(.66,.3,.06,trim,0,1.96,1.16);sign.rotation.x=-.12;
  g.position.y=window.RAFT_ISLAND_WORLD.terrainHeight(index,0,0);island.g.add(g);island.g.userData.vendorBuilt=true;island.g.userData.vendor=g;island.g.userData.vendorNpc=npc;island.g.userData.vendorHead=headPivot;island.g.userData.vendorArms=arms;
 }
}
function applyStory(s){const G=window.SGX;if(!s||!G)return;let incoming=s;if(s.rv!==2){if(!raftRouteMigrationInitialized){const migrated=window.RAFT_ISLAND_WORLD?.migrateStory?.(s,P.p.x,P.p.z,Number.isFinite(s.X)?s.X:G.X);if(migrated){raftRouteMigrationOffset=migrated.offset;raftRouteMigrationInitialized=true;incoming=migrated.story}}else incoming={...s,D:Math.max(0,(Number(s.D)||0)+raftRouteMigrationOffset),rv:2}}else{raftRouteMigrationInitialized=true;raftRouteMigrationOffset=0}if(Math.hypot(G.D-incoming.D,(Number.isFinite(incoming.X)?incoming.X:G.X)-G.X)>.05){G.D=incoming.D;G.X=window.RAFT_NAV_CORE?.courseX(Number.isFinite(incoming.X)?incoming.X:G.X)||0;}G.H=window.RAFT_VESSEL_NAV?.heading(Number.isFinite(incoming.H)?incoming.H:G.H)||0;G.rd=window.RAFT_VESSEL_NAV?.clamp(Number.isFinite(incoming.rd)?incoming.rd:G.rd,-1,1)||0;G.tr=window.RAFT_VESSEL_NAV?.clamp(Number.isFinite(incoming.tr)?incoming.tr:G.tr,0,1)??.5;G.th=window.RAFT_VESSEL_NAV?.clamp(Number.isFinite(incoming.th)?incoming.th:G.th,0,1)??1;G.rv=2;const adminTarget=window.RAFT_ADMIN_ROUTE?.getDockTarget?.()??-1;G.i=adminTarget>=0?adminTarget:Math.min(window.RAFT_ACTIVE_ISLAND_COUNT||16,Math.max(G.i,incoming.i|0));window.RAFT_ROUTE_ORIGIN?.sync?.();(incoming.r||[]).forEach((v,k)=>{if(v)G.r[k]=1});if(Array.isArray(incoming.cut)){for(const key of incoming.cut)if(!G.cut.includes(key))G.cut.push(key);window.RAFT_TREE_SYNC?.apply()}}
window.RAFT_ISLAND_SHOWCASE?.setStoryApplier?.(applyStory);
function welcome(m){setAdminRole(m);showAuthFields(false);const b=$$('mpb'),t=$$('mpt');if(t)t.style.display='none';b.textContent='Masuk ke Dunia';b.style.display='block';msg('Selamat datang, '+m.n+'!');b.onclick=()=>{window.GFS&&GFS();enter(m)}}
function enter(m){const localIdentity=window.RAFT_WORLD_IDENTITY,serverIdentity=m&&m.worldIdentity;if(serverIdentity&&(!localIdentity||serverIdentity.id!==localIdentity.id||serverIdentity.seed!==localIdentity.seed||serverIdentity.version!==localIdentity.version||(serverIdentity.shapeVersion||1)!==(localIdentity.shapeVersion||1)||(serverIdentity.terrainVersion||1)!==(localIdentity.terrainVersion||1)||(serverIdentity.coastVersion||1)!==(localIdentity.coastVersion||1)||(serverIdentity.geologyVersion||1)!==(localIdentity.geologyVersion||1)||(serverIdentity.biomeVersion||1)!==(localIdentity.biomeVersion||1)||(serverIdentity.tropicalVersion||1)!==(localIdentity.tropicalVersion||1)||(serverIdentity.jungleVersion||1)!==(localIdentity.jungleVersion||1)||(serverIdentity.mountainVersion||1)!==(localIdentity.mountainVersion||1)||(serverIdentity.swampVersion||1)!==(localIdentity.swampVersion||1)||(serverIdentity.volcanoVersion||1)!==(localIdentity.volcanoVersion||1)||(serverIdentity.rareVersion||1)!==(localIdentity.rareVersion||1)||(serverIdentity.biomeBlendVersion||1)!==(localIdentity.biomeBlendVersion||1)||(serverIdentity.treeVersion||1)!==(localIdentity.treeVersion||1)||(serverIdentity.plantVersion||1)!==(localIdentity.plantVersion||1)||(serverIdentity.treeInteractionVersion||1)!==(localIdentity.treeInteractionVersion||1)||(serverIdentity.resourceDistributionVersion||1)!==(localIdentity.resourceDistributionVersion||1)||(serverIdentity.environmentalPropsVersion||1)!==(localIdentity.environmentalPropsVersion||1))){msg('Identitas dunia tidak cocok. Muat ulang halaman agar seed pulau tersinkron.');return}const previousWorldRevision=worldRev;setAdminRole(m);mt=m.mt||mt;worldRev=Number.isSafeInteger(m.rev)&&m.rev>=0?m.rev:0;hostId=Number.isInteger(m.host)?m.host:0;selfId=Number.isInteger(m.id)?m.id:0;if(m.inventoryState)applyServerInventory({inventoryState:m.inventoryState,inventory:m.me?.inventory,durability:m.me?.durability,gear:m.me?.gear});if(started){joined=true;paused=false;menu=false;ov.remove();const recovery=window.RAFT_SESSION_RECOVERY?.planWelcomeRecovery(m,previousWorldRevision);if(recovery?.ok){worldRev=recovery.worldRevision;if(recovery.restoreWorld)applyWorld(m.w);if(recovery.restoreStory){applyStory(m.s);saveGame(true)}}window.RAFT_CACHE_SYNC?.apply(m.e,m.proceduralCaches);window.RAFT_ITEM_DROPS?.clearLocal();window.RAFT_TREE_SYNC?.hydrate(m.harvestedTrees||{});window.RAFT_FLORA?.hydrate(m.harvestedFlora||{});window.RAFT_CAVE_RUNTIME?.hydrate(m.caveMining||{});window.RAFT_RESOURCE_RUNTIME?.hydrate(m.resourceNodes||{});window.RAFT_SHARK_SYNC?.apply(m.shark);window.RAFT_DEATH_UI?.syncServerDrops(m.deaths||[]);window.RAFT_ITEM_DROPS?.sync(m.itemDrops||[]);if(!serverInventoryReady)send({t:'P',me:pers()});return}
 const d=saveData();if(m.me)Object.assign(d,m.me);if(m.w)Object.assign(d,m.w);if(m.s)d.story=m.s;
 let bk=null;try{bk=localStorage.getItem(SAVE_KEY);localStorage.setItem(SAVE_KEY,JSON.stringify(d))}catch(_){}
 DF=DIFFS.find(x=>x.n===d.difficulty)||DIFFS[1];joined=true;startGame();loadGame();setAdminRole(m);
 try{bk===null?localStorage.removeItem(SAVE_KEY):localStorage.setItem(SAVE_KEY,bk)}catch(_){}
 for(const k in(m.w&&m.w.rg)||{})gear[k]=true;
 if(Array.isArray(m.e))window.RAFT_CACHE_SYNC?.apply(m.e,m.proceduralCaches);
 P.p.set(cen.x,2.5,cen.z);P.v.set(0,0,0);ui();lh=m.w?hs():'';joined=true;ov.remove();window.RAFT_ITEM_DROPS?.clearLocal();window.RAFT_TREE_SYNC?.hydrate(m.harvestedTrees||{});window.RAFT_FLORA?.hydrate(m.harvestedFlora||{});window.RAFT_CAVE_RUNTIME?.hydrate(m.caveMining||{});window.RAFT_RESOURCE_RUNTIME?.hydrate(m.resourceNodes||{});window.RAFT_SHARK_SYNC?.apply(m.shark);window.RAFT_DEATH_UI?.syncServerDrops(m.deaths||[]);window.RAFT_ITEM_DROPS?.sync(m.itemDrops||[]);if(!serverInventoryReady)send({t:'P',me:pers()});ov.remove()}
// ----- monster -----
const MON_RENDER_DISTANCE=38;
const clr=()=>{for(const k in MN){const o=MN[k];if(o.g?.parent)o.g.parent.remove(o.g);delete MN[k]}};
function mk(ty){
 const d=mt[ty]||{},g=new T.Group(),sc=d.sc||1,c=d.c||0x884422;
 const mat=(color,roughness=.82)=>new T.MeshStandardMaterial({color,roughness});
 const body=mat(c,.78),dark=mat(0x352a22,.9),light=mat(0xe0b27b,.82),black=mat(0x171513,.65),belly=mat(0x9b7652,.9),accent=mat(d.accent||0xb8956b);
 const put=(geo,material,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(geo,material);o.position.set(x*sc,y*sc,z*sc);o.scale.set(sx*sc,sy*sc,sz*sc);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;g.add(o);return o};
 const box=(material,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>put(new T.BoxGeometry(1,1,1),material,x,y,z,sx,sy,sz,rx,ry,rz);
 const sph=(material,x,y,z,sx,sy,sz)=>put(new T.SphereGeometry(.5,14,10),material,x,y,z,sx,sy,sz);
 const cyl=(material,x,y,z,r,h,rx=0,ry=0,rz=0)=>put(new T.CylinderGeometry(r,r,h,8),material,x,y,z,1,1,1,rx,ry,rz);
 const cone=(material,x,y,z,r,h,rx=0,ry=0,rz=0)=>put(new T.ConeGeometry(r,h,8),material,x,y,z,1,1,1,rx,ry,rz);
 if(ty==='crab'){
  // Kepiting: cangkang lebar, enam kaki samping, capit dan mata bertangkai.
  sph(body,0,.48,0,1.55,.7,1.38);sph(belly,0,.27,-.02,1.15,.28,1.05);
  for(const side of[-1,1]){
   for(const z of[-.42,0,.42]){
    box(dark,side*.66,.25,z,.48,.09,.12,0,side*.28,side*.16);
    box(body,side*.92,.18,z+side*.04,.35,.075,.1,0,side*-.22,side*.22);
   }
   sph(body,side*.78,.29,.54,.3,.24,.34);
   sph(light,side*1.02,.23,.67,.19,.13,.2);
   box(dark,side*1.02,.13,.78,.05,.13,.07,side*.4,0,side*.4);
   cyl(dark,side*.2,.91,.37,.045,.28,0,0,side*.18);
   sph(black,side*.2,.99,.39,.11,.12,.1);
  }
 }else if(ty==='boar'){
  // Babi hutan: badan gemuk, moncong, telinga dan taring.
  sph(body,0,.72,-.02,1.35,.78,.98);sph(body,0,.82,.62,.78,.7,.75);
  sph(dark,0,.69,1.02,.48,.34,.46);sph(light,0,.69,1.22,.28,.17,.16);
  for(const side of[-1,1]){
   cone(dark,side*.28,.55,.88,.09,.3,side*.25,0,side*.55);
   cone(light,side*.34,.65,.98,.075,.26,Math.PI,0,side*.16);
   for(const z of[-.42,.48])box(dark,side*.43,.25,z,.2,.48,.22,0,0,side*.03);
  }
  const tail=put(new T.TorusGeometry(.14,.035,6,12),dark,0,.88,-.62,.7,.7,.7,Math.PI/2,0,0);
  sph(black,-.16,.91,.91,.045,.045,.045);sph(black,.16,.91,.91,.045,.045,.045);
 }else if(ty==='scorp'){
  // Kalajengking: tubuh rendah bersegmen, enam kaki, capit dan ekor melengkung.
  sph(body,0,.36,-.12,.88,.42,1.05);sph(dark,0,.34,.36,.72,.3,.56);
  for(const side of[-1,1]){
   for(const z of[-.34,0,.34]){box(dark,side*.47,.2,z,.38,.075,.1,0,side*.32,side*.18);box(body,side*.7,.13,z+side*.06,.3,.06,.085,0,side*-.28,side*.2)}
   box(body,side*.48,.34,.53,.48,.15,.16,0,side*.42,side*.15);
   sph(body,side*.75,.31,.72,.24,.2,.25);cone(dark,side*.83,.27,.86,.1,.24,Math.PI/2,0,side*.35);
  }
  const tailParts=[[0,.58,-.48,.22],[0,.8,-.65,.19],[0,1.04,-.67,.16],[0,1.26,-.52,.13],[0,1.43,-.28,.1]];
  tailParts.forEach(([x,y,z,r])=>sph(body,x,y,z,r*2,r*1.7,r*2));
  cone(dark,0,1.59,-.18,.13,.3,Math.PI,0,0);sph(light,0,.42,.63,.12,.12,.12);
 }else if(ty==='bear'){
  // Beruang: tubuh besar, bahu tinggi, kepala bulat, telinga dan moncong.
  sph(body,0,.83,-.04,1.5,1.18,1.2);sph(body,0,1.18,.64,.92,.9,.84);
  sph(dark,0,1.03,1.04,.52,.38,.42);sph(black,0,1.1,1.28,.18,.14,.14);
  for(const side of[-1,1]){
   sph(body,side*.42,1.62,.58,.3,.3,.28);sph(dark,side*.42,1.63,.72,.13,.13,.1);
   box(body,side*.73,.72,.43,.42,.75,.48,0,0,side*.12);
   sph(dark,side*.74,.34,.5,.3,.28,.32);
   box(body,side*.48,.25,-.42,.4,.5,.42,0,0,side*.04);
  }
  sph(black,-.19,1.29,1.02,.08,.09,.07);sph(black,.19,1.29,1.02,.08,.09,.07);
 }else if(ty==='goat' || ty==='deer'){
  // Herbivora: four legs, torso, neck, head and distinct horns/antlers.
  sph(body,0,.78,-.05,1.25,.72,.72);box(body,0,1.08,.38,.34,.82,.34,-.22,0,0);sph(body,0,1.42,.55,.48,.42,.48);
  for(const side of[-1,1]){for(const z of[-.42,.35])box(dark,side*.42,.3,z,.16,.62,.16);sph(black,side*.18,1.5,.92,.055,.06,.045);
   if(ty==='goat')cone(light,side*.22,1.92,.5,.11,.42,side*-.28,0,side*.35);else{cyl(light,side*.24,1.86,.5,.045,.38,0,0,side*.4);for(let j=0;j<2;j++)cyl(light,side*(.24+.12*j),2.02+j*.05,.5,.028,.22,0,0,side*.7)}}
 }else if(ty==='turtle'){
  sph(body,0,.42,0,1.1,.38,1.25);sph(dark,0,.68,-.05,1.14,.62,1.28);sph(body,0,.72,.82,.42,.32,.42);
  for(const side of[-1,1])for(const z of[-.72,.65])sph(body,side*.65,.2,z,.32,.2,.42);
 }else if(ty==='parrot'){
  sph(body,0,.7,0,.65,.85,.65);sph(light,0,.38,.32,.5,.5,.45);cone(mat(0xffc23d),0,.7,.55,.18,.35,Math.PI/2,0,0);
  for(const side of[-1,1]){sph(mat(0x16804f),side*.5,.72,0,.36,.62,.18);sph(black,side*.16,1.02,.28,.07,.07,.06)}
  const tail=put(new T.ConeGeometry(.2,.85,6),mat(0x1c8fc4),0,.22,-.55,1,1,1,Math.PI,0,0);
 }else if(ty==='snake'){
  for(let j=0;j<5;j++)sph(body,Math.sin(j*.72)*.24,.22+j*.025,.42-j*.22,.34,.2,.34);sph(body,0,.31,.75,.28,.24,.34);
  sph(black,-.12,.37,.95,.04,.045,.04);sph(black,.12,.37,.95,.04,.045,.04);cone(light,0,.2,1.08,.045,.22,Math.PI,0,0);
 }else if(d.family==='mammal'){
  // Model tambahan mamalia dibuat dari bentuk badan, kepala dan anggota tubuh; warna aksen berasal dari katalog.
  const accent=mat(d.accent||0xb8956b),face=mat(0xe5c5a2),tail=mat(0x46372d);
  if(ty==='rabbit'){
   sph(body,0,.46,-.08,1.02,.68,1.15);sph(body,0,.72,.55,.68,.68,.68);sph(face,0,.55,.91,.36,.26,.2);
   sph(accent,-.2,1.35,.48,.16,.68,.14);sph(accent,.2,1.35,.48,.16,.68,.14);
   for(const side of[-1,1]){box(dark,side*.36,.2,-.38,.16,.34,.18);box(dark,side*.36,.2,.42,.16,.34,.18);sph(black,side*.2,.83,.86,.045,.05,.04)}sph(light,0,.4,-.68,.22,.22,.22);
  }else if(ty==='monkey'){
   sph(body,0,.7,-.1,.86,1.12,.72);sph(body,0,1.35,.42,.58,.58,.55);sph(face,0,1.25,.72,.42,.3,.2);
   for(const side of[-1,1]){sph(dark,side*.4,1.5,.43,.15,.18,.12);box(body,side*.55,.78,.3,.22,.72,.2,side*.1,0,side*.18);box(body,side*.3,.23,-.28,.22,.48,.22)}
   for(let j=0;j<5;j++)sph(tail,Math.sin(j*.42)*(.12+j*.04),.65-j*.12,-.62-j*.22,.09,.09,.16);
   sph(black,-.16,1.39,.84,.05,.06,.04);sph(black,.16,1.39,.84,.05,.06,.04);
  }else if(ty==='rat'){
   sph(body,0,.38,-.05,1.18,.54,.78);sph(body,0,.5,.55,.55,.48,.48);sph(face,0,.36,.87,.25,.18,.24);
   for(const side of[-1,1]){sph(accent,side*.28,.82,.52,.2,.18,.09);sph(black,side*.16,.57,.88,.04,.05,.04);box(dark,side*.32,.17,-.25,.12,.3,.12);}
   for(let j=0;j<5;j++)sph(accent,Math.sin(j*.3)*.05,.28-j*.02,-.62-j*.16,.05,.05,.13);
  }else{
   sph(body,0,.68,-.04,1.3,.72,.82);sph(body,0,.9,.65,.62,.64,.6);sph(face,0,.7,.98,.34,.25,.28);
   for(const side of[-1,1]){box(body,side*.42,.3,-.42,.2,.58,.22);box(body,side*.42,.3,.4,.2,.58,.22);}
   sph(black,-.16,.98,.96,.05,.06,.04);sph(black,.16,.98,.96,.05,.06,.04);
  }
 }else if(d.family==='reptile'){
  if(ty==='snake'){
   for(let j=0;j<7;j++)sph(body,Math.sin(j*.52)*.22,.22+j*.012,.52-j*.2,.28,.17,.3);sph(body,0,.3,.9,.26,.22,.32);
   sph(black,-.11,.36,1.08,.04,.04,.04);sph(black,.11,.36,1.08,.04,.04,.04);sph(dark,0,.21,1.19,.08,.025,.12);
  }else{
   sph(body,0,.46,-.05,1.28,.43,.72);sph(body,0,.55,.62,.62,.4,.42);sph(light,0,.4,.9,.42,.18,.3);
   for(const side of[-1,1]){box(body,side*.48,.2,-.38,.16,.34,.15,0,0,side*.12);box(body,side*.48,.2,.42,.16,.34,.15,0,0,side*.12);}
   for(let j=0;j<5;j++)sph(body,0,.4,-.62-j*.2,.2-j*.025,.14-j*.015,.23);
   if(ty==='iguana'){for(let j=0;j<5;j++)cone(accent,0,.84,.38-j*.17,.09,.18,0,0,0);sph(black,-.18,.64,.88,.04,.04,.04);sph(black,.18,.64,.88,.04,.04,.04)}
  }
 }else if(d.family==='bird'){
  const accent=mat(d.accent||0xe9c34b),white=mat(0xf1eee5),beak=mat(0xe6a42f);
  if(ty==='penguin'){
   sph(dark,0,.85,0,.9,1.45,.68);sph(white,0,.8,.34,.68,1.08,.27);sph(dark,0,1.72,.18,.56,.55,.52);
   for(const side of[-1,1]){box(dark,side*.5,.92,.12,.2,.8,.16,0,0,side*.12);box(beak,side*.28,.12,.24,.32,.12,.34);sph(black,side*.18,1.81,.62,.045,.05,.04)}
   cone(beak,0,1.6,.65,.15,.26,Math.PI/2,0,0);
  }else{
   sph(body,0,.78,0,.78,.92,.72);sph(body,0,1.35,.35,.48,.5,.45);sph(white,0,.58,.39,.48,.5,.25);
   cone(beak,0,1.28,.76,.14,.34,Math.PI/2,0,0);
   for(const side of[-1,1]){sph(accent,side*.58,.8,-.02,.55,.18,.34);box(dark,side*.2,.24,.02,.12,.44,.12);sph(black,side*.16,1.43,.68,.045,.05,.04)}
   for(let j=0;j<3;j++)cone(accent,(j-1)*.18,.42,-.7,.1,.72,Math.PI,0,(j-1)*.12);
  }
 }else if(d.family==='bat'){
  sph(body,0,.75,0,.65,.7,.55);sph(body,0,1.2,.27,.42,.38,.38);
  for(const side of[-1,1]){const wing=box(dark,side*.78,.92,-.03,1.05,.09,.52,0,side*.1,side*.12);wing.geometry.translate(side*.16,0,0);cone(dark,side*1.48,.92,-.02,.12,.4,0,0,side*.3);cone(dark,side*.22,1.48,.25,.12,.24,0,0,side*.18);}
  sph(black,-.13,1.25,.58,.045,.05,.04);sph(black,.13,1.25,.58,.045,.05,.04);
 }else if(d.family==='fish'){
  if(ty==='moray'){
   for(let j=0;j<8;j++)sph(body,Math.sin(j*.34)*.16,.22+j*.01,.62-j*.2,.26,.18,.3);sph(body,0,.3,1.02,.3,.25,.34);sph(black,-.12,.37,1.2,.04,.04,.04);sph(black,.12,.37,1.2,.04,.04,.04);sph(dark,0,.22,1.32,.14,.025,.1);
  }else{
   sph(body,0,.35,0,1.3,.72,.62);sph(mat(d.accent||0x9bb5c3),0,.38,-.02,.9,.32,.5);
   cone(body,0,.36,-.94,.45,.76,Math.PI/2,0,0);cone(body,0,.76,-.12,.2,.42,0,0,0);
   for(const side of[-1,1]){cone(light,side*.55,.32,-.05,.18,.45,0,0,side*.65);sph(black,side*.36,.48,.42,.06,.07,.05)}
  }
 }else if(d.family==='marine-mammal'){
  sph(body,0,.48,0,1.55,.62,.82);sph(body,0,.54,.63,.76,.54,.64);sph(light,0,.37,.99,.5,.25,.36);
  cone(body,0,.83,-.14,.24,.56,0,0,0);cone(body,0,.42,-1.02,.42,.62,Math.PI/2,0,0);
  for(const side of[-1,1]){box(body,side*.64,.32,.16,.28,.1,.58,0,side*.2,side*.1);sph(black,side*.22,.62,.99,.045,.05,.04)}
 }else if(d.family==='ray'){
  sph(body,0,.28,0,1.9,.22,1.1);cone(body,0,.28,.92,.24,.55,Math.PI/2,0,0);
  for(const side of[-1,1]){cone(body,side*.95,.28,-.08,.55,.5,0,0,side*.3);sph(black,side*.34,.46,.55,.05,.04,.04)}
  for(let j=0;j<7;j++)sph(dark,0,.25,-.62-j*.16,.05,.05,.14);
 }else if(d.family==='octopus'){
  sph(body,0,.66,.08,.78,.9,.72);sph(light,0,.4,.56,.4,.4,.25);
  for(let j=0;j<8;j++){const a=j*Math.PI/4,side=Math.cos(a),front=Math.sin(a);for(let k=0;k<4;k++){const t=(k+1)/4;sph(body,side*(.25+t*.62),.18+Math.sin(t*Math.PI)*.16,front*(.25+t*.62),.16,.16,.16)}}
  for(const side of[-1,1])sph(black,side*.17,.83,.65,.05,.06,.04);
 }else if(d.family==='crustacean'){
  sph(body,0,.35,-.08,1.35,.52,1.1);sph(accent,0,.56,-.08,1.02,.34,.88);
  for(const side of[-1,1]){for(let j=0;j<4;j++){const z=.45-j*.3;box(dark,side*.62,.2,z,.42,.07,.1,0,side*.35,side*.18);box(body,side*.85,.13,z-side*.04,.32,.06,.1,0,-side*.3,side*.18)}
   sph(body,side*.74,.28,.62,.3,.2,.25);cone(accent,side*.96,.22,.82,.17,.32,Math.PI/2,0,side*.2);
  }
  if(ty==='lobster'){for(let j=0;j<4;j++)sph(dark,0,.3,-.62-j*.22,.4-j*.04,.18,.22);cyl(dark,-.16,.83,.45,.025,.42,0,0,-.4);cyl(dark,.16,.83,.45,.025,.42,0,0,.4)}
 }else{
  box(body,0,.55,0,.9,.6,1.3);sph(body,0,.85,.6,.55,.5,.55);
 }
 const cv=document.createElement('canvas');cv.width=256;cv.height=64;const x=cv.getContext('2d');x.font='700 28px system-ui';x.textAlign='center';x.lineWidth=5;x.strokeStyle='#000';x.fillStyle='#fff';const label=(d.e||'')+' '+(d.n||ty);x.strokeText(label,128,42);x.fillText(label,128,42);
 const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(cv),depthTest:false}));sprite.scale.set(2.4,.6,1);sprite.position.y=1.95*sc+.4;g.add(sprite);
 const hpBar=new T.Sprite(new T.SpriteMaterial({color:0x44dd55,depthTest:false}));hpBar.scale.set(1.2,.14,1);hpBar.position.y=1.7*sc+.15;g.add(hpBar);g.userData.h=hpBar;
 g.userData.mobType=ty;return g
}
const W3=new T.Vector3();
// F12.09: three bounded samples from the cached island heightfield approximate
// ridge obstruction along a fauna-to-listener path. No mesh raycast or terrainSample geology work.
function sampleFaunaAcousticTerrainPath(index,listenerX,listenerZ,sourceX,sourceZ,listenerY,sourceY){
 try{
  if(!Number.isSafeInteger(index)||![listenerX,listenerZ,sourceX,sourceZ,listenerY,sourceY].every(Number.isFinite)||!IWC?.terrainHeight)return null;
  const dx=sourceX-listenerX,dz=sourceZ-listenerZ,distance=Math.hypot(dx,dz);if(distance<6||distance>54)return null;
  const samples=[];for(const t of[.26,.5,.74]){const x=listenerX+dx*t,z=listenerZ+dz*t,terrainY=IWC.terrainHeight(index,x,z);if(!Number.isFinite(terrainY))return null;samples.push(Object.freeze({t,terrainY}))}
  return Object.freeze({distance,listenerY,sourceY,samples:Object.freeze(samples)});
 }catch(_){return null}
}
const faunaAudioObserver=window.RAFT_AMBIENT_AUDIO_CORE?.createFaunaEventObserver?.()||null;let faunaCanopyAudioSampleAt=-Infinity;
window.MON={
 sync(m){if(m.i!==isl||!Number.isSafeInteger(m.i)||m.i<0||!window.ISX)return;seen=Date.now();const runtimeIsland=window.RAFT_GET_ISLAND?.(m.i);if(!runtimeIsland?.g)return;const par=runtimeIsland.g,px=P.p.x-par.position.x,pz=P.p.z-par.position.z,faunaRows=Array.isArray(m.m)?m.m:[],faunaGroupCounts=Object.create(null),faunaNearest=Object.create(null);for(const row of faunaRows)if(Array.isArray(row)&&row[4]>0)faunaGroupCounts[row[1]]=(faunaGroupCounts[row[1]]||0)+1;
  const faunaCanopySampleNow=performance.now(),faunaCanopySampleDue=faunaCanopySampleNow-faunaCanopyAudioSampleAt>=360;let faunaCanopyAudioBudget=faunaCanopySampleDue?8:0;if(faunaCanopySampleDue)faunaCanopyAudioSampleAt=faunaCanopySampleNow;
  for(const a of faunaRows){let o=MN[a[0]];if(!o)o=MN[a[0]]={g:null,ty:a[1]};
   o.x=a[2];o.z=a[3];o.y=Number.isFinite(a[6])?a[6]:((mt[a[1]]||{}).height??1.6);o.ry=a[5];o.hp=a[4];
   const faunaWorldPosition={x:par.position.x+o.x,y:par.position.y+o.y,z:par.position.z+o.z},faunaDistance=Math.hypot(P.p.x-faunaWorldPosition.x,P.p.y-faunaWorldPosition.y,P.p.z-faunaWorldPosition.z),faunaMeta=mt[a[1]]||{};
   if(o.hp>0){const nearest=faunaNearest[a[1]];if(!nearest||faunaDistance<nearest.distance)faunaNearest[a[1]]={position:faunaWorldPosition,distance:faunaDistance,habitat:faunaMeta.habitat,activity:faunaMeta.activity,biome:runtimeIsland.biome};}
   let sourceCanopyAudio=null;if(o.hp>0&&faunaDistance>2&&faunaDistance<48&&faunaCanopyAudioBudget>0){faunaCanopyAudioBudget--;const canopy=window.RAFT_ACOUSTIC_CANOPY?.sample?.(m.i,o.x,o.z,o.y)||null;const listenerEarY=P.p.y-par.position.y+1.42,sourceEarY=o.y+Math.max(.52,((mt[a[1]]||{}).height||1.6)*.62);const terrainProfile=sampleFaunaAcousticTerrainPath(m.i,px,pz,o.x,o.z,listenerEarY,sourceEarY);sourceCanopyAudio={...(canopy||{}),terrainProfile}}const nearestAudioSource=faunaNearest[a[1]];if(sourceCanopyAudio&&nearestAudioSource&&nearestAudioSource.position===faunaWorldPosition){nearestAudioSource.sourceCanopyCover=sourceCanopyAudio.cover;nearestAudioSource.sourceZone=sourceCanopyAudio.zone;nearestAudioSource.terrainProfile=sourceCanopyAudio.terrainProfile}
   if(o.hp>0&&faunaDistance>2&&faunaDistance<48)window.RAFT_AMBIENT_AUDIO?.playFaunaCall?.({species:a[1],sourceId:'island:'+m.i+':mob:'+String(a[0]).slice(0,32),position:faunaWorldPosition,now:performance.now(),dayPhase:tod,activity:faunaMeta.activity,habitat:faunaMeta.habitat,style:faunaMeta.style,family:faunaMeta.family,biome:runtimeIsland.biome,biomes:faunaMeta.biomes,groupCount:faunaGroupCounts[a[1]]||1,sourceCanopyCover:sourceCanopyAudio?.cover,sourceZone:sourceCanopyAudio?.zone,terrainProfile:sourceCanopyAudio?.terrainProfile});
   const near=Math.hypot(px-o.x,pz-o.z)<=MON_RENDER_DISTANCE;
   if(near&&!o.g){o.g=mk(a[1]);par.add(o.g);o.g.position.set(a[2],o.y,a[3]);o.g.rotation.y=a[5]}
   if(o.g){o.g.visible=o.hp>0&&near;o.g.userData.h.scale.x=1.2*Math.max(.02,o.hp/((mt[a[1]]||{}).hp||1))}}
  if(faunaAudioObserver){const event=faunaAudioObserver.observe({island:m.i,counts:faunaGroupCounts,nearest:faunaNearest,period:tod>=.25&&tod<.75?'day':'night',now:performance.now()});if(event){const sourceMeta=faunaNearest[event.species]||{};window.RAFT_AMBIENT_AUDIO?.playEcosystemEvent?.({...event,sourceCanopyCover:sourceMeta.sourceCanopyCover,sourceZone:sourceMeta.sourceZone,terrainProfile:sourceMeta.terrainProfile})}}
 },
 melee(p,dir,rg,dmg,weapon){if(!joined||!Number.isSafeInteger(isl)||isl<0||!weapon)return false;let b=null,bd=1e9;
  for(const k in MN){const o=MN[k];if(o.hp<=0||!o.g||!o.g.visible)continue;o.g.getWorldPosition(W3);S.worldToLocal(W3);W3.y+=.6;const to=W3.clone().sub(p),d=to.length()-((mt[o.ty]||{}).sc||1)*.4;if(d<rg+1.3&&to.normalize().dot(dir)>.4&&d<bd){bd=d;b=k}}
  if(b){send({t:'P',me:pers()});send({t:'h',i:isl,id:+b,weapon});toast('⚔ Serangan dikirim');return true}return false},
 arrow(p,dmg,weapon,ammo){if(!joined||!Number.isSafeInteger(isl)||isl<0||!weapon)return 0;
  for(const k in MN){const o=MN[k];if(o.hp<=0||!o.g||!o.g.visible)continue;o.g.getWorldPosition(W3);S.worldToLocal(W3);W3.y+=.6;if(W3.distanceTo(p)<1.1*((mt[o.ty]||{}).sc||1)+.5){send({t:'P',me:pers()});send({t:'h',i:isl,id:+k,weapon,ammo:ammo==='panahbesi'?'panahbesi':'panah'});return 1}}return 0}};
// ----- pesan dari server -----
function onm(e){let m;try{m=JSON.parse(e.data)}catch(_){return}window.VCM&&VCM(m);
 switch(m.t){
 case 'w':setAdminRole(m);m.need?formFallback():(started?enter(m):welcome(m));break;
 case 'e':msg(m.m);if(!joined)formFallback();break;
 case 'W':if(joined){if(Number.isSafeInteger(m.rev)&&m.rev>=worldRev){worldRev=m.rev;applyWorld(m.w)}}break;
 case 'WU':if(joined)window.RAFT_PROP_SYNC?.update(m.id,m.prop);break;
 case 'TH':if(joined)window.RAFT_TREE_SYNC?.applyHit(m.island,m.slot,m.hits,m.cut,m);break;
 case 'FU':if(joined)window.RAFT_FLORA?.applyGather(m.island,m.slot);break;
 case 'CM':if(joined)window.RAFT_CAVE_RUNTIME?.applyMining(m);break;
 case 'RN':if(joined)window.RAFT_RESOURCE_RUNTIME?.applyMining(m);break;
 case 'SH':if(joined)window.RAFT_SHARK_SYNC?.apply(m.shark);break;
 case 'WP':break; // Kompatibilitas: server baru tidak lagi meminta persetujuan host.
 case 'WR':if(joined&&Number.isSafeInteger(m.rev)&&m.rev>=worldRev){worldRev=m.rev;applyServerInventory(m);if(m.w)applyWorld(m.w);toast(m.m||'Dunia disinkronkan ulang.')}break;
 case 'H':hostId=Number.isInteger(m.id)?m.id:0;break;
 case 'S':if(joined){if(window.RAFT_ISLAND_SHOWCASE?.isActive?.())window.RAFT_ISLAND_SHOWCASE.queueStory(m.s);else applyStory(m.s)}break;
 case 'AT':if(joined)window.RAFT_ADMIN_ROUTE?.setDockTarget(m.i);break;
 case 'AC':if(m.ok&&m.action==='test-start'){const result=window.RAFT_ISLAND_SHOWCASE?.start?.();toast(result?.ok?'Showcase /tes dimulai · 8 pulau acak / 20 detik.':(result?.message||m.m||'Showcase tidak dapat dimulai.'))}else if(m.ok&&m.action==='test-stop'){const stopped=window.RAFT_ISLAND_SHOWCASE?.stop?.('Showcase dihentikan melalui /tes stop.');toast(stopped?(m.m||'Showcase dihentikan.'):'Tidak ada showcase /tes yang sedang berjalan.')}else toast(m.m||'Command admin diproses.');break;
 case 'E':if(joined&&Number.isSafeInteger(m.i)&&Number.isInteger(m.c)){if(m.dynamic||m.i>=ST.length){proceduralCacheFlags[m.i+':'+m.c]=1;SG.pc=Object.assign(Object.create(null),proceduralCacheFlags)}else{const index=m.i*3+m.c;if(window.SGX)window.SGX.e[index]=1}const island=window.RAFT_GET_ISLAND?.(m.i),chest=island?.ch?.[m.c];if(chest){chest.m.userData.got=1;chest.m.userData.pending=0;chest.m.visible=false}if(window.CN&&window.CN.k===m.i&&window.CN.ci===m.c)window.CN=null;saveGame(true)}break;
 case 'VI':window.RAFT_VILLAGE_SYNC?.apply(m);break;
 case 'ED':if(joined){const chest=window.RAFT_GET_ISLAND?.(m.i)?.ch?.[m.c];if(chest)chest.m.userData.pending=0;toast(m.m||'Peti tidak dapat dibuka.')}break;
 case 'KD':applyServerInventory(m);window.RAFT_DEATH_UI?.handleCreated(m);break;
 case 'GD':window.RAFT_DEATH_UI?.addServerDrop(m.drop);break;
 case 'GS':if(joined)window.RAFT_DEATH_UI?.syncServerDrops(m.drops||[]);break;
 case 'GX':window.RAFT_DEATH_UI?.removeDrop(m.id);break;
 case 'YD':applyServerInventory(m);window.RAFT_DEATH_UI?.handleClaim(m);break;
 case 'M':MON.sync(m);break;
 case 'D':if(window.RAFT_ADMIN_CORE?.isAdmin(window.RAFT_ADMIN)||window.RAFT_ADMIN?.isAdmin)break;if(started&&!paused){const armorId=gear.zirahkuat?'zirahkuat':gear.zirah?'zirah':null,armor=armorId==='zirahkuat'?.62:armorId==='zirah'?.38:0,damage=m.d*(DF.bd||14)/14*(1-armor);st.hp=Math.max(0,st.hp-damage);if(armorId)wearEquipment(armorId,1);if(m.fx==='venom'){st.venom=Math.max(st.venom||0,5);toast('☠ '+m.s+' memberi efek racun!')}else if(m.fx==='stagger'){staggerTime=Math.max(staggerTime,1.8);toast('💥 '+m.s+' membuat gerak melambat sebentar!')}else if(m.fx==='charge')toast('🐗 '+m.s+' menyeruduk! −'+Math.round(damage));else toast('💥 '+m.s+' menyerang! −'+Math.round(damage))}break;
 case 'TR':tradeOfferPending=false;applyServerInventory(m);toast(m.m||'Barter gagal.');if(tradePanel)renderTradePanel();break;
 case 'IS':applyServerInventory(m);break;
 case 'ITR':{const pending=itemTxPending.get(m.requestId);if(pending)itemTxPending.delete(m.requestId);if(Number.isSafeInteger(m.revision))serverInventoryRevision=m.revision;applyServerInventory(m);if(pending?.action==='trade'){tradeOfferPending=false;if(tradePanel)renderTradePanel()}if(!m.ok&&pending?.action==='pickup'&&pending.dropId)window.RAFT_ITEM_DROPS?.setPending(pending.dropId,false);if(!m.ok&&pending?.action==='gatherFlora')window.RAFT_FLORA?.setPending(pending.island,pending.slot,false);if(m.ok){if(m.pickedDropId)window.RAFT_ITEM_DROPS?.remove(m.pickedDropId);if(pending?.action==='consume'&&pending.foodEffect){eatT=.6;Object.assign(st,SURVIVAL.applyFood(st,pending.foodEffect));if(pending.cleanseVenom)st.venom=0;saveGame(true);toast(pending.foodEffect[2]||'Item berhasil dikonsumsi.')}else if(pending?.action==='craft')toast('Crafting berhasil diproses server.');else if(pending?.action==='drop')toast('Item berhasil dibuang ke dunia.');else if(pending?.action==='pickup')toast('Item berhasil dipungut.');else if(pending?.action==='trade')toast('Barter berhasil diproses server.');else if(pending?.action==='chopTree')toast(m.treeUpdate?.cut?'🌴 Pohon tumbang · hadiah diberikan server.':'Kapak mengenai pohon · hasil divalidasi server.');else if(pending?.action==='gatherFlora')toast('Material tumbuhan berhasil dikumpulkan.');else if(pending?.action==='mineCave')toast(m.caveMiningUpdate?.reward?'⛏️ Mineral berhasil ditambang: '+(NM[m.caveMiningUpdate.reward.itemId]||m.caveMiningUpdate.reward.itemId)+' ×'+m.caveMiningUpdate.reward.quantity:'⛏️ Batuan mineral retak. Terus gali!');else if(pending?.action==='mineResource')toast(m.resourceNodesUpdate?.reward?'⛏️ Endapan didapat: '+(NM[m.resourceNodesUpdate.reward.itemId]||m.resourceNodesUpdate.reward.itemId)+' ×'+m.resourceNodesUpdate.reward.quantity:'⛏️ Singkapan mineral retak. Terus gali!');else if(['plantCrop','fertilizeCrop','harvestCrop','collectSaltWater','startStation','collectProcess','storageTransfer'].includes(pending?.action))toast('Aksi dunia berhasil diproses server.');else if(pending?.action==='damage'&&m.damage?.broken)toast((NM[m.damage.itemId]||m.damage.itemId)+' rusak · perlu dibuat ulang.')}else toast(m.reason||'Transaksi item ditolak server.');if(tradePanel)renderTradePanel();ui();if(itemTxInFlight===m.requestId)itemTxInFlight=null;flushItemTxQueue();break}
 case 'ID':window.RAFT_ITEM_DROPS?.upsert(m.drop);break;
 case 'DS':window.RAFT_ITEM_DROPS?.sync(m.drops||[]);break;
 case 'IX':window.RAFT_ITEM_DROPS?.remove(m.id);break;
 case 'L':if(m.inventory)applyServerInventory(m);else for(const k in m.it||{})give(k,m.it[k]);ui();toast(m.m+' '+Object.entries(m.it||{}).map(([k,v])=>nm(k)+' ×'+v).join(', '));break}}
setInterval(()=>{const w=window.WSX&&WSX();if(!w){if(sock&&sock.readyState>1)sock=null;return}if(w===sock||w.readyState>1)return;sock=w;w.addEventListener('message',onm);const hi=()=>send({t:'j'});w.readyState==1?hi():w.addEventListener('open',hi);w.addEventListener('error',()=>{if(!joined)msg('Koneksi WebSocket gagal. Memeriksa koneksi server…')});w.addEventListener('close',()=>{if(sock===w)sock=null;if(itemTxTimer){clearTimeout(itemTxTimer);itemTxTimer=0}if(itemTxInFlight){const pending=itemTxPending.get(itemTxInFlight);if(pending?.request)itemTxQueue.unshift(pending.request);itemTxInFlight=null}if(joined){joined=false;paused=true;menu=true;if(!ov.isConnected)document.body.appendChild(ov);ov.style.display='flex';msg('Koneksi server terputus. Permainan dijeda sampai tersambung kembali…')}else msg('Koneksi terputus. Mencoba menyambung ulang…')})},750);
setTimeout(()=>{if(joined)return;const w=window.WSX&&WSX();if(!w)msg('WebSocket belum tersedia. Periksa alamat server dan muat ulang halaman.');else if(w.readyState===0)msg('Server ditemukan, tetapi koneksi WebSocket belum terbuka. Mencoba ulang…');else if(w.readyState===1)msg('WebSocket tersambung. Menunggu respons server…');else msg('Koneksi terputus. Mencoba menyambung ulang…')},8000);
addEventListener('pagehide',()=>{if(joined)send({t:'P',me:pers()})});
// ----- tiap frame -----
const tradeHint=document.createElement('button');tradeHint.id='raftTradeHint';tradeHint.textContent='🪙 Pedagang · Buka Barter';tradeHint.style.cssText='position:fixed;left:50%;bottom:calc(88px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100000;display:none;background:#163e4c;color:#fff;border:1px solid #d8bd78;border-radius:12px;padding:11px 16px;font:700 13px system-ui;box-shadow:0 5px 18px #0006';document.body.appendChild(tradeHint);tradeHint.onclick=()=>{tradePanel=true;renderTradePanel()};
const _s=step;let venomTick=0,ambientWorldAt=0;step=function(dt){_s(dt);try{syncVendorModels();const vendorNow=performance.now();if(vendorNow-ambientWorldAt>180){ambientWorldAt=vendorNow;for(let wi=0;wi<(window.ISX||[]).length;wi++){const island=window.ISX[wi];if(!island?.g?.visible)continue;for(const person of island.g.userData.ambientVillagers||[]){const a=person.userData.ambientVillager;if(a){const cycle=tm*1.15+a.phase,walking=a.action==='work'||a.action==='return'||a.action==='social'||a.action==='market',sway=Math.sin(cycle)*(walking?.12:.035),follow=1-Math.exp(-Math.max(.01,dt)*2.6);person.position.x+=(a.targetX-person.position.x)*follow;person.position.z+=(a.targetZ-person.position.z)*follow;person.position.y=a.homeY+Math.sin(tm*1.4+a.phase)*.035;let turn=a.targetYaw-person.rotation.y;turn=Math.atan2(Math.sin(turn),Math.cos(turn));person.rotation.y+=turn*follow;a.legs[0].rotation.x=sway;a.legs[1].rotation.x=-sway;a.arms[0].rotation.x=(a.action==='work'?.7:-.65)*sway;a.arms[1].rotation.x=(a.action==='work'?.7:.65)*sway;a.head.rotation.y=Math.sin(tm*.43+a.phase)*.13}}for(const fall of island.g.userData.waterfalls||[]){const f=fall.userData.waterfallFlow;if(f){fall.position.y=f.baseY+Math.sin(tm*2.6+f.phase)*.045;fall.material.opacity=.56+Math.sin(tm*3.1+f.phase)*.05}}}}for(let vi=0;vi<(window.ISX||[]).length;vi++){const island=window.ISX[vi],vg=island.g.userData,vn=vg.vendorNpc;if(vn&&island.g.visible&&(!RLOD||RLOD.objectVisible(island.g,island.R||8))){const distance=Math.hypot(island.g.position.x-P.p.x,island.g.position.z-P.p.z),cadence=ROE?.intervalForDistance('vendor',distance)||0;if(!ROE||ROE.shouldUpdate('vendor:'+vi,vendorNow,cadence)){vn.position.y=1.6+Math.sin(tm*1.7+vi)*.025;vn.rotation.y=Math.sin(tm*.48+vi)*.16;if(vg.vendorHead)vg.vendorHead.rotation.y=Math.sin(tm*.8+vi)*.12;if(vg.vendorArms)vg.vendorArms.forEach((a,ai)=>{a.rotation.z=(ai?1:-1)*(.08+Math.sin(tm*1.4+vi+ai)*.04)})}}}if(started&&!paused&&st.venom>0){st.venom=Math.max(0,st.venom-dt);venomTick+=dt;if(venomTick>=1){venomTick=0;st.hp=Math.max(0,st.hp-1.5);}}if(!joined||!started||paused||!window.SGX)return;
 staggerTime=Math.max(0,staggerTime-dt);let k2=-1,lx=0,lz=0;for(const island of ISX){const info=window.RAFT_ISLAND_WORLD.getIsland(island.index);if(!info)continue;const z=SGX.D-info.distance,gx=info.x-(SGX.X||0);if(Math.hypot(P.p.x-gx,P.p.z-z)<island.R*1.05&&window.RAFT_ISLAND_WORLD.isLand(island.index,P.p.x-gx,P.p.z-z)){k2=island.index;lx=P.p.x-gx;lz=P.p.z-z;break}}const activeCaveNet=window.RAFT_CAVE_RUNTIME?.getActive?.();if(activeCaveNet){const root=activeCaveNet.islandGroup.position;k2=activeCaveNet.island;lx=P.p.x-root.x;lz=P.p.z-root.z;}
 if(k2!==isl){isl=k2;clr()}
 tradeHint.style.display='none';const localIsland=isl>=0?window.RAFT_GET_ISLAND?.(isl):null;if(started&&!menu&&!paused&&isl>=0&&isl<8&&localIsland?.g&&window.RAFT_NPC?.hasVendor(isl)){const vx=P.p.x-localIsland.g.position.x,vz=P.p.z-localIsland.g.position.z;tradeHint.style.display=window.RAFT_NPC.nearVendor(isl,vx,vz,4.0)?'block':'none'}
 if(Date.now()-seen>2500)clr();
 a1+=dt;if(a1>.12){a1=0;if(isl>=0){const cave=window.RAFT_CAVE_RUNTIME?.getActive?.();send({t:'m',i:isl,x:+lx.toFixed(2),z:+lz.toFixed(2),y:cave?+(P.p.y-cave.islandGroup.position.y).toFixed(2):undefined,caveId:cave?.cave.id||null,tod:+tod.toFixed(4)})}else if(sentIsl)send({t:'m',i:-1});sentIsl=isl>=0}
 const islandForMobs=isl>=0?window.RAFT_GET_ISLAND?.(isl):null,e=Math.min(1,dt*10),mx=islandForMobs?P.p.x-islandForMobs.g.position.x:0,mz=islandForMobs?P.p.z-islandForMobs.g.position.z:0;for(const k in MN){const o=MN[k],g=o.g;if(!g)continue;const near=Math.hypot(mx-o.x,mz-o.z)<=Math.min(MON_RENDER_DISTANCE,ROE?.distance('island')||MON_RENDER_DISTANCE);g.visible=o.hp>0&&near;if(!near)continue;const mobDistance=Math.hypot(g.position.x-C.position.x,g.position.z-C.position.z);if(RLOD&&!RLOD.objectVisible(g,2))continue;if(ROE&&!ROE.shouldUpdate('mob-lod:'+k,performance.now(),ROE.intervalForDistance('remotePlayer',mobDistance)))continue;g.position.x+=(o.x-g.position.x)*e;g.position.y+=(o.y-g.position.y)*e;g.position.z+=(o.z-g.position.z)*e;let da=o.ry-g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));g.rotation.y+=da*e}
 a2+=dt;if(a2>1){a2=0;const h=hs();if(h!==lh){lh=h;send({t:'W',w:wsn(),base:worldRev})}}
 a3+=dt;if(a3>.5){a3=0;send({t:'S',s:{D:+SGX.D.toFixed(1),i:SGX.i,r:SGX.r,cut:SGX.cut||[],X:window.RAFT_NAV_CORE?.courseX(SGX.X)||0,H:window.RAFT_VESSEL_NAV?.heading(SGX.H)||0,rd:SGX.rd||0,tr:SGX.tr??.5,th:SGX.th??1,rv:2}})}
 a5+=dt;if(a5>=.1){a5=0;window.RAFT_EXPLORATION?.publishNavigation?.()}
 a4+=dt;if(a4>12){a4=0;send({t:'P',me:pers()})}
}catch(e){if(!step.e3){step.e3=1;console.error(e)}}};
})();

/* ===== Script inline berikutnya ===== */

// ===== v3: layar penuh, grafik, voice chat, riset & masak berwaktu (pola Raft), cerita =====
(()=>{
const $$=i=>document.getElementById(i),fmt=s=>s>=60?Math.floor(s/60)+' mnt '+Math.ceil(s%60)+' dtk':Math.ceil(s)+' dtk';
// ---------- layar penuh ----------
window.GFS=()=>{const e=document.documentElement;if(document.fullscreenElement||!e.requestFullscreen)return;e.requestFullscreen({navigationUI:'hide'}).then(()=>{try{screen.orientation.lock('landscape').catch(()=>{})}catch(_){}}).catch(()=>{})};
const _sg=startGame;startGame=function(){try{GFS()}catch(_){}const r=_sg.apply(this,arguments);try{PRO()}catch(_){}return r};
// ---------- grafik: dikelola oleh js/graphics.js (RAFT.graphics); GFX dideklarasikan di dekat loop() ----------
// ---------- panel pengaturan (tombol ⚙ atau tekan O) ----------
const bt=$$('bSettings');bt.title='Pengaturan (O)';bt.setAttribute('aria-label','Pengaturan');
const pn=document.createElement('div');pn.style.cssText='position:fixed;inset:0;z-index:9000;display:none;align-items:center;justify-content:center;background:rgba(0,10,20,.6);font-family:system-ui,sans-serif;color:#fff';
document.body.append(pn);
const BS='padding:10px 12px;margin:3px;border:0;border-radius:9px;font-size:15px;color:#fff;background:';
let open=false;
function drw(){pn.innerHTML='<div style="background:#0b2a3c;border-radius:16px;padding:18px;max-width:360px;width:92%;max-height:90%;overflow:auto"><h3 style="margin:0 0 8px;display:flex;align-items:center;gap:8px"><img alt="" src="'+uiIc('gear','w')+'" style="width:22px;height:22px">Pengaturan</h3><div id="gfxsec"></div>'+ '<section style="margin-top:12px;padding:10px 11px;border:1px solid #ffffff2b;border-radius:12px;background:#071d2b"><h4 style="margin:0 0 6px;font-size:14px">Audio lingkungan</h4><button id="gaToggle" type="button" style="'+BS+'rgba(255,255,255,.14)">Memuat audio…</button><label style="display:flex;align-items:center;gap:8px;margin:9px 0;font-size:12px">Volume utama <input id="gaMaster" aria-label="Volume utama" type="range" min="0" max="100" step="1" style="flex:1;min-width:0"><b id="gaMasterVal">62%</b></label><label style="display:flex;align-items:center;gap:8px;margin:9px 0;font-size:12px">Volume ambience <input id="gaAmbience" aria-label="Volume ambience" type="range" min="0" max="100" step="1" style="flex:1;min-width:0"><b id="gaAmbienceVal">72%</b></label><label style="display:flex;align-items:center;gap:8px;margin:9px 0;font-size:12px">Volume efek gameplay <input id="gaEffects" aria-label="Volume efek gameplay" type="range" min="0" max="100" step="1" style="flex:1;min-width:0"><b id="gaEffectsVal">68%</b></label><label style="display:flex;align-items:center;gap:8px;font-size:12px"><input id="gaSoft" type="checkbox" style="width:20px;height:20px">Mode suara lembut (transisi lebih halus)</label><small style="display:block;opacity:.72;line-height:1.4;margin-top:6px">Suara dibuat secara prosedural; posisi sumber mengikuti area pantai dan pulau. Audio aktif setelah interaksi pemain.</small></section>'+'<div style="margin-top:8px"><button id="gfs" style="'+BS+'rgba(255,255,255,.14)">Layar penuh</button></div>'+(window.MP?'<div><button id="gvc" style="'+BS+(VC.on?'#2fb4d6':'rgba(255,255,255,.14)')+'">Voice chat: '+(VC.on?'ON':'OFF')+' (V)</button></div>':'')+'<div style="margin-top:12px;padding-top:10px;border-top:1px solid #ffffff26"><button id="gdiag" style="'+BS+'#263e50;border:1px solid #b6c9d766;width:100%;font-weight:800;letter-spacing:.25px">LOG DIAGNOSTIK RAFT</button></div>'+'<div style="margin-top:8px"><button id="gpause" style="'+BS+'rgba(255,255,255,.14)">Jeda permainan</button></div>'+'<div style="margin-top:8px"><button id="gx" style="'+BS+'rgba(255,255,255,.14)">Tutup</button></div></div>';
 GFX.ui($$('gfxsec'));const audio=window.RAFT_AMBIENT_AUDIO,audioState=audio?.state?.()||{enabled:false,masterVolume:62,ambienceVolume:72,effectsVolume:68,softMode:true};const audioToggle=$$('gaToggle'),master=$$('gaMaster'),ambience=$$('gaAmbience'),effects=$$('gaEffects'),soft=$$('gaSoft');if(audioToggle){audioToggle.textContent='Audio lingkungan: '+(audioState.enabled?'ON':'OFF');audioToggle.style.background=audioState.enabled?'#247b66':'rgba(255,255,255,.14)';audioToggle.setAttribute('aria-pressed',audioState.enabled?'true':'false');audioToggle.onclick=()=>{if(!audio)return;audio.setEnabled(!audio.state().enabled);if(audio.state().enabled)audio.unlock();drw()}}if(master){master.value=audioState.masterVolume;$$('gaMasterVal').textContent=audioState.masterVolume+'%';master.oninput=()=>{audio?.setMasterVolume(master.value);$$('gaMasterVal').textContent=master.value+'%'}}if(ambience){ambience.value=audioState.ambienceVolume;$$('gaAmbienceVal').textContent=audioState.ambienceVolume+'%';ambience.oninput=()=>{audio?.setAmbienceVolume(ambience.value);$$('gaAmbienceVal').textContent=ambience.value+'%'}}if(effects){effects.value=audioState.effectsVolume;$$('gaEffectsVal').textContent=audioState.effectsVolume+'%';effects.oninput=()=>{audio?.setEffectsVolume(effects.value);$$('gaEffectsVal').textContent=effects.value+'%'}}if(soft){soft.checked=!!audioState.softMode;soft.onchange=()=>audio?.setSoftMode(soft.checked)}$$('gfs').onclick=()=>{document.fullscreenElement?document.exitFullscreen():GFS()};
 const v=$$('gvc');if(v)v.onclick=()=>{VC.on?vcOff():vcOn()};const dg=$$('gdiag');if(dg)dg.onclick=()=>{shut();if(window.RAFT_ERROR_LOGGER)window.RAFT_ERROR_LOGGER.open()};$$('gpause').onclick=()=>{shut();openPause()};$$('gx').onclick=shut}
function show(){if(open||menu)return;open=true;menu=true;document.exitPointerLock&&document.exitPointerLock();drw();pn.style.display='flex'}
function shut(){if(!open)return;open=false;pn.style.display='none';menu=false;if(started&&!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock()}
bt.onclick=()=>open?shut():show();
addEventListener('keydown',e=>{if(e.target&&e.target.tagName==='INPUT')return;if(e.code==='KeyO')open?shut():show();else if(e.code==='KeyV'&&window.MP&&started&&(!menu||open))VC.on?vcOff():vcOn()});
// ---------- voice chat (WebRTC, sinyal lewat server) ----------
const VC={on:false,st:null,pc:{},au:{},ids:[],me:0};window.VC=VC;
const ICE={iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]};
const snd=o=>{const w=window.WSX&&WSX();if(w&&w.readyState==1)w.send(JSON.stringify(o))};
let bv=null;if(window.MP){bv=document.createElement('button');bv.textContent='🔇';bv.title='Voice chat (V)';bv.style.cssText='position:fixed;top:67px;right:121px;z-index:60;width:40px;height:40px;border-radius:50%;border:0;background:rgba(0,0,0,.45);color:#fff;font-size:18px';bv.onclick=()=>{VC.on?vcOff():vcOn()};document.body.appendChild(bv)}
const vui=()=>{if(bv){bv.textContent=VC.on?'🎙':'🔇';bv.style.background=VC.on?'#2fb4d6':'rgba(0,0,0,.45)'}drw()};
async function vcOn(){if(!window.MP||!window.WSX||!WSX())return toast('Voice chat butuh multiplayer.');
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return toast('Voice chat butuh HTTPS (atau localhost).');
 try{VC.st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}catch(e){return toast('Mikrofon ditolak atau tidak ditemukan.')}
 VC.on=true;snd({t:'vc',on:1});VC.ids.forEach(id=>{if(VC.me>id)call(id)});toast('🎙 Voice chat ON');vui()}
function vcOff(){VC.on=false;snd({t:'vc',on:0});for(const k in VC.pc)end(k);if(VC.st){VC.st.getTracks().forEach(t=>t.stop());VC.st=null}toast('🔇 Voice chat OFF');vui()}
function mkpc(id){let p=VC.pc[id];if(p)return p;p=VC.pc[id]=new RTCPeerConnection(ICE);p.q=[];
 VC.st.getTracks().forEach(t=>p.addTrack(t,VC.st));
 p.onicecandidate=e=>{if(e.candidate)snd({t:'V',to:+id,d:{c:e.candidate}})};
 p.ontrack=e=>{let a=VC.au[id];if(!a){a=VC.au[id]=new Audio();a.autoplay=true}a.srcObject=e.streams[0];a.play&&a.play().catch(()=>{})};
 p.onconnectionstatechange=()=>{if(p.connectionState=='failed'||p.connectionState=='closed')end(id)};return p}
function end(id){const p=VC.pc[id];if(p){p.onconnectionstatechange=null;p.close();delete VC.pc[id]}const a=VC.au[id];if(a){a.srcObject=null;delete VC.au[id]}}
async function call(id){try{const p=mkpc(id);await p.setLocalDescription(await p.createOffer());snd({t:'V',to:+id,d:{s:p.localDescription}})}catch(e){end(id)}}
window.VCM=async m=>{   // dipanggil oleh modul multiplayer untuk tiap pesan server
 if(m.t=='w'){VC.me=m.id|0;VC.ids=m.vc||[]}
 else if(m.t=='vc'){VC.ids=VC.ids.filter(x=>x!==m.id);if(m.on){VC.ids.push(m.id);if(VC.on&&VC.me>m.id)call(m.id)}else end(m.id)}
 else if(m.t=='q'){VC.ids=VC.ids.filter(x=>x!==m.id);end(m.id)}
 else if(m.t=='V'&&VC.on){const id=m.from,d=m.d||{};try{
  if(d.s&&d.s.type=='offer'){const p=mkpc(id);await p.setRemoteDescription(d.s);for(const c of p.q.splice(0))await p.addIceCandidate(c);await p.setLocalDescription(await p.createAnswer());snd({t:'V',to:id,d:{s:p.localDescription}})}
  else if(d.s&&d.s.type=='answer'){const p=VC.pc[id];if(p){await p.setRemoteDescription(d.s);for(const c of p.q.splice(0))await p.addIceCandidate(c)}}
  else if(d.c){const p=VC.pc[id];if(p){if(p.remoteDescription)await p.addIceCandidate(d.c);else p.q.push(d.c)}}}catch(_){}}};
// ---------- riset & masak berwaktu ----------
// Waktu mengikuti pola Raft: pemurni ±30 dtk, Panci/Juicer 90 dtk, lebur bijih 80 dtk, Vine Goo 45 dtk, bata kering 5 menit.
// Waktu riset (detik) per material: makin canggih makin lama. Ubah angka di sini kalau mau.
const RT={bijihbesi:45,bijihtembaga:45,pasir:30,tanahliat:30,batu:30,rumputlaut:30,ingotbesi:90,ingottembaga:90,kaca:75,vinegoo:75,baut:100,engsel:100,papanSirkuit:150,baterai:150,bahanbakar:120},rtime=id=>RT[id]||25;
const TC={ikanmatang:30,kentangpanggang:20,bitpanggang:20,dagingpanggang:45,supikan:90,jusbuah:90,air:30};
const NO_RES=['air','airAsin','botol','cangkir','ikanmatang','jusbuah','supikan','kentangpanggang','bitpanggang','daging','dagingpanggang'];
researchItem=function(id){const p=activeStationProp;if(!p||p.res)return toast('Meja Riset masih bekerja.');if(!(inv[id]>0)||researched[id])return;inv[id]--;p.res={id,remaining:rtime(id),total:rtime(id)};ui();renderStation();toast('🔬 Penelitian '+(NM[id]||id)+' dimulai · '+fmt(rtime(id)))};
researchList=function(){const L=$('stationList');L.innerHTML='';const p=activeStationProp;
 if(p&&p.res){stationButton('⏳ Meneliti '+(NM[p.res.id]||p.res.id),'Sisa '+fmt(p.res.remaining)+' · '+Math.round((1-p.res.remaining/p.res.total)*100)+'%. Penelitian lanjut walau kamu pergi.',()=>{},true);return}
 const ids=Object.keys(NM).filter(k=>inv[k]>0&&!researched[k]&&!NO_RES.includes(k));
 if(!ids.length){const e=document.createElement('p');e.textContent='Belum ada material baru untuk diteliti. Kumpulkan material berbeda dari barang hanyut atau pulau.';L.appendChild(e);return}
 ids.forEach(id=>stationButton('Teliti: '+NM[id],'Memakai 1 item · waktu '+fmt(rtime(id))+' · '+inv[id]+' tersedia',()=>researchItem(id)))};
cookAtGrill=function(i,o){const p=activeStationProp;if(!p)return;if(p.cook)return toast('Panggangan masih menyala.');if(!(inv[i]>0))return toast('Bahan tidak cukup.');if(!(inv.kayu>0))return toast('Butuh 1 Kayu sebagai bahan bakar.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('startStation',{processKind:'grill',inputId:i});return}inv[i]--;inv.kayu--;const t=TC[o]||30;p.cook={out:o,name:'Memasak',remaining:t,total:t};ui();renderStation();toast('Mulai memasak · '+fmt(t))};
cookPot=function(r){const p=activeStationProp;if(!p||!r)return;if(p.cook)return toast('Sedang memasak.');if(!Object.entries(r.inputs).every(([k,v])=>inv[k]>=v))return toast('Bahan belum lengkap.');const kw=0;if(inv.kayu<kw)return toast('Butuh '+kw+' Kayu sebagai bahan bakar.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('startStation',{processKind:'pot',recipeId:r.out==='supikan'?'supikan':'jusbuah'});return}Object.entries(r.inputs).forEach(([k,v])=>{inv[k]-=v});inv.kayu-=kw;const t=TC[r.out]||90;p.cook={out:r.out,name:r.name,remaining:t,total:t};ui();renderStation();toast('Mulai memasak '+r.name+' · '+fmt(t))};
useStation=function(){const p=activeStationProp;if(stationMode!==10||!p)return;if(p.cook)return toast('Pemurni masih bekerja.');if(!(inv.airAsin>0))return toast('Ambil Air Laut terlebih dahulu.');if(!(inv.kayu>0))return toast('Butuh 1 Kayu sebagai bahan bakar.');if(window.RAFT_ITEM_TX?.online()){serverStationAction('startStation',{processKind:'purify'});return}inv.airAsin--;inv.kayu--;p.cook={out:'air',name:'Pemurnian',remaining:30,total:30};ui();renderStation();toast('Pemurnian dimulai · 30 dtk')};
const TL={'Murnikan Air Laut':[30],'Masak Ikan':[TC.ikanmatang],'Panggang Kentang':[TC.kentangpanggang],'Panggang Bit':[TC.bitpanggang],'Panggang Daging':[TC.dagingpanggang],'Sup Ikan':[90,' + 2 Kayu'],'Jus Buah':[90]};
const _rs=renderStation;renderStation=function(){_rs();const p=activeStationProp,L=$('stationList');
 if(p&&p.cook&&[10,11,19,20].includes(stationMode)){$('stationDesc').textContent=(p.cook.name||'Memproses')+' · sisa '+fmt(p.cook.remaining)+' ('+Math.round((1-p.cook.remaining/p.cook.total)*100)+'%)';L.querySelectorAll('button').forEach(b=>{b.disabled=true})}
 else if(p&&p.res&&stationMode===12)$('stationDesc').textContent='Meneliti '+(NM[p.res.id]||p.res.id)+' · sisa '+fmt(p.res.remaining);
 else if([10,11,19,20].includes(stationMode))L.querySelectorAll('button').forEach(b=>{const k=TL[b.firstChild&&b.firstChild.textContent],s=b.querySelector('small');if(k&&s)s.textContent+=' · '+fmt(k[0])+(k[1]||'')})};
const _ps=processStations;processStations=function(dt){_ps(dt);if(window.RAFT_ITEM_TX?.online())return;for(const p of props){
 if(p.t===12&&p.res){p.res.remaining-=dt;if(p.res.remaining<=0){const id=p.res.id;p.res=null;researched[id]=true;toast('🔬 '+(NM[id]||id)+' selesai diteliti! Resep baru mungkin terbuka.');ui();if(stationMode===12)renderStation()}}
 if(p.cook){p.cook.remaining-=dt;if(p.cook.remaining<=0){const c=p.cook;p.cook=null;inv[c.out]=(inv[c.out]||0)+1;toast('✅ '+c.name+' selesai: '+NM[c.out]);ui();if(stationMode===p.t)renderStation()}}}};
setInterval(()=>{const s=$('station'),p=activeStationProp;if(s&&s.style.display==='flex'&&p&&(p.cook||p.res))renderStation()},1000);
const _sd2=saveData;saveData=function(){const o=_sd2.apply(this,arguments);o.props.forEach((q,i)=>{const p=props[i];if(p){if(p.res)q.res=p.res;if(p.cook)q.cook=p.cook}});return o};
// ---------- cerita ----------
const NXT={penerima:'Penerima Radio',antena:'Antena Pemandu',mesin:'Mesin Motor',kemudi:'Roda Kemudi'};
const STORY=[
'Di dasar menara ada rekaman kusut. Suara seorang perempuan, berulang tiap malam: “Ini Stasiun Utopia. Penyintas, ikuti sinyalku. Jangan percaya arus, arus hanya membawa kalian berputar.” Antenanya sudah patah, tapi sisa sinyalnya masih bisa ditangkap.',
'Kapal Vasagatan terdampar miring. Jurnal Kapten Arlen: “Hari ke-41 sejak Pasang Besar. Radio bilang Utopia punya air bersih dan kebun. Kru tidak percaya. Aku percaya. Aku salah.” Halaman terakhir hanya berisi satu kata: BALBOA.',
'Gubuk dan dermaga kecil, lahannya ditumbuhi tanaman liar. Di dinding ada coretan arang: “Kami dijemput perahu abu-abu. Mereka berjanji kembali.” Tidak ada yang kembali. Di bawah papan lantai tersembunyi peta kasar menuju deretan karavan.',
'Karavan tua berjajar di pasir. Satu radio masih memutar rekaman Dr. Mira Halden: “Akulah perancang Utopia. Kami membangunnya untuk menyelamatkan manusia. Tapi seseorang mengubah siarannya. Bukan aku yang memanggil kalian.” Lalu terdengar satu nama kapal: Tangaroa.',
'Bangkai kapal kargo raksasa. Manifes di anjungan mencatat ribuan peti berlabel “U-7”, isinya tidak tertulis. Catatan Dr. Halden: “Utopia tidak mencari penyintas. Utopia mencari tangan. Jangan serahkan rakit kalian.”',
'Mercusuar berkarat di tanjung berbatu. Lampunya menyala sendiri tiap malam, selalu mengarah ke satu titik di cakrawala. Di meja penjaga ada daftar ratusan nama yang dicoret satu per satu. Namamu belum ada. Belum.',
'Pulau terakhir sebelum Utopia: ladang berpagar dan rak panen kosong. Di gerbang tertulis: “Yang tiba di Utopia tidak pernah keluar lagi. Tapi di luar sini air bersih sudah habis.” Dari sini kubah putih itu sudah terlihat.',
'Kubah putih Utopia terbuka pelan. Di dalam ada kebun, air jernih, dan ribuan tabung tidur yang menyala redup. Suara di radio akhirnya bicara langsung: “Selamat datang. Kami sudah lama menunggu.”'];
function story(){if(!window.STX)return;STX.forEach((s,j)=>{const n=STX[j+1],h=n&&n[3]?'<br><br>➡ Untuk berlayar ke pulau berikutnya, bangun <b>'+(NXT[n[3]]||NM[n[3]]||n[3])+'</b>.':'';s[4]=(STORY[j]||s[4])+h})}
window.PRO=()=>{try{if(localStorage.getItem('rakit_pro'))return;localStorage.setItem('rakit_pro','1')}catch(_){}
 const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:9500;background:rgba(2,8,13,.94);color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font-family:Georgia,serif;padding:24px';
 d.innerHTML='<div style="max-width:520px"><div style="opacity:.6;letter-spacing:3px;font-size:13px">HARI 1 · SAMUDRA TANPA TEPI</div><p style="font-size:19px;line-height:1.65;margin:16px 0">Pasang Besar menelan kota-kota dalam tiga hari. Yang tersisa: sebuah rakit kayu, kail darurat, dan haus yang tak kunjung reda.<br><br>Lalu, tengah malam, radio rusak berdesis: <i>“Ini Stasiun Utopia. Penyintas, ikuti sinyalku.”</i><br><br>Hiu itu sudah mengitari rakitmu. Kumpulkan sampah hanyut, perluas rakit, dan cari sumber suara itu.</p><button style="padding:12px 26px;font-size:18px;border:0;border-radius:10px;background:#2fb4d6;color:#fff;font-weight:700">Mulai bertahan</button></div>';
 document.body.appendChild(d);menu=true;d.querySelector('button').onclick=()=>{d.remove();menu=false;if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock()}};
GFX.attach({T,R,S,C,sun,water:W,rain,wind:()=>WS,started:()=>started,active:()=>started&&!paused&&!menu});story();
})();

/* ===== Script inline berikutnya ===== */

/* PEMBARUAN RAFT: jam ala Minecraft, grafik Kustom + refleksi, pohon bisa ditebang, peti diketuk, tombol ambil/hook, ikon cadangan */
(function(){
const $e=id=>document.getElementById(id),tr=f=>{try{f()}catch(e){console.warn('patch raft:',e)}};
const BX='position:fixed;z-index:60;font:600 14px system-ui;color:#fff;background:rgba(0,0,0,.55);pointer-events:none;display:none;';
/* 1) Jam: 06:00 = matahari terbit, 1 hari = 20 menit */
tr(()=>{const ck=document.createElement('div');ck.style.cssText=BX+'top:10px;left:50%;transform:translateX(-50%);padding:4px 12px;border-radius:14px';document.body.appendChild(ck);
 setInterval(()=>{if(!started||typeof tod!='number'){ck.style.display='none';return}const m=Math.floor(tod*1440)%1440,h=m/60|0,n=m%60;ck.style.display='block';ck.textContent=(h>=6&&h<18?'☀️ ':'🌙 ')+String(h).padStart(2,'0')+':'+String(n).padStart(2,'0')+' · Hari '+((dayN|0)+1)},500)});
 /* 2) Efek grafik: dipindah ke js/graphics.js (RAFT.graphics). Blok lama tidak pernah berjalan karena ReferenceError (drw di luar scope). */
/* 3) Pohon pulau: forest batching, terrain-aligned roots, individual server-authoritative harvesting. */
tr(()=>{
 const TRS=[],ACTIVE_TREE_SHAKES=new Set(),TREE_CHUNK_STATES=[],treeHarvestState=Object.create(null),floraHarvestState=Object.create(null),attachedFoliageIds=new Set(),V=new T.Vector3(),UP=new T.Vector3(0,1,0),tm=new T.MeshStandardMaterial({color:0x76502f,roughness:.92}),FOLIAGE=window.RAFT_FOLIAGE_CORE,FOREST_ECOSYSTEM=window.RAFT_FOREST_ECOSYSTEM,TREE_RENDERER=window.RAFT_TREE_RENDERER,TREE_ASSET_API=window.RAFT_TREE_ASSET_FOREST,TREE_ASSET_FOREST=TREE_ASSET_API?.create?.({THREE:T,baseUrl:'./assets/tree-library/',treeRenderer:TREE_RENDERER});
 const ACOUSTIC_CANOPY_CORE=window.RAFT_ACOUSTIC_CANOPY_CORE,ACOUSTIC_CANOPY_GRIDS=new Map();
 function buildAcousticCanopyGrid(island){
  const rows=TRS.filter(tree=>tree.island===island),sampler=ACOUSTIC_CANOPY_CORE?.createSampler?.(rows,{cellSize:18,searchRadius:18});
  if(!sampler)return 0;
  ACOUSTIC_CANOPY_GRIDS.set(island,{sampler,count:rows.length});
  if(ACOUSTIC_CANOPY_GRIDS.size>24)ACOUSTIC_CANOPY_GRIDS.delete(ACOUSTIC_CANOPY_GRIDS.keys().next().value);
  return rows.length;
 }
 function sampleAcousticCanopy(island,x,z,playerY){return ACOUSTIC_CANOPY_GRIDS.get(Number(island))?.sampler?.sample?.(x,z,playerY)||null}
 window.RAFT_ACOUSTIC_CANOPY=Object.freeze({sample:sampleAcousticCanopy,stats:()=>Object.freeze({islands:ACOUSTIC_CANOPY_GRIDS.size,trees:Array.from(ACOUSTIC_CANOPY_GRIDS.values()).reduce((sum,row)=>sum+row.count,0)})});
 if(!FOLIAGE)throw new Error('foliage-core.js belum dimuat');if(!TREE_RENDERER)throw new Error('tree.js belum dimuat');
 const makeGeometry=(positions,indices,colors,uvs)=>{const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));if(colors)geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));if(uvs&&uvs.length===positions.length/3*2)geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();return geo};
 const matCache=new Map(),foliageMaterial=(hex,vertexColors=false)=>{const key=hex+':'+(vertexColors?1:0);if(!matCache.has(key)){const material=new T.MeshStandardMaterial({color:hex,roughness:.82,side:T.DoubleSide,vertexColors});material.emissive.setHex(0x102408);material.emissiveIntensity=.13;matCache.set(key,material)}return matCache.get(key)};
 const jungleVineMat=TREE_RENDERER.windMaterial(T,foliageMaterial(0x315f32,false),{amplitude:.024,frequency:.56});
 const grassGeo=new T.ConeGeometry(.075,.52,4);grassGeo.translate(0,.24,0);
 const islands=window.ISX;if(!Array.isArray(islands))throw new Error('Daftar pulau window.ISX tidak tersedia');
 const rockGeometries=[0,1,2].map(variant=>{const data=FOLIAGE.createRockGeometry(0x51A7+(variant*7919),8+variant);return makeGeometry(data.positions,data.indices)}),rockMaterials=[0x777d7a,0x817d70,0x626d70].map(color=>new T.MeshStandardMaterial({color,roughness:.96,flatShading:true}));
 const treeGeometryCache=new Map(),treeDummy=new T.Object3D(),zeroMatrix=new T.Matrix4().makeScale(0,0,0);
 function mergeParts(parts){
  const positions=[],indices=[],uvs=[];let offset=0;
  for(const part of parts){const geometry=part.geometry.clone();geometry.applyMatrix4(part.matrix);const attribute=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');for(let i=0;i<attribute.count;i++){positions.push(attribute.getX(i),attribute.getY(i),attribute.getZ(i));if(uv)uvs.push(uv.getX(i),uv.getY(i));else uvs.push(0,0)}const index=geometry.index;if(index){for(let i=0;i<index.count;i++)indices.push(index.getX(i)+offset)}else{for(let i=0;i<attribute.count;i++)indices.push(i+offset)}offset+=attribute.count;geometry.dispose()}
  return makeGeometry(positions,indices,null,uvs);
 }
 function makeShrubGeometry(variant){
  const parts=[],blob=new T.IcosahedronGeometry(1,1);
  const addBlob=(x,y,z,sx,sy,sz,rz=0,ry=0)=>{const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,ry,rz)),new T.Vector3(sx,sy,sz));parts.push({geometry:blob,matrix:m})};
  if(variant===0){
   addBlob(0,.48,0,.62,.66,.58);for(let i=0;i<7;i++){const a=i*Math.PI*2/7;addBlob(Math.cos(a)*.43,.31+(i%3)*.08,Math.sin(a)*.43,.38,.43,.38,Math.sin(a)*.16,a)}
  }else if(variant===1){
   addBlob(0,.38,0,.86,.43,.58);for(let i=0;i<6;i++){const a=i*Math.PI/3;addBlob(Math.cos(a)*.62,.24+(i%2)*.08,Math.sin(a)*.45,.42,.38,.39,Math.sin(a)*.2,a)}
  }else if(variant===2){
   for(let i=0;i<9;i++){const a=i*Math.PI*2/9,r=.25+(i%3)*.12;addBlob(Math.cos(a)*r,.45+(i%4)*.13,Math.sin(a)*r,.23,.72,.24,-Math.cos(a)*.32,a)}
   addBlob(0,.68,0,.4,.5,.4);
  }else{
   for(let i=0;i<10;i++){const a=i*Math.PI*2/10,r=.28+(i%2)*.12;addBlob(Math.cos(a)*r,.28+(i%4)*.13,Math.sin(a)*r,.3,.48,.34,Math.sin(a)*.28,a)}
   addBlob(0,.58,0,.46,.55,.46);
  }
  const geometry=mergeParts(parts);blob.dispose();return geometry;
 }
 const shrubGeo=[0,1,2,3].map(makeShrubGeometry);
 function makeFernGeometry(){
  const parts=[],stem=new T.CylinderGeometry(.018,.032,.54,5),stemMatrix=new T.Matrix4().makeTranslation(0,.26,0);parts.push({geometry:stem,matrix:stemMatrix});
  const blade=new T.ConeGeometry(.095,.82,4);
  for(let i=0;i<8;i++){const angle=i*Math.PI/4,dir=new T.Vector3(Math.cos(angle)*.78,.62,Math.sin(angle)*.78).normalize(),quat=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir),matrix=new T.Matrix4().compose(new T.Vector3(Math.cos(angle)*.22,.38,Math.sin(angle)*.22),quat,new T.Vector3(1,1,1));parts.push({geometry:blade,matrix})}
  const geometry=mergeParts(parts);stem.dispose();blade.dispose();return geometry;
 }
 const forestFernGeo=makeFernGeometry(),forestSaplingTrunkGeo=new T.CylinderGeometry(.085,.13,2.05,5),forestSaplingCanopyGeo=new T.DodecahedronGeometry(.78,0),forestRootGeo=new T.ConeGeometry(.12,.66,5);
 const jungleVineGeo=new T.CylinderGeometry(.018,.035,1,4,1),jungleVineLeafGeo=new T.SphereGeometry(.09,5,4),jungleButtressGeo=new T.ConeGeometry(.13,1.45,4),jungleSunGapGeo=new T.CircleGeometry(1,8);
 const treeGenerationRootGeo=new T.CylinderGeometry(.025,.19,1.35,5);treeGenerationRootGeo.translate(0,.675,0);
 const treeStumpGeo=new T.CylinderGeometry(.145,.205,.42,7),treeStumpCapGeo=new T.CircleGeometry(.155,7),treeStumpMaterial=new T.MeshStandardMaterial({color:0x76513a,roughness:.98,flatShading:true}),treeStumpCutMaterial=new T.MeshStandardMaterial({color:0xc2a078,roughness:.96,flatShading:true}),treeDamageMarkGeo=new T.BoxGeometry(.24,.028,.02),treeDamageMarkMaterial=new T.MeshStandardMaterial({color:0x382719,roughness:1,side:T.DoubleSide});treeStumpCapGeo.rotateX(-Math.PI/2);
 const treeInteractionEnabled=window.RAFT_WORLD_IDENTITY?.treeInteractionVersion===2,treeStumps=new Set();
 function removeTreeStump(tree){if(!tree?.stump)return;tree.stump.parent?.remove(tree.stump);tree.stump=null;treeStumps.delete(tree)}
 function addTreeStump(tree){if(!treeInteractionEnabled||!tree||tree.stump||!tree.g?.parent)return false;const parent=tree.g.parent,stump=new T.Group();stump.position.copy(tree.g.position);stump.quaternion.copy(tree.baseQuaternion||tree.g.quaternion);stump.scale.set(tree.g.scale.x,1,tree.g.scale.z);const h=Math.max(.42,Math.min(.9,tree.h*.09)),trunk=new T.Mesh(treeStumpGeo,treeStumpMaterial),cap=new T.Mesh(treeStumpCapGeo,treeStumpCutMaterial);trunk.scale.set(1,h/.42,1);trunk.position.y=h*.5;cap.position.y=h+.006;trunk.castShadow=false;trunk.receiveShadow=true;cap.castShadow=false;cap.receiveShadow=true;stump.add(trunk,cap);stump.userData.raftTreeStump=true;stump.userData.treeKey=tree.key;parent.add(stump);tree.stump=stump;treeStumps.add(tree);return true}
 function updateTreeDamageMarks(tree,hits){if(!treeInteractionEnabled||!tree?.g)return;const amount=Math.max(0,Math.min(4,Number(hits)||0));if(!tree.damageMarks)tree.damageMarks=new T.Group();while(tree.damageMarks.children.length>amount){const mesh=tree.damageMarks.children[tree.damageMarks.children.length-1];tree.damageMarks.remove(mesh)}while(tree.damageMarks.children.length<amount){const index=tree.damageMarks.children.length,mesh=new T.Mesh(treeDamageMarkGeo,treeDamageMarkMaterial);mesh.position.set((index%2?1:-1)*.035,.58+index*.13,.175);mesh.rotation.z=(index%2?1:-1)*.62;mesh.scale.set(1+index*.06,1,1);mesh.castShadow=false;mesh.receiveShadow=false;tree.damageMarks.add(mesh)}if(!tree.damageMarks.parent)tree.g.add(tree.damageMarks);tree.damageMarks.visible=amount>0;}

 const wetlandPneumatophoreGeo=new T.ConeGeometry(.045,.48,4),wetlandWaterGeo=new T.CircleGeometry(1,12),wetlandMudGeo=new T.CircleGeometry(1,10),wetlandLogGeo=new T.CylinderGeometry(.12,.15,1,5);wetlandPneumatophoreGeo.translate(0,.24,0);wetlandLogGeo.rotateZ(Math.PI/2);
 const plantGroundMossGeo=new T.CircleGeometry(1,8),plantGroundLitterGeo=new T.CircleGeometry(1,6);plantGroundMossGeo.rotateX(-Math.PI/2);plantGroundLitterGeo.rotateX(-Math.PI/2);
 const volcanicVentGeo=new T.ConeGeometry(.24,.72,6),volcanicAshGeo=new T.CircleGeometry(1,9),volcanicObsidianGeo=new T.IcosahedronGeometry(.48,0),volcanicColumnGeo=new T.CylinderGeometry(.14,.20,1,5),volcanicSmokeGeo=new T.SphereGeometry(.14,5,4),volcanicCalderaGeo=new T.TorusGeometry(1,.028,6,40);volcanicVentGeo.translate(0,.36,0);
 // F11.97 environmental props use a few instanced low-poly families to cap draw calls.
 const envLogGeo=new T.CylinderGeometry(.14,.18,1,6),envShellGeo=new T.DodecahedronGeometry(.42,0),envDebrisGeo=new T.BoxGeometry(1,1,1),envIceGeo=new T.IcosahedronGeometry(.48,0);envLogGeo.rotateZ(Math.PI/2);
 const envPropMaterials={wood:new T.MeshStandardMaterial({color:0xffffff,roughness:.96,flatShading:true}),shell:new T.MeshStandardMaterial({color:0xffffff,roughness:.82,flatShading:true}),rubble:new T.MeshStandardMaterial({color:0xffffff,roughness:.98,flatShading:true}),debris:new T.MeshStandardMaterial({color:0xffffff,roughness:.94,metalness:.04,flatShading:true}),ice:new T.MeshStandardMaterial({color:0xffffff,roughness:.28,metalness:.03,flatShading:true,transparent:true,opacity:.92}),stone:new T.MeshStandardMaterial({color:0xffffff,roughness:.96,flatShading:true})};
 const rareMonolithGeo=new T.CylinderGeometry(.28,.42,1,5),rareCrystalGeo=new T.OctahedronGeometry(.52,0),rareArchGeo=new T.TorusGeometry(.88,.105,5,14,Math.PI),rareMistGeo=new T.CircleGeometry(1,10),rareGlowGeo=new T.ConeGeometry(.16,.72,5);rareMonolithGeo.translate(0,.5,0);rareGlowGeo.translate(0,.36,0);
 const volcanicVentMaterial=new T.MeshStandardMaterial({color:0x383b3b,roughness:.94,flatShading:true}),volcanicAshMaterial=new T.MeshStandardMaterial({color:0x554d48,roughness:1,side:T.DoubleSide}),volcanicGlassMaterial=new T.MeshStandardMaterial({color:0x171c22,roughness:.24,metalness:.28,flatShading:true}),volcanicColumnMaterial=new T.MeshStandardMaterial({color:0x343839,roughness:.91,flatShading:true}),volcanicSmokeMaterial=new T.MeshBasicMaterial({color:0xa5a19a,transparent:true,opacity:.13,depthWrite:false}),volcanicLavaMaterial=new T.MeshStandardMaterial({color:0x542016,emissive:0xe63b10,emissiveIntensity:.62,roughness:.7,metalness:.04,transparent:true,opacity:.88,side:T.DoubleSide}),volcanicCalderaMaterial=new T.MeshStandardMaterial({color:0x5a5a56,roughness:.96,flatShading:true});
 const rareStoneMaterial=new T.MeshStandardMaterial({color:0x68736b,roughness:.96,flatShading:true}),rareCrystalMaterials={azure:new T.MeshStandardMaterial({color:0x75cde2,emissive:0x1e849f,emissiveIntensity:.48,roughness:.24,metalness:.08}),violet:new T.MeshStandardMaterial({color:0x9b83d0,emissive:0x6040a0,emissiveIntensity:.42,roughness:.26}),jade:new T.MeshStandardMaterial({color:0x67c7a2,emissive:0x287e62,emissiveIntensity:.40,roughness:.30}),amber:new T.MeshStandardMaterial({color:0xd5b06e,emissive:0x906026,emissiveIntensity:.36,roughness:.28})},rareMistMaterial=new T.MeshBasicMaterial({color:0x9eafc0,transparent:true,opacity:.11,depthWrite:false,side:T.DoubleSide}),rareGlowMaterial=new T.MeshStandardMaterial({color:0x89c6a5,emissive:0x2caa87,emissiveIntensity:.44,roughness:.68,transparent:true,opacity:.9});
 forestSaplingTrunkGeo.translate(0,1.025,0);forestSaplingCanopyGeo.translate(0,2.16,0);forestRootGeo.translate(0,.30,0);
 function lowCanopyGeometry(species){
  const parts=[];
  if(species==='palm'){
   for(let i=0;i<8;i++){const a=i*Math.PI/4,geo=new T.ConeGeometry(.16,2.25,4);const m=new T.Matrix4().makeRotationZ(-Math.PI/2).multiply(new T.Matrix4().makeRotationY(-a));m.setPosition(Math.cos(a)*.48,8.05,Math.sin(a)*.48);parts.push({geometry:geo,matrix:m})}
   const crown=new T.DodecahedronGeometry(.48,0),m=new T.Matrix4().makeScale(1,.72,1);m.setPosition(0,8.45,0);parts.push({geometry:crown,matrix:m});
  }else if(species==='pine'){
   for(let i=0;i<4;i++){const y=5.6+i*.9,rad=1.05-i*.16,geo=new T.ConeGeometry(rad,2.35,6),m=new T.Matrix4().makeScale(1,1,1);m.setPosition(0,y,0);parts.push({geometry:geo,matrix:m})}
  }else{
   const count=species==='mangrove'?5:4;
   for(let i=0;i<count;i++){const a=i*Math.PI*2/count,r=species==='mangrove'?.62:.38,geo=new T.DodecahedronGeometry(species==='mangrove'?.68:.78,0),m=new T.Matrix4().makeScale(1,.82,1);m.setPosition(Math.cos(a)*r,7.25+(i%2)*.58,Math.sin(a)*r);parts.push({geometry:geo,matrix:m})}
  }
  return mergeParts(parts);
 }
 function treeGeometries(species){
  if(treeGeometryCache.has(species))return treeGeometryCache.get(species);
  const height=9,seed=({palm:0x17a11,mangrove:0x6a9e,broadleaf:0x83d1,pine:0x519e,hardwood:0x91b7})[species]||0x7a31;
  const canopy=species==='palm'?FOLIAGE.createPalmCanopy(height,seed):FOLIAGE.createBranchingCanopy(height,seed,species==='hardwood'?'broadleaf':species);
  const trunkTop=species==='hardwood'?.17:(species==='mangrove'?.14:.105),trunkBase=species==='hardwood'?.34:(species==='mangrove'?.27:.205),trunk=new T.CylinderGeometry(trunkTop,trunkBase,height,species==='hardwood'?9:8);trunk.translate(0,height/2,0);
  const out={trunk,branches:makeGeometry(canopy.branchPositions,canopy.branchIndices,null,canopy.branchUvs),leaves:makeGeometry(canopy.leafPositions,canopy.leafIndices,canopy.leafColors,canopy.leafUvs),low:lowCanopyGeometry(species)};
  treeGeometryCache.set(species,out);return out;
 }
 function createBatch(geometry,material,count,castShadow,label){
  const mesh=new T.InstancedMesh(geometry,material,count);mesh.castShadow=!!castShadow;mesh.receiveShadow=!!castShadow;mesh.frustumCulled=false;mesh.userData.raftTreeForest=true;mesh.userData.raftTreeLod=label;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);return mesh;
 }
 function writeInstance(mesh,index,tree,visible){
  if(!mesh)return;
  if(!visible){mesh.setMatrixAt(index,zeroMatrix);mesh.instanceMatrix.needsUpdate=true;return}
  treeDummy.position.copy(tree.g.position);treeDummy.quaternion.copy(tree.g.quaternion);treeDummy.scale.copy(tree.g.scale);treeDummy.updateMatrix();mesh.setMatrixAt(index,treeDummy.matrix);mesh.instanceMatrix.needsUpdate=true;
 }
 function syncTreeVisual(tree){
  if(tree.assetVisual&&TREE_ASSET_FOREST){TREE_ASSET_FOREST.sync(tree.assetVisual,tree.g.visible&&!tree.lod.culled);return}
  const v=tree.visual;if(!v)return;
  const alive=tree.g.visible&&!tree.lod.culled,high=alive&&!tree.lod.far,low=alive&&tree.lod.far,i=v.index,b=v.batch;
  writeInstance(b.trunk,i,tree,high);writeInstance(b.branches,i,tree,high);writeInstance(b.leaves,i,tree,high);
  writeInstance(b.lowTrunk,i,tree,low);writeInstance(b.lowCanopy,i,tree,low);
 }
 function setTreeAlive(tree,alive){tree.g.visible=!!alive&&!tree.blocked;syncTreeVisual(tree)}
 const attachIsland=q=>{const k=q.index;if(attachedFoliageIds.has(k))return;attachedFoliageIds.add(k);
  const layout=window.RAFT_ISLAND_WORLD.treeLayout(k),generationRows=window.RAFT_OPEN_WORLD_GENERATOR?.treeGenerationLayout?.(k),treeRenderLayout=generationRows?.length===layout.length?generationRows:layout,bi=window.RAFT_ISLAND_WORLD.BIOMES[q.biome]||window.RAFT_ISLAND_WORLD.BIOMES.tropical,lmBase=foliageMaterial(bi.leaf,true),branchBase=foliageMaterial(0x76502f,false),lowBase=foliageMaterial(bi.leaf,false),lm=TREE_RENDERER.windMaterial(T,lmBase,{amplitude:.105,frequency:.82}),branchMat=TREE_RENDERER.windMaterial(T,branchBase,{amplitude:.045,frequency:.72}),lowMat=TREE_RENDERER.windMaterial(T,lowBase,{amplitude:.072,frequency:.68}),treeTrunkMat=TREE_RENDERER.windMaterial(T,tm,{amplitude:.018,frequency:.62});
  const treeChunkSize=FOLIAGE.treeChunkSize(COARSE),chunkSpecs=FOLIAGE.createTreeChunks(layout,treeChunkSize),chunkMap=new Map(),placementBySlot=new Map();
  for(const spec of chunkSpecs){const group=new T.Group();group.position.set(spec.x,0,spec.z);group.visible=false;group.frustumCulled=false;group.userData.raftTreeChunk=true;group.userData.raftChunkCullManaged=true;q.g.add(group);const state={island:k,group,radius:spec.radius,chunkSize:spec.size,trees:[],batchesBySpecies:new Map(),visible:false};chunkMap.set(spec.key,state);TREE_CHUNK_STATES.push(state);for(const placement of spec.placements)placementBySlot.set(placement.slot,placement)}
  for(let i=0;i<layout.length;i++){
   const spec=layout[i],growth=generationRows?.[i]||null,placement=placementBySlot.get(i),chunk=placement&&chunkMap.get(placement.key),a=spec.angle,r=spec.radius,g=new T.Group(),h=spec.height,species=spec.species||'palm',treeScale=spec.scale||1,treeX=Math.cos(a)*r,treeZ=Math.sin(a)*r;
   if(growth)g.userData.raftTreeGeneration={family:growth.treeFamily,species:growth.treeSpecies,stage:growth.growthStage,crown:growth.crownStyle,roots:growth.rootStyle,bark:growth.barkStyle,leafDensity:growth.leafDensity,fruiting:growth.fruiting};
   const groundY=Number.isFinite(spec.groundY)?spec.groundY:window.RAFT_ISLAND_WORLD.terrainHeight(k,treeX,treeZ);
   const nx=Number.isFinite(spec.normalX)?spec.normalX:0,ny=Number.isFinite(spec.normalY)?spec.normalY:1,nz=Number.isFinite(spec.normalZ)?spec.normalZ:0;
   g.position.set(placement?placement.localX:treeX,groundY+.012,placement?placement.localZ:treeZ);g.quaternion.setFromUnitVectors(UP,new T.Vector3(nx,ny,nz).normalize());g.rotateY((i*2.399963229728653)% (Math.PI*2));const shapeWidth=.88+((i*7+k*3)%7)*.04;g.scale.set(treeScale*shapeWidth,treeScale*h/9,treeScale*(1.78-shapeWidth));g.userData.raftBaseQuaternion=g.quaternion.clone();(chunk?chunk.group:q.g).add(g);
   const key=k+':'+i,serverState=treeHarvestState[key],hits=Math.max(0,Math.min(5,Number(serverState?.hits)||0)),cut=(window.SGX?.cut||[]).includes(key)||!!serverState?.cut,blocked=!!spec.villageBlocked;g.visible=!cut&&!blocked;
   const tree={g,blocked,baseQuaternion:g.quaternion.clone(),shakeQuaternion:new T.Quaternion(),shakeAxis:new T.Vector3(0,0,1),h:h*treeScale,hp:cut?0:Math.max(0,5-hits),sh:0,key,island:k,slot:i,chunk,lod:{far:false,culled:false},visual:null,assetVisual:null,assetName:growth?.assetName||spec.assetName||null,assetScale:treeScale,habitatZone:spec.habitatZone||null,generation:growth||null};TRS.push(tree);if(chunk)chunk.trees.push(tree);if(treeInteractionEnabled){updateTreeDamageMarks(tree,hits);if(cut)addTreeStump(tree)}
   const batches=chunk?chunk.batchesBySpecies:null;let bucket=batches&&batches.get(species);if(batches&&!bucket){bucket={species,trees:[]};batches.set(species,bucket)}if(bucket)bucket.trees.push(tree);
  }
  for(const chunk of chunkMap.values())for(const bucket of chunk.batchesBySpecies.values()){
   const geo=treeGeometries(bucket.species),count=bucket.trees.length;
   const batch={trunk:createBatch(geo.trunk,treeTrunkMat,count,true,'high-trunk'),branches:createBatch(geo.branches,branchMat,count,true,'high-branches'),leaves:createBatch(geo.leaves,lm,count,true,'high-leaves'),lowTrunk:createBatch(geo.trunk,treeTrunkMat,count,false,'low-trunk'),lowCanopy:createBatch(geo.low,lowMat,count,false,'low-canopy')};
   for(let i=0;i<count;i++){
    const tree=bucket.trees[i];tree.visual={batch,index:i};
    const shade=.88+((tree.slot*17+tree.island*11)%9)*.025;
    if(batch.leaves.setColorAt){batch.leaves.setColorAt(i,new T.Color(1,1,1).multiplyScalar(shade))}
    syncTreeVisual(tree);
   }
   if(batch.leaves.instanceColor)batch.leaves.instanceColor.needsUpdate=true;
   for(const mesh of Object.values(batch)){mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;chunk.group.add(mesh)}
  }
  // F12.05: compact per-island spatial bins reuse the actual tree layout for local canopy acoustics.
  // The grid stores tree references, so server-authoritative harvesting immediately changes cover via tree.hp.
  buildAcousticCanopyGrid(k);
  // Load only the model variants selected by this island's deterministic tree layout.
  // The existing procedural batches remain visible until every referenced GLB is ready.
  if(TREE_ASSET_FOREST){
   const islandTrees=TRS.filter(tree=>tree.island===k);
   TREE_ASSET_FOREST.attachIsland(q,treeRenderLayout,islandTrees).then(result=>{
    if(!result)return;
    for(const tree of islandTrees)syncTreeVisual(tree);
    if(window.RAFT_TREE_ASSET_DIAGNOSTICS)window.RAFT_TREE_ASSET_DIAGNOSTICS.lastAttach=result;
   }).catch(error=>console.warn('[RAFT tree assets] GLB model fallback aktif untuk pulau '+k+'.',error));
  }
  // F11.92: mature/old-growth tree structures are a render-only additive layer.
  // They do not create harvest slots, inventory items, or server transactions.
  const treeGeneration=window.RAFT_OPEN_WORLD_GENERATOR?.treeStructureLayout?.(k,undefined,{coarse:COARSE});
  if(treeGeneration?.eligible){
   if(treeGeneration.roots.length){
    const roots=new T.InstancedMesh(treeGenerationRootGeo,foliageMaterial(0x76543a,false),treeGeneration.roots.length),dummy=new T.Object3D();
    treeGeneration.roots.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.quaternion.setFromUnitVectors(UP,new T.Vector3(row.dirX,row.dirY,row.dirZ).normalize());dummy.scale.set(row.width,row.length,row.width);dummy.updateMatrix();roots.setMatrixAt(index,dummy.matrix)});
    roots.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(roots);roots.castShadow=false;roots.receiveShadow=true;roots.userData.decorativeFoliage=true;roots.userData.raftTreeGeneration='structural-roots';q.g.add(roots);
   }
   if(treeGeneration.epiphytes.length){
    const epiphytes=new T.InstancedMesh(forestFernGeo,foliageMaterial(bi.leaf,false),treeGeneration.epiphytes.length),dummy=new T.Object3D();
    treeGeneration.epiphytes.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(0,row.yaw,0);dummy.scale.setScalar(row.scale);dummy.updateMatrix();epiphytes.setMatrixAt(index,dummy.matrix)});
    epiphytes.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(epiphytes);epiphytes.castShadow=false;epiphytes.receiveShadow=true;epiphytes.userData.decorativeFoliage=true;epiphytes.userData.raftTreeGeneration='epiphytes';q.g.add(epiphytes);
   }
   q.g.userData.raftTreeGeneration={version:treeGeneration.version,counts:treeGeneration.counts};
  }
  // Vegetasi bawah juga memakai instancing dan hanya ditempatkan pada sampel tanah valid.
  const scatter=FOLIAGE.groundScatter(k,q.R,COARSE,q.biome),grassMat=foliageMaterial(bi.grass),shrubMat=foliageMaterial(bi.leaf);
  const villageSafe = rows => rows.filter(p=>!IWC.villageClearance?.(k,p.x,p.z,1.4));
  const safeGrass=villageSafe(scatter.grass),safeBeachGrass=villageSafe(scatter.beachGrass||[]),safeScatterShrubs=villageSafe(scatter.shrubs||[]);
  if(safeGrass.length){
   const grass=new T.InstancedMesh(grassGeo,grassMat,safeGrass.length),dummy=new T.Object3D();
   safeGrass.forEach((p,i)=>{dummy.position.set(p.x,Number.isFinite(p.y)?p.y:1.64,p.z);dummy.rotation.set(p.lean,p.yaw,p.lean*.35);dummy.scale.set(.72*p.scale,p.scale,.72*p.scale);dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix)});
   grass.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(grass);grass.castShadow=false;grass.receiveShadow=true;grass.userData.decorativeFoliage=true;q.g.add(grass);
  }
  if(safeBeachGrass.length){
   const dune=new T.InstancedMesh(grassGeo,foliageMaterial(0x9b9b67),safeBeachGrass.length),dummy=new T.Object3D();
   safeBeachGrass.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.lean,p.yaw,p.lean*.25);dummy.scale.set(.52*p.scale,.78*p.scale,.52*p.scale);dummy.updateMatrix();dune.setMatrixAt(i,dummy.matrix)});
   dune.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(dune);dune.castShadow=false;dune.receiveShadow=true;dune.userData.decorativeFoliage=true;dune.userData.beachDuneGrass=true;q.g.add(dune);
  }
  if(safeScatterShrubs.length){
   for(let variant=0;variant<4;variant++){const rows=safeScatterShrubs.filter(p=>(p.variant||0)===variant);if(!rows.length)continue;const shrubs=new T.InstancedMesh(shrubGeo[variant],shrubMat,rows.length),dummy=new T.Object3D();
    rows.forEach((p,index)=>{dummy.position.set(p.x,Number.isFinite(p.y)?p.y:1.63,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.set(p.scale*(variant===1?1.18:.94),p.scale*(variant===2?1.22:.9),p.scale*(variant===1?.92:1.04));dummy.updateMatrix();shrubs.setMatrixAt(index,dummy.matrix);if(shrubs.setColorAt){const shade=Number.isFinite(p.shade)?p.shade:.96;const tint=new T.Color().setRGB(.92+((variant*7+index)%5)*.012,1.02+(shade-.84)*.42,.88+((index+variant*3)%4)*.018);shrubs.setColorAt(index,tint)}});
    shrubs.instanceMatrix.needsUpdate=true;if(shrubs.instanceColor)shrubs.instanceColor.needsUpdate=true;setInstancedFrustumBounds(shrubs);shrubs.castShadow=false;shrubs.receiveShadow=true;shrubs.userData.decorativeFoliage=true;shrubs.userData.raftShrubVariant=variant;q.g.add(shrubs);
   }
  }
  // F11.54: additional render-only understory and sapling layers. These never enter harvest/save slot arrays.
  const ecology=FOREST_ECOSYSTEM?.layout?.(k,{coarse:COARSE});
  if(ecology?.ferns?.length){
   const ferns=new T.InstancedMesh(forestFernGeo,foliageMaterial(bi.leaf,false),ecology.ferns.length),dummy=new T.Object3D();
   ecology.ferns.forEach((p,index)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(p.scale);dummy.updateMatrix();ferns.setMatrixAt(index,dummy.matrix);if(ferns.setColorAt){const shade=p.shade||1;ferns.setColorAt(index,new T.Color().setRGB(.84+(index%5)*.025,shade,.78+(index%4)*.035))}});
   ferns.instanceMatrix.needsUpdate=true;if(ferns.instanceColor)ferns.instanceColor.needsUpdate=true;setInstancedFrustumBounds(ferns);ferns.castShadow=false;ferns.receiveShadow=true;ferns.userData.decorativeFoliage=true;ferns.userData.raftForestLayer='understory';q.g.add(ferns);
  }
  if(ecology?.saplings?.length){
   const trunks=new T.InstancedMesh(forestSaplingTrunkGeo,tm,ecology.saplings.length),crowns=new T.InstancedMesh(forestSaplingCanopyGeo,foliageMaterial(bi.leaf,false),ecology.saplings.length),dummy=new T.Object3D();
   ecology.saplings.forEach((p,index)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(p.scale);dummy.updateMatrix();trunks.setMatrixAt(index,dummy.matrix);crowns.setMatrixAt(index,dummy.matrix);if(crowns.setColorAt){const shade=p.shade||1;crowns.setColorAt(index,new T.Color().setRGB(.86+(index%4)*.03,shade,.80+(index%3)*.035))}});
   for(const mesh of [trunks,crowns]){mesh.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(mesh);mesh.castShadow=false;mesh.receiveShadow=true;mesh.userData.decorativeFoliage=true;mesh.userData.raftForestLayer='sapling';q.g.add(mesh)}
  }
  if(ecology?.roots?.length){
   const roots=new T.InstancedMesh(forestRootGeo,foliageMaterial(0x627a45,false),ecology.roots.length),dummy=new T.Object3D();
   ecology.roots.forEach((p,index)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set((index%2?-.16:.16),p.yaw,(index%3-1)*.12);dummy.scale.set(.72*p.scale,1.05*p.scale,.72*p.scale);dummy.updateMatrix();roots.setMatrixAt(index,dummy.matrix)});
   roots.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(roots);roots.castShadow=false;roots.receiveShadow=true;roots.userData.decorativeFoliage=true;roots.userData.raftForestLayer='mangrove-roots';q.g.add(roots);
  }
  // F11.86 dense jungle: render-only canopy understory, lianas and buttress roots. No harvest slots are created.
  const jungle=window.RAFT_OPEN_WORLD_GENERATOR?.denseJungleLayout?.(k,undefined,{coarse:COARSE});
  if(jungle?.eligible){
   if(jungle.groundCover.length){const geo=new T.InstancedMesh(forestFernGeo,foliageMaterial(bi.leaf,false),jungle.groundCover.length),dummy=new T.Object3D();jungle.groundCover.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(0,row.yaw,0);dummy.scale.set(.82*row.scale,1.12*row.scale,.82*row.scale);dummy.updateMatrix();geo.setMatrixAt(index,dummy.matrix);if(geo.setColorAt)geo.setColorAt(index,new T.Color().setRGB(.74+(index%4)*.035,row.shade||.82,.70+(index%3)*.045))});geo.instanceMatrix.needsUpdate=true;if(geo.instanceColor)geo.instanceColor.needsUpdate=true;setInstancedFrustumBounds(geo);geo.castShadow=false;geo.receiveShadow=true;geo.userData.decorativeFoliage=true;geo.userData.raftForestLayer='dense-jungle-ground-cover';q.g.add(geo)}
   if(jungle.vines.length){const vines=new T.InstancedMesh(jungleVineGeo,jungleVineMat,jungle.vines.length),leaves=new T.InstancedMesh(jungleVineLeafGeo,foliageMaterial(bi.leaf,false),jungle.vines.length*2),dummy=new T.Object3D();jungle.vines.forEach((row,index)=>{const midY=row.topY-row.length*.5;dummy.position.set(row.x+row.leanX*row.length*.5,midY,row.z+row.leanZ*row.length*.5);dummy.rotation.set(row.leanZ,row.yaw,row.leanX);dummy.scale.set(1,row.length,1);dummy.updateMatrix();vines.setMatrixAt(index,dummy.matrix);for(let side=0;side<2;side++){const leafIndex=index*2+side,along=.28+side*.34,spread=(side?1:-1)*.11;dummy.position.set(row.x+row.leanX*row.length*along+Math.cos(row.yaw)*spread,row.topY-row.length*along,row.z+row.leanZ*row.length*along+Math.sin(row.yaw)*spread);dummy.rotation.set(.22*(side?1:-1),row.yaw+side*.8,.48*(side?1:-1));dummy.scale.set(.78,.34,.48);dummy.updateMatrix();leaves.setMatrixAt(leafIndex,dummy.matrix)}});for(const mesh of [vines,leaves]){mesh.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(mesh);mesh.castShadow=false;mesh.receiveShadow=true;mesh.userData.decorativeFoliage=true;mesh.userData.raftForestLayer='liana';q.g.add(mesh)}}
   if(jungle.buttressRoots.length){const roots=new T.InstancedMesh(jungleButtressGeo,foliageMaterial(0x5d7440,false),jungle.buttressRoots.length),dummy=new T.Object3D();jungle.buttressRoots.forEach((row,index)=>{dummy.position.set(row.x,row.y+.23*row.scale,row.z);dummy.rotation.set(0,row.yaw,Math.PI/2);dummy.scale.set(.70*row.scale,row.scale,.48*row.scale);dummy.updateMatrix();roots.setMatrixAt(index,dummy.matrix)});roots.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(roots);roots.castShadow=false;roots.receiveShadow=true;roots.userData.decorativeFoliage=true;roots.userData.raftForestLayer='buttress-roots';q.g.add(roots)}
   if(jungle.sunGaps.length){const gaps=new T.InstancedMesh(jungleSunGapGeo,new T.MeshBasicMaterial({color:0xf0e9b2,transparent:true,opacity:.105,depthWrite:false,side:T.DoubleSide}),jungle.sunGaps.length),dummy=new T.Object3D();jungle.sunGaps.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(-Math.PI/2,0,index*.37);dummy.scale.setScalar(row.radius);dummy.updateMatrix();gaps.setMatrixAt(index,dummy.matrix);if(gaps.setColorAt)gaps.setColorAt(index,new T.Color(0xffffff).multiplyScalar(.9+row.strength))});gaps.instanceMatrix.needsUpdate=true;if(gaps.instanceColor)gaps.instanceColor.needsUpdate=true;setInstancedFrustumBounds(gaps);gaps.castShadow=false;gaps.receiveShadow=false;gaps.userData.decorativeFoliage=true;gaps.userData.raftForestLayer='canopy-sun-gaps';q.g.add(gaps)}
   q.g.userData.raftDenseJungle={version:jungle.version,counts:jungle.counts,canopyBands:jungle.canopyBands};
  }
  // F11.88: mangrove wetland dressing is deterministic and render-only.
  // Tidal water/mud/root props never enter harvest slots or save transactions.
  const wetland=window.RAFT_OPEN_WORLD_GENERATOR?.mangroveWetlandLayout?.(k,undefined,{coarse:COARSE});
  if(wetland?.eligible){
   const wetlandProfile=wetland.profile||{},wetlandPalette=wetlandProfile.palette||{};
   if(wetland.channels.length){
    const waterMaterial=new T.MeshStandardMaterial({color:wetlandPalette.brackishWater||0x58736d,roughness:.34,metalness:.025,transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide});
    for(const channel of wetland.channels){const points=channel.points;if(points.length<2)continue;const positions=[],indices=[];
     for(let i=0;i<points.length;i++){const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)],dx=next.x-prev.x,dz=next.z-prev.z,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len,half=(Number(points[i].width)||channel.width||1.5)*.5,y=points[i].y+.075;positions.push(points[i].x+nx*half,y,points[i].z+nz*half,points[i].x-nx*half,y,points[i].z-nz*half);if(i<points.length-1){const a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,c,b,b,c,d)}}
     const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();const mesh=new T.Mesh(geometry,waterMaterial);mesh.frustumCulled=true;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=2;mesh.userData.raftWetlandLayer='tidal-channel';q.g.add(mesh);
    }
   }
   if(wetland.pools.length){const pools=new T.InstancedMesh(wetlandWaterGeo,new T.MeshStandardMaterial({color:wetlandPalette.shallowWater||0x718c7e,roughness:.28,metalness:.025,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide}),wetland.pools.length),dummy=new T.Object3D();wetland.pools.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(-Math.PI/2,0,row.yaw||index*.37);dummy.scale.set(row.radius,Math.max(.7,row.radius*.72),1);dummy.updateMatrix();pools.setMatrixAt(index,dummy.matrix)});pools.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(pools);pools.castShadow=false;pools.receiveShadow=false;pools.renderOrder=2;pools.userData.raftWetlandLayer='brackish-pools';q.g.add(pools)}
   if(wetland.mudflats.length){const mud=new T.InstancedMesh(wetlandMudGeo,foliageMaterial(wetlandPalette.wetMud||0x514f43,false),wetland.mudflats.length),dummy=new T.Object3D();wetland.mudflats.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(-Math.PI/2,0,index*.29);dummy.scale.set(row.radius,row.radius*(.7+(index%3)*.08),1);dummy.updateMatrix();mud.setMatrixAt(index,dummy.matrix);if(mud.setColorAt)mud.setColorAt(index,new T.Color().multiplyScalar(.88+(row.moisture||.8)*.12))});mud.instanceMatrix.needsUpdate=true;if(mud.instanceColor)mud.instanceColor.needsUpdate=true;setInstancedFrustumBounds(mud);mud.castShadow=false;mud.receiveShadow=false;mud.renderOrder=1;mud.userData.raftWetlandLayer='mudflats';q.g.add(mud)}
   if(wetland.rootFans.length){const roots=new T.InstancedMesh(jungleButtressGeo,foliageMaterial(wetlandPalette.root||0x665441,false),wetland.rootFans.length),dummy=new T.Object3D();wetland.rootFans.forEach((row,index)=>{dummy.position.set(row.x,row.y+.30*row.scale,row.z);dummy.rotation.set(.12*Math.cos(row.yaw),row.yaw,Math.PI/2+.16*Math.sin(row.yaw));dummy.scale.set(.28*row.scale,.76*row.scale,.32*row.scale);dummy.updateMatrix();roots.setMatrixAt(index,dummy.matrix)});roots.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(roots);roots.castShadow=false;roots.receiveShadow=true;roots.userData.decorativeFoliage=true;roots.userData.raftWetlandLayer='mangrove-root-fans';q.g.add(roots)}
   if(wetland.pneumatophores.length){const spikes=new T.InstancedMesh(wetlandPneumatophoreGeo,foliageMaterial(wetlandPalette.root||0x665441,false),wetland.pneumatophores.length),dummy=new T.Object3D();wetland.pneumatophores.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(0,row.yaw,0);dummy.scale.setScalar(row.scale*(row.height/.48));dummy.updateMatrix();spikes.setMatrixAt(index,dummy.matrix)});spikes.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(spikes);spikes.castShadow=false;spikes.receiveShadow=true;spikes.userData.decorativeFoliage=true;spikes.userData.raftWetlandLayer='pneumatophores';q.g.add(spikes)}
   if(wetland.reeds.length){const reeds=new T.InstancedMesh(grassGeo,foliageMaterial(wetlandPalette.reed||0x78834c,false),wetland.reeds.length),dummy=new T.Object3D();wetland.reeds.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set((index%3-1)*.08,row.yaw,(index%2?-.10:.10));dummy.scale.set(.74*row.scale,1.22*row.scale,.74*row.scale);dummy.updateMatrix();reeds.setMatrixAt(index,dummy.matrix)});reeds.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(reeds);reeds.castShadow=false;reeds.receiveShadow=true;reeds.userData.decorativeFoliage=true;reeds.userData.raftWetlandLayer='marsh-reeds';q.g.add(reeds)}
   if(wetland.marshPlants.length){const plants=new T.InstancedMesh(forestFernGeo,foliageMaterial(wetlandPalette.leaf||0x557647,false),wetland.marshPlants.length),dummy=new T.Object3D();wetland.marshPlants.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(0,row.yaw,0);dummy.scale.set(.82*row.scale,1.02*row.scale,.82*row.scale);dummy.updateMatrix();plants.setMatrixAt(index,dummy.matrix);if(plants.setColorAt)plants.setColorAt(index,new T.Color().multiplyScalar(.82+(index%5)*.035))});plants.instanceMatrix.needsUpdate=true;if(plants.instanceColor)plants.instanceColor.needsUpdate=true;setInstancedFrustumBounds(plants);plants.castShadow=false;plants.receiveShadow=true;plants.userData.decorativeFoliage=true;plants.userData.raftWetlandLayer='marsh-ground-cover';q.g.add(plants)}
   if(wetland.fallenLogs.length){const logs=new T.InstancedMesh(wetlandLogGeo,foliageMaterial(0x594631,false),wetland.fallenLogs.length),dummy=new T.Object3D();wetland.fallenLogs.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(0,row.yaw,0);dummy.scale.set(row.length,row.scale,row.scale);dummy.updateMatrix();logs.setMatrixAt(index,dummy.matrix)});logs.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(logs);logs.castShadow=false;logs.receiveShadow=true;logs.userData.decorativeFoliage=true;logs.userData.raftWetlandLayer='fallen-mangrove-logs';q.g.add(logs)}
   q.g.userData.raftWetlandBiome={version:wetland.version,profile:wetlandProfile,counts:wetland.counts};
  }
  const mountain=window.RAFT_OPEN_WORLD_GENERATOR?.mountainLayout?.(k,undefined,{coarse:COARSE});const mountainProps=mountain?.eligible?[...mountain.boulders,...mountain.outcrops].map(row=>({...row,y:IWC.terrainHeight(k,row.x,row.z)+.08})):[];const rockRows=[...window.RAFT_ISLAND_WORLD.rockLayout(k,q.R),...mountainProps];for(let variant=0;variant<3;variant++){const rows=rockRows.filter(row=>row.variant===variant);if(!rows.length)continue;const rocks=new T.InstancedMesh(rockGeometries[variant],rockMaterials[variant],rows.length),dummy=new T.Object3D();rows.forEach((rock,index)=>{dummy.position.set(rock.x,rock.y,rock.z);dummy.rotation.set((rock.variant+1)*.08,rock.yaw,(rock.variant-1)*.06);dummy.scale.set(rock.scaleX,rock.scaleY,rock.scaleZ);dummy.updateMatrix();rocks.setMatrixAt(index,dummy.matrix)});rocks.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(rocks);rocks.castShadow=false;rocks.receiveShadow=true;rocks.userData.islandRocks=true;rocks.userData.mountainDecorativeCount=rows.filter(row=>row.kind==='mountain-boulder'||row.kind==='rock-outcrop').length;q.g.add(rocks)}if(mountain?.eligible&&mountain.groundCover.length){const alpine=new T.InstancedMesh(grassGeo,foliageMaterial(mountain.profile?.surfacePalette?.scree||0x737b7b,false),mountain.groundCover.length),dummy=new T.Object3D();mountain.groundCover.forEach((row,index)=>{dummy.position.set(row.x,IWC.terrainHeight(k,row.x,row.z)+.035,row.z);dummy.rotation.set((index%3-1)*.12,row.yaw,(index%2?-.08:.08));dummy.scale.set(.72*row.scale,row.scale,.72*row.scale);dummy.updateMatrix();alpine.setMatrixAt(index,dummy.matrix);if(alpine.setColorAt)alpine.setColorAt(index,new T.Color().setRGB(.86+(index%3)*.04,row.shade||.8,.76+(index%4)*.03))});alpine.instanceMatrix.needsUpdate=true;if(alpine.instanceColor)alpine.instanceColor.needsUpdate=true;setInstancedFrustumBounds(alpine);alpine.castShadow=false;alpine.receiveShadow=true;alpine.userData.decorativeFoliage=true;alpine.userData.raftMountainLayer='alpine-ground-cover';q.g.add(alpine)}if(mountain?.eligible)q.g.userData.raftMountainBiome={version:mountain.version,profile:mountain.profile,counts:mountain.counts};
  // F11.89 volcanic island dressing is seed-locked, instanced and decorative-only.
  const volcano=window.RAFT_OPEN_WORLD_GENERATOR?.volcanicLayout?.(k,undefined,{coarse:COARSE});
  if(volcano?.eligible){
   const caldera=new T.Mesh(volcanicCalderaGeo,volcanicCalderaMaterial);caldera.position.set(volcano.caldera.x,volcano.caldera.y,volcano.caldera.z);caldera.rotation.x=-Math.PI/2;caldera.scale.set(volcano.caldera.radius,volcano.caldera.radius,1);caldera.castShadow=false;caldera.receiveShadow=true;caldera.userData.raftVolcanicLayer='caldera-rim';q.g.add(caldera);
   if(volcano.lavaFlows.length){for(const flow of volcano.lavaFlows){const points=flow.points;if(points.length<2)continue;const positions=[],indices=[];for(let i=0;i<points.length;i++){const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)],dx=next.x-prev.x,dz=next.z-prev.z,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len,half=(points[i].width||1)*.5,y=points[i].y;positions.push(points[i].x+nx*half,y,points[i].z+nz*half,points[i].x-nx*half,y,points[i].z-nz*half);if(i<points.length-1){const a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,c,b,b,c,d)}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();const lava=new T.Mesh(geo,volcanicLavaMaterial);lava.frustumCulled=true;lava.castShadow=false;lava.receiveShadow=false;lava.renderOrder=2;lava.userData.raftVolcanicLayer='cooled-lava-glow';q.g.add(lava)}}
   if(volcano.fumaroles.length){const vents=new T.InstancedMesh(volcanicVentGeo,volcanicVentMaterial,volcano.fumaroles.length),smoke=new T.InstancedMesh(volcanicSmokeGeo,volcanicSmokeMaterial,volcano.fumaroles.length*(COARSE?1:2)),dummy=new T.Object3D();volcano.fumaroles.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(.04*Math.sin(row.yaw),row.yaw,0);dummy.scale.set(row.radius,row.height,row.radius);dummy.updateMatrix();vents.setMatrixAt(index,dummy.matrix);const copies=COARSE?1:2;for(let puff=0;puff<copies;puff++){const at=index*copies+puff;dummy.position.set(row.x+(puff?row.radius*.42:-row.radius*.26),row.y+row.height*(.68+puff*.30),row.z+(puff?row.radius*.22:-row.radius*.18));dummy.scale.setScalar(row.radius*(.8+puff*.42));dummy.updateMatrix();smoke.setMatrixAt(at,dummy.matrix)}});vents.instanceMatrix.needsUpdate=true;smoke.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(vents);setInstancedFrustumBounds(smoke);vents.castShadow=false;vents.receiveShadow=true;vents.userData.raftVolcanicLayer='fumarole-vents';smoke.castShadow=false;smoke.receiveShadow=false;smoke.userData.raftVolcanicLayer='fumarole-vapor';q.g.add(vents,smoke)}
   if(volcano.ashFields.length){const ash=new T.InstancedMesh(volcanicAshGeo,volcanicAshMaterial,volcano.ashFields.length),dummy=new T.Object3D();volcano.ashFields.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(-Math.PI/2,0,row.yaw);dummy.scale.set(row.radius,row.radius*.78,1);dummy.updateMatrix();ash.setMatrixAt(index,dummy.matrix);if(ash.setColorAt)ash.setColorAt(index,new T.Color().setRGB(.82+row.density*.12,.78+row.density*.10,.74+row.density*.10))});ash.instanceMatrix.needsUpdate=true;if(ash.instanceColor)ash.instanceColor.needsUpdate=true;setInstancedFrustumBounds(ash);ash.castShadow=false;ash.receiveShadow=false;ash.renderOrder=1;ash.userData.raftVolcanicLayer='ash-fields';q.g.add(ash)}
   if(volcano.obsidianOutcrops.length){const glass=new T.InstancedMesh(volcanicObsidianGeo,volcanicGlassMaterial,volcano.obsidianOutcrops.length),dummy=new T.Object3D();volcano.obsidianOutcrops.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(.18*(index%3),row.yaw,.22*(index%2));dummy.scale.set(row.scale*.72,row.scale*(1.0+(index%3)*.22),row.scale*.62);dummy.updateMatrix();glass.setMatrixAt(index,dummy.matrix)});glass.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(glass);glass.castShadow=false;glass.receiveShadow=true;glass.userData.raftVolcanicLayer='obsidian-outcrops';q.g.add(glass)}
   if(volcano.basaltColumns.length){const columns=new T.InstancedMesh(volcanicColumnGeo,volcanicColumnMaterial,volcano.basaltColumns.length),dummy=new T.Object3D();volcano.basaltColumns.forEach((row,index)=>{dummy.position.set(row.x,row.y+row.height*.5,row.z);dummy.rotation.set(.04*Math.sin(row.yaw),row.yaw,.06*Math.cos(row.yaw));dummy.scale.set(row.radius,row.height,row.radius);dummy.updateMatrix();columns.setMatrixAt(index,dummy.matrix)});columns.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(columns);columns.castShadow=false;columns.receiveShadow=true;columns.userData.raftVolcanicLayer='basalt-columns';q.g.add(columns)}
   q.g.userData.raftVolcanicIsland={version:volcano.version,style:volcano.profile.style,activity:volcano.profile.activity,counts:volcano.counts,mineralProspects:volcano.mineralProspects};
  }
  // F11.90 rare-island landmarks are deterministic, decorative-only and budgeted.
  const rare=window.RAFT_OPEN_WORLD_GENERATOR?.rareIslandLayout?.(k,undefined,{coarse:COARSE});
  if(rare?.eligible){
   if(rare.monoliths.length){const stones=new T.InstancedMesh(rareMonolithGeo,rareStoneMaterial,rare.monoliths.length),dummy=new T.Object3D();rare.monoliths.forEach((row,index)=>{dummy.position.set(row.x,row.y+row.height*.5,row.z);dummy.rotation.set(row.tilt,row.yaw,(index%2?-.035:.035));dummy.scale.set(row.width,row.height,row.width*(.82+(index%3)*.12));dummy.updateMatrix();stones.setMatrixAt(index,dummy.matrix)});stones.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(stones);stones.castShadow=false;stones.receiveShadow=true;stones.userData.raftRareLayer='ancient-monoliths';q.g.add(stones)}
   if(rare.crystalClusters.length){for(const hue of ['azure','violet','jade','amber']){const rows=rare.crystalClusters.filter(row=>row.hue===hue);if(!rows.length)continue;const crystals=new T.InstancedMesh(rareCrystalGeo,rareCrystalMaterials[hue],rows.reduce((sum,row)=>sum+row.count,0)),dummy=new T.Object3D();let cursor=0;rows.forEach((row,index)=>{for(let shard=0;shard<row.count;shard++){const angle=row.yaw+shard*2.3999632297,spread=row.radius*(.12+((shard*7)%5)*.10),height=.62+((shard*11)%7)*.12;dummy.position.set(row.x+Math.cos(angle)*spread,row.y+height*.5,row.z+Math.sin(angle)*spread);dummy.rotation.set(.12*Math.sin(angle),angle,.08*Math.cos(angle));const scale=.56+((shard+index)%4)*.17;dummy.scale.set(scale*.76,height*scale,scale*.72);dummy.updateMatrix();crystals.setMatrixAt(cursor++,dummy.matrix)}});crystals.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(crystals);crystals.castShadow=false;crystals.receiveShadow=true;crystals.userData.raftRareLayer='luminous-crystal-shards';q.g.add(crystals)}}
   if(rare.stoneArches.length){const arches=new T.InstancedMesh(rareArchGeo,rareStoneMaterial,rare.stoneArches.length),dummy=new T.Object3D();rare.stoneArches.forEach((row,index)=>{dummy.position.set(row.x,row.y+row.height*.5,row.z);dummy.rotation.set(0,row.yaw,index%2?.05:-.05);dummy.scale.set(row.width,row.height,1);dummy.updateMatrix();arches.setMatrixAt(index,dummy.matrix)});arches.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(arches);arches.castShadow=false;arches.receiveShadow=true;arches.userData.raftRareLayer='weathered-stone-arches';q.g.add(arches)}
   if(rare.mistPools.length){const mist=new T.InstancedMesh(rareMistGeo,rareMistMaterial,rare.mistPools.length),dummy=new T.Object3D();rare.mistPools.forEach((row,index)=>{dummy.position.set(row.x,row.y,row.z);dummy.rotation.set(-Math.PI/2,0,row.yaw);dummy.scale.set(row.radius,row.radius*.76,1);dummy.updateMatrix();mist.setMatrixAt(index,dummy.matrix);if(mist.setColorAt)mist.setColorAt(index,new T.Color().setRGB(.82+(index%3)*.04,.90,.98))});mist.instanceMatrix.needsUpdate=true;if(mist.instanceColor)mist.instanceColor.needsUpdate=true;setInstancedFrustumBounds(mist);mist.castShadow=false;mist.receiveShadow=false;mist.renderOrder=2;mist.userData.raftRareLayer='mist-hollows';q.g.add(mist)}
   if(rare.luminousPlants.length){const plants=new T.InstancedMesh(rareGlowGeo,rareGlowMaterial,rare.luminousPlants.length),dummy=new T.Object3D();rare.luminousPlants.forEach((row,index)=>{dummy.position.set(row.x,row.y+row.scale*.34,row.z);dummy.rotation.set(.06*Math.sin(row.yaw),row.yaw,0);dummy.scale.set(row.scale*.78,row.scale,row.scale*.78);dummy.updateMatrix();plants.setMatrixAt(index,dummy.matrix);if(plants.setColorAt)plants.setColorAt(index,new T.Color().setRGB(.78+row.glow*.20,.92,.84+row.glow*.12))});plants.instanceMatrix.needsUpdate=true;if(plants.instanceColor)plants.instanceColor.needsUpdate=true;setInstancedFrustumBounds(plants);plants.castShadow=false;plants.receiveShadow=true;plants.userData.decorativeFoliage=true;plants.userData.raftRareLayer='luminous-plants';q.g.add(plants)}
   if(rare.relicSites.length){const relics=new T.InstancedMesh(rareMonolithGeo,rareStoneMaterial,rare.relicSites.length),dummy=new T.Object3D();rare.relicSites.forEach((row,index)=>{dummy.position.set(row.x,row.y+row.radius*.34,row.z);dummy.rotation.set(0,row.yaw,0);dummy.scale.set(row.radius*.72,row.radius*.68,row.radius*.72);dummy.updateMatrix();relics.setMatrixAt(index,dummy.matrix)});relics.instanceMatrix.needsUpdate=true;setInstancedFrustumBounds(relics);relics.castShadow=false;relics.receiveShadow=true;relics.userData.raftRareLayer='sealed-relic-sites';q.g.add(relics)}
   q.g.userData.raftRareIsland={version:rare.version,rarity:rare.profile.rarity,theme:rare.profile.theme,baseBiome:rare.baseBiome,counts:rare.counts};
  }
  // F11.97: biome/shoreline-aware environmental props. Decorative-only and outside all harvest slots.
  const environmentalProps=window.RAFT_OPEN_WORLD_GENERATOR?.environmentalPropsLayout?.(k,undefined,{coarse:COARSE});
  if(environmentalProps?.eligible&&environmentalProps.instances.length){
   const buckets={wood:[],shell:[],rubble:[],debris:[],ice:[],stone:[]};
   for(const row of environmentalProps.instances)if(buckets[row.family])buckets[row.family].push(row);
   const geometryByFamily={wood:envLogGeo,shell:envShellGeo,rubble:envShellGeo,debris:envDebrisGeo,ice:envIceGeo,stone:rockGeometries[1]};
   for(const family of Object.keys(buckets)){
    const rows=buckets[family];if(!rows.length)continue;
    const mesh=new T.InstancedMesh(geometryByFamily[family],envPropMaterials[family],rows.length),dummy=new T.Object3D();
    rows.forEach((row,index)=>{
     if(family==='wood'){
      dummy.position.set(row.x,row.y+row.thickness*.52,row.z);
      dummy.rotation.set(row.tiltX||0,row.yaw||0,row.tiltZ||0);
      dummy.scale.set(row.length,row.thickness,row.thickness);
     }else if(family==='shell'||family==='rubble'){
      const scale=row.scale||.6;dummy.position.set(row.x,row.y+scale*.20,row.z);
      dummy.rotation.set(row.tiltX||0,row.yaw||0,row.tiltZ||0);dummy.scale.set(scale,scale*(family==='shell'?.55:.72),scale);
     }else if(family==='debris'){
      dummy.position.set(row.x,row.y+row.height*.48,row.z);
      dummy.rotation.set((row.tiltX||0)+.08,row.yaw||0,(row.tiltZ||0)+.10);
      dummy.scale.set(row.length*.54,row.height,row.width);
     }else if(family==='ice'){
      const scale=row.scale||.6;dummy.position.set(row.x,row.y+scale*.25,row.z);
      dummy.rotation.set(row.tiltX||0,row.yaw||0,row.tiltZ||0);dummy.scale.set(scale*.82,scale,scale*.76);
     }else{
      dummy.position.set(row.x,row.y+row.scaleY*.26,row.z);
      dummy.rotation.set((row.tiltX||0)+.04,row.yaw||0,(row.tiltZ||0)-.03);
      dummy.scale.set(row.scaleX,row.scaleY,row.scaleZ);
     }
     dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);
     if(mesh.setColorAt)mesh.setColorAt(index,new T.Color(row.tint||0x77736b));
    });
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    setInstancedFrustumBounds(mesh);mesh.castShadow=false;mesh.receiveShadow=false;
    mesh.userData.decorativeOnly=true;mesh.userData.harvestable=false;mesh.userData.collidable=false;
    mesh.userData.raftEnvironmentalProps=family;mesh.userData.raftEnvironmentalPropsVersion=environmentalProps.version;
    q.g.add(mesh);
   }
   q.g.userData.raftEnvironmentalProps={version:environmentalProps.version,biome:environmentalProps.biome,counts:environmentalProps.counts,budget:environmentalProps.budget};
  }
  // F11.93: biome-aware grass, ferns, flowers, moss, litter and scrub are render-only.
  // They deliberately stay outside floraLayout()/server harvest slots.
  const groundCover=window.RAFT_OPEN_WORLD_GENERATOR?.plantGroundCoverLayout?.(k,undefined,{coarse:COARSE});
  if(groundCover?.eligible&&groundCover.instances.length){
   const buckets={grass:[],fern:[],flowers:[],moss:[],scrub:[]};
   for(const row of groundCover.instances)if(buckets[row.family])buckets[row.family].push(row);
   const groundMat=TREE_RENDERER.windMaterial(T,foliageMaterial(0xffffff,false),{amplitude:.018,frequency:.58});
   const bucketDefs=[['grass',grassGeo],['fern',forestFernGeo],['flowers',shrubGeo[0]],['moss',plantGroundMossGeo],['scrub',shrubGeo[3]]];
   for(const [family,geometry] of bucketDefs){
    const rows=buckets[family];if(!rows?.length)continue;
    const mesh=new T.InstancedMesh(geometry,groundMat,rows.length),dummy=new T.Object3D();
    rows.forEach((row,index)=>{
     dummy.position.set(row.x,row.y+(family==='moss'?.018:0),row.z);
     dummy.rotation.set(row.tiltX||0,row.yaw||0,row.tiltZ||0);
     const scale=row.scale||1;
     if(family==='grass')dummy.scale.set(.72*scale,scale,.72*scale);
     else if(family==='fern')dummy.scale.set(.72*scale,.92*scale,.72*scale);
     else if(family==='flowers')dummy.scale.set(.76*scale,.68*scale,.76*scale);
     else if(family==='moss')dummy.scale.set(.84*scale,.035,.84*scale);
     else dummy.scale.set(.80*scale,.72*scale,.80*scale);
     dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);
     if(mesh.setColorAt)mesh.setColorAt(index,new T.Color(row.tint||0x5c9149));
    });
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    setInstancedFrustumBounds(mesh);mesh.castShadow=false;mesh.receiveShadow=family!=='moss';
    mesh.userData.decorativeFoliage=true;mesh.userData.harvestable=false;mesh.userData.raftPlantGroundCover=family;
    mesh.userData.raftPlantGroundCoverVersion=groundCover.version;q.g.add(mesh);
   }
   q.g.userData.raftPlantGroundCover={version:groundCover.version,biome:groundCover.biome,counts:groundCover.counts,budget:groundCover.budget};
  }
 };
 islands.forEach(attachIsland);
 try{window.RAFT?.graphics?.refreshPbr?.()}catch(error){console.warn('[RAFT] PBR vegetation refresh skipped',error)}
 window.RAFT_TREE_SYNC=Object.freeze({apply(){const cut=new Set(window.SGX?.cut||[]);for(const t of TRS){const state=treeHarvestState[t.key];if(cut.has(t.key)||state?.cut){t.hp=0;setTreeAlive(t,false);if(treeInteractionEnabled)addTreeStump(t)}}},hydrate(map={}){for(const [key,state] of Object.entries(map).slice(-100000))treeHarvestState[key]=state;for(const t of TRS){const state=treeHarvestState[t.key];if(!state)continue;t.hp=Math.max(0,5-(Number(state.hits)||0));updateTreeDamageMarks(t,state.hits);setTreeAlive(t,!state.cut&&t.hp>0);if(state.cut&&treeInteractionEnabled)addTreeStump(t)}},applyHit(island,slot,hits,cut,update={}){const key=island+':'+slot,state={hits:Math.max(0,Math.min(5,Number(hits)||0)),cut:!!cut};treeHarvestState[key]=state;const t=TRS.find(row=>row.island===island&&row.slot===slot);if(t){t.hp=Math.max(0,5-state.hits);t.sh=.35;updateTreeDamageMarks(t,state.hits);if(treeInteractionEnabled&&update.interactionVersion===2&&cut&&update.fallMotion&&window.RAFT?.treeShakeCore?.startFall(t,update.fallMotion)){setTreeAlive(t,true);ACTIVE_TREE_SHAKES.add(t)}else if(cut){setTreeAlive(t,false);if(treeInteractionEnabled)addTreeStump(t)}else ACTIVE_TREE_SHAKES.add(t);if(Number.isFinite(update.impactStrength))t.shakeStrength=update.impactStrength}if(cut&&island<8){const story=window.SGX;if(story&&!story.cut.includes(key)){story.cut.push(key);window.RAFT_EXPLORATION?.publishStory()}}saveGame(true)}});
 const treeShakeCore=window.RAFT?.treeShakeCore;
 // Tree fall animation is optional for flora/harvest initialization: a missing animation module
 // must never abort the remainder of this shared runtime bootstrap.
 if(!treeShakeCore||typeof treeShakeCore.updateOne!=='function')console.warn('[RAFT] Tree-shake animation unavailable; flora and harvesting bootstrap will continue.');
 window.RAFT_TREE_SHAKE_UPDATE=dt=>{if(!ACTIVE_TREE_SHAKES.size)return 0;if(!treeShakeCore||typeof treeShakeCore.updateOne!=='function'){ACTIVE_TREE_SHAKES.clear();return 0}for(const tree of ACTIVE_TREE_SHAKES){if(!treeShakeCore.updateOne(tree,dt)){ACTIVE_TREE_SHAKES.delete(tree);if(tree.fallCompleted){tree.fallCompleted=false;addTreeStump(tree)}}syncTreeVisual(tree)}return ACTIVE_TREE_SHAKES.size};
 let treeLodAt=0;const treeLodCameraWorld=new T.Vector3(),showcaseTreeIslands=new Set();function setShowcaseTreeIsland(id,visible){if(!Number.isSafeInteger(id))return false;if(visible)showcaseTreeIslands.add(id);else showcaseTreeIslands.delete(id);for(const state of TREE_CHUNK_STATES){if(state.island!==id)continue;const force=showcaseTreeIslands.has(id);state.group.visible=force;state.visible=force;for(const tree of state.trees){tree.lod.culled=force?false:tree.lod.culled;if(force){tree.lod.far=true;syncTreeVisual(tree)}}}return true}window.RAFT_TREE_SHOWCASE=Object.freeze({setIslandVisible:setShowcaseTreeIsland,clear(){for(const id of showcaseTreeIslands)setShowcaseTreeIsland(id,false);showcaseTreeIslands.clear()}});function updateTreeVisualLod(now){const budget=RLOD?.budget?.(ROE?.state?.().tier,COARSE)||{treeChunkIntervalMs:520,treeAssetIntervalMs:360,treeDetailRatio:.48};if(now-treeLodAt<budget.treeChunkIntervalMs)return;treeLodAt=now;const max=GFX.state?.().renderDistance||900,threshold=max*budget.treeDetailRatio,thresholdSq=threshold*threshold;let stageAt=RENDER_DIAG?performance.now():0;TREE_ASSET_FOREST?.update(C,max,now,{intervalMs:budget.treeAssetIntervalMs});if(RENDER_DIAG)RENDER_DIAG.recordStage('treeAssetLod',performance.now()-stageAt);stageAt=RENDER_DIAG?performance.now():0;C.getWorldPosition(treeLodCameraWorld);let visibleChunks=0,culledChunks=0,treeChecks=0,treeChanges=0;for(const state of TREE_CHUNK_STATES){const forced=showcaseTreeIslands.has(state.island),group=state.group;group.getWorldPosition(worldPositionScratch);const cx=worldPositionScratch.x,cy=worldPositionScratch.y,cz=worldPositionScratch.z,dx=cx-treeLodCameraWorld.x,dy=cy-treeLodCameraWorld.y,dz=cz-treeLodCameraWorld.z,range=max+state.radius+14,inRange=dx*dx+dy*dy+dz*dz<=range*range,inFrustum=forced||(inRange&&(!RLOD||RLOD.pointVisible(cx,cy+5,cz,state.radius+16,now)));if(group.visible!==inFrustum)group.visible=inFrustum;state.visible=inFrustum;if(!inFrustum){culledChunks++;continue}visibleChunks++;for(const tree of state.trees){treeChecks++;tree.g.getWorldPosition(worldPositionScratch);const wx=worldPositionScratch.x,wy=worldPositionScratch.y,wz=worldPositionScratch.z,visible=tree.g.visible&&(forced||!RLOD||RLOD.pointVisible(wx,wy,wz,tree.h*1.3,now)),dx=wx-treeLodCameraWorld.x,dy=wy-treeLodCameraWorld.y,dz=wz-treeLodCameraWorld.z,far=forced?true:dx*dx+dy*dy+dz*dz>thresholdSq;if(tree.lod.culled===!visible&&tree.lod.far===far)continue;tree.lod.culled=!visible;tree.lod.far=far;syncTreeVisual(tree);treeChanges++}}if(RENDER_DIAG)RENDER_DIAG.recordStage('treeChunkLod',performance.now()-stageAt);window.RAFT_WORLD_RENDER_STATS=Object.freeze({at:now,tier:ROE?.state?.().tier||'balanced',treeChunkSize:FOLIAGE.treeChunkSize(COARSE),chunks:TREE_CHUNK_STATES.length,trees:TRS.length,visibleChunks,culledChunks,treeChecks,treeChanges,treeChunkIntervalMs:budget.treeChunkIntervalMs,treeAssetIntervalMs:budget.treeAssetIntervalMs});}window.RAFT_TREE_LOD_UPDATE=updateTreeVisualLod;
 // F10.2: low-poly flora patches; deterministic placement and lightweight geometry per island.
 const FLORA=[];
 const floraLeafGeo=new T.ConeGeometry(.18,1,5);
 const floraMat={grass:new T.MeshStandardMaterial({color:0x4b9b42,roughness:1}),flower:new T.MeshStandardMaterial({color:0xe6bf55,roughness:.9}),fern:new T.MeshStandardMaterial({color:0x2f7d43,roughness:1}),aloe:new T.MeshStandardMaterial({color:0x5a9b57,roughness:.9}),poison:new T.MeshStandardMaterial({color:0x763d98,roughness:.8}),cactus:new T.MeshStandardMaterial({color:0x3f8d58,roughness:.9}),mangrove:new T.MeshStandardMaterial({color:0x4f8650,roughness:1}),coral:new T.MeshStandardMaterial({color:0xe47d6a,roughness:.9}),rami:new T.MeshStandardMaterial({color:0x8aa84b,roughness:1}),iceflower:new T.MeshStandardMaterial({color:0xbde4ed,roughness:.8}),shrub:new T.MeshStandardMaterial({color:0x387a3f,roughness:1})};
 const attachFlora=q=>{const k=q.index,layout=window.RAFT_ISLAND_WORLD.floraLayout(k);for(let j=0;j<layout.length;j++){const f=layout[j],g=new T.Group(),m=floraMat[f.type]||floraMat.grass,sc=f.scale;
   const leaf=(x,y,z,sx,sy,sz,rz=0)=>{const o=new T.Mesh(floraLeafGeo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=rz;g.add(o)};
   if(f.variant==='pandanus'){const base=new T.Mesh(new T.CylinderGeometry(.055,.095,.34,5),m);base.position.y=.17;g.add(base);for(let z=0;z<9;z++){const a=z*Math.PI*2/9,o=new T.Mesh(new T.ConeGeometry(.052,.98+(z%3)*.12,4),m);o.position.set(Math.cos(a)*.27,.47,Math.sin(a)*.27);o.rotation.z=-Math.cos(a)*.78;o.rotation.x=Math.sin(a)*.78;g.add(o)}g.userData.tropicalVariant='pandanus'}
   else if(f.variant==='beach-vine'){for(let z=0;z<3;z++){const a=z*Math.PI*2/3,stem=new T.Mesh(new T.CylinderGeometry(.014,.022,.72,4),floraMat.grass);stem.position.set(Math.cos(a)*.17,.12,Math.sin(a)*.17);stem.rotation.z=Math.PI/2+Math.cos(a)*.16;stem.rotation.x=Math.sin(a)*.18;g.add(stem);for(let j=0;j<4;j++){const t=(j-1.5)*.16,side=j%2?1:-1,o=new T.Mesh(floraLeafGeo,m);o.position.set(Math.cos(a)*(.12+Math.abs(t))+.035*side,.16+Math.abs(t)*.16,Math.sin(a)*(.12+Math.abs(t)));o.scale.set(.22,.34,.22);o.rotation.z=side*.55;g.add(o)}}g.userData.tropicalVariant='beach-vine'}
   else if(f.variant==='seagrape'){for(let z=0;z<7;z++){const a=z*Math.PI*2/7,blob=new T.Mesh(new T.SphereGeometry(.24+(z%3)*.045,6,5),m);blob.position.set(Math.cos(a)*.22,.28+(z%2)*.12,Math.sin(a)*.22);blob.scale.set(1,.78,.94);g.add(blob)}const crown=new T.Mesh(new T.SphereGeometry(.29,7,5),m);crown.position.y=.42;crown.scale.set(1,.76,1);g.add(crown);g.userData.tropicalVariant='seagrape'}
   else if(f.variant==='bromeliad'){for(let z=0;z<10;z++){const a=z*Math.PI/5,o=new T.Mesh(new T.ConeGeometry(.052,.88+(z%3)*.10,4),m);o.position.set(Math.cos(a)*.16,.40,Math.sin(a)*.16);o.rotation.z=-Math.cos(a)*.88;o.rotation.x=Math.sin(a)*.88;g.add(o)}const flower=new T.Mesh(new T.SphereGeometry(.09,6,5),floraMat.flower);flower.position.y=.66;g.add(flower);g.userData.tropicalVariant='bromeliad'}
   else if(f.type==='poison'){for(let z=0;z<5;z++)leaf((z-2)*.15,.46,Math.sin(z*1.3)*.08,.82,1.12,.82,(z-2)*.24);const berry=new T.Mesh(new T.SphereGeometry(.12,7,6),floraMat.poison);berry.position.set(.16,.65,.08);g.add(berry);g.userData.poison=true}
   else if(f.type==='shrub'){for(let z=0;z<7;z++){const a=z*Math.PI*2/7,blob=new T.Mesh(new T.SphereGeometry(.27+(z%3)*.035,6,5),m);blob.position.set(Math.cos(a)*.23,.34+(z%2)*.11,Math.sin(a)*.23);blob.scale.set(1,.76,.92);g.add(blob)}const crown=new T.Mesh(new T.SphereGeometry(.31,7,5),m);crown.position.y=.46;crown.scale.set(1,.82,1);g.add(crown)}
   else if(f.type==='flower'||f.type==='iceflower'){leaf(0,.35,0,.45,.9,.45);for(let z=0;z<5;z++){const b=new T.Mesh(new T.SphereGeometry(.095,7,5),m);b.position.set(Math.cos(z*1.256)*.18,.78,Math.sin(z*1.256)*.18);b.scale.set(1,.72,1);g.add(b)}const center=new T.Mesh(new T.SphereGeometry(.075,7,5),floraMat.flower);center.position.y=.8;g.add(center)}
   else if(f.type==='cactus'){const stem=new T.Mesh(new T.CylinderGeometry(.12,.16,.9,6),m);stem.position.y=.45;g.add(stem);for(const side of[-1,1]){const arm=new T.Mesh(new T.CylinderGeometry(.07,.09,.42,5),m);arm.position.set(side*.18,.55,0);arm.rotation.z=side*.7;g.add(arm)}}
   else if(f.type==='coral'){for(let z=0;z<5;z++){const branch=new T.Mesh(new T.CylinderGeometry(.035,.075,.62+(z%2)*.18,5),m);branch.position.set((z-2)*.12,.34,((z%2)-.5)*.06);branch.rotation.z=(z-2)*.22;g.add(branch);if(z<4){const twig=new T.Mesh(new T.CylinderGeometry(.022,.04,.3,4),m);twig.position.set((z-2)*.14,.58,.06);twig.rotation.z=(z-1.5)*.38;g.add(twig)}}}
   else if(f.type==='fern'||f.type==='mangrove'){for(let z=0;z<6;z++){const a=z*Math.PI/3,stem=new T.Mesh(new T.CylinderGeometry(.012,.025,.72,4),floraMat.grass);stem.position.set(Math.cos(a)*.12,.38,Math.sin(a)*.12);stem.rotation.z=-Math.cos(a)*.58;stem.rotation.x=Math.sin(a)*.58;g.add(stem);for(let j=0;j<4;j++){const t=.22+j*.14,side=j%2?1:-1,o=new T.Mesh(floraLeafGeo,m);o.position.set(Math.cos(a)*(.12+t*.18)+Math.sin(a)*side*.13,.28+t*.52,Math.sin(a)*(.12+t*.18)-Math.cos(a)*side*.13);o.scale.set(.28,.42,.42);o.rotation.set(Math.sin(a)*.6,a+side*.5,Math.cos(a)*-.6);g.add(o)}}}
   else if(f.type==='aloe'){for(let z=0;z<8;z++){const a=z*Math.PI/4;leaf(Math.cos(a)*.12,.3,Math.sin(a)*.12,.42,1.35,.42,Math.cos(a)*.7)}}
   else {for(let z=0;z<7;z++)leaf(Math.cos(z*.897)*.16,.32+(z%3)*.04,Math.sin(z*.897)*.16,.42,.9,.42,Math.cos(z*.897)*.5)}
   g.scale.setScalar(sc);g.rotation.y=Number.isFinite(f.yaw)?f.yaw:0;g.position.set(Math.cos(f.angle)*f.radius,Number.isFinite(f.y)?f.y:1.62,Math.sin(f.angle)*f.radius);bake(g);g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});q.g.add(g);g.userData.villageBlocked=!!f.villageBlocked;if(f.villageBlocked||floraHarvestState[k+':'+j])g.visible=false;FLORA.push({g,type:f.type,variant:f.variant||null,island:k,slot:j});
 }};
 islands.forEach(attachFlora);
 const detachFoliage=id=>{TREE_ASSET_FOREST?.detachIsland(id);attachedFoliageIds.delete(id);for(let i=TRS.length-1;i>=0;i--)if(TRS[i].island===id){ACTIVE_TREE_SHAKES.delete(TRS[i]);removeTreeStump(TRS[i]);TRS.splice(i,1)}for(let i=TREE_CHUNK_STATES.length-1;i>=0;i--)if(TREE_CHUNK_STATES[i].island===id)TREE_CHUNK_STATES.splice(i,1);for(let i=FLORA.length-1;i>=0;i--)if(FLORA[i].island===id)FLORA.splice(i,1)};
 window.RAFT_FOREST_ECOSYSTEM_DIAGNOSTICS=Object.freeze({profileCount:Object.keys(FOREST_ECOSYSTEM?.PROFILES||{}).length,layout(index){return FOREST_ECOSYSTEM?.layout?.(index,{coarse:COARSE})?.counts||null}});
 window.RAFT_DENSE_JUNGLE_DIAGNOSTICS=Object.freeze({version:window.RAFT_OPEN_WORLD_GENERATOR.DENSE_JUNGLE_VERSION||1,layout(index){return window.RAFT_OPEN_WORLD_GENERATOR.denseJungleLayout?.(index,undefined,{coarse:COARSE})?.counts||null}});
 window.RAFT_MOUNTAIN_DIAGNOSTICS=Object.freeze({version:window.RAFT_OPEN_WORLD_GENERATOR.MOUNTAIN_VERSION||1,layout(index){const row=window.RAFT_OPEN_WORLD_GENERATOR.mountainLayout?.(index,undefined,{coarse:COARSE});return row?.counts||null},sample(index,x,z){return window.RAFT_OPEN_WORLD_GENERATOR.mountainSample?.(index,x,z)||null}});
 window.RAFT_WETLAND_DIAGNOSTICS=Object.freeze({version:window.RAFT_OPEN_WORLD_GENERATOR.MANGROVE_SWAMP_VERSION||1,layout(index){return window.RAFT_OPEN_WORLD_GENERATOR.mangroveWetlandLayout?.(index,undefined,{coarse:COARSE})?.counts||null},sample(index,x,z){return window.RAFT_OPEN_WORLD_GENERATOR.wetlandSample?.(index,x,z)||null}});
 window.RAFT_VOLCANIC_DIAGNOSTICS=Object.freeze({version:window.RAFT_OPEN_WORLD_GENERATOR.VOLCANIC_VERSION||1,layout(index){return window.RAFT_OPEN_WORLD_GENERATOR.volcanicLayout?.(index,undefined,{coarse:COARSE})?.counts||null},sample(index,x,z){return window.RAFT_OPEN_WORLD_GENERATOR.volcanicSample?.(index,x,z)||null}});
 window.RAFT_RARE_ISLAND_DIAGNOSTICS=Object.freeze({version:window.RAFT_OPEN_WORLD_GENERATOR.RARE_ISLAND_VERSION||1,profile(index){const row=window.RAFT_OPEN_WORLD_GENERATOR.rareIslandProfile?.(index);return row?.eligible?{rarity:row.rarity,theme:row.theme,baseBiome:row.baseBiome}:null},layout(index){return window.RAFT_OPEN_WORLD_GENERATOR.rareIslandLayout?.(index,undefined,{coarse:COARSE})?.counts||null},sample(index,x,z){return window.RAFT_OPEN_WORLD_GENERATOR.rareIslandSample?.(index,x,z)||null}});
 window.RAFT_ENVIRONMENTAL_PROPS_DIAGNOSTICS=Object.freeze({version:window.RAFT_OPEN_WORLD_GENERATOR.ENVIRONMENTAL_PROPS_VERSION||1,profile(index){return window.RAFT_OPEN_WORLD_GENERATOR.environmentalPropsProfile?.(index)||null},layout(index){const row=window.RAFT_OPEN_WORLD_GENERATOR.environmentalPropsLayout?.(index,undefined,{coarse:COARSE});return row?.eligible?{biome:row.biome,counts:row.counts,budget:row.budget}:null}});
 window.RAFT_PLANT_GROUND_COVER_DIAGNOSTICS=Object.freeze({version:window.RAFT_OPEN_WORLD_GENERATOR.PLANT_GROUND_COVER_VERSION||1,profile(index){return window.RAFT_OPEN_WORLD_GENERATOR.plantGroundCoverProfile?.(index)||null},layout(index){const row=window.RAFT_OPEN_WORLD_GENERATOR.plantGroundCoverLayout?.(index,undefined,{coarse:COARSE});return row?.eligible?{biome:row.biome,counts:row.counts,budget:row.budget}:null},sample(index,x,z){return window.RAFT_OPEN_WORLD_GENERATOR.plantGroundCoverSample?.(index,x,z)||null}});
 window.RAFT_BIOME_TRANSITION_DIAGNOSTICS=Object.freeze({version:window.RAFT_OPEN_WORLD_GENERATOR.BIOME_BLEND_VERSION||1,layout(index){const row=window.RAFT_OPEN_WORLD_GENERATOR.biomeBlendLayout?.(index,undefined,{coarse:COARSE});return row?.counts||null},sample(index,x,z){const row=window.RAFT_OPEN_WORLD_GENERATOR.biomeFieldSample?.(index,x,z);return row?{primary:row.primaryBiome,secondary:row.secondaryBiome,blend:row.blend,moisture:row.moisture,weather:row.weather,vegetation:row.vegetation}:null}});
 window.RAFT_TROPICAL_BIOME_DIAGNOSTICS=Object.freeze({version:window.RAFT_ISLAND_WORLD.TROPICAL_VERSION||1,layout(index){const world=window.RAFT_ISLAND_WORLD;const habitat=world.tropicalHabitatLayout?.(index)||null;const understory=world.tropicalUnderstoryLayout?.(index)||[];return habitat?{zones:habitat.counts,understory:understory.length,trees:world.treeLayout(index).reduce((counts,row)=>{const key=row.habitatZone||'legacy';counts[key]=(counts[key]||0)+1;return counts},{})}:null}});
 window.RAFT_TREE_GENERATION_DIAGNOSTICS=Object.freeze({version:window.RAFT_OPEN_WORLD_GENERATOR.TREE_GENERATION_VERSION||1,layout(index){const world=window.RAFT_OPEN_WORLD_GENERATOR,trees=world.treeGenerationLayout?.(index)||world.treeLayout(index)||[],structures=world.treeStructureLayout?.(index,undefined,{coarse:COARSE});return {trees:trees.length,families:trees.reduce((counts,row)=>{const key=row.treeFamily||row.species||'legacy';counts[key]=(counts[key]||0)+1;return counts},{}),growthStages:trees.reduce((counts,row)=>{const key=row.growthStage||'legacy';counts[key]=(counts[key]||0)+1;return counts},{}),structures:structures?.counts||{roots:0,epiphytes:0}}}});
 window.RAFT_TREE_ASSET_DIAGNOSTICS={state:()=>TREE_ASSET_FOREST?.state?.()||{available:false},lastAttach:null};
 window.RAFT_INFINITE_FOLIAGE=Object.freeze({attach(q){if(!q||!Number.isSafeInteger(q.index))return false;attachIsland(q);attachFlora(q);return true},detach:detachFoliage});
 const nearestFlora=()=>{let best=null,bd=2.7;for(const f of FLORA){if(!f.g.visible||f.g.userData.pending)continue;f.g.getWorldPosition(worldPositionScratch);S.worldToLocal(worldPositionScratch);const d=Math.hypot(worldPositionScratch.x-P.p.x,worldPositionScratch.z-P.p.z);if(d<bd){bd=d;best=f}}return best};
 const floraRewards={rami:{seratrami:2,seedrami:1},aloe:{lidahbuaya:1},poison:{racun:1},mangrove:{kayu:1,daun:2},coral:{kerang:1,rumputlaut:1},cactus:{lidahbuaya:1},flower:{bunga:1},iceflower:{bunga:1},fern:{daun:1},grass:{daun:1},shrub:{daun:2}};
 const gatherFlora=()=>{if(!started||menu||paused)return;const f=nearestFlora();if(!f)return toast('Tidak ada tumbuhan yang bisa dikumpulkan di dekatmu.');if(window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('gatherFlora',{island:f.island,slot:f.slot});if(!request)return toast('Inventaris server belum siap.');f.g.userData.pending=true;toast('Meminta server mengumpulkan tumbuhan…');return}const rewards=floraRewards[f.type];if(!rewards)return toast('Tumbuhan ini belum dapat dikumpulkan.');let got=0;for(const[id,qty]of Object.entries(rewards))got+=give(id,qty);f.g.visible=false;floraHarvestState[`${f.island}:${f.slot}`]=true;saveGame(true);ui();toast('Tumbuhan dikumpulkan · '+Object.entries(rewards).map(([id,qty])=>NM[id]+' ×'+qty).join(', '));};
 window.RAFT_FLORA=Object.freeze({get count(){return FLORA.length},get poison(){return FLORA.filter(f=>f.type==='poison').length},get plants(){return FLORA.slice()},hydrate(map={}){for(const [key,value] of Object.entries(map).slice(-100000))floraHarvestState[key]=value;for(const f of FLORA)if(floraHarvestState[`${f.island}:${f.slot}`])f.g.visible=false},setPending(island,slot,value){const f=FLORA.find(row=>row.island===island&&row.slot===slot);if(f)f.g.userData.pending=!!value},applyGather(island,slot){const key=`${island}:${slot}`;floraHarvestState[key]=true;const f=FLORA.find(row=>row.island===island&&row.slot===slot);if(f){f.g.visible=false;f.g.userData.pending=false}saveGame(true)},gather:gatherFlora,nearest:nearestFlora});
 window.RAFT_VISUAL_ASSETS=Object.freeze({async prewarm(scene=S,renderer=R,onProgress=()=>{}){const runtimeIslands=Array.isArray(window.ISX)?window.ISX:[];const islandTotal=runtimeIslands.length;if(window.RAFT_ISLAND_MODELS_READY){onProgress({phase:'models',progress:0,done:0,total:islandTotal,message:'Menghitung pulau procedural…'});try{await window.RAFT_ISLAND_MODELS_READY}catch(error){console.warn('[RAFT] Generator pulau procedural belum siap.',error)}onProgress({phase:'models',progress:1,done:islandTotal,total:islandTotal,message:'Pulau procedural dan habitat siap.'})}let materials=0;const textureSet=new Set();scene.traverse(o=>{const list=Array.isArray(o.material)?o.material:(o.material?[o.material]:[]);for(const mat of list){materials++;for(const key of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','alphaMap','aoMap','bumpMap','envMap']){const tex=mat&&mat[key];if(tex&&tex.isTexture)textureSet.add(tex)}}});const textures=Array.from(textureSet);if(!textures.length)onProgress({phase:'textures',progress:1,done:0,total:0,message:'Tidak ada tekstur GPU tambahan untuk diunggah.'});for(let i=0;i<textures.length;i++){const tex=textures[i];if(renderer&&typeof renderer.initTexture==='function'){try{renderer.initTexture(tex)}catch(err){if(window.console?.warn)console.warn('[RAFT] Texture warmup dilewati.',err)}}if((i+1)%2===0||i===textures.length-1){onProgress({phase:'textures',progress:(i+1)/textures.length,done:i+1,total:textures.length,message:'Menyiapkan tekstur GPU '+(i+1)+'/'+textures.length+'…'});await new Promise(resolve=>requestAnimationFrame(resolve));}}return {materials,textures:textures.length,trees:TRS.length,plants:FLORA.length}}});
 const floraButton=$e('raftFloraGather')||document.createElement('button');floraButton.id='raftFloraGather';floraButton.type='button';floraButton.textContent='🌿 Kumpulkan';floraButton.style.cssText='position:fixed;z-index:100001;left:50%;bottom:calc(148px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;pointer-events:auto;padding:10px 15px;border:1px solid #89b97a;border-radius:12px;background:#173f32;color:#fff;font:700 14px system-ui';if(!floraButton.parentNode)document.body.appendChild(floraButton);floraButton.onclick=gatherFlora;setInterval(()=>{floraButton.style.display=started&&!menu&&!paused&&!!nearestFlora()?'block':'none'},350);

 let lm0=0,lastChopRequestAt=0;const chop=()=>{if(!started||menu||paused)return;const w=window.RAFT_COMBAT?.currentWeapon?.(),interactionV2=window.RAFT_WORLD_IDENTITY?.treeInteractionVersion===2,now=Date.now(),clientCooldown=interactionV2?(w==='kapakbesi'?460:560):0;if(interactionV2&&now-lastChopRequestAt<clientCooldown)return;const d=C.getWorldDirection(new T.Vector3());let best=null,bd=3.4;
  for(const t of TRS){if(!t.g.visible||(t.chunk&&!t.chunk.group.visible))continue;t.g.getWorldPosition(worldPositionScratch);S.worldToLocal(worldPositionScratch);const dx=worldPositionScratch.x-P.p.x,dz=worldPositionScratch.z-P.p.z,dist=Math.hypot(dx,dz);if(dist<bd&&(dx*d.x+dz*d.z)/(dist||1)>.35){bd=dist;best=t}}
  if(!best)return;if(w!=='kapak'&&w!=='kapakbesi'){if(Date.now()-lm0>1500){lm0=Date.now();toast('Pakai Kapak untuk menebang pohon.')}return}
  if(window.RAFT_ITEM_TX?.online()){if(interactionV2)lastChopRequestAt=now;const request=window.RAFT_ITEM_TX.request('chopTree',{island:best.island,slot:best.slot,weapon:w});if(!request)return toast('Server belum siap menerima aksi tebang.');if(!interactionV2){best.sh=.35;ACTIVE_TREE_SHAKES.add(best)}toast(interactionV2?'Mengirim pukulan kapak ke server…':'Memvalidasi pukulan kapak di server…');return}best.hp--;best.sh=.35;ACTIVE_TREE_SHAKES.add(best);wearEquipment(w,1);give('kayu',1);if(Math.random()<.4)give('daun',1);if(best.hp<=0){best.g.visible=false;treeHarvestState[best.key]={hits:5,cut:true};if(best.island<8){const state=window.SGX;if(state&&!state.cut.includes(best.key)){state.cut.push(best.key);window.RAFT_EXPLORATION?.publishStory()}}give('kayu',3);if(Math.random()<.5)give('kelapa',1);toast('🌴 Pohon tumbang! Kayu +4');saveGame(true)}ui()};
 addEventListener('keydown',e=>{if(e.code=='KeyH'&&!e.repeat)chop()});const chopButton=$e('bChop');if(chopButton)chopButton.addEventListener('click',chop);});
/* 4) Peti pulau: prompt benar-benar berupa tombol dan tetap mendukung tombol E. */
tr(()=>{const hint=document.createElement('button');hint.id='raftCacheAction';hint.type='button';hint.setAttribute('aria-label','Buka peti pulau');hint.style.cssText=BX+'bottom:calc(92px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);padding:11px 16px;border-radius:12px;border:1px solid #d6bb7b;background:#17394a;color:#fff;font:700 14px system-ui;box-shadow:0 5px 18px #0008;max-width:90vw;display:none;pointer-events:auto';hint.textContent='📦 Buka Peti  [E]';document.body.appendChild(hint);
 const findNear=()=>{let best=null,dist=3.2;const islands=window.ISX||[];for(let k=0;k<islands.length;k++){const island=islands[k];if(!island?.g?.visible)continue;const pos=island.g.position;for(const chest of island.ch||[]){if(chest.m.userData.got||chest.m.userData.pending)continue;const d=Math.hypot(P.p.x-pos.x-chest.x,P.p.z-pos.z-chest.z);if(d<dist){dist=d;best={c:chest,k:island.index,ci:chest.index}}}}if(best)window.CN=best;return best};
 const open=()=>{if(!started||menu||paused)return false;const n=findNear();if(!n)return false;if(n.c.m.userData.pending)return false;const state=window.SGX,idx=n.k*3+n.ci;if(window.MP&&window.RAFT_EXPLORATION){if(!window.RAFT_EXPLORATION.claim(n.k,n.ci))return toast('Server belum tersambung.'),false;n.c.m.userData.pending=1;hint.disabled=true;hint.textContent='⏳ Membuka peti…';return true}if(n.k>=ST.length){const key=n.k+':'+n.ci;if(proceduralCacheFlags[key])return false;proceduralCacheFlags[key]=1;SG.pc=Object.assign(Object.create(null),proceduralCacheFlags)}else{if(state.e[idx])return false;state.e[idx]=1}n.c.m.userData.got=1;n.c.m.visible=false;loot(n.k,n.ci);saveGame(true);window.CN=null;return true};
 hint.addEventListener('click',open);
 setInterval(()=>{const n=started&&!menu&&!paused?findNear():null;hint.style.display=n?'block':'none';if(!n){hint.disabled=false;hint.textContent='📦 Buka Peti  [E]'}else if(n.c.m.userData.pending){hint.disabled=true;hint.textContent='⏳ Membuka peti…'}else{hint.disabled=false;hint.textContent='📦 Buka Peti  [E]'}},250);
 addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.repeat&&findNear()&&started&&!menu&&!paused){e.preventDefault();open()}});});
/* 5) Ikon cadangan: id tanpa gambar diberi emoji (layar, meja kerja, meja, senjata, dll) */
tr(()=>{const EM=[[/layar|sail/,'⛵'],[/mejakerja|workbench/,'🛠️'],[/meja|table/,'🪑'],[/peti|chest|storage/,'📦'],[/jangkar|anchor/,'⚓'],[/pagar|fence/,'🚧'],[/tembok|wall/,'🧱'],[/jendela|window/,'🪟'],[/pintu|door/,'🚪'],[/pilar|pillar/,'🏛️'],[/tangga|stair/,'🪜'],[/lantai|floor/,'🟫'],[/pondasi|found/,'🟦'],[/penyaring|sorter/,'🧰'],[/murni|purif/,'🚰'],[/panggang|grill/,'🍖'],[/obor|torch/,'🔥'],[/riset|research/,'🔬'],[/lebur|smelt/,'🔥'],[/jaring|net/,'🕸️'],[/lahan|plot/,'🌱'],[/panci|pot/,'🍲'],[/juicer/,'🧃'],[/rak|dry/,'🪵'],[/belati|dagger/,'🔪'],[/pedangbesi/,'⚔️'],[/pedang|sword/,'🗡️'],[/palu|hammer/,'🔨'],[/kapak|axe/,'🪓'],[/busur|bow/,'🏹']];
 const i0=ico;ico=function(id){const c=i0(id);try{if(!c.__ok){c.__ok=1;const g=c.getContext('2d'),dt=g.getImageData(0,0,c.width,c.height).data;let blank=true;for(let i=3;i<dt.length;i+=4)if(dt[i]){blank=false;break}
  if(blank){const e=EM.find(x=>x[0].test(String(id).toLowerCase()));if(e){g.save();g.setTransform(1,0,0,1,0,0);g.font='128px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(e[1],96,104);g.restore()}}}}catch(_){}return c}});
/* 6) Animasi pemain lain: kaki dan tangan mengayun saat bergerak */
tr(()=>{const prv=new WeakMap();let tt=0,lastAnim=0;const lp=now=>{const animationCadence=ROE?.interval('remoteAnimation')||66;if(!document.hidden&&started&&!paused&&!menu&&now-lastAnim>=animationCadence){const animDt=Math.min(.12,(now-lastAnim)/1000);lastAnim=now;tt+=animDt;try{for(const k in RP){const g=RP[k].g,remoteDistance=Math.hypot(g.position.x-P.p.x,g.position.z-P.p.z);if(ROE&&!ROE.shouldUpdate('remote-animation:'+k,now,ROE.intervalForDistance('remotePlayer',remoteDistance)))continue;if(!g.userData.an){g.userData.an=1;const L=g.userData.lg=[];g.children.filter(c=>c.geometry&&c.geometry.parameters&&c.geometry.parameters.radiusTop==.1).forEach(c=>{const p=new T.Group();p.position.set(c.position.x,.45,0);c.position.set(0,-.225,0);g.remove(c);p.add(c);g.add(p);L.push(p)});
 [-1,1].forEach(s=>{const p=new T.Group();p.position.set(s*.37,1.25,0);const m=new T.Mesh(new T.CylinderGeometry(.08,.08,.6,6),new T.MeshStandardMaterial({color:0xf1c9a0}));m.position.y=-.3;p.add(m);g.add(p);L.push(p)})}
 const q=prv.get(g)||g.position.clone(),sp=Math.hypot(g.position.x-q.x,g.position.z-q.z)/animDt;prv.set(g,g.position.clone());g.userData.sw=(g.userData.sw||0)*.85+Math.min(1,sp/3)*.15;const w=Math.sin(tt*9)*.7*g.userData.sw,L=g.userData.lg;if(L&&L.length>=4){L[0].rotation.x=w;L[1].rotation.x=-w;L[2].rotation.x=-w;L[3].rotation.x=w}}}catch(_){}}requestAnimationFrame(lp)};requestAnimationFrame(lp)});
/* 7) Logika: simpan otomatis tiap 90 detik dan saat tab disembunyikan */
tr(()=>{setInterval(()=>{if(started&&!paused&&!menu)try{saveGame()}catch(_){}},90000);document.addEventListener('visibilitychange',()=>{if(document.hidden&&started)try{saveGame()}catch(_){}})});
})();


// F10.2: explicit icon art for engine and ocean-current indicators (avoids text-only fallback).
(()=>{
 const draw=(id,paint)=>{const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');g.scale(3,3);g.lineCap='round';g.lineJoin='round';g.strokeStyle='#fff';g.fillStyle='#fff';g.lineWidth=4;paint(g);IC[id]=c.toDataURL()};
 draw('mesin',g=>{g.strokeRect(18,20,28,25);g.beginPath();g.moveTo(24,15);g.lineTo(24,20);g.moveTo(40,15);g.lineTo(40,20);g.moveTo(24,32);g.lineTo(31,32);g.lineTo(31,25);g.lineTo(40,25);g.stroke();g.beginPath();g.moveTo(18,45);g.lineTo(13,50);g.lineTo(49,50);g.lineTo(44,45);g.stroke()});
 draw('arusair',g=>{for(let i=0;i<3;i++){g.beginPath();g.moveTo(8,18+i*12);g.bezierCurveTo(18,8+i*12,24,28+i*12,34,18+i*12);g.lineTo(49,18+i*12);g.stroke()}g.beginPath();g.moveTo(42,10);g.lineTo(52,18);g.lineTo(42,26);g.stroke()});
 draw('atap',g=>{g.beginPath();g.moveTo(7,31);g.lineTo(32,8);g.lineTo(57,31);g.stroke();g.strokeRect(14,30,36,24);g.beginPath();g.moveTo(27,54);g.lineTo(27,38);g.lineTo(38,38);g.lineTo(38,54);g.stroke()});
 draw('balkon',g=>{g.strokeRect(8,34,48,19);g.beginPath();g.moveTo(8,26);g.lineTo(56,26);for(let x=14;x<=50;x+=12){g.moveTo(x,26);g.lineTo(x,48)}g.stroke()});
 draw('furnitur',g=>{g.strokeRect(13,12,38,15);g.beginPath();g.moveTo(18,27);g.lineTo(18,53);g.moveTo(46,27);g.lineTo(46,53);g.moveTo(12,37);g.lineTo(52,37);g.stroke()});
 draw('workshop',g=>{g.strokeRect(9,35,46,14);g.beginPath();g.moveTo(15,35);g.lineTo(15,53);g.moveTo(49,35);g.lineTo(49,53);g.arc(32,18,10,0,6.28);g.moveTo(32,8);g.lineTo(32,28);g.stroke()});
 draw('penyiram',g=>{g.beginPath();g.moveTo(32,52);g.lineTo(32,29);g.moveTo(18,29);g.lineTo(46,29);g.lineTo(32,20);g.stroke();for(let i=0;i<5;i++){g.beginPath();g.arc(32,12,3+i*7,Math.PI*1.12,Math.PI*1.88);g.stroke()}});
 draw('gudangPanen',g=>{g.strokeRect(11,17,42,38);g.beginPath();g.moveTo(11,29);g.lineTo(53,29);g.moveTo(32,17);g.lineTo(32,55);g.arc(32,12,6,Math.PI,0);g.stroke()});
 draw('kemudi',g=>{g.beginPath();g.arc(32,32,20,0,6.28);g.moveTo(32,12);g.lineTo(32,52);g.moveTo(12,32);g.lineTo(52,32);g.moveTo(18,18);g.lineTo(46,46);g.moveTo(46,18);g.lineTo(18,46);g.arc(32,32,5,0,6.28);g.stroke()});
 draw('perahu',g=>{g.beginPath();g.moveTo(32,9);g.lineTo(49,20);g.lineTo(54,46);g.lineTo(45,55);g.lineTo(19,55);g.lineTo(10,46);g.lineTo(15,20);g.closePath();g.stroke();g.beginPath();g.moveTo(17,31);g.lineTo(47,31);g.moveTo(32,31);g.lineTo(32,49);g.stroke()});
 IC.arus=IC.arusair;IC.waterflow=IC.arusair;IC.current=IC.arusair;
})();
