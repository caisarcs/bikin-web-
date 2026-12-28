/* JavaScript utama Raft Survival. Blok inline digabung berurutan. */

let wf=0;const startupDiagnostics=window.RAFT_STARTUP_DIAGNOSTICS;const COARSE=matchMedia('(pointer:coarse)').matches,PMX=COARSE?1.75:2.25,$=i=>document.getElementById(i),cp=(v,a=-1,b=1)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a);
const nativeRuntime=window.RAFT_BABYLON_NATIVE;
if(!window.BABYLON||!nativeRuntime){const error=new Error('[RAFT] Babylon.js native runtime tidak tersedia. Pastikan babylon.min.js dan babylon-native-runtime.js termuat.');startupDiagnostics?.fail('RUNTIME_INITIALIZATION',error,'raft.js:Babylon runtime preflight');throw error;}
const B3=window.BABYLON; // harus dideklarasikan sebelum renderFx.create() di bawah.
const nativeCanvas=document.createElement('canvas');nativeCanvas.id='raftScene';nativeCanvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;touch-action:none;z-index:0';
const R=nativeRuntime.createRenderer({BABYLON:window.BABYLON,canvas:nativeCanvas,coarse:COARSE,pixelRatio:Math.min(devicePixelRatio||1,COARSE?1.15:PMX)});startupDiagnostics?.begin('MATERIAL_INITIALIZATION','game/raft/js/raft.js');const N=nativeRuntime.getApi(),S=R.scene,C=R.camera,V=(x=0,y=0,z=0)=>new N.Vector3(x,y,z);
window.RAFT_NATIVE_API=N;R.outputEncoding=N.sRGBEncoding;R.toneMapping=N.ACESFilmicToneMapping;R.toneMappingExposure=1;R.shadowMap.enabled=!COARSE;R.shadowMap.autoUpdate=false;R.domElement.id='raftScene';R.domElement.setAttribute('aria-label','Raft 3D scene');R.setClearColor(0x8bbbd3,1);document.body.prepend(R.domElement);R.setPixelRatio(Math.min(devicePixelRatio||1,COARSE?1.15:PMX));R.setSize(innerWidth,innerHeight);
let raftFrameError=null,raftFrameErrorAt=0,raftDiagnosticNode=null;
function reportRaftFrameError(stage,error){const message=String(error&&error.message||error||'Unknown error').slice(0,200),stack=String(error&&error.stack||''),match=stack.match(/(?:raft\.js|raft):(?:(?:\d+):)?(\d+):(\d+)/i),location=match?'raft.js:'+match[1]+':'+match[2]:'';raftFrameError={stage,message,location,stack:stack.slice(0,2400),at:Date.now()};if(Date.now()-raftFrameErrorAt>2500){raftFrameErrorAt=Date.now();startupDiagnostics?.recordError(error instanceof Error?error:new Error(message),'raft.js:renderer/'+stage);console.error('[RAFT '+stage+']',error)}window.RAFT_RENDER_DIAGNOSTICS=raftFrameError;if(!raftDiagnosticNode){raftDiagnosticNode=document.createElement('div');raftDiagnosticNode.id='raftRenderDiagnostic';raftDiagnosticNode.style.cssText='position:fixed;left:10px;right:10px;top:calc(58px + env(safe-area-inset-top,0px));z-index:100010;padding:8px 11px;border:1px solid #efb45b;border-radius:9px;background:rgba(30,18,8,.94);color:#fff;font:12px/1.45 system-ui,sans-serif;white-space:normal;pointer-events:none;display:none';document.body.appendChild(raftDiagnosticNode)}raftDiagnosticNode.style.display='block';raftDiagnosticNode.textContent='Peringatan '+stage+': '+message+(location?' ('+location+')':'')+' · scene tetap dicoba digambar.'}
function clearRaftFrameError(){raftFrameError=null;window.RAFT_RENDER_DIAGNOSTICS=null;if(raftDiagnosticNode)raftDiagnosticNode.style.display='none'}
R.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();reportRaftFrameError('Babylon WebGL context lost','GPU menghentikan konteks grafis. Coba muat ulang halaman atau turunkan preset grafis.')});
R.domElement.addEventListener('webglcontextrestored',()=>{try{S.traverse(o=>{const m=o.material;if(!m)return;(Array.isArray(m)?m:[m]).forEach(x=>{if(x)x.needsUpdate=true})});R.setSize(innerWidth,innerHeight);R.shadowMap.needsUpdate=true;clearRaftFrameError()}catch(e){reportRaftFrameError('Babylon context restore',e)}});
S.fog=new N.FogExp2(0xbcd6e8,.0105);
const sunD=V(.5,.42,-.7).normalize();
const sky=new N.Mesh(new N.SphereGeometry(500,24,12),new N.ShaderMaterial({side:N.BackSide,depthWrite:false,fog:false,uniforms:{s:{value:sunD}},
vertexShader:'attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 v;void main(void){v=normalize(position);gl_Position=worldViewProjection*vec4(position,1.0);}',
fragmentShader:'varying vec3 v;uniform vec3 s;void main(){float h=max(v.y,0.);vec3 c=mix(vec3(.80,.89,.96),vec3(.28,.55,.9),pow(h,.45));float d=max(dot(v,s),0.);c+=vec3(1.,.8,.5)*pow(d,8.)*.3+vec3(1.,.95,.8)*pow(d,500.)*1.2;float cl=smoothstep(.55,.9,sin(v.x*7.+sin(v.z*5.)*2.)*sin(v.z*6.+v.x*3.)*.5+.5)*smoothstep(.05,.4,v.y)*.55;c=mix(c,vec3(1.),cl);gl_FragColor=vec4(c,1.);}'}));S.add(sky);
Object.assign(sky.material.uniforms,{hz:{value:new N.Color()},zn:{value:new N.Color()},t:{value:0},cv:{value:.2},ng:{value:0}});
const FBN=COARSE?1:3;
sky.material.fragmentShader=`varying vec3 v;uniform vec3 s,hz,zn;uniform float t,cv,ng;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<${FBN};i++){r+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return r;}
void main(){vec3 d=normalize(v);float y=max(d.y,0.),dy=1.-ng,sd=max(dot(d,s),0.);
vec3 c=mix(hz,zn,pow(y,.45));
float low=1.-smoothstep(-.05,.45,s.y);
vec2 sxz=normalize(s.xz+vec2(1e-4));float az=max(dot(d.xz,sxz)/max(length(d.xz),.001),0.);
c+=vec3(1.,.62,.38)*pow(1.-y,5.)*pow(az,3.)*low*.55*dy;
c+=vec3(1.,.72,.45)*pow(sd,4.)*.26*dy+vec3(1.,.86,.62)*pow(sd,48.)*.4*dy+vec3(1.,.96,.88)*pow(sd,1200.)*4.*dy;
vec3 mn=-s;float md=max(dot(d,mn),0.),mv=ng*(1.-cv*.85)*step(0.,d.y);
c+=vec3(.75,.85,1.)*(pow(md,60.)*.12+pow(md,6.)*.03)*mv+vec3(.92,.95,1.)*smoothstep(.99935,.9997,md)*mv*.9;
vec2 sp=d.xz/(d.y+.25)*70.;float hs=h(floor(sp));c+=vec3(step(.988,hs)*smoothstep(.15,.5,d.y)*ng*(1.-cv)*(.6+.4*sin(t*2.+hs*60.)));
if(ng>.02&&cv<.95&&d.y>.03){vec2 q=d.xz/(d.y+.28);float r=length(q),a=atan(q.y,q.x),fa=smoothstep(.04,.22,d.y);vec3 au=vec3(0.);
for(int i=0;i<2;i++){float fi=float(i),w=sin(a*2.+t*.04+fi)*.5+sin(a*5.-t*.06)*.3+sin(a*9.+t*.03+fi*2.)*.2,rc=1.05+fi*.65+w*.18,u=r-rc,band=exp(-u*u*(u>0.?18.:3.5)),
ray=.55+.45*sin(a*50.+sin(a*11.+t*.2+fi)*2.),am=smoothstep(-.2,.6,sin(a*3.+fi*1.7+t*.03)*.6+sin(a*7.-t*.05)*.4);
vec3 col=mix(vec3(.55,.25,.95),vec3(.1,1.,.55),smoothstep(-.45,.25,u));au+=col*band*ray*am*(1.-.35*fi);}
c+=au*1.15*ng*ng*(1.-cv*.8)*fa;}
float bk=smoothstep(.42,.78,fb(vec2(d.x*3.+y*30.,d.z*3.+y*17.)))*smoothstep(.0,.025,d.y)*(1.-smoothstep(.05,.2,d.y));
vec3 bc=mix(vec3(.74,.79,.9),vec3(1.,.66,.5),low*.7)*(1.-ng*.85)+hz*.25;c=mix(c,bc,bk*.6);
if(d.y>0.){vec2 q=d.xz/(d.y+.1)*1.3+vec2(t*.012,t*.005);float a=fb(q),l=fb(q+s.xz*.12);float k=smoothstep(.66-cv*.4,.98-cv*.25,a)*smoothstep(0.,.2,d.y);
float sh=clamp((a-l)*5.+.65,0.,1.);vec3 lit=mix(vec3(.62,.66,.74),vec3(1.,.98,.95),sh);lit=mix(lit,vec3(1.,.66,.5),low*.55*dy*(.4+.6*sh));lit=mix(lit,vec3(.28,.3,.35),smoothstep(.6,1.,cv)*.8);lit*=1.-ng*.88;lit=mix(lit,hz*1.4,.25);c=mix(c,lit,k*.92);}
c=mix(c,hz,pow(1.-y,5.)*.7);gl_FragColor=vec4(c,1.);}`;
if(COARSE){
 sky.material.fragmentShader=`varying vec3 v;uniform vec3 s,hz,zn;uniform float t,cv,ng;
void main(){vec3 d=normalize(v);float y=max(d.y,0.),sd=max(dot(d,s),0.);vec3 c=mix(hz,zn,pow(y,.52));float low=1.-smoothstep(-.05,.45,s.y);c+=vec3(1.,.62,.38)*pow(1.-y,5.)*low*.38*(1.-ng);c+=vec3(1.,.72,.48)*(pow(sd,8.)*.2+pow(sd,180.)*1.1);c=mix(c,c*(1.-cv*.16),smoothstep(.0,.8,cv));float star=step(.9975,fract(sin(dot(floor(d.xz*250.),vec2(127.1,311.7)))*43758.5))*step(.08,d.y)*(1.-cv)*ng;c+=vec3(.75,.84,1.)*star;gl_FragColor=vec4(c,1.);}`;
 sky.material.needsUpdate=true;
}
const HZ={d:new N.Color(.74,.87,.96),n:new N.Color(.035,.07,.15),s:new N.Color(1,.6,.35),g:new N.Color(.6,.64,.68)},ZN={d:new N.Color(.2,.46,.86),n:new N.Color(.006,.018,.06),s:new N.Color(.35,.4,.65),g:new N.Color(.42,.45,.52)};
const WX=[{n:'Cerah',cv:.15,rn:0,fg:0,ws:1},{n:'Berawan',cv:.6,rn:0,fg:.002,ws:1.15},{n:'Hujan',cv:.85,rn:.7,fg:.005,ws:1.5},{n:'Badai',cv:1,rn:1,fg:.008,ws:1.9},{n:'Berkabut',cv:.4,rn:0,fg:.018,ws:.8}];
const renderFx=window.RAFT_BABYLON_RENDERFX.create(B3,S,C,{coarse:COARSE,skyMaterial:sky.material});
let wtgt=WX[0],wtm=45,wea={cv:.15,rn:0,fg:0,ws:1},lg=0,tod=.3,dayN=1;
const NR=COARSE?220:500,rg=new N.BufferGeometry(),rp=new Float32Array(NR*6),rx=new Float32Array(NR*3);for(let i=0;i<NR;i++){rx[i*3]=rnd(-14,14);rx[i*3+1]=rnd(-4,14);rx[i*3+2]=rnd(-14,14)}rg.setAttribute('position',new N.BufferAttribute(rp,3));
const rain=new N.LineSegments(rg,new N.LineBasicMaterial({color:0xcfdbe8,transparent:true,opacity:.4}));rain.frustumCulled=false;rain.visible=false;S.add(rain);
const hemi=new N.HemisphereLight(0xcfe6ff,0x1d4a66,.75);S.add(hemi);
const sun=new N.DirectionalLight(0xfff0d0,1.6);sun.position.copy(sunD).multiplyScalar(40);sun.castShadow=!COARSE;sun.shadow.mapSize.set(COARSE?256:2048,COARSE?256:2048);
Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:120});sun.shadow.bias=-.00012;sun.shadow.normalBias=.035;sun.shadow.camera.updateProjectionMatrix();S.add(sun);S.add(sun.target);sun.target.position.set(1.5,0,1.5);const moon=new N.DirectionalLight(0x8fa8e0,0);S.add(moon);
// ===== AIR =====
let WS=1,NG=0;const wh=(x,z,t)=>window.RAFT_WATER_CORE?RAFT_WATER_CORE.sampleWave(x,z,t,WS):WS*(Math.sin(x*.08+z*.05+t*.6)*.4+Math.sin(x*.21+t*1.1)*.3+Math.sin(z*.17+t*.9+1)*.25+Math.sin((x+z)*.45+t*1.9)*.1+Math.sin((x-z*.7)*.9+t*2.6)*.045);
// Air visual memakai mesh native Babylon, bukan adapter geometry vertex-color yang
// mengunggah posisi + normal + warna 1.089 vertex setiap tiga frame. Gelombang fisik
// tetap dihitung oleh wh() untuk rakit, renang, barang hanyut, dan hiu.
const CS=64;
const waterCanvas=document.createElement('canvas');waterCanvas.width=waterCanvas.height=128;
const waterCtx=waterCanvas.getContext('2d');
waterCtx.fillStyle='#0b4f90';waterCtx.fillRect(0,0,128,128);
for(let row=0;row<18;row++){
 const y=5+row*7.1,x=(row*29)%128;
 waterCtx.beginPath();waterCtx.moveTo(x-18,y);
 waterCtx.bezierCurveTo(x-5,y-3.2,x+9,y+3.2,x+23,y-.5);
 waterCtx.strokeStyle=row%3===0?'rgba(191,224,255,.48)':'rgba(101,171,240,.28)';
 waterCtx.lineWidth=row%3===0?1.45:.9;waterCtx.stroke();
}
for(let i=0;i<22;i++){
 const x=(i*47)%128,y=(i*31+13)%128;
 waterCtx.fillStyle='rgba(224,241,255,.28)';waterCtx.fillRect(x,y,7+(i%4)*3,1.1);
}
const waterTexture=COARSE?null:new N.CanvasTexture(waterCanvas);
if(waterTexture){waterTexture.wrapS=waterTexture.wrapT=N.RepeatWrapping;waterTexture.repeat.set(18,18);waterTexture.anisotropy=2;}
const W=B3.MeshBuilder.CreateGround('raft-ocean-surface',{width:COARSE?320:520,height:COARSE?320:520,subdivisions:COARSE?48:1,sideOrientation:B3.Mesh.DOUBLESIDE},S);
let mobileWaterWaveMaterial=null,waterMat;
if(COARSE){
 // Vertex displacement and animated highlights stay on the GPU: no per-frame CPU vertex uploads.
 const waterVertexSource=`precision mediump float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;uniform float uWaveTime;varying vec2 vWaveUv;varying float vWaveHeight;
 void main(void){vec3 p=position;float a=sin(p.x*.11+p.z*.07+uWaveTime*1.1);float b=sin(p.x*.24-p.z*.18-uWaveTime*1.7);float c=sin(p.z*.15+p.x*.04+uWaveTime*.72);float h=a*.095+b*.035+c*.02;p.y+=h;vWaveUv=uv;vWaveHeight=h;gl_Position=worldViewProjection*vec4(p,1.0);}`;
 const waterFragmentSource=`precision mediump float;varying vec2 vWaveUv;varying float vWaveHeight;uniform float uWaveTime;uniform float uWaterWeather;uniform float uWaterStyle;
 void main(void){float f1=sin(vWaveUv.x*28.0+vWaveUv.y*13.0+uWaveTime*.92);float f2=sin(vWaveUv.y*39.0-vWaveUv.x*11.0-uWaveTime*.68);float crest=smoothstep(.08,.9,f1*.58+f2*.42);float depth=clamp(.42+vWaveHeight*1.6+.06*f1,0.0,1.0);vec3 deep=uWaterStyle<.5?vec3(.008,.19,.23):(uWaterStyle<1.5?vec3(.012,.12,.31):vec3(.008,.18,.34));vec3 light=uWaterStyle<.5?vec3(.035,.62,.57):(uWaterStyle<1.5?vec3(.035,.34,.72):vec3(.12,.60,.94));deep=mix(deep,vec3(.006,.045,.12),uWaterWeather*.55);light=mix(light,vec3(.025,.19,.39),uWaterWeather*.48);vec3 c=mix(deep,light,depth);float ripple=sin(vWaveUv.x*117.0+vWaveUv.y*31.0+uWaveTime*1.35)*sin(vWaveUv.y*83.0-vWaveUv.x*17.0-uWaveTime*.84);float reflectionBand=exp(-pow((vWaveUv.x-.56+(vWaveUv.y-.5)*.12+sin(uWaveTime*.035)*.055)*5.8,2.0));float sunGlint=pow(max(0.0,ripple*.5+crest*.5),7.0)*reflectionBand;c+=vec3(.32,.58,.88)*crest*.22+vec3(.68,.84,1.0)*sunGlint*.86;gl_FragColor=vec4(c,1.0);}`;
 mobileWaterWaveMaterial=new B3.ShaderMaterial('raft-mobile-ocean-wave',S,{vertexSource:waterVertexSource,fragmentSource:waterFragmentSource},{attributes:['position','uv'],uniforms:['worldViewProjection','uWaveTime','uWaterWeather','uWaterStyle']});
 mobileWaterWaveMaterial.backFaceCulling=false;mobileWaterWaveMaterial.fogEnabled=false;mobileWaterWaveMaterial.setFloat('uWaveTime',0);mobileWaterWaveMaterial.setFloat('uWaterWeather',0);mobileWaterWaveMaterial.setFloat('uWaterStyle',2);waterMat=mobileWaterWaveMaterial;
}else{
 waterMat=new B3.StandardMaterial('raft-ocean-material',S);waterMat.diffuseTexture=waterTexture;waterMat.diffuseColor=new B3.Color3(1,1,1);waterMat.emissiveColor=new B3.Color3(.006,.035,.085);waterMat.specularColor=new B3.Color3(.48,.68,.92);waterMat.specularPower=128;
}
waterMat.backFaceCulling=false;waterMat.alpha=1;waterMat.fogEnabled=false;
W.material=waterMat;W.position.set(0,-.22,0);W.isPickable=false;W.receiveShadows=false;W.castShadow=false;W.alwaysSelectAsActiveMesh=true;W.renderingGroupId=0;
let activeWaterStyle=2;function applyWaterStyle(style,weather=0){activeWaterStyle=Number.isFinite(style)?Math.max(0,Math.min(2,Math.round(style))):1;const w=activeWaterStyle===0?{deep:[.008,.19,.23],light:[.035,.62,.57],emissive:[.015,.09,.08],specular:[.12,.26,.24]}:activeWaterStyle===2?{deep:[.008,.18,.34],light:[.12,.60,.94],emissive:[.018,.072,.16],specular:[.72,.84,1]}:{deep:[.012,.12,.31],light:[.035,.34,.72],emissive:[.008,.035,.09],specular:[.48,.68,.92]};if(mobileWaterWaveMaterial){mobileWaterWaveMaterial.setFloat('uWaterStyle',activeWaterStyle);mobileWaterWaveMaterial.setFloat('uWaterWeather',cp(weather,0,1))}else{waterMat.diffuseColor.copyFromFloats(w.light[0]*(1-.08*weather),w.light[1]*(1-.11*weather),w.light[2]*(1-.14*weather));waterMat.emissiveColor.copyFromFloats(...w.emissive);waterMat.specularColor.copyFromFloats(...w.specular)}}
applyWaterStyle(2,0);
// ===== TEKSTUR & GEOMETRI =====
const woodT=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.scale(2,2);g.fillStyle='#8f693b';g.fillRect(0,0,256,256);
for(let i=0;i<300;i++){const x=Math.random()*256;g.strokeStyle=`rgba(${30+Math.random()*40|0},${18+Math.random()*20|0},8,${.06+Math.random()*.2})`;g.lineWidth=.5+Math.random()*2.2;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+rnd(-5,5),85,x+rnd(-5,5),170,x+rnd(-3,3),256);g.stroke()}
const t=new N.CanvasTexture(c);t.encoding=N.sRGBEncoding;t.wrapS=t.wrapT=N.RepeatWrapping;t.anisotropy=8;return t})();
const deckWoodT=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#d8a45f';g.fillRect(0,0,512,512);for(let i=0;i<150;i++){const x=rnd(0,512),a=.018+Math.random()*.055;g.strokeStyle=i%4===0?`rgba(255,238,196,${a})`:`rgba(91,53,24,${a})`;g.lineWidth=.6+Math.random()*1.1;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+rnd(-3,3),160,x+rnd(-4,4),350,x+rnd(-2,2),512);g.stroke()}for(let i=0;i<12;i++){const x=rnd(20,492),y=rnd(30,482);g.strokeStyle='rgba(101,61,29,.13)';g.lineWidth=1.2;g.beginPath();g.ellipse(x,y,2+rnd(1,3),8+rnd(3,8),rnd(-.12,.12),0,Math.PI*2);g.stroke()}const t=new N.CanvasTexture(c);t.encoding=N.sRGBEncoding;t.wrapS=t.wrapT=N.RepeatWrapping;t.anisotropy=COARSE?2:4;return t})();
const GE={box:new N.BoxGeometry(1,1,1),cyl:new N.CylinderGeometry(.5,.5,1,20),sph:new N.SphereGeometry(.5,22,16),tor:new N.TorusGeometry(.5,.06,8,24)};
const PMC={},WOODC=new Set([0x9a7444,0x6e4f2d,0x8a6439,0x5e4224,0x7a5630,0x7a5a46,0x6f4a33,0xa37a48]);
function pm(col,r=.8,me=0){const k=col+'_'+r+'_'+me;if(PMC[k])return PMC[k];let m;if(WOODC.has(col)){const lum=(((col>>16)&255)*.3+((col>>8)&255)*.59+(col&255)*.11)/(0x9a*.3+0x74*.59+0x44*.11);m=new N.MeshStandardMaterial({map:woodT,color:new N.Color(0xf0e4d4).multiplyScalar(Math.min(1.1,lum)),roughness:Math.max(r,.8),metalness:0})}else m=new N.MeshStandardMaterial({color:col,roughness:r,metalness:me});return PMC[k]=m}
function bake(root){root.updateMatrixWorld(true);const inv=new N.Matrix4().copy(root.matrixWorld).invert(),B=new Map(),del=[],mm=new N.Matrix4();
root.traverse(o=>{if(!o.isMesh)return;for(let p=o;p&&p!==root;p=p.parent)if(p.userData.keep)return;const g=o.__raftGeometry,gg=g.index?g.toNonIndexed():g.clone();gg.applyMatrix4(mm.multiplyMatrices(inv,o.matrixWorld));let b=B.get(o.material);if(!b)B.set(o.material,b={p:[],n:[],u:[]});const pa=gg.attributes.position;b.p.push(pa.array);b.n.push(gg.attributes.normal.array);b.u.push(gg.attributes.uv?gg.attributes.uv.array:new Float32Array(pa.count*2));del.push(o)});
del.forEach(o=>S.remove(o));
const cat=a=>{let n=0;a.forEach(x=>n+=x.length);const r=new Float32Array(n);let i=0;a.forEach(x=>{r.set(x,i);i+=x.length});return r};
B.forEach((b,m)=>{const g=new N.BufferGeometry();g.setAttribute('position',new N.BufferAttribute(cat(b.p),3));g.setAttribute('normal',new N.BufferAttribute(cat(b.n),3));g.setAttribute('uv',new N.BufferAttribute(cat(b.u),2));const me=new N.Mesh(g,m);me.castShadow=me.receiveShadow=true;root.add(me)});return root}
function part(g,col,sx,sy,sz,x=0,y=0,z=0,r=.8,me=0){const o=new N.Mesh(GE[g],pm(col,r,me));o.scale.set(sx,sy,sz);o.position.set(x,y,z);o.castShadow=true;return o}
const WM=[0xffffff,0xfff2d8,0xffe7c2,0xf8d7a5].map(c=>new N.MeshStandardMaterial({map:deckWoodT,color:c,roughness:.78,emissive:new N.Color(0x2b1a09),emissiveIntensity:.055}));
function tile(){const g=new N.Group();for(let k=0;k<5;k++){const p=new N.Mesh(GE.box,WM[k%4]);p.scale.set(.58,.18,3.0);p.position.set(-1.2+k*.6,.1,0);p.castShadow=p.receiveShadow=true;g.add(p)}
for(const z of[-1,1]){const b=new N.Mesh(GE.box,WM[3]);b.scale.set(3,.14,.22);b.position.set(0,-.04,z);g.add(b)}
for(const x of[-1,1]){const b=part('cyl',0x2f6fb0,.7,.7,.7,x,-.2,0,.5);b.rotation.x=Math.PI/2;g.add(b)}return g}
function table(){const g=new N.Group();g.add(part('box',0x9a7444,1.5,.1,1,0,.95,0));for(const[x,z]of[[-.65,-.4],[.65,-.4],[-.65,.4],[.65,.4]])g.add(part('box',0x6e4f2d,.1,.95,.1,x,.5,z));g.add(part('box',0x555a60,.5,.12,.2,.3,1.06,0,.4,.8),part('cyl',0xcc3b2c,.25,.2,.25,-.4,1.1,.1));return g}
function fence(){const g=new N.Group();g.add(part('box',0x8a6439,2.9,.1,.1,0,.9,0),part('box',0x8a6439,2.9,.1,.1,0,.55,0));for(const x of[-1.4,0,1.4])g.add(part('box',0x6e4f2d,.1,1,.1,x,.5,0));return g}
const WH=2.85;
function boards(g,x0,x1,y0,y1,t=.16,z=0){const n=Math.max(1,Math.round((x1-x0)/.5)),w=(x1-x0)/n;for(let i=0;i<n;i++){const b=new N.Mesh(GE.box,WM[(i+((x0*2|0)&3)+4)%4]);b.scale.set(w*.985,y1-y0,t);b.position.set(x0+w*(i+.5),(y0+y1)/2,z);b.castShadow=b.receiveShadow=true;g.add(b)}}
function frameW(g){g.add(part('box',0x5e4224,3.04,.14,.22,0,.07,0),part('box',0x5e4224,3.04,.14,.22,0,WH-.07,0),part('box',0x5e4224,.12,WH,.22,-1.46,WH/2,0),part('box',0x5e4224,.12,WH,.22,1.46,WH/2,0))}
function wallM(){const g=new N.Group();boards(g,-1.5,1.5,0,WH);frameW(g);return g}
function winM(){const g=new N.Group(),fm=0x5e4224;boards(g,-1.5,-.85,0,WH);boards(g,.85,1.5,0,WH);boards(g,-.85,.85,0,.95);boards(g,-.85,.85,2.15,WH);frameW(g);
g.add(part('box',fm,.09,1.3,.24,-.85,1.55,0),part('box',fm,.09,1.3,.24,.85,1.55,0),part('box',fm,1.79,.09,.24,0,.95,0),part('box',fm,1.79,.09,.24,0,2.15,0),part('box',fm,.05,1.2,.06,0,1.55,0),part('box',fm,1.7,.05,.06,0,1.55,0),part('box',0x7a5630,1.95,.07,.34,0,.93,.05));
const gl=new N.Mesh(GE.box,new N.MeshStandardMaterial({color:0xbfe6ff,roughness:.05,metalness:.1,transparent:true,opacity:.32,depthWrite:false}));gl.scale.set(1.7,1.2,.03);gl.position.set(0,1.55,0);g.add(gl);return g}
function doorM(){const g=new N.Group(),fm=0x5e4224;boards(g,-1.5,-.55,0,WH);boards(g,.55,1.5,0,WH);boards(g,-.55,.55,2.3,WH);frameW(g);
g.add(part('box',fm,.08,2.34,.24,-.56,1.17,0),part('box',fm,.08,2.34,.24,.56,1.17,0),part('box',fm,1.2,.08,.24,0,2.32,0));
const pv=new N.Group();pv.userData.keep=1;pv.position.set(-.52,0,0);const p=new N.Mesh(GE.box,new N.MeshStandardMaterial({map:woodT,color:0xb08a58,roughness:.8}));p.scale.set(1.04,2.26,.09);p.position.set(.52,1.13,0);p.castShadow=true;pv.add(p);
for(const y of[.45,1.8])pv.add(part('box',0x5e4224,.98,.1,.11,.52,y,0));
pv.add(part('sph',0xd8b04a,.1,.1,.1,.93,1.1,.07,.3,.9),part('sph',0xd8b04a,.1,.1,.1,.93,1.1,-.07,.3,.9));g.add(pv);g.userData.panel=pv;return g}
function pillarM(){const g=new N.Group(),sh=new N.Mesh(new N.CylinderGeometry(.2,.22,WH,14),new N.MeshStandardMaterial({map:woodT,color:0xcdb08a,roughness:.85}));sh.position.y=WH/2;sh.castShadow=true;g.add(sh);
g.add(part('box',0x5e4224,.56,.14,.56,0,.07,0),part('box',0x5e4224,.56,.14,.56,0,WH-.07,0));
for(const y of[.9,1.9]){const r=new N.Mesh(GE.tor,new N.MeshStandardMaterial({color:0x4a3a28,roughness:.9}));r.rotation.x=Math.PI/2;r.scale.set(.45,.45,2.2);r.position.y=y;g.add(r)}return g}
function stairsM(){const g=new N.Group();for(let n=0;n<6;n++){const h=(n+1)*.5,b=new N.Mesh(GE.box,WM[n%4]);b.scale.set(.5,h,2.6);b.position.set(-1.25+n*.5,h/2,0);b.castShadow=b.receiveShadow=true;g.add(b);g.add(part('box',0x5e4224,.06,.05,2.6,-1.03+n*.5,h+.01,0))}
for(const z of[-1.35,1.35])for(let n=0;n<6;n++)g.add(part('box',0x6e4f2d,.5,(n+1)*.5,.1,-1.25+n*.5,(n+1)*.25,z));return g}
function floorM(){const g=new N.Group();for(let k=0;k<5;k++){const p=new N.Mesh(GE.box,WM[k%4]);p.scale.set(.58,.15,3);p.position.set(-1.2+k*.6,WH+.075,0);p.castShadow=p.receiveShadow=true;g.add(p)}for(const z of[-1.45,1.45])g.add(part('box',0x5e4224,3.04,.12,.14,0,WH-.04,z));return g}
function sorterM(){const g=new N.Group(),mt=new N.MeshStandardMaterial({color:0x59616b,roughness:.45,metalness:.7});
const body=new N.Mesh(GE.box,mt);body.scale.set(1.7,.95,1.1);body.position.y=.475;body.castShadow=true;g.add(body);g.add(part('box',0x3a4048,1.78,.08,1.18,0,.97,0,.4,.8));
const hop=new N.Mesh(new N.CylinderGeometry(.62,.3,.5,16,1,true),new N.MeshStandardMaterial({color:0x8a9099,roughness:.35,metalness:.85,side:N.DoubleSide}));hop.position.set(-.4,1.25,0);hop.castShadow=true;g.add(hop);
g.add(part('box',0x1f2328,1.5,.06,.5,.1,1.03,.3));
[[0x9a6a3c,-.6],[0x2d7fc1,-.2],[0x3fa04a,.2],[0x8a4fb0,.6]].forEach(([c,x])=>{g.add(part('box',c,.34,.34,.3,x,.3,.7,.5,.2),part('box',0x15181c,.28,.2,.04,x,.34,.86));const l=new N.Mesh(GE.sph,new N.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.9}));l.scale.setScalar(.09);l.position.set(x,.78,.56);g.add(l)});
const cog=new N.Group();cog.userData.keep=1;cog.position.set(.55,1.15,.4);const cb=new N.Mesh(new N.CylinderGeometry(.2,.2,.08,16),new N.MeshStandardMaterial({color:0xd8b04a,metalness:.8,roughness:.3}));cb.rotation.x=Math.PI/2;cog.add(cb);
for(let i=0;i<8;i++){const t=part('box',0xd8b04a,.1,.1,.08,Math.cos(i*.7854)*.24,Math.sin(i*.7854)*.24,0,.3,.8);t.rotation.z=i*.7854;cog.add(t)}g.add(cog);g.userData.cog=cog;return g}
function purifierM(){const g=new N.Group();
 g.add(part('box',0x765332,1.05,.12,.8,0,.08,0),part('box',0x5e4224,.12,.9,.12,-.4,.48,-.28),part('box',0x5e4224,.12,.9,.12,.4,.48,-.28),part('box',0x5e4224,.12,.9,.12,-.4,.48,.28),part('box',0x5e4224,.12,.9,.12,.4,.48,.28));
 const jar=new N.Mesh(new N.CylinderGeometry(.28,.32,.65,18),new N.MeshStandardMaterial({color:0x8fd7f2,transparent:true,opacity:.62,roughness:.12}));jar.position.set(0,.52,0);g.add(jar);
 g.add(part('cyl',0x397eaa,.34,.06,.34,0,.86,0,.35,.4),part('box',0xd8dce0,.42,.04,.42,0,.9,0,.3,.8),part('box',0x8fd7f2,.18,.05,.18,0,.93,0,.2,.1));return g}
function grillM(){const g=new N.Group();
 for(const x of[-.42,.42])for(const z of[-.3,.3])g.add(part('box',0x45484d,.07,.75,.07,x,.37,z,.35,.85));
 g.add(part('box',0x45484d,1.05,.09,.82,0,.78,0,.35,.9),part('box',0x25282b,.92,.05,.68,0,.86,0,.25,.8));
 for(let i=0;i<7;i++)g.add(part('cyl',0x9da3aa,.025,.025,.68,-.39+i*.13,.91,0,.2,.8));
 g.add(part('cyl',0xd66a27,.12,.16,.12,-.2,.25,0,.5),part('cyl',0xf0a13a,.09,.21,.09,.08,.28,.05,.4));return g}
function researchM(){const g=table();g.add(part('box',0x3c3025,.48,.07,.34,-.35,1.18,.05,.5));for(let i=0;i<3;i++)g.add(part('box',[0x8d493e,0x385d7b,0x557244][i],.18,.035,.24,-.58+i*.2,1.24,.05,.6));g.add(part('cyl',0xd8b04a,.12,.025,.12,.48,1.16,-.18,.35,.8));return g}
function storageM(){const g=new N.Group();g.add(part('box',0x79532f,1.15,.7,.82,0,.38,0),part('box',0x9a7444,1.2,.13,.88,0,.78,0),part('box',0x5e4224,.08,.8,.9,-.55,.4,0),part('box',0x5e4224,.08,.8,.9,.55,.4,0),part('box',0xc49a55,.09,.2,.05,0,.62,.45,.3,.8),part('box',0xc49a55,.12,.06,.05,0,.5,.47,.3,.8));return g}
function smelterM(){const g=new N.Group(),mt=pm(0x59616b,.5,.75);g.add(part('cyl',0x59616b,.72,.95,.72,0,.48,0,.45,.75),part('cyl',0x33383e,.76,.1,.76,0,.93,0,.4,.7),part('cyl',0x24272b,.45,.05,.45,0,.99,0,.35,.65),part('box',0x25282b,.55,.2,.12,0,.32,.36,.4,.5),part('sph',0xe4772c,.17,.17,.08,0,.34,.43,.3),part('sph',0xffc45a,.09,.1,.05,.04,.4,.47,.25));return g}
function netM(){const g=new N.Group();for(const y of[.05,.7])g.add(part('box',0x8a6439,1.35,.07,.07,0,y,0),part('box',0x8a6439,.07,.07,1.25,-.64,y,0),part('box',0x8a6439,.07,.07,1.25,.64,y,0));for(let i=0;i<=8;i++){const x=-.62+i*.155;g.add(part('box',0x9b8b69,.018,.65,.018,x,.37,0,.2));const z=-.58+i*.145;g.add(part('box',0x9b8b69,1.27,.65,.018,0,.37,z,.2))}return g}
function plotM(){const g=new N.Group();g.add(part('box',0x6e4f2d,1.35,.32,1.05,0,.18,0),part('box',0x49351f,1.18,.1,.9,0,.39,0));for(let i=0;i<4;i++){const stem=part('cyl',0x3b7b37,.035,.42,.035,-.38+i*.25,.64,0,.6);stem.rotation.z=(i%2?-.25:.25);g.add(stem);g.add(part('sph',i%2?0x5ca74c:0x7aaf45,.16,.11,.15,-.4+i*.25,.82,.02,.6))}return g}
function sailM(){const g=new N.Group();g.add(part('cyl',0x6e4f2d,.09,2.6,.09,-.48,1.25,0,.6));const sail=part('box',0xd9d1b9,.08,1.85,1.35,.2,1.25,0,.8);sail.rotation.z=-.06;g.add(sail,part('box',0x6e4f2d,.06,2.0,.06,.2,1.25,0,.5));return g}
function anchorM(){const g=new N.Group();g.add(part('cyl',0x737b84,.09,.9,.09,0,.45,0,.3,.8),part('box',0x737b84,.8,.1,.12,0,.82,0,.3,.8),part('box',0x737b84,.12,.42,.12,-.32,.65,0,.3,.8),part('box',0x737b84,.12,.42,.12,.32,.65,0,.3,.8),part('tor',0x737b84,.27,.08,.08,0,.04,0,.3,.8));return g}
function potM(){const g=new N.Group();g.add(part('cyl',0x48515a,.58,.55,.58,0,.38,0,.35,.8),part('cyl',0x252a30,.62,.08,.62,0,.69,0,.35,.8),part('cyl',0x9da3aa,.16,.08,.16,0,.78,0,.3,.8));for(let i=0;i<3;i++){const a=i*2.094;g.add(part('box',0x5e4224,.07,.65,.07,Math.cos(a)*.38,.32,Math.sin(a)*.38,.3))}return g}
function juicerM(){const g=new N.Group();g.add(part('box',0x6e4f2d,.9,.12,.65,0,.08,0),part('box',0x59616b,.62,.45,.5,0,.38,0,.4,.6),part('cyl',0x8fd7f2,.22,.55,.22,0,.66,0,.18,.1),part('cyl',0x9da3aa,.25,.06,.25,0,.96,0,.2,.8),part('box',0x8fd7f2,.34,.05,.14,.38,.4,0,.3,.15));return g}
function dryRackM(){const g=new N.Group();g.add(part('box',0x6e4f2d,1.18,.09,.82,0,.2,0),part('box',0x9a7444,1.22,.08,.86,0,.48,0));for(const x of[-.53,.53])for(const z of[-.34,.34])g.add(part('box',0x5e4224,.07,.62,.07,x,.34,z));for(let i=0;i<4;i++)g.add(part('box',0xb08a55,.12,.035,.68,-.39+i*.26,.56,0,.15));return g}
function roofM(){const g=new N.Group();const slab=part('box',0x765332,3.05,.16,3.05,0,2.72,0);slab.rotation.z=-.16;g.add(slab);for(const x of[-1.35,1.35])g.add(part('box',0x5e4224,.14,2.7,.14,x,1.35,0));for(const z of[-1.35,1.35])g.add(part('box',0x5e4224,2.8,.14,.14,0,1.35,z));return g}
function balconyM(){const g=new N.Group();g.add(part('box',0x9a7444,3,.16,1.35,0,.05,1.9));for(const x of[-1.4,0,1.4])g.add(part('box',0x6e4f2d,.1,1,.1,x,.55,2.52));g.add(part('box',0x8a6439,3,.1,.1,0,1,2.52),part('box',0x8a6439,3,.1,.1,0,.48,2.52));return g}
function furnitureM(){const g=new N.Group();g.add(part('box',0x9a7444,1.05,.12,.85,0,.48,0),part('box',0x6e4f2d,.12,.9,.12,-.42,.42,-.32),part('box',0x6e4f2d,.12,.9,.12,.42,.42,-.32),part('box',0x6e4f2d,.12,.9,.12,-.42,.42,.32),part('box',0x6e4f2d,.12,.9,.12,.42,.42,.32),part('box',0x9a7444,1.05,.12,.16,0,1.02,-.34));return g}
function engineM(){const g=new N.Group();g.add(part('box',0x454b52,1.25,.8,1.05,0,.48,0,.4,.8),part('cyl',0x737d87,.42,.22,.42,0,.98,0,.35,.8),part('cyl',0x30363d,.13,.9,.13,0,-.08,.25,.35,.8),part('box',0xb94c32,.75,.16,.82,0,.92,0,.45,.5));for(const x of[-.48,.48])g.add(part('cyl',0x9da3aa,.08,.68,.08,x,.45,0,.3,.85));return g}
function workshopM(){const g=table();g.add(part('box',0x59616b,.7,.12,.45,0,1.12,0,.45,.75),part('cyl',0xd8b04a,.12,.1,.12,.35,1.22,.1,.3,.8));for(let i=0;i<3;i++)g.add(part('box',[0x9da3aa,0x6e4f2d,0x737b84][i],.12,.42,.12,-.4+i*.38,1.35,.05,.4,.7));return g}
function sprinklerM(){const g=new N.Group();g.add(part('cyl',0x59616b,.28,.65,.28,0,.34,0,.35,.8),part('cyl',0x8fd7f2,.32,.08,.32,0,.72,0,.25,.1),part('cyl',0x737b84,.12,.5,.12,0,1,0,.3,.8));for(let i=0;i<4;i++){const a=i*Math.PI/2;const q=part('box',0x8fd7f2,.55,.06,.08,Math.cos(a)*.28,1.25,Math.sin(a)*.28,.25,.2);q.rotation.y=-a}return g}
function harvestStorageM(){const g=storageM();g.add(part('box',0x4b7a2e,.85,.06,.58,0,.88,0,.5));return g}
function helmM(){const g=new N.Group();g.add(part('cyl',0x6e4f2d,.12,.8,.12,0,.45,0,.4,.8),part('tor',0x9a7444,.72,.065,.72,0,.9,0,.4,.8));for(let i=0;i<6;i++){const a=i*Math.PI/3;g.add(part('box',0x5e4224,.08,.55,.08,Math.cos(a)*.32,1.12,Math.sin(a)*.32,.35,.8))}g.add(part('cyl',0xd8b04a,.18,.08,.18,0,1.3,0,.3,.8));return g}
function smallBoatM(level=1){const g=new N.Group(),wood=level>=2?0x785331:0x8a6038,light=0xb58a55,metal=0x68727c;const shape=new N.Shape();shape.moveTo(0,-1.48);shape.lineTo(-.34,-1.2);shape.lineTo(-.58,-.68);shape.lineTo(-.62,.72);shape.lineTo(-.42,1.18);shape.lineTo(0,1.38);shape.lineTo(.42,1.18);shape.lineTo(.62,.72);shape.lineTo(.58,-.68);shape.lineTo(.34,-1.2);shape.closePath();const hull=new N.Mesh(new N.ExtrudeGeometry(shape,{depth:.25,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.035,bevelThickness:.035}),pm(wood,.88));hull.rotation.x=Math.PI/2;hull.position.y=.42;hull.castShadow=hull.receiveShadow=true;g.add(hull);g.add(part('box',0x5e4224,.12,.08,2.1,-.57,.64,0),part('box',0x5e4224,.12,.08,2.1,.57,.64),part('box',light,.82,.09,.17,0,.62,.28),part('box',wood,.82,.09,.17,0,.62,-.62));for(const x of[-.43,.43]){const o=part('box',0x6e4f2d,.08,.08,1.1,x,.67,-.12);o.rotation.y=x>0?-.08:.08}g.add(part('box',0x6e4f2d,.88,.09,.17,0,.67,.93));g.add(part('cyl',0x6e4f2d,.08,.58,.08,0,.9,.82,.4,.8),part('tor',0x9a7444,.52,.045,.52,0,1.2,.82,.4,.8));for(let i=0;i<4;i++){const a=i*Math.PI/2;g.add(part('box',0x5e4224,.06,.34,.06,Math.cos(a)*.23,1.2,.82+Math.sin(a)*.23,.35,.8))}if(level>=2){for(const x of[-.52,.52])g.add(part('box',metal,.045,.045,1.9,x,.72,0,.35,.85));g.add(part('box',metal,.78,.055,.12,0,.72,-.78,.35,.85));}if(level>=3){g.add(part('box',0x343a40,.48,.42,.48,0,.67,1.12,.35,.85),part('box',0xaeb7bf,.3,.08,.2,0,.91,1.12,.28,.8));const shaft=part('cyl',0x7a858c,.075,.55,.075,0,.32,1.38,.35,.8);shaft.rotation.x=Math.PI/2;g.add(shaft);const prop=part('tor',0x8c969e,.25,.035,.25,0,.28,1.61,.3,.85);prop.rotation.x=Math.PI/2;g.add(prop)}g.userData.smallBoat=true;g.userData.boatLevel=level;return g}
function torchM(){const g=new N.Group();g.add(part('cyl',0x5e4224,.22,.08,.22,0,.04,0,.9),part('cyl',0x6e4f2d,.12,1.02,.12,0,.55,0,.9));const bar=part('cyl',0x8a6439,.1,.34,.1,0,1.02,0,.9);bar.rotation.z=Math.PI/2;g.add(bar);const flame=new N.Mesh(new N.ConeGeometry(.14,.36,6),new N.MeshStandardMaterial({color:0xffa33a,emissive:0xff5b14,emissiveIntensity:1.15,roughness:.72}));flame.position.set(0,1.26,0);flame.castShadow=false;g.add(flame);const core=new N.Mesh(new N.SphereGeometry(.065,6,5),new N.MeshStandardMaterial({color:0xffe08a,emissive:0xffa52b,emissiveIntensity:1.35}));core.position.set(0,1.16,.015);g.add(core);const light=new N.PointLight(0xffbf73,.25,7,2);light.position.set(0,1.25,.02);light.castShadow=false;g.add(light);g.userData.torchLight=light;return g}
const MK=[tile,table,fence,wallM,winM,doorM,pillarM,stairsM,floorM,sorterM,purifierM,grillM,researchM,storageM,smelterM,netM,plotM,sailM,anchorM,potM,juicerM,dryRackM,torchM];MK.push(roofM,balconyM,furnitureM,engineM,workshopM,sprinklerM,harvestStorageM,helmM,smallBoatM);const mk=(t,meta={})=>bake((t===31?smallBoatM(meta.boatLevel||1):(MK[t]||table)()));

// ===== RAKIT =====
const TS=3,raft=new N.Group(),cells=new Map(),cellSamples=[],cellCoordSum={x:0,z:0},props=[],fences=[],floors=new Set(),decks=new Set(),floorMeshes=new Map(),deckMeshes=new Map(),doors=[],sorters=[],cen=V(1.5,0,1.5),rs={vy:0,vp:0,vr:0};S.add(raft);
window.RAFT_PROP_SYNC=Object.freeze({id(p){return p&&Number.isFinite(p.t)&&Number.isFinite(p.x)&&Number.isFinite(p.z)?`${p.t}:${Number(p.level)||0}:${Number(p.x).toFixed(3)}:${Number(p.z).toFixed(3)}`:null},update(id,serverProp){if(typeof id!=='string'||!serverProp)return false;const local=props.find(p=>this.id(p)===id);if(!local)return false;for(const key of ['storage','crop','job','dryJob','cook','tank'])if(Object.prototype.hasOwnProperty.call(serverProp,key))local[key]=serverProp[key]&&typeof serverProp[key]==='object'?JSON.parse(JSON.stringify(serverProp[key])):serverProp[key];if(activeStationProp===local){if(local.t===13||local.t===29)renderStorage();else renderStation()}return true}});
function addCell(i,j){const key=i+','+j;if(cells.has(key))return;const g=bake(tile());g.position.set(i*TS,0,j*TS);raft.add(g);cells.set(key,g);cellCoordSum.x+=i;cellCoordSum.z+=j;for(const[dx,dz]of[[-1.3,-1.3],[1.3,-1.3],[-1.3,1.3],[1.3,1.3]])cellSamples.push({x:i*TS+dx,z:j*TS+dz,h:0});const n=cells.size;cen.set(cellCoordSum.x/n*TS,0,cellCoordSum.z/n*TS)}
[[0,0],[1,0],[0,1],[1,1]].forEach(a=>addCell(...a));
const base=(x,z)=>cells.has(Math.round(x/TS)+','+Math.round(z/TS))?raft.position.y+.19+x*Math.sin(raft.rotation.z)-z*Math.sin(raft.rotation.x):null;
const ground=(x,z,yr=1e9)=>{const b=base(x,z);if(b==null)return null;const rel=yr-b,k=Math.round(x/TS)+','+Math.round(z/TS);let h=0;
if(floors.has(k)&&3<=rel+.55)h=3;if(decks.has(k)&&6<=rel+.55)h=6;
for(const p of props)if(p.t==7&&p.k==k){const u=(x-p.x)*p.dx+(z-p.z)*p.dz,v=(z-p.z)*p.dx-(x-p.x)*p.dz;if(Math.abs(v)>1.4||Math.abs(u)>1.5)continue;const n=Math.min(5,Math.max(0,Math.floor((u+1.5)/.5))),s=(n+1)*.5+(p.level||0)*3;if(s<=rel+.55&&s>h)h=s}
return b+h};

// ===== BARANG HANYUT =====
const ItemSystem=window.RAFT_ITEM_SYSTEM, NM=Object.fromEntries(Object.entries(window.RAFT_ITEMS.items).map(([id,item])=>[id,(item.icon||'📦')+' '+item.name]));
const IT=[
[()=>{const g=new N.Group(),w=(sx,sz,x,y,z,r,i)=>{const b=new N.Mesh(GE.box,WM[i]);b.scale.set(sx,.09,sz);b.position.set(x,y,z);b.rotation.y=r;b.castShadow=true;g.add(b)};w(.28,1.8,0,0,0,.03,0);w(.26,1.3,.3,0,.25,-.05,1);w(.9,.2,.12,.09,-.5,0,2);for(const x of[-.15,.15,.38])g.add(part('cyl',0x2a2a2a,.03,.02,.03,x,.15,-.5,.5,.8));return g},{kayu:[2,3]},4],
[()=>{const g=new N.Group();g.add(part('cyl',0xa8322a,.62,.95,.62,0,.2,0,.55,.25),part('cyl',0x8c2a24,.66,.05,.66,0,.68,0,.5,.3),part('cyl',0x222222,.08,.04,.08,.15,.7,.1));for(const y of[-.12,.2,.52]){const t=new N.Mesh(GE.tor,new N.MeshStandardMaterial({color:0x3b3f44,roughness:.4,metalness:.85}));t.rotation.x=Math.PI/2;t.scale.set(.64,.64,.9);t.position.y=y;t.castShadow=true;g.add(t)}return g},{kayu:[3,4],besi:[1,2],plastik:[1,2],kelapa:[0,1]},2],
[()=>{const o=new N.Group(),g=new N.Group(),mt=new N.MeshStandardMaterial({color:0xa8dcf5,roughness:.05,transparent:true,opacity:.65}),b=new N.Mesh(GE.cyl,mt),n=new N.Mesh(GE.cyl,mt);b.scale.set(.2,.34,.2);n.scale.set(.09,.14,.09);n.position.y=.24;g.add(b,n,part('cyl',0x2a7fd0,.1,.05,.1,0,.33),part('cyl',0x2f9d4a,.205,.1,.205,0,0,0,.6));g.rotation.z=1.5;g.position.y=.1;o.add(g);return o},{plastik:[2,3]},4],
[()=>{const g=new N.Group();g.add(part('box',0x6f4a33,.7,.07,.5,0,0,0,.9,.6),part('box',0x5b5f64,.5,.05,.35,.1,.06,.05,.5,.9));for(const[x,z]of[[-.25,-.18],[.25,.18]])g.add(part('cyl',0x3a3d42,.06,.05,.06,x,.07,z,.4,.9));const p=part('cyl',0x7a5a46,.12,.7,.12,-.2,.1,.1,.8,.6);p.rotation.z=Math.PI/2;g.add(p);return g},{besi:[2,3]},3],
[()=>{const g=new N.Group();g.add(part('box',0x4b7a2e,.03,.03,1.5,0,0,0,.8));for(let i=0;i<9;i++){const z=-.65+i*.16;for(const s of[-1,1]){const l=part('box',i%2?0x3f8a35:0x2f7a2b,.45-Math.abs(i-4)*.025,.012,.07,s*.22,.02,z,.7);l.rotation.y=s*.5;l.rotation.z=s*.15;g.add(l)}}return g},{daun:[3,4]},4],
[()=>{const g=new N.Group();g.add(part('sph',0x6b4a2c,.42,.46,.42,0,.12,0,1));for(const[x,z]of[[-.07,.19],[.07,.19],[0,.15]])g.add(part('sph',0x2a1a10,.05,.05,.04,x,.2,z,.9));return g},{kelapa:[1,2]},2],
[()=>{const g=new N.Group(),b=new N.Mesh(GE.box,WM[1]);b.scale.set(.82,.4,.52);b.position.y=.1;b.castShadow=true;g.add(b);const l=new N.Mesh(GE.box,WM[0]);l.scale.set(.86,.14,.56);l.position.y=.37;l.castShadow=true;g.add(l);for(const x of[-.3,.3])g.add(part('box',0xc9a13b,.07,.6,.58,x,.2,0,.3,.95));g.add(part('box',0xc9a13b,.12,.14,.05,0,.3,.29,.3,.95),part('box',0x2a1a10,.03,.05,.02,0,.3,.32));for(const x of[-.43,.43])for(const z of[-.28,.28])g.add(part('sph',0xc9a13b,.06,.06,.06,x,.37,z,.3,.95));return g},{kayu:[3,5],besi:[2,3],plastik:[2,3],tali:[1,2],kelapa:[0,2]},1.5],
[()=>{const g=new N.Group(),b=new N.Mesh(GE.box,WM[2]);b.scale.set(.7,.6,.7);b.position.y=.15;b.castShadow=true;g.add(b);for(const x of[-.34,.34])for(const z of[-.34,.34])g.add(part('box',0x6e4f2d,.08,.62,.08,x,.15,z));for(const y of[-.12,.42])g.add(part('box',0x6e4f2d,.74,.07,.74,0,y,0));const d=part('box',0x6e4f2d,.9,.07,.04,0,.15,.36);d.rotation.z=.8;g.add(d);return g},{kayu:[4,6],besi:[1,2],tali:[0,1]},2],
[()=>{const g=new N.Group();g.add(part('cyl',0x2d6fc7,.58,.95,.58,0,.2,0,.4,.1),part('cyl',0x2461ae,.6,.05,.6,0,.68,0,.4),part('cyl',0xf0f0f0,.1,.04,.1,.15,.71,.1,.5));for(const y of[-.1,.2,.5]){const t=new N.Mesh(GE.tor,new N.MeshStandardMaterial({color:0x2461ae,roughness:.45}));t.rotation.x=Math.PI/2;t.scale.set(.58,.58,.7);t.position.y=y;g.add(t)}return g},{plastik:[3,4],kayu:1},2],
[()=>{const g=new N.Group();g.add(part('box',0x4b5d3a,.8,.42,.5,0,.1,0,.6,.2),part('box',0x3a4a2d,.82,.06,.52,0,.33,0,.6),part('box',0x2b2b2b,.18,.03,.04,0,.2,.26,.4,.8),part('box',0xd9d3b8,.22,.1,.01,.2,.12,.255,.9));for(const x of[-.3,.3])g.add(part('box',0x2b2b2b,.04,.05,.55,x,.38,0,.4,.8));return g},{kelapa:[2,3],tali:[1,2],besi:[1,2],daun:[1,2]},2],
[()=>{const g=new N.Group();for(let i=0;i<8;i++)g.add(part('box',0x8fa384,.012,.012,1.1,-.52+i*.15,0,0,1),part('box',0x8fa384,1.1,.012,.012,0,0,-.52+i*.15,1));for(const[x,z]of[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5],[0,-.52]])g.add(part('sph',0xe8772e,.09,.09,.09,x,.03,z,.5));return g},{tali:[2,3],plastik:[1,2]},2],
[()=>{const g=new N.Group(),m=new N.MeshStandardMaterial({color:0x6fa0c0,roughness:.35,metalness:.2}),b=new N.Mesh(GE.sph,m);b.scale.set(.85,.16,.3);b.position.y=.06;g.add(b);
const w=part('sph',0xd7e8f1,.7,.12,.2,0,.04,.04,.4);g.add(w);const tl=new N.Mesh(new N.ConeGeometry(.17,.3,4),new N.MeshStandardMaterial({color:0x5a8aab,roughness:.5}));tl.rotation.z=Math.PI/2;tl.rotation.y=Math.PI/4;tl.scale.set(1,1,.3);tl.position.set(.5,.06,0);g.add(tl);
g.add(part('sph',0x111111,.06,.05,.06,-.28,.15,.07),part('sph',0x4a7a99,.2,.1,.2,0,.2,0,.5));return g},{ikan:[1,2]},3.5],
[()=>{const g=new N.Group();g.add(part('cyl',0xc9ced6,.3,.4,.3,0,.15,0,.35,.8),part('cyl',0xd23b2e,.31,.2,.31,0,.15,0,.6,.1),part('cyl',0x8a8f98,.33,.03,.33,0,.36,0,.4,.8),part('cyl',0x8a8f98,.33,.03,.33,0,-.05,0,.4,.8));return g},{kaleng:[1,2]},1.6],
[()=>{const g=new N.Group();g.add(part('sph',0xf0b9c4,.5,.16,.4,0,.05,0,.5));for(let i=-2;i<=2;i++){const r=part('box',0xd88fa0,.03,.05,.36,i*.08,.12,0,.6);r.rotation.y=i*.2;g.add(r)}return g},{kerang:[1,2]},1.4]];


const mkDrum=(c1,c2,rc,rust)=>()=>{const g=new N.Group(),dk=pm(0x3b3f44,.35,.85);
g.add(part('cyl',c1,.62,.95,.62,0,.2,0,.5,.3),part('cyl',c2,.66,.06,.66,0,.7,0,.45,.35),part('cyl',c2,.66,.06,.66,0,-.3,0,.45,.35),part('cyl',rc,.5,.03,.5,0,.74,0,.5,.3),part('cyl',0x222222,.09,.05,.09,.16,.76,.1),part('cyl',0x999999,.05,.06,.05,.16,.77,.1,.3,.8));
for(const y of[-.12,.2,.52]){const t=new N.Mesh(GE.tor,dk);t.rotation.x=Math.PI/2;t.scale.set(.64,.64,.9);t.position.y=y;t.castShadow=true;g.add(t)}
if(rust)for(let i=0;i<5;i++){const a=i*1.3+.4,y=-.1+((i*37)%5)*.14,p=part('sph',0x7a4a24,.1+((i*13)%3)*.03,.07,.02,Math.cos(a)*.31,y,Math.sin(a)*.31,.95);p.lookAt(Math.cos(a)*2,y,Math.sin(a)*2);g.add(p)}return g};
IT[1][0]=mkDrum(0xa8322a,0x8c2a24,0x6e1f1a,1);IT[8][0]=mkDrum(0x2d6fc7,0x2461ae,0x1d4f8f,0);
IT[2][0]=()=>{const o=new N.Group(),g=new N.Group(),gl=new N.MeshStandardMaterial({color:0xa8dcf5,roughness:.05,metalness:.1,transparent:true,opacity:.55}),wt=new N.MeshStandardMaterial({color:0x3aa0e0,roughness:.1,transparent:true,opacity:.6}),b=new N.Mesh(GE.cyl,gl),sh=new N.Mesh(new N.CylinderGeometry(.04,.1,.1,18),gl),nk=new N.Mesh(GE.cyl,gl),w=new N.Mesh(GE.cyl,wt);
b.scale.set(.2,.34,.2);sh.position.y=.2;nk.scale.set(.075,.12,.075);nk.position.y=.3;w.scale.set(.185,.14,.185);w.position.y=-.08;
g.add(b,sh,nk,w,part('cyl',0xf2f2f2,.206,.12,.206,0,.02,0,.7),part('cyl',0x2a7fd0,.208,.03,.208,0,.02,0,.6),part('cyl',0x2f9d4a,.1,.05,.1,0,.37,0,.6),part('cyl',0x2f9d4a,.085,.015,.085,0,.33,0,.6));g.rotation.z=1.5;g.position.y=.1;o.add(g);return o};
IT[5][0]=()=>{const g=new N.Group(),b=new N.Mesh(new N.IcosahedronGeometry(.25,2),pm(0x6b4a2c,.95,0));b.scale.set(1,1.08,1);b.position.y=.12;b.castShadow=true;g.add(b);
for(let i=0;i<3;i++){const r=new N.Mesh(GE.tor,pm(0x4e341d,1,0));r.scale.set(.5,.5,.5);r.position.y=.12;r.rotation.y=i*1.047;g.add(r)}
for(const[x,z]of[[-.07,.23],[.07,.23],[0,.2]])g.add(part('sph',0x2a1a10,.05,.05,.04,x,.2,z,.9));return g};
IT[11][0]=()=>{const g=new N.Group(),fn=new N.MeshStandardMaterial({color:0x4d7fa0,roughness:.5,side:N.DoubleSide}),b=new N.Mesh(GE.sph,pm(0x6fa0c0,.3,.25));b.scale.set(.95,.2,.32);b.position.y=.07;b.castShadow=true;g.add(b);
const w=new N.Mesh(GE.sph,pm(0xe3eef4,.35,.1));w.scale.set(.86,.12,.24);w.position.set(0,.01,.02);g.add(w);
for(let i=0;i<5;i++){const x=-.25+i*.12,hy=.07+.1*Math.sqrt(Math.max(0,1-(x/.475)*(x/.475)));g.add(part('box',0x35617f,.035,.012,.26,x,hy+.005,0,.5))}
const df=new N.Mesh(new N.ConeGeometry(.1,.2,4),fn);df.scale.z=.15;df.position.set(.02,.25,0);g.add(df);
for(const s of[-1,1]){const t=new N.Mesh(GE.box,fn);t.scale.set(.22,.01,.09);t.position.set(.54,.07,s*.07);t.rotation.y=-s*.5;g.add(t);const pf=new N.Mesh(GE.box,fn);pf.scale.set(.14,.01,.07);pf.position.set(-.15,.03,s*.2);pf.rotation.set(0,s*.5,s*.4);g.add(pf);
g.add(part('sph',0xffffff,.07,.07,.05,-.36,.11,s*.13,.3),part('sph',0x050505,.04,.04,.03,-.375,.11,s*.145,.2))}return g};
IT[12][0]=()=>{const g=new N.Group(),mt=pm(0xc9ced6,.3,.85);g.add(part('cyl',0xc9ced6,.3,.4,.3,0,.15,0,.3,.85),part('cyl',0xd23b2e,.31,.22,.31,0,.15,0,.55,.1),part('cyl',0xf2f2f2,.312,.04,.312,0,.2,0,.5,.1));
for(const y of[-.04,.34])g.add(part('cyl',0x9aa0a8,.33,.03,.33,0,y,0,.35,.85),part('cyl',0x8a8f98,.27,.02,.27,0,y+(y>0?.015:-.015),0,.35,.85));
const tr=new N.Mesh(GE.tor,mt);tr.scale.set(.12,.12,.12);tr.position.set(.05,.37,0);tr.rotation.x=Math.PI/2;g.add(tr);return g};
IT[13][0]=()=>{const g=new N.Group(),m1=pm(0xf0b9c4,.45,0),m2=pm(0xd88fa0,.55,0),fan=new N.Mesh(new N.CylinderGeometry(.45,.45,.1,20,1,false,0,Math.PI),m1);fan.position.set(-.2,.05,0);fan.scale.z=.9;fan.castShadow=true;g.add(fan);
for(let i=-4;i<=4;i++){const a=i*.34,r=new N.Mesh(GE.box,m2);r.scale.set(.44,.03,.04);r.position.set(-.2+Math.cos(a)*.23,.11,Math.sin(a)*.23*.9);r.rotation.y=-a;g.add(r)}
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
const itemCullFrustum=new N.Frustum(),itemCullProjection=new N.Matrix4(),itemCullSphere=new N.Sphere(V(),1.2);let itemCullAt=0;
function makePickupStone(color=0x77828b){const g=new N.Group(),m=pm(color,.96,.02);for(const [x,y,z,sx,sy,sz,ry] of [[-.2,.04,0,.48,.32,.4,.2],[.18,.05,.08,.38,.28,.34,-.3],[.02,.17,-.12,.28,.24,.25,.5]]){const o=new N.Mesh(new N.IcosahedronGeometry(.5,1),m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.y=ry;o.castShadow=true;g.add(o)}return g}
function makePickupSack(color=0xc5a878){const g=new N.Group(),cloth=pm(color,.96,0),seam=pm(0x755a38,.9,0),body=new N.Mesh(new N.SphereGeometry(.5,12,9),cloth);body.scale.set(.42,.28,.34);body.position.y=.12;body.castShadow=true;g.add(body);g.add(part('cyl',color,.2,.12,.2,0,.31,0,.95));for(let i=-2;i<=2;i++)g.add(part('box',0x8f754e,.018,.012,.48,i*.09,.1,0,.95));g.add(part('cyl',0x755a38,.035,.16,.035,0,.39,0,.9));return g}
function makePickupSeaweed(){const g=new N.Group(),green=pm(0x286f42,.9,0),light=pm(0x5a9b50,.86,0);for(let i=0;i<5;i++){const x=(i-2)*.12,z=Math.sin(i*1.7)*.12,curve=new N.CatmullRomCurve3([V(x,0,z),V(x-.08,.22,z+.08),V(x+.1,.48,z+.16),V(x+.02,.72,z+.12)]),stem=new N.Mesh(new N.TubeGeometry(curve,10,.018,5,false),green);g.add(stem);const leaf=part('box',i%2?0x397f47:0x55994b,.12,.018,.38,x+.08,.32,z+.12,.85);leaf.rotation.set(.2,(i-2)*.28,(i%2?.35:-.35));g.add(leaf)}g.add(part('box',0x2e6a3b,.62,.05,.3,0,.04,0,.9));return g}
function makePickupOre(copper=false){const g=makePickupStone(copper?0x794b37:0x505a62),metal=pm(copper?0xc77b43:0xb6c0c8,.34,.86);for(let i=0;i<4;i++){const a=i*1.61+.3,o=part('sph',copper?0xc77b43:0xb7c1ca,.12,.055,.09,Math.cos(a)*.22,.12+(i%2)*.08,Math.sin(a)*.18,.35,.85);o.rotation.y=a;g.add(o)}g.scale.setScalar(.92);return g}
function makePickupBotanical(){const g=new N.Group(),stem=pm(0x4d873f,.9,0),petal=pm(0xf0b9c4,.55,0),gold=pm(0xe5b848,.55,0);for(let i=0;i<3;i++){const x=(i-1)*.2;const s=part('cyl',0x4d873f,.025,.48,.025,x,.2,0,.8);s.rotation.z=(i-1)*-.28;g.add(s);for(let j=0;j<5;j++){const a=j*Math.PI*2/5,o=new N.Mesh(new N.SphereGeometry(.5,8,6),petal);o.position.set(x+Math.cos(a)*.12,.47+Math.sin(a)*.025,Math.sin(a)*.12);o.scale.set(.1,.045,.16);o.rotation.y=-a;g.add(o)}g.add(part('sph',0xe5b848,.09,.08,.09,x,.49,0,.5))}for(let i=0;i<2;i++)g.add(part('box',0x55934d,.14,.025,.34,-.2+i*.4,.2,.06,.85));return g}
function makePickupFruit(){const g=new N.Group();for(const [x,z,c] of [[-.2,0,0xd68b36],[.13,.08,0x7fb548],[.03,-.16,0xc9a34f]]){const o=part('sph',c,.25,.24,.24,x,.16,z,.58);o.rotation.z=.15;g.add(o)}for(const x of[-.12,.14]){const l=part('box',0x438448,.08,.025,.3,x,.35,0,.8);l.rotation.z=x<0?-.45:.45;g.add(l)}return g}
function makeDroppedItemMesh(id){const known={kayu:()=>IT[0][0](),plastik:()=>IT[2][0](),besi:()=>IT[3][0](),daun:()=>IT[4][0](),batu:()=>makePickupStone(),pasir:()=>makePickupSack(0xcbb58d),tanahliat:()=>makePickupSack(0xa87962),rumputlaut:makePickupSeaweed,bijihbesi:()=>makePickupOre(false),bijihtembaga:()=>makePickupOre(true),bulu:makePickupBotanical,bunga:makePickupBotanical,seedkentang:makePickupFruit,seedbit:makePickupFruit,seednanas:makePickupFruit,seedsemangka:makePickupFruit,seedmangga:makePickupFruit,nanas:makePickupFruit,mangga:makePickupFruit,semangka:makePickupFruit,kentang:makePickupFruit,bit:makePickupFruit};const meta=ItemSystem.ITEMS[id]||{},factory=known[id];let model=factory?factory():null;if(!model){const cat=meta.category;model=cat==='food'?makePickupFruit():cat==='plant'?makePickupBotanical():cat==='mineral'||cat==='rare'?makePickupStone(0x73787e):makePickupSack(0x9b8058)}model.scale.multiplyScalar(.72);model.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});model.userData.itemId=id;return model}
window.RAFT_ITEM_DROPS=Object.freeze({upsert(drop){if(!drop||typeof drop.id!=='string'||!ItemSystem.isItemId(drop.itemId)||!Number.isFinite(drop.x)||!Number.isFinite(drop.y)||!Number.isFinite(drop.z))return false;const existing=items.find(it=>it.serverDropId===drop.id);if(existing){existing.dropQuantity=drop.quantity;existing.floating=drop.floating===true;if(existing.floating){existing.netTarget={x:drop.x,z:drop.z};if(Number.isFinite(drop.vx))existing.vx=drop.vx;if(Number.isFinite(drop.vz))existing.vz=drop.vz}else{existing.p.set(drop.x,drop.y,drop.z);existing.m.position.copy(existing.p)}return true}const p=V(drop.x,drop.y,drop.z),m=makeDroppedItemMesh(drop.itemId);m.position.copy(p);S.add(m);items.push({m,p,k:-1,ph:rnd(0,6),h:0,dropId:drop.itemId,dropQuantity:drop.quantity,floating:drop.floating===true,vx:Number.isFinite(drop.vx)?drop.vx:0,vz:Number.isFinite(drop.vz)?drop.vz:0,serverDropId:drop.id,serverDropPending:false});return true},remove(id){const index=items.findIndex(it=>it.serverDropId===id);if(index<0)return false;S.remove(items[index].m);items.splice(index,1);return true},sync(drops){const seen=new Set();for(const drop of Array.isArray(drops)?drops:[])if(window.RAFT_ITEM_DROPS.upsert(drop))seen.add(drop.id);for(let i=items.length-1;i>=0;i--){const it=items[i];if(it.serverDropId&&!seen.has(it.serverDropId)&&!it.hooked&&!it.serverDropPending){S.remove(it.m);items.splice(i,1)}}return seen.size},clearLocal(){for(let i=items.length-1;i>=0;i--)if(!items[i].serverDropId){S.remove(items[i].m);items.splice(i,1)}},setPending(id,value){const item=items.find(it=>it.serverDropId===id);if(!item)return false;item.serverDropPending=!!value;if(!value)item.hooked=0;return true}});
function spawn(init){if(window.RAFT_ITEM_TX?.online())return false;let r=Math.random()*IT.reduce((a,b)=>a+b[2],0),k=0;while(r>IT[k][2])r-=IT[k++][2];const m=bake(IT[k][0]());const base=init?cen:P.p,angle=Math.random()*Math.PI*2,radius=init?rnd(18,48):rnd(22,38),p=V(base.x+Math.cos(angle)*radius,0,base.z+Math.sin(angle)*radius);m.position.copy(p);m.rotation.y=rnd(0,6.28);m.traverse(o=>{o.castShadow=false});S.add(m);items.push({m,p,k,ph:rnd(0,6),h:0,vx:-.25-Math.random()*.42,vz:rnd(-.32,.32)})}
for(let i=0;i<LOCAL_ITEM_INITIAL;i++)spawn(1);
// ===== HIU =====
const shark=new N.Group();shark.add(part('sph',0x3c4650,.8,.5,2.4,0,-.25,0,.5),(()=>{const f=new N.Mesh(new N.ConeGeometry(.22,.75,4),new N.MeshStandardMaterial({color:0x4a5560,roughness:.5}));f.position.set(0,.2,-.1);f.rotation.x=-.2;return f})());S.add(shark);shark.position.set(14,0,0);let sa=0,bite=0,lunge=0;const localSharkVelocity={x:0,z:0},localSharkMotionPos={x:14,z:0,ry:0};shark.clear();
const SK=(()=>{const L=4.6,zU=u=>L/2-u*L,pf=u=>u<.3?Math.pow(Math.sin(u/.3*1.5708),.7):1-Math.pow((u-.3)/.7,1.35)*.93,RY=u=>.5*pf(u),RX=u=>.42*pf(u),
sk=new N.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.05}),fm=new N.MeshStandardMaterial({color:0x3a5264,roughness:.5,side:N.DoubleSide}),wtz=new N.MeshStandardMaterial({color:0xf2efe6,roughness:.3}),bl=new N.MeshStandardMaterial({color:0x050505,roughness:.1,metalness:.5}),eyeM=new N.MeshStandardMaterial({color:0x2a0606,emissive:0xff2410,emissiveIntensity:.95,roughness:.15}),scM=new N.MeshStandardMaterial({color:0x7a3535,roughness:.7}),gm2=new N.MeshStandardMaterial({color:0x2a3138});
const body=(u0,u1,n)=>{const M=24,P=[],Cc=[],I=[],d=new N.Color(0x2c404e),l=new N.Color(0xe6eef3),c=new N.Color();
for(let i=0;i<=n;i++){const u=u0+(u1-u0)*i/n,ry=Math.max(RY(u),.004),rx=Math.max(RX(u),.004),z=zU(u)-zU(u0);for(let j=0;j<M;j++){const a=j/M*6.2832,s=Math.sin(a);P.push(Math.cos(a)*rx,s*ry,z);c.copy(l).lerp(d,cp((s+.55)/.5,0,1));const hn=.9+.2*(Math.abs(Math.sin(i*12.9+j*78.2)*43758.5)%1);Cc.push(c.r*hn,c.g*hn,c.b*hn)}}
for(let i=0;i<n;i++)for(let j=0;j<M;j++){const a=i*M+j,b=i*M+(j+1)%M,e=(i+1)*M+j,f=(i+1)*M+(j+1)%M;I.push(a,e,b,b,e,f)}
const g=new N.BufferGeometry();g.setAttribute('position',new N.Float32BufferAttribute(P,3));g.setAttribute('color',new N.Float32BufferAttribute(Cc,3));g.setIndex(I);g.computeVertexNormals();const m=new N.Mesh(g,sk);m.castShadow=true;return m};
const fin=(f,dep,rot)=>{const s=new N.Shape();f(s);const g=new N.ExtrudeGeometry(s,{depth:dep,bevelEnabled:false,curveSegments:10});g.translate(0,0,-dep/2);if(rot=='y')g.rotateY(Math.PI/2);else g.rotateX(Math.PI/2);const m=new N.Mesh(g,fm);m.castShadow=true;return m};
const gA=new N.Group(),gB=new N.Group(),gC=new N.Group();gA.position.z=zU(0);gA.add(body(0,.45,20));gB.position.z=-.45*L;gB.add(body(.45,.75,12));gC.position.z=-.3*L;gC.add(body(.75,1,10));gA.add(gB);gB.add(gC);shark.add(gA);
const df=fin(s=>{s.moveTo(0,0);s.quadraticCurveTo(.12,.32,.38,.7);s.quadraticCurveTo(.3,.3,.55,0)},.035,'y');df.position.set(0,RY(.38)*.9,-.38*L);df.scale.setScalar(1.3);gA.add(df);
const rearDorsal=fin(s=>{s.moveTo(0,0);s.quadraticCurveTo(.08,.16,.24,.34);s.quadraticCurveTo(.2,.12,.34,0)},.025,'y');rearDorsal.position.set(0,RY(.73)*.9,-.73*L);rearDorsal.scale.setScalar(.72);gA.add(rearDorsal);
for(const sx of[-1,1]){const m=fin(s=>{s.moveTo(0,.12);s.quadraticCurveTo(.35,.05,.78,-.62);s.quadraticCurveTo(.42,-.2,.1,-.28)},.03,'x');m.position.set(sx*RX(.3)*.85,-RY(.3)*.55,-.28*L);m.rotation.z=sx*-.55;m.scale.set(sx*1.3,1.3,1.3);gA.add(m);
const pelvic=fin(s=>{s.moveTo(0,.02);s.quadraticCurveTo(.14,.1,.34,.28);s.quadraticCurveTo(.26,.04,.38,-.2);s.quadraticCurveTo(.16,-.08,0,.02)},.02,'x');pelvic.position.set(sx*RX(.68)*.78,-RY(.68)*.62,-.68*L);pelvic.scale.set(sx*.68,.68,.68);gA.add(pelvic);

const e=new N.Mesh(GE.sph,eyeM);e.scale.setScalar(.1);e.position.set(sx*RX(.13)*.93,RY(.13)*.28,-.13*L);gA.add(e);const pu=new N.Mesh(GE.sph,bl);pu.scale.set(.05,.075,.045);pu.position.set(sx*(RX(.13)*.93+.05),RY(.13)*.28,-.13*L+.015);gA.add(pu);
for(let i=0;i<4;i++){const u=.29+i*.016,gl=new N.Mesh(GE.box,gm2);gl.scale.set(.02,.22,.014);gl.position.set(sx*RX(u)*.985,RY(u)*.12,-u*L);gl.rotation.z=sx*.12;gA.add(gl)}
const nostril=new N.Mesh(GE.sph,gm2);nostril.scale.set(.028,.018,.034);nostril.position.set(sx*.08,RY(.045)*.9,-.045*L);gA.add(nostril);
const lp=[];for(let i=0;i<=12;i++){const u=.16+i*.047;lp.push(V(sx*RX(u)*.96,RY(u)*.015,-u*L))}const lateral=new N.Mesh(new N.TubeGeometry(new N.CatmullRomCurve3(lp),20,.009,4,false),gm2);gA.add(lateral)}
const cf=fin(s=>{s.moveTo(0,0);s.quadraticCurveTo(.2,.22,.62,.95);s.quadraticCurveTo(.44,.4,.36,.04);s.quadraticCurveTo(.46,-.25,.5,-.62);s.quadraticCurveTo(.2,-.22,0,0)},.04,'y');cf.position.set(0,0,-.25*L+.05);cf.scale.setScalar(1.25);gC.add(cf);
const jaw=new N.Group();jaw.position.set(0,-.2,-.75);gA.add(jaw);
const jm=new N.Mesh(new N.SphereGeometry(1,18,10,0,6.2832,1.5708,1.5708),new N.MeshStandardMaterial({color:0xe9edef,roughness:.45}));jm.scale.set(.22,.1,.42);jm.position.set(0,-.02,.4);jaw.add(jm);
const inn=new N.Mesh(GE.sph,new N.MeshStandardMaterial({color:0x6a0c14,roughness:.55}));inn.scale.set(.44,.08,1.05);inn.position.set(0,-.25,-.4);gA.add(inn);
{const tg=new N.ConeGeometry(.028,.17,6);tg.translate(0,.085,0);const tmt=new N.MeshStandardMaterial({color:0xf6f2e2,roughness:.22,emissive:0x221a0e}),dm=new N.Object3D(),ra=mrnd(5),rows=[[19,1,0,1],[15,.82,-.09,.78],[11,.62,-.18,.58]],NT=45;
for(const up of[1,0]){const im=new N.InstancedMesh(tg,tmt,NT);let q=0;
for(const[cnt,w,zo,sc]of rows)for(let i=0;i<cnt;i++){const s=i/(cnt-1)*2-1,x=s*.21*w*(up?1:.9),z=-.12-.62*s*s+zo;dm.position.set(x,up?-RY(Math.max(0,-z)/L)*.9-.01:0,up?z:z+.75);dm.rotation.set((up?Math.PI:0)+(ra()-.5)*.25,(ra()-.5)*.3,s*.2);dm.scale.setScalar(sc*(.8+.5*ra())*(up?1:.85));dm.updateMatrix();im.setMatrixAt(q++,dm.matrix)}
im.frustumCulled=false;(up?gA:jaw).add(im)}
const sc2=new N.InstancedMesh(GE.box,scM,18);let q2=0;for(const sx of[-1,1])for(let k=0;k<3;k++)for(let i=0;i<3;i++){const u=.19+k*.045+i*.004,ry=RY(u),rx=RX(u),y=ry*(.15+i*.14),xx=rx*Math.sqrt(Math.max(0,1-(y/ry)*(y/ry)))*.995;dm.position.set(sx*xx,y,-u*L);dm.rotation.set(0,sx*.12,sx*.25);dm.scale.set(.012,.014,.2);dm.updateMatrix();sc2.setMatrixAt(q2++,dm.matrix)}sc2.frustumCulled=false;gA.add(sc2)}
shark.scale.setScalar(1.2);return{a:gA,b:gB,c:gC,jaw}})();
// ===== KAIL JANGKAR =====
const hk=new N.Group(),mt=new N.MeshStandardMaterial({color:0x6c7178,metalness:.85,roughness:.35});
const sh=new N.Mesh(new N.CylinderGeometry(.018,.018,.6,8),mt),ring=new N.Mesh(new N.TorusGeometry(.05,.012,6,12),mt),arc=new N.Mesh(new N.TorusGeometry(.13,.02,8,16,Math.PI*1.1),mt),bar=new N.Mesh(new N.SphereGeometry(.075,12,10),new N.MeshStandardMaterial({color:0xe03a2f,roughness:.4}));
ring.position.y=.33;arc.position.set(-.13,-.3,0);arc.rotation.z=-Math.PI*1.1;bar.position.y=.42;hk.add(sh,ring,arc,bar);
{const f=new N.Mesh(new N.ConeGeometry(.03,.09,5),mt);f.position.set(-.255,-.21,0);f.rotation.z=.35;hk.add(f)}
hk.clear();{const hm=new N.MeshStandardMaterial({color:0xd5dae0,metalness:1,roughness:.16}),cv=new N.CatmullRomCurve3([[0,.4,0],[0,.2,0],[0,-.1,0],[0,-.24,0],[-.035,-.35,0],[-.12,-.41,0],[-.21,-.37,0],[-.265,-.27,0],[-.275,-.17,0],[-.26,-.1,0]].map(p=>V(...p)));
hk.add(new N.Mesh(new N.TubeGeometry(cv,48,.011,8),hm));const eye=new N.Mesh(new N.TorusGeometry(.03,.008,8,16),hm);eye.position.y=.435;hk.add(eye);
const tip=new N.Mesh(new N.ConeGeometry(.011,.05,8),hm);tip.position.set(-.258,-.085,0);tip.rotation.z=.12;hk.add(tip);const bb=new N.Mesh(new N.ConeGeometry(.014,.045,8),hm);bb.position.set(-.245,-.13,0);bb.rotation.z=-.9;hk.add(bb);
const hs=(c,t0)=>{const m=new N.Mesh(new N.SphereGeometry(.05,16,10,0,6.2832,t0,1.5708),new N.MeshStandardMaterial({color:c,roughness:.35,side:N.DoubleSide}));m.scale.y=1.4;m.position.y=.6;hk.add(m)};hs(0xd8362b,0);hs(0xf4f1ea,1.5708);
hk.add(part('cyl',0xf2c230,.012,.12,.012,0,.7,0),part('cyl',0xdddddd,.004,.14,.004,0,.5,0))}
function prong(cv,r,mat,tub=30,rad=8){const g=new N.TubeGeometry(cv,tub,r,rad,false),p=g.attributes.position;for(let i=0;i<=tub;i++){const c=cv.getPointAt(i/tub),k=1-.86*Math.pow(i/tub,1.5);for(let j=0;j<=rad;j++){const q=i*(rad+1)+j;p.setXYZ(q,c.x+(p.getX(q)-c.x)*k,c.y+(p.getY(q)-c.y)*k,c.z+(p.getZ(q)-c.z)*k)}}g.computeVertexNormals();return new N.Mesh(g,mat)}
hk.clear();{const fe=new N.MeshStandardMaterial({color:0xaeb6bf,metalness:1,roughness:.2}),dk=new N.MeshStandardMaterial({color:0x2f343a,metalness:.9,roughness:.4}),lt=new N.MeshStandardMaterial({color:0x4a2f1c,roughness:.85}),ro=new N.MeshStandardMaterial({color:0xc2a672,roughness:1}),ad=(g,m,x,y,z)=>{const o=new N.Mesh(g,m);o.position.set(x,y,z);hk.add(o);return o};
ad(new N.CylinderGeometry(.026,.036,.34,16),fe,0,.05,0);ad(new N.SphereGeometry(.066,20,14),fe,0,-.125,0).scale.y=.85;ad(new N.CylinderGeometry(.05,.05,.03,16),dk,0,-.065,0);
ad(new N.CylinderGeometry(.039,.039,.15,14),lt,0,.09,0);for(let i=0;i<7;i++)ad(new N.TorusGeometry(.04,.006,6,16),ro,0,.03+i*.02,0).rotation.x=Math.PI/2;
ad(new N.CylinderGeometry(.048,.048,.03,16),dk,0,.18,0);ad(new N.CylinderGeometry(.04,.04,.03,16),dk,0,.235,0);ad(new N.TorusGeometry(.045,.011,10,22),fe,0,.29,0);
for(let i=0;i<3;i++){const gp=new N.Group();gp.rotation.y=i*2.0944;hk.add(gp);gp.add(prong(new N.CatmullRomCurve3([V(0,-.12,0),V(.05,-.17,0),V(.13,-.215,0),V(.21,-.18,0),V(.255,-.1,0),V(.265,-.02,0)]),.019,fe))}}
hk.scale.setScalar(.8);hk.traverse(o=>o.castShadow=true);S.add(hk);
const hookRope=renderFx.createRope({radius:COARSE?.012:.01,rings:COARSE?20:28,radialSegments:6});const hookEyelet=V(0,.29,0),hookLineGuide=V(0,.01,-.135);
const ringW=new N.Mesh(new N.RingGeometry(.4,.5,28),new N.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,side:N.DoubleSide}));ringW.rotation.x=-Math.PI/2;ringW.visible=false;S.add(ringW);
const arm=new N.Group(),sk=new N.MeshStandardMaterial({color:0xd9a27c,roughness:.6}),sl=new N.MeshStandardMaterial({color:0x3d5a80,roughness:.9}),sm=(m,sx,sy,sz,x,y,z,rx=0,rz=0)=>{const o=new N.Mesh(GE.cyl,m);o.scale.set(sx,sy,sz);o.position.set(x,y,z);o.rotation.set(rx,0,rz);arm.add(o)};
sm(sk,.085,.5,.07,0,-.01,.3,Math.PI/2);sm(sl,.13,.4,.12,0,-.02,.62,Math.PI/2);{const p=new N.Mesh(GE.box,sk);p.scale.set(.1,.04,.11);p.position.z=-.02;arm.add(p)}
for(let i=0;i<4;i++){const x=-.036+i*.024;sm(sk,.02,.06,.02,x,-.012,-.1,Math.PI/2);sm(sk,.019,.045,.019,x,-.04,-.125)}sm(sk,.022,.06,.022,-.065,0,-.06,Math.PI/2,.5);arm.clear();const skT=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.scale(2,2);g.fillStyle='#d9a587';g.fillRect(0,0,128,128);for(let i=0;i<900;i++){g.fillStyle=`rgba(${120+Math.random()*60|0},${70+Math.random()*40|0},${50+Math.random()*30|0},${.05+Math.random()*.1})`;g.fillRect(Math.random()*128,Math.random()*128,1+Math.random()*2,1+Math.random()*2)}g.strokeStyle='rgba(110,130,170,.12)';g.lineWidth=2;for(let i=0;i<4;i++){g.beginPath();g.moveTo(Math.random()*128,0);g.bezierCurveTo(Math.random()*128,40,Math.random()*128,80,Math.random()*128,128);g.stroke()}const t=new N.CanvasTexture(c);t.encoding=N.sRGBEncoding;t.wrapS=t.wrapT=N.RepeatWrapping;return t})();
const FR=[],TH={},hdl=new N.Group();arm.add(hdl);
{const sk=new N.MeshStandardMaterial({map:skT,color:0xffffff,roughness:.52,emissive:0x2a0f08,emissiveIntensity:.4}),nl=new N.MeshStandardMaterial({color:0xf0d4c8,roughness:.22}),fb=new N.MeshStandardMaterial({color:0x2e4a66,roughness:1,side:N.DoubleSide}),bk=new N.MeshStandardMaterial({color:0x151515,roughness:.5,metalness:.4}),SP=new N.SphereGeometry(1,22,16),
add=(p,g,m,x,y,z,sx=1,sy=1,sz=1)=>{const o=new N.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);return o};
const fa=new N.CylinderGeometry(.043,.03,.5,20);fa.rotateX(Math.PI/2);add(arm,fa,sk,0,-.005,.25);add(arm,SP,sk,0,.004,.2,.04,.036,.14);add(arm,SP,sk,0,0,0,.034,.028,.036);
const sg=new N.CylinderGeometry(.068,.074,.5,22,1,true);sg.rotateX(Math.PI/2);add(arm,sg,fb,0,-.005,.58);add(arm,new N.TorusGeometry(.069,.01,8,24),fb,0,-.005,.33);
add(arm,new N.TorusGeometry(.038,.006,8,24),bk,0,-.005,.1);add(arm,new N.CylinderGeometry(.02,.02,.008,18),new N.MeshStandardMaterial({color:0x9fb4c8,metalness:.9,roughness:.15}),0,.036,.1);
add(arm,SP,sk,0,.004,-.045,.052,.021,.075);add(arm,SP,sk,0,-.008,-.045,.05,.02,.07);add(arm,SP,sk,-.03,-.01,-.048,.02,.017,.034);add(arm,SP,sk,.034,-.008,-.052,.015,.014,.03);
const FD=[[-.036,.05,.036,.028,.0118,.07,.95],[-.012,.056,.04,.03,.0124,.01,1],[.012,.05,.037,.028,.0116,-.05,1.04],[.035,.04,.029,.022,.0102,-.13,1.12]];
for(const[x,a,b,c,r,yw,cs]of FD){const k=new N.Group();k.position.set(x,.004,-.09);k.rotation.order='YXZ';k.rotation.y=yw;k.rotation.x=-.45*cs;arm.add(k);add(k,SP,sk,0,0,0,r*1.1,r*1.08,r*1.1);let p=k,pl=0;const js=[k];
[[a,0],[b,-1.35*cs],[c,-1.05*cs]].forEach(([L,rot],n)=>{const j=new N.Group();j.rotation.x=rot;if(n){j.position.z=-pl;js.push(j)}p.add(j);const r0=r*(1-n*.1),r1=r0*.9,g=new N.CylinderGeometry(r0,r1,L,12);g.rotateX(Math.PI/2);g.translate(0,0,-L/2);add(j,g,sk,0,0,0);add(j,SP,sk,0,0,-L,r1*1.02,r1*1.02,r1*1.02);if(n==2)add(j,SP,nl,0,r1*.7,-L*.62,r1*.72,.0035,L*.36);p=j;pl=L});
FR.push({js,gv:1,base:js.map(o=>o.rotation.x)})}
{const P0=V(-.052,-.006,-.028),P1=V(-.07,-.008,-.058),P2=V(-.1,-.022,-.1),d1=P1.clone().sub(P0),d2=P2.clone().sub(P1),L1=d1.length(),L2=d2.length(),Zn=V(0,0,-1),q1=new N.Quaternion().setFromUnitVectors(Zn,d1.clone().normalize()),dl=d2.clone().normalize().applyQuaternion(q1.clone().invert()),q2=new N.Quaternion().setFromUnitVectors(Zn,dl);
const t0=new N.Group();t0.position.copy(P0);t0.quaternion.copy(q1);arm.add(t0);add(t0,SP,sk,0,0,0,.0162,.0162,.0162);
const g1=new N.CylinderGeometry(.0158,.0142,L1,12);g1.rotateX(Math.PI/2);g1.translate(0,0,-L1/2);add(t0,g1,sk,0,0,0);
const t1=new N.Group();t1.position.z=-L1;t1.quaternion.copy(q2);t0.add(t1);add(t1,SP,sk,0,0,0,.0148,.0148,.0148);
const g2=new N.CylinderGeometry(.0142,.0124,L2,12);g2.rotateX(Math.PI/2);g2.translate(0,0,-L2/2);add(t1,g2,sk,0,0,0);add(t1,SP,sk,0,0,-L2,.0128,.0128,.0128);add(t1,SP,nl,0,.0105,-L2*.58,.0125,.0035,L2*.36);
TH.g=t0;TH.q=q1.clone()}
{const wd=new N.MeshStandardMaterial({color:0x6b4426,roughness:.8}),rp=new N.MeshStandardMaterial({color:0xc2a672,roughness:1}),hd=new N.Mesh(new N.CylinderGeometry(.0115,.0115,.17,14),wd);hd.rotation.z=Math.PI/2;hd.position.set(0,-.03,-.1);hdl.add(hd);
for(const x of[-.085,.085])add(hdl,SP,wd,x,-.03,-.1,.0125,.0125,.0125);
for(const x of[-.065,-.055,.055,.065]){const q=new N.Mesh(new N.TorusGeometry(.0118,.0035,6,12),rp);q.rotation.y=Math.PI/2;q.position.set(x,-.03,-.1);hdl.add(q)}}
}
const POSE={hook:{f:[1,1,1,1],t:-.12,a:[0,0,0,0,0,0]},
kayu:{f:[1.05,1.1,1.1,1.05],t:-.3,a:[-.08,.05,-.12,-.1,.09,.04]},plastik:{f:[.9,.95,.95,.9],t:-.25,a:[-.04,.06,-.18,-.09,.1,.03]},
besi:{f:[.62,.66,.7,.74],t:-.38,a:[.04,.06,.04,-.09,.09,.04]},daun:{f:[.62,.58,.54,.5],t:-.42,a:[-.1,.06,-.05,-.09,.1,.04]},
tali:{f:[.55,.6,.65,.7],t:-.22,a:[.02,.06,0,-.09,.09,.04]},kelapa:{f:[.82,.82,.82,.78],t:-.12,a:[-.1,.05,-.1,-.1,.1,.04]},
hammer:{f:[.5,.55,.6,.66],t:-.3,a:[-.1,.05,-.1,-.08,.1,.02]},ikan:{f:[.82,.82,.82,.78],t:-.12,a:[-.1,.05,-.1,-.1,.1,.04]},kaleng:{f:[.7,.74,.78,.8],t:-.2,a:[-.08,.05,-.1,-.1,.1,.04]},kerang:{f:[.8,.82,.84,.8],t:-.12,a:[-.1,.05,-.1,-.1,.1,.04]},
_:{f:[.32,.36,.4,.46],t:.1,a:[0,0,0,0,0,0]}},AP=[0,0,0,0,0,0];let thS=0;
arm.children.forEach(o=>{if(o!==hdl)o.visible=false});hdl.clear();
{const cm=new N.MeshStandardMaterial({color:0xc2a672,roughness:1});for(let i=0;i<4;i++){const t=new N.Mesh(new N.TorusGeometry(.05,.012,6,18),cm);t.rotation.x=Math.PI/2;t.position.set(0,-.02+i*.016,-.1);t.scale.setScalar(1-(i%2)*.06);hdl.add(t)}}
const gc=document.createElement('canvas');gc.width=gc.height=64;{const g=gc.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'rgba(190,225,255,.55)');r.addColorStop(1,'rgba(190,225,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)}
const glow=new N.Sprite(new N.SpriteMaterial({map:new N.CanvasTexture(gc),transparent:true,depthWrite:false,blending:N.AdditiveBlending}));glow.scale.setScalar(.34);glow.position.set(0,-.02,-.22);arm.add(glow);
arm.parent=C;arm.position.set(.3,-.34,-.5);arm.rotation.set(.35,.2,0);
const held={};{
const fl=(c,o)=>new N.MeshStandardMaterial(Object.assign({color:c,roughness:.7,flatShading:false},o||{}));
const hg=new N.Group();hg.position.set(0,0,0);arm.add(hg);
const put=(id,g,sc,rx,ry,rz,px=0,py=0,pz=0)=>{g.scale.setScalar(sc);g.rotation.set(rx,ry,rz);g.position.set(px,py,pz);g.userData.h=[sc,rx,ry,rz,py];g.visible=false;hg.add(g);held[id]=g};
const ad=(p,g,m,x,y,z)=>{const o=new N.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
{const g=new N.Group(),bark=new N.MeshStandardMaterial({map:woodT,color:0x9a6a3c,roughness:.95,flatShading:true}),endM=fl(0xd2a566,{roughness:.8}),ringM=fl(0x8a5f33);
const log=(len,r,x,y,z,ry,rz)=>{const l=new N.Group();ad(l,new N.CylinderGeometry(r,r*1.05,len,14),bark,0,0,0).rotation.z=Math.PI/2;for(const s of[-1,1]){ad(l,new N.CylinderGeometry(r*.94,r*.94,.012,9),endM,s*(len/2+.004),0,0).rotation.z=Math.PI/2;ad(l,new N.TorusGeometry(r*.5,.008,4,9),ringM,s*(len/2+.012),0,0).rotation.y=Math.PI/2}l.position.set(x,y,z);l.rotation.set(0,ry,rz);g.add(l)};
log(1,.17,0,-.1,0,.45,0);log(.9,.15,.03,.15,.04,-.4,.04);ad(g,new N.SphereGeometry(.07,6,4),fl(0x5fae3a),.2,.3,.08).scale.set(1.2,.5,.8);put('kayu',g,.4,.2,.5,.1,0,0,-.1)}
{const g=new N.Group(),pr=[[0,-.5],[.21,-.5],[.23,-.44],[.23,.12],[.19,.26],[.11,.33],[.11,.4],[0,.4]].map(p=>new N.Vector2(p[0],p[1]));
ad(g,new N.LatheGeometry(pr,18),fl(0xb4cde0,{transparent:true,opacity:.62,roughness:.12,metalness:.15,side:N.DoubleSide}),0,0,0);
ad(g,new N.CylinderGeometry(.236,.236,.2,10),fl(0x3f74ad,{roughness:.5}),0,-.12,0);ad(g,new N.CylinderGeometry(.125,.125,.11,10),fl(0xe0443c,{roughness:.45}),0,.46,0);ad(g,new N.CylinderGeometry(.13,.13,.025,10),fl(0xc03830),0,.4,0);put('plastik',g,.42,.15,0,.2,0,0,-.1)}
{const g=new N.Group(),m=fl(0x55647d,{metalness:.75,roughness:.4}),m2=fl(0x7f8da8,{metalness:.8,roughness:.3});
const ig=(x,y,z,ry)=>{const q=new N.Group();ad(q,new N.BoxGeometry(.9,.26,.44),m,0,0,0);ad(q,new N.BoxGeometry(.72,.03,.3),m2,0,.14,0);q.position.set(x,y,z);q.rotation.y=ry;g.add(q)};
ig(-.25,-.13,0,0);ig(.3,-.13,.02,0);ig(.02,.14,0,.08);put('besi',g,.34,.35,.5,0,0,0,-.1)}
{const g=new N.Group(),gc=[0x4f9a3a,0x3f8a35,0x5aa844,0x357a2e];
for(let i=0;i<9;i++){const h=.8+((i*37)%5)*.08,b=new N.Mesh(new N.ConeGeometry(.055,h,3),fl(gc[i%4],{side:N.DoubleSide}));b.scale.z=.3;b.position.set((i-4)*.045,h/2-.4,((i*13)%5-2)*.012);b.rotation.set(((i*7)%5-2)*.05,0,(i-4)*.1);g.add(b)}
ad(g,new N.TorusGeometry(.12,.02,5,10),fl(0xd2b67e),0,-.3,0).rotation.x=Math.PI/2;put('daun',g,.5,-.4,0,.15,0,0,-.1)}
{const g=new N.Group(),m1=fl(0xd2b67e,{roughness:.95}),m2=fl(0xa98b55,{roughness:.95});
for(let i=0;i<3;i++)ad(g,new N.TorusGeometry(.34-i*.025,.075,5,12),i%2?m2:m1,0,-.1+i*.1,0).rotation.x=Math.PI/2;
ad(g,new N.TubeGeometry(new N.CatmullRomCurve3([V(.3,.05,0),V(.46,-.02,.14),V(.5,-.15,.3),V(.4,-.2,.45)]),12,.04,5),m1,0,0,0);put('tali',g,.45,.5,0,0,0,0,-.1)}
{const g=new N.Group();ad(g,new N.IcosahedronGeometry(.4,2),fl(0x6b4a2c,{roughness:.9}),0,0,0).scale.set(1,1.08,1);const dm=fl(0x1e120a);
for(const[x,z]of[[-.1,.17],[.1,.17],[0,.08]])ad(g,new N.SphereGeometry(.05,6,5),dm,x,.36,z);put('kelapa',g,.42,.3,0,0,0,0,-.1)}
{const g=new N.Group();ad(g,new N.SphereGeometry(.5,12,8),fl(0x6fa0c0,{roughness:.4}),0,0,0).scale.set(1.1,.4,.3);ad(g,new N.SphereGeometry(.5,8,6),fl(0xcfe3ee),0,-.08,.04).scale.set(.9,.22,.25);const tl=ad(g,new N.ConeGeometry(.28,.45,4),fl(0x5a8aab),.72,0,0);tl.rotation.z=Math.PI/2;tl.scale.z=.3;ad(g,new N.SphereGeometry(.05,6,5),fl(0x111111),-.38,.1,.12);put('ikan',g,.5,.2,.3,-.2,0,0,-.1)}
{const g=new N.Group();ad(g,new N.CylinderGeometry(.28,.28,.55,14),fl(0xc9ced6,{metalness:.8,roughness:.35}),0,0,0);ad(g,new N.CylinderGeometry(.285,.285,.3,14),fl(0xd23b2e),0,0,0);ad(g,new N.TorusGeometry(.26,.025,5,14),fl(0x8a8f98,{metalness:.8}),0,.28,0).rotation.x=Math.PI/2;put('kaleng',g,.55,.3,0,0,0,0,-.1)}
{const g=new N.Group();ad(g,new N.SphereGeometry(.4,12,8),fl(0xf0b9c4,{roughness:.5}),0,0,0).scale.set(1,.4,.85);for(let i=-2;i<=2;i++){const r=ad(g,new N.BoxGeometry(.04,.05,.6),fl(0xd88fa0),i*.12,.14,0);r.rotation.y=i*.25}put('kerang',g,.55,.8,0,0,0,0,-.1)}
{const g=new N.Group(),wd=new N.MeshStandardMaterial({map:woodT,color:0x9a6a3c,roughness:.85}),mt=fl(0x8a9099,{metalness:.85,roughness:.3});
ad(g,new N.BoxGeometry(.11,1.1,.11),wd,0,0,0);ad(g,new N.BoxGeometry(.14,.3,.14),fl(0x2b2b2b,{roughness:.9}),0,-.3,0);
ad(g,new N.BoxGeometry(.6,.24,.26),mt,0,.6,0);put('hammer',g,.5,-.55,.25,0,0,.02,-.1)}}

const H={st:0,p:V(),v:V(),it:null,its:[],t:0,dn:V(0,1,0)},UP=V(0,1,0);let armT=0,armP=0,armH=0,arV=0,lYaw=0,lPit=0,thT=-1,thRel=false,gripV=1;const _q2=new N.Quaternion();const SW={x:0,y:0,vx:0,vy:0},_q=new N.Quaternion();
// ===== PARTIKEL =====
const NP=200,pg=new N.BufferGeometry(),pp=new Float32Array(NP*3).fill(-100),pv=new Float32Array(NP*3),pl=new Float32Array(NP);pg.setAttribute('position',new N.BufferAttribute(pp,3));
const pts=new N.Points(pg,new N.PointsMaterial({color:0xe8f6ff,size:.13,transparent:true,opacity:.85}));pts.frustumCulled=false;S.add(pts);let pi=0;
function splash(p,n=26){for(let k=0;k<n;k++){const i=pi++%NP,a=rnd(0,6.28),s=rnd(.8,2.6);pp.set([p.x,p.y,p.z],i*3);pv.set([Math.cos(a)*s,rnd(2,5),Math.sin(a)*s],i*3);pl[i]=1}}
// ===== STATUS & DATA =====
const inv={kayu:30,plastik:20,besi:10,daun:10,tali:6,kelapa:3,ikan:0,kaleng:0,kerang:0,paku:0,botol:0,cangkir:0,airAsin:0,air:0,ikanmatang:0,batu:0,pasir:0,tanahliat:0,rumputlaut:0,bijihbesi:0,bijihtembaga:0,ingotbesi:0,ingottembaga:0,kaca:0,vinegoo:0,batabasah:0,batakering:0,baut:0,engsel:0,papanSirkuit:0,baterai:0,bunga:0,bulu:0,kulit:0,wol:0,madu:0,kentang:0,bit:0,nanas:0,semangka:0,mangga:0,seedkentang:0,seedbit:0,seednanas:0,seedsemangka:0,seedmangga:0,jusbuah:0,supikan:0,kentangpanggang:0,bitpanggang:0,daging:0,dagingpanggang:0,obor:0,koin:0,cangkang:0,taring:0,racun:0,seedaloe:0,lidahbuaya:0,seedrami:0,seratrami:0,kompos:0,perbanherbal:0,talikuat:0,kerangbakar:0,pepesikan:0,supkentang:0,nasikelapa:0,saladbuah:0,ikanasap:0,bahanbakar:0,panah:0,panahbesi:0},gear={},durability={},st={hp:100,f:100,w:100,s:100};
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
let bm=false,bt=0,gh=null,demolitionMode=false,staggerTime=0;const gm=new N.MeshBasicMaterial({transparent:true,opacity:.5,color:0x55ff88});
function setGhost(){if(gh)S.remove(gh);gh=mk(bt);gh.traverse(o=>{if(o.isMesh){o.material=gm;o.castShadow=false}});gh.visible=bm&&!demolitionMode;raft.add(gh)}
const EDGE=[2,3,4,5];
function onRaft(x,z,e){const i0=Math.round(x/TS),j0=Math.round(z/TS);for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++)if(cells.has(i+','+j)&&Math.abs(x-i*TS)<=1.5+e&&Math.abs(z-j*TS)<=1.5+e)return[i,j];return null}
const FP={1:[.78,.52],9:[.88,.58],10:[.72,.58],11:[.72,.58],12:[.85,.62],13:[.78,.58],14:[.62,.62],15:[.7,.7],16:[.7,.55],17:[.55,.5],18:[.48,.42],19:[.55,.55],20:[.58,.48],21:[.62,.5],22:[.22,.22],23:[1.35,1.35],24:[1.45,.7],25:[.65,.5],26:[.7,.62],27:[.8,.6],28:[.35,.35],29:[.65,.5],30:[.45,.45],31:[.62,1.3]};
const mkO=(x,z,hx,hz,r)=>({x,z,hx,hz,c:Math.cos(r),s:Math.sin(r)});
function hitO(a,b){const A=[[a.c,-a.s],[a.s,a.c],[b.c,-b.s],[b.s,b.c]],dx=b.x-a.x,dz=b.z-a.z;for(const[ux,uz]of A){const pr=o=>o.hx*Math.abs(ux*o.c-uz*o.s)+o.hz*Math.abs(ux*o.s+uz*o.c);if(Math.abs(dx*ux+dz*uz)>pr(a)+pr(b)-.03)return false}return true}
const fenceO=f=>f.ax?mkO(f.x,f.z,.12,1.5,0):mkO(f.x,f.z,1.5,.12,0);
let bgl=null;
function gridRef(){if(bgl){raft.remove(bgl);bgl.__raftGeometry?.dispose();bgl.dispose(false,false);bgl=null}if(!bm)return;const v=[];cells.forEach((_,kk)=>{const[a,b]=kk.split(',').map(Number),x0=a*TS-1.5,z0=b*TS-1.5;for(let n=0;n<=6;n++){const t=n*.5;v.push(x0+t,0,z0,x0+t,0,z0+3,x0,0,z0+t,x0+3,0,z0+t)}});const g=new N.BufferGeometry();g.setAttribute('position',new N.Float32BufferAttribute(v,3));bgl=new N.LineSegments(g,new N.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.26,depthWrite:false}));bgl.position.y=.215+(RAFT_BUILDING.heightForLevel(buildLevel())||0);bgl.renderOrder=2;raft.add(bgl)}
function buildLevel(){const b=base(P.p.x,P.p.z);if(b==null)return 0;return Math.max(0,Math.min(2,RAFT_BUILDING.levelFromHeight(P.p.y-b)));}
function target(){const level=buildLevel(),d=V();C.getWorldDirection(d);if(d.y>-.03)return null;const y0=raft.position.y+.19+level*3+cen.x*Math.sin(raft.rotation.z)-cen.z*Math.sin(raft.rotation.x),t=(y0-C.position.y)/d.y;if(!Number.isFinite(t)||t<.1||t>12)return null;
const x=C.position.x+d.x*t,z=C.position.z+d.z*t,i=Math.round(x/TS),j=Math.round(z/TS),k=i+','+j,has=cells.has(k);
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
function rebuildBoatModel(p){if(!p||p.t!==31)return;const cell=cells.get(p.k);if(!cell)return;const old=p.mesh,off=boatCellOffset(p),m=mk(31,{boatLevel:p.boatLevel||1});m.position.set(p.x-off.i,old?.position.y??.19+(p.level||0)*3,p.z-off.j);m.rotation.y=p.rot||0;m.traverse(o=>{o.receiveShadow=true});cell.add(m);if(old){disposeDemolishedResources(old);S.remove(old)}p.mesh=m}
function boardBoat(p){if(!p||p.t!==31)return;if(!boatCanControl())return toast('Hanya host/kapten yang dapat mengemudikan perahu di multiplayer.');drivingBoat=p;P.p.set(p.x,wh(p.x,p.z,tm)+.92,p.z);P.v.set(0,0,0);P.vy=0;P.sy=P.p.y;P.yaw=Number.isFinite(p.rot)?p.rot:0;P.gr=1;menu=false;stationMode=0;activeStationProp=null;$('station').style.display='none';$('bSort').style.display='none';nearS=false;if(boatExitButton)boatExitButton.style.display='block';if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock();saveGame(true);toast('🛶 Naik perahu · W/S maju/mundur · A/D belok · E turun');}
function exitBoat(){if(!drivingBoat)return;const p=drivingBoat,side=1.45;P.p.x=p.x+Math.cos(P.yaw)*side;P.p.z=p.z-Math.sin(P.yaw)*side;P.p.y=wh(P.p.x,P.p.z,tm)+.25;P.v.set(0,0,0);P.vy=0;P.sy=P.p.y;P.gr=0;drivingBoat=null;if(boatExitButton)boatExitButton.style.display='none';saveGame(true);toast('Kamu turun dari perahu.');}
function boatUpgrade(p,next,cost,label){if(!p||p.t!==31||next!==(p.boatLevel||1)+1)return;if(!boatCanControl())return toast('Hanya host/kapten yang dapat meng-upgrade perahu di multiplayer.');if(!Object.entries(cost).every(([k,v])=>(inv[k]||0)>=v))return toast('Bahan upgrade belum cukup.');Object.entries(cost).forEach(([k,v])=>inv[k]-=v);p.boatLevel=next;rebuildBoatModel(p);saveGame(true);ui();renderStation();toast(label+' berhasil dipasang!');}
const BOAT_UPGRADES={2:{label:'Perahu Diperkuat',cost:{kayu:20,besi:12,ingotbesi:8,baut:6},req:['ingotbesi']},3:{label:'Perahu Bermesin',cost:{ingotbesi:16,baut:10,papanSirkuit:8,besi:12},req:['papanSirkuit']}};
const boatExitButton=document.createElement('button');boatExitButton.id='raftBoatExit';boatExitButton.type='button';boatExitButton.textContent='Turun dari Perahu';boatExitButton.style.cssText='position:fixed;left:16px;bottom:calc(120px + env(safe-area-inset-bottom,0px));z-index:100020;display:none;padding:11px 14px;border:1px solid #d8bd78;border-radius:12px;background:#123b4b;color:#fff;font:700 13px system-ui;box-shadow:0 4px 14px #0008;pointer-events:auto';boatExitButton.addEventListener('click',exitBoat);document.body.appendChild(boatExitButton);
function place(){if(B[bt]?.once&&props.some(p=>p.t===bt))return toast(B[bt].n+' sudah dibangun.');const g=target();if(!g)return toast('Arahkan bidikan ke permukaan rakit dari jarak maksimal 12 meter.');if(!g.ok){if(!can(B[bt].c))return toast('Bahan bangunan belum cukup.');if((B[bt].req||[]).some(k=>!researched[k]))return toast('Resep belum terbuka. Teliti bahannya di Meja Riset.');if(bt===7)return toast('Tangga perlu fondasi/lantai yang kokoh dan ruang kosong. Tangga bisa dipasang sebelum lantai atas.');return toast('Tidak bisa dibangun di posisi ini. Coba area yang punya penyangga dan ruang kosong.')}if(window.RAFT_ITEM_TX?.online()){const d=saveData(),snapshot=window.RAFT_BUILD_APPROVAL_CORE?.addPlacement({cells:d.cells,floors:d.floors,decks:d.decks,fences:d.fences,props:d.props,rg:rg()},g,bt);if(!snapshot)return toast('Snapshot bangunan tidak valid.');if(!window.RAFT_MP_BUILD_REQUEST?.(snapshot,B[bt].n))return toast('Bangunan belum bisa dikirim. Periksa koneksi atau sinkronisasi inventaris.');hamT=.35;return toast('Bangunan dikirim ke server.')}pay(B[bt].c);
if(bt==0)addCell(g.i,g.j);else{const o=mk(bt);o.position.set(g.pos[0]-g.i*TS,.19+g.level*3,g.pos[2]-g.j*TS);o.rotation.y=g.rot;o.traverse(m=>m.receiveShadow=true);cells.get(g.k).add(o);
if(EDGE.includes(bt)){const f={k:g.key,ax:g.ax,p:g.ax?g.pos[0]:g.pos[2],c:g.ax?g.j*TS:g.i*TS,t:bt,open:0,x:g.pos[0],z:g.pos[2],level:g.level,mesh:o};fences.push(f);if(bt==5)doors.push({f,panel:o.userData.panel,o:0})}
else if(bt==6)props.push({k:g.k,key:g.key,x:g.pos[0],z:g.pos[2],r:.35,t:6,level:g.level,hx:.22,hz:.22,rot:g.rot,o:g.o,mesh:o});
else if(bt==8){if(g.level===0){floors.add(g.k);floorMeshes.set(g.k,o)}else{decks.add(g.k);deckMeshes.set(g.k,o)}}
else{const p={k:g.k,x:g.pos[0],z:g.pos[2],r:bt==7?0:1,t:bt,level:g.level,cell:1,dx:g.dx,dz:g.dz,mesh:o};if(bt==7)p.o=mkO(g.pos[0],g.pos[2],1.4,1.25,g.rot);else{p.hx=g.o.hx;p.hz=g.o.hz;p.rot=g.rot;p.o=g.o}if(bt===13)p.storage={};if(bt===16)p.crop=null;if(bt===14)p.job=null;if(bt===21)p.dryJob=null;if(bt===22)p.light=o.userData.torchLight;if(bt===28)p.tank=0;if(bt===29)p.storage={};if(bt===26)gear.mesin=true;if(bt===30)gear.kemudi=true;if(bt===31){p.boatLevel=1;p.boatFuel=0;}props.push(p);if(bt==9)sorters.push(o)}}
hamT=.35;if(bt==0)gridRef();toast(B[bt].n+' dibangun');ui()}
function toggleDemolitionMode(){if(!bm)return;demolitionMode=!demolitionMode;if(gh)gh.visible=bm&&!demolitionMode;const b=$('bDemolish');if(b){b.classList.toggle('on',demolitionMode);b.textContent=demolitionMode?'🪓 Mode Bongkar: ON':'🪓 Mode Bongkar'}toast(demolitionMode?'Mode Bongkar aktif · arahkan titik tengah ke bangunan lalu tekan aksi. X untuk batal.':'Mode Bongkar nonaktif · mode bangun aktif.')}
const demolitionRaycaster=new N.Raycaster(),demolitionCenter=new N.Vector2(0,0);
function demolitionCandidate(){const candidates=[],byMesh=new Map();const add=(kind,record,mesh,type)=>{if(mesh&&RAFT_DEMOLITION.isRemovableType(type)){candidates.push(mesh);byMesh.set(mesh,{kind,record,mesh,type})}};props.forEach(p=>add('prop',p,p.mesh,p.t));fences.forEach(f=>add('fence',f,f.mesh,f.t));floorMeshes.forEach((mesh,key)=>add('floor',{key,level:0},mesh,8));deckMeshes.forEach((mesh,key)=>add('deck',{key,level:1},mesh,8));if(!candidates.length)return null;raft.updateMatrixWorld(true);C.updateMatrixWorld(true);demolitionRaycaster.setFromCamera(demolitionCenter,C);for(const hit of demolitionRaycaster.intersectObjects(candidates,true)){if(hit.distance>6.5)continue;let node=hit.object;while(node&&!byMesh.has(node))node=node.parent;if(!node)continue;const entry=byMesh.get(node),center=node.getWorldPosition(new N.Vector3());if(Math.hypot(center.x-P.p.x,center.z-P.p.z)>7.5)continue;return entry}return null}
function disposeDemolishedResources(root){const shared=[...Object.values(PMC),...WM];RAFT_DEMOLITION.disposeObjectResources(root,shared)}
function demolishTarget(){const target=demolitionCandidate();if(!target)return toast('Tidak ada bangunan dalam bidikan/jangkauan.');const{kind,record,mesh,type}=target;if(kind==='prop'){if(drivingBoat===record)exitBoat();if(record.job&&record.job.remaining>0||record.dryJob&&record.dryJob.remaining>0||record.res&&record.res.remaining>0||record.cook&&record.cook.remaining>0||record.crop)return toast('Selesaikan proses, penelitian, atau panen dulu sebelum membongkar.');if(record.storage)for(const[k,n]of Object.entries(record.storage))if(n>0)inv[k]=(inv[k]||0)+n;const nodes=new Set();mesh.traverse(o=>nodes.add(o));for(let i=doors.length-1;i>=0;i--)if(nodes.has(doors[i].panel))doors.splice(i,1);const sorterIndex=sorters.indexOf(mesh);if(sorterIndex>=0)sorters.splice(sorterIndex,1);const index=props.indexOf(record);if(index>=0)props.splice(index,1);if(activeStationProp===record){activeStationProp=null;nearStationProp=null;nearS=false;$('station').style.display='none'}}else if(kind==='fence'){const index=fences.indexOf(record);if(index>=0)fences.splice(index,1);for(let i=doors.length-1;i>=0;i--)if(doors[i].f===record)doors.splice(i,1)}else if(kind==='deck'){if(props.some(p=>(p.level||0)>=2&&p.k===record.key)||fences.some(f=>(f.level||0)>=2&&f.k===record.key))return toast('Bongkar bangunan di atas dek ini terlebih dahulu.');decks.delete(record.key);deckMeshes.delete(record.key)}else{if(decks.has(record.key)||props.some(p=>(p.level||0)>=1&&p.k===record.key)||fences.some(f=>(f.level||0)>=1&&f.k===record.key))return toast('Bongkar lantai/dek di atasnya terlebih dahulu.');floors.delete(record.key);floorMeshes.delete(record.key)}disposeDemolishedResources(mesh);S.remove(mesh);const refund=RAFT_DEMOLITION.refundFor(type,B);if(refund)for(const[k,n]of Object.entries(refund))inv[k]=(inv[k]||0)+n;saveGame(true);ui();toast(B[type].n+' dibongkar · bahan bangunan dikembalikan.')}
function rotB(){if(EDGE.includes(bt)){toast('Tembok/jendela/pintu otomatis mengikuti sisi rakit');return}brot=(brot+1)%8;toast('Putar: '+brot*45+'°')}

// ===== KONTROL =====
const K={},P={sy:2,p:V(1.5,2,1.5),v:V(),vy:0,yaw:0,pitch:0,gr:0};let locked=false,menu=false,started=false,jump=0,dive=0,tm=0,js={x:0,y:0},swimDepth=.45,wasInWater=false;
// First-person player still needs a real shadow caster although the body is not drawn.
const localShadowCaster=new N.Group(),localShadowMat=new N.MeshBasicMaterial({color:0xffffff,colorWrite:false,depthWrite:false}),localShadowDepth=new N.MeshDepthMaterial({depthPacking:N.RGBADepthPacking});
const addLocalShadowPart=(geometry,x,y,z,sx,sy,sz,rz=0)=>{const mesh=new N.Mesh(geometry,localShadowMat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.rotation.z=rz;mesh.castShadow=true;mesh.receiveShadow=false;mesh.customDepthMaterial=localShadowDepth;mesh.frustumCulled=false;localShadowCaster.add(mesh);return mesh};
addLocalShadowPart(new N.CylinderGeometry(.19,.25,.88,7),0,1.02,0,1,1,1);
addLocalShadowPart(new N.SphereGeometry(.18,8,6),0,1.62,0,1,1,1);
for(const side of[-1,1]){addLocalShadowPart(new N.CylinderGeometry(.065,.075,.78,6),side*.27,1.02,0,1,1,1,side*-.12);addLocalShadowPart(new N.CylinderGeometry(.09,.105,.82,6),side*.105,.39,0,1,1,1,side*.015)}
localShadowCaster.visible=false;localShadowCaster.frustumCulled=false;S.add(localShadowCaster);
const touch='ontouchstart' in window||navigator.maxTouchPoints>0;if(touch)document.body.classList.add('t');
function launchHook(){const d=V();C.getWorldDirection(d);d.y+=.12;d.normalize();arm.updateMatrixWorld(true);hk.getWorldPosition(H.p);S.attach(hk);const ironHook=!!gear.jangkar;H.v.copy(d).multiplyScalar(ironHook?30:22);if(ironHook)wearEquipment('jangkar',1);H.st=1;H.it=null;H.its=[];H.t=0;H.cw=0}
function act(){if(!started||menu)return;if(bm)return demolitionMode?demolishTarget():place();if(H.st>0){if(H.st<3)H.st=3;return}
const it=HB[hbA];if(it=='hook'){if(thT<0){thT=0;thRel=false}}else if(FOOD[it])eat(it);else if(it)toast(nm(it)+' · bahan untuk membangun & kerajinan');else toast('Slot kosong')}
const tb=()=>{bm=!bm;demolitionMode=false;brot=0;gridRef();if(bm)toast('Mode bangun · pilih objek, X atau tombol 🪓 untuk mode bongkar.');if(bm&&!gh)setGhost();if(gh)gh.visible=bm;$('bb').style.display=bm?'flex':'none';ui()};
function eat(id){if(!id)id=['kelapa','kaleng','ikanmatang','kaleng','air','ikan'].find(k=>FOOD[k]&&inv[k]>0);if(!id||!FOOD[id]||!(inv[id]>0))return toast('Makanan/minuman tidak tersedia.');const F=FOOD[id];if(window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('consume',{itemId:id,quantity:1,consumeType:'food',foodEffect:F,cleanseVenom:id==='perbanherbal'});if(!request)return toast('Inventaris server belum tersinkron.');toast('Memproses konsumsi '+nm(id)+' di server…');return}inv[id]--;eatT=.6;Object.assign(st,SURVIVAL.applyFood(st,F));if(id==='perbanherbal')st.venom=0;toast(F[2]);ui()}
let craftCategory='Semua';
function recipeUnlocked(r){return (r.req||[]).every(k=>researched[k])&&(r.reqGear||[]).every(k=>gear[k])}
function craft(){const L=$('cl');L.innerHTML='';
const cats=['Semua','Material','Food & Water','Perlengkapan','Teknologi'];const bar=document.createElement('div');bar.className='craft-cats';cats.forEach(c=>{const b=document.createElement('button');b.textContent=c;b.className=craftCategory===c?'on':'';b.onclick=()=>{craftCategory=c;craft()};bar.appendChild(b)});L.appendChild(bar);
if(cf){const x=document.createElement('button');x.textContent='Filter bahan: '+nm(cf)+' ✕';x.onclick=()=>{cf=null;craft()};L.appendChild(x)}
const nt=props.some(p=>p.t===1&&Math.hypot(P.p.x-p.x,P.p.z-p.z)<7);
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
Object.assign(FOOD,{perbanherbal:[0,0,'Perban herbal memulihkan kesehatan dan menetralkan racun.',38,8]});
Object.assign(CAT,{koin:'d',cangkang:'d',taring:'d',racun:'d',seedaloe:'d',lidahbuaya:'a',seedrami:'d',seratrami:'a',kompos:'a',perbanherbal:'c',talikuat:'a'});
Object.assign(INFO,{zirahkuat:'Zirah yang ditingkatkan dengan tali rami kuat dan tanaman obat.',koin:'Mata uang untuk barter dengan pedagang pulau.',cangkang:'Cangkang tebal dari kepiting.',taring:'Material langka dari hewan pulau.',racun:'Kantung racun kalajengking.',seedaloe:'Benih tanaman obat.',lidahbuaya:'Tanaman obat untuk membuat perban.',seedrami:'Benih tanaman penghasil serat.',seratrami:'Serat kuat untuk tali dan perlengkapan.',kompos:'Pupuk organik yang mempercepat pertumbuhan tanaman.',perbanherbal:'Perban buatan dari tanaman obat untuk memulihkan kesehatan.',talikuat:'Tali kuat dari serat rami.'});
Object.assign(INFO,{ikan:'Ikan segar hasil tangkapan. Dimakan mentah memulihkan kenyang +22 dan darah +4.',kaleng:'Makanan kaleng awet. Memulihkan kenyang +30, hidrasi +5, dan darah +6.',kerang:'Kerang cantik. Barang koleksi, bisa disimpan di Penyaring.'});
function give(k,n){if(!ItemSystem.isItemId(k)||!Number.isSafeInteger(n)||n<=0)return 0;if(sorters.length&&sAuto){const b=sbin[CAT[k]||'d'],stored=ItemSystem.add(b,k,n);if(stored.added>0){Object.keys(b).forEach(id=>delete b[id]);Object.assign(b,stored.inventory)}if(spOpen)renderSp();return 1}const added=ItemSystem.pickup(inv,k,n,{capacity:ItemSystem.DEFAULT_CAPACITY});Object.keys(inv).forEach(id=>{if(!Object.prototype.hasOwnProperty.call(added.inventory,id))delete inv[id]});Object.assign(inv,added.inventory);if(added.overflow>0)toast('Tas hampir penuh · '+nm(k)+' tersisa '+added.overflow);return 0}
function autoNetCollect(){const nets=props.filter(p=>p.t===15);if(!nets.length)return;for(let i=items.length-1;i>=0;i--){const it=items[i];if(it.hooked||it.serverDropPending)continue;if(window.RAFT_ITEM_TX?.online()&&!it.serverDropId)continue;const caught=nets.some(n=>Math.hypot(it.p.x-n.x,it.p.z-n.z)<3.5);if(!caught)continue;if(it.serverDropId&&window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('pickup',{dropId:it.serverDropId});if(request){it.serverDropPending=true;continue}}const drops=it.dropId?{[it.dropId]:it.dropQuantity||1}:(IT[it.k]?.[1]||{});for(const k in drops){const q=drops[k],amount=Array.isArray(q)?Math.max(1,Math.round((q[0]+q[1])*.5)):q;give(k,amount)}S.remove(it.m);items.splice(i,1)}}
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
else if(t===26){$('stationDesc').textContent='Mesin kapal memakai bahan bakar untuk membantu layar. Isi bahan bakar agar mesin dapat mendorong pelayaran.';stationButton('Isi bahan bakar ×2','2 Bahan Bakar → 80 detik operasi',()=>{if(inv.bahanbakar<2)return toast('Butuh 2 Bahan Bakar.');inv.bahanbakar-=2;p.fuel=(p.fuel||0)+80;ui();renderStation()},inv.bahanbakar<2);stationButton('Status mesin','Sisa bahan bakar: '+Math.floor(p.fuel||0)+' detik',()=>{});}
else if(t===27){$('stationDesc').textContent='Upgrade permanen untuk alat dan perlengkapan. Setiap upgrade hanya dapat dibuat sekali.';const upgrades=[['zirah','zirahkuat','Zirah Tebal',{talikuat:2,lidahbuaya:2,ingotbesi:2}],['hook','jangkar','Kail Besi',{besi:3,tali:2,kayu:2}],['kapak','kapakbesi','Kapak Baja',{kayu:2,ingotbesi:3,tali:2}]];upgrades.forEach(([base,id,label,cost])=>stationButton(label,Object.entries(cost).map(([k,v])=>v+' '+(NM[k]||k)).join(' + '),()=>{if(gear[id])return toast('Upgrade sudah dimiliki.');if(!Object.entries(cost).every(([k,v])=>inv[k]>=v))return toast('Bahan upgrade belum cukup.');Object.entries(cost).forEach(([k,v])=>inv[k]-=v);gear[id]=true;Object.assign(durability,ItemSystem.initialiseDurability(durability,id));toast(label+' berhasil dibuat!');ui();renderStation()},!!gear[id]||!Object.entries(cost).every(([k,v])=>inv[k]>=v)));}
else if(t===28){$('stationDesc').textContent='Penyiram mengairi lahan dalam radius 9 meter dan menggandakan kecepatan tumbuh. Tangki menyimpan 100 unit air.';stationButton('Isi tangki air','1 Air Bersih → 35 unit air',()=>{if(inv.air<1)return toast('Butuh Air Bersih.');inv.air--;p.tank=Math.min(100,(p.tank||0)+35);ui();renderStation()},inv.air<1||(p.tank||0)>=100);stationButton('Status tangki','Isi: '+Math.floor(p.tank||0)+'/100',()=>{});}
else if(t===29){$('stationDesc').textContent='Gudang otomatis menampung hasil panen dari lahan dalam jarak 10 meter.';renderStorage();}
else if(t===30){const nav=window.RAFT_NAV,allowed=nav?.canControl?.()!==false;$('stationDesc').textContent=(nav?.getStatus?.()||'Layar memberi tenaga dorong. Roda kemudi mengubah jalur pelayaran.')+(allowed?' Kontrol: A/D atau tombol arah.':' Hanya kapten/host yang dapat mengubah arah.');stationButton('↶ Belok kiri','Geser jalur pelayaran ke kiri',()=>nav?.steer(-1),!allowed);stationButton('Belok kanan ↷','Geser jalur pelayaran ke kanan',()=>nav?.steer(1),!allowed);stationButton('Luruskan ke pulau tujuan','Atur haluan menuju target cerita berikutnya',()=>nav?.align(),!allowed);stationButton('Haluan tengah','Kembali ke jalur tengah',()=>nav?.center(),!allowed);}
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
function openMenu(t){if(!started||paused)return;if(spOpen){closeMenu();return}if(menu&&tab==t){closeMenu();return}clearInputs();menu=true;tab=t;cf=null;closeDt();$('station').style.display='none';stationMode=0;activeStationProp=null;$('iv').style.display='flex';document.exitPointerLock&&document.exitPointerLock();showTab();renderHB()}
function closeMenu(){menu=false;spOpen=false;$('sp').style.display='none';$('station').style.display='none';stationMode=0;activeStationProp=null;DG=null;closeDt();$('iv').style.display='none';if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock();renderHB()}
addEventListener('keydown',e=>{K[e.code]=1;if(!started)return;if(e.code==='ControlLeft'||e.code==='ControlRight')e.preventDefault();if(e.code=='Tab')e.preventDefault();if(e.code=='KeyB'&&!menu)tb();if(e.code=='KeyC')openMenu(2);if(e.code=='KeyI'||e.code=='Tab')openMenu(0);if(e.code=='Escape'){if(paused)resumeGame();else if(menu)closeMenu();else openPause()}if(e.code=='KeyP'&&!menu)openPause();if(e.code=='KeyQ'&&!menu)eat(HB[hbA]);if(e.code=='KeyE'){if(drivingBoat){exitBoat();e.preventDefault()}else if(spOpen)closeMenu();else if(!menu&&nearS)openNearStation()}if(e.code=='KeyR'&&bm&&!menu)rotB();if(e.code=='KeyX'&&bm&&!menu)toggleDemolitionMode();
if(!menu&&/Digit[0-9]/.test(e.code)){const n=+e.code[5];if(bm){const ix=n==0?9:n-1;if(ix<B.length){bt=ix;brot=0;setGhost()}}else if(n>=1&&n<=5)hbA=n-1;ui()}});
addEventListener('wheel',e=>{if(!started||menu)return;if(bm){bt=(bt+(e.deltaY>0?1:B.length-1))%B.length;brot=0;setGhost();ui();return}hbA=(hbA+(e.deltaY>0?1:4))%5;ui()},{passive:true});
addEventListener('keyup',e=>K[e.code]=0);
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement==R.domElement);
document.addEventListener('mousemove',e=>{if(menu||!started)return;if(locked||e.buttons&2){P.yaw-=e.movementX*.0023;P.pitch=cp(P.pitch-e.movementY*.0023,-1.5,1.5)}});
R.domElement.addEventListener('mousedown',e=>{if(e.button==0){if(!locked&&!touch&&started&&!menu)R.domElement.requestPointerLock&&R.domElement.requestPointerLock();act()}});
addEventListener('contextmenu',e=>e.preventDefault());
const worldLoading=(()=>{
 const style=document.createElement('style');style.textContent=`#raftWorldLoading{position:fixed;inset:0;z-index:200000;display:grid;place-items:center;padding:22px;background:radial-gradient(ellipse at 50% 110%,rgba(25,144,171,.35),transparent 55%),linear-gradient(155deg,#061a2a 0%,#092b3c 52%,#061522 100%);color:#f3fbff;font-family:system-ui,-apple-system,Segoe UI,sans-serif;opacity:0;visibility:hidden;transition:opacity .28s ease,visibility .28s;overflow:hidden;pointer-events:none}#raftWorldLoading.visible{opacity:1;visibility:visible;pointer-events:auto}#raftWorldLoading:before,#raftWorldLoading:after{content:"";position:absolute;left:-15%;width:130%;height:34%;border:1px solid rgba(128,222,239,.18);border-radius:48% 52% 0 0;transform:rotate(-4deg);animation:raftLoadWave 7s ease-in-out infinite alternate}#raftWorldLoading:before{bottom:-17%;box-shadow:0 -16px 0 rgba(60,169,195,.06),0 -34px 0 rgba(60,169,195,.04)}#raftWorldLoading:after{bottom:-21%;animation-duration:10s;animation-direction:alternate-reverse;opacity:.6}#raftWorldLoading .rl-card{position:relative;z-index:1;width:min(440px,100%);padding:28px 25px 24px;border:1px solid rgba(152,218,232,.23);border-radius:24px;background:linear-gradient(145deg,rgba(9,38,55,.94),rgba(5,22,35,.88));box-shadow:0 25px 90px rgba(0,0,0,.38);text-align:center;backdrop-filter:blur(10px)}#raftWorldLoading .rl-mark{width:76px;height:76px;margin:0 auto 13px;border:1px solid rgba(131,224,240,.45);border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle,rgba(50,180,205,.2),transparent 68%);font-size:38px;animation:raftLoadFloat 2.8s ease-in-out infinite}#raftWorldLoading .rl-kicker{font-size:10px;letter-spacing:4px;color:#8bc8d8;font-weight:800}#raftWorldLoading .rl-title{margin:8px 0 5px;font-size:clamp(23px,6vw,30px);font-weight:850;letter-spacing:.4px}#raftWorldLoading .rl-sub{margin:0 auto 22px;max-width:340px;color:#b6d2de;font-size:13px;line-height:1.5;min-height:39px}#raftWorldLoading .rl-track{height:9px;border-radius:99px;overflow:hidden;background:rgba(255,255,255,.1);box-shadow:inset 0 1px 3px #0008}#raftWorldLoading .rl-fill{height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#54bdd1,#9ee7d1);box-shadow:0 0 18px rgba(86,211,222,.6);transition:width .2s ease}#raftWorldLoading .rl-row{display:flex;justify-content:space-between;gap:10px;margin-top:9px;color:#90b8c6;font-size:11px}#raftWorldLoading .rl-tip{margin-top:23px;padding-top:15px;border-top:1px solid rgba(255,255,255,.09);color:#a9c5d1;font-size:12px;line-height:1.5;min-height:37px}#raftWorldLoading .rl-tip b{color:#f1d59a}@keyframes raftLoadWave{from{transform:translateX(-2%) rotate(-4deg)}to{transform:translateX(2%) rotate(-1deg)}}@keyframes raftLoadFloat{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-7px) rotate(4deg)}}@media(prefers-reduced-motion:reduce){#raftWorldLoading:before,#raftWorldLoading:after,#raftWorldLoading .rl-mark{animation:none}}`;
 document.head.appendChild(style);const el=document.createElement('div');el.id='raftWorldLoading';el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.innerHTML='<section class="rl-card"><div class="rl-mark">🛶</div><div class="rl-kicker">SURVIVAL · SAMUDRA</div><div class="rl-title" data-title>Menyiapkan dunia</div><p class="rl-sub" data-sub>Menyiapkan rakit dan lingkungan…</p><div class="rl-track"><div class="rl-fill" data-fill></div></div><div class="rl-row"><span data-stage>Memulai</span><b data-percent>0%</b></div><div class="rl-tip" data-tip><b>Tips:</b> Kumpulkan sampah hanyut untuk memperluas rakit.</div></section>';document.body.appendChild(el);
 const title=el.querySelector('[data-title]'),sub=el.querySelector('[data-sub]'),fill=el.querySelector('[data-fill]'),stage=el.querySelector('[data-stage]'),percent=el.querySelector('[data-percent]'),tip=el.querySelector('[data-tip]');let timer=0,shown=false,tipIndex=0;const tips=['Kumpulkan sampah hanyut untuk memperluas rakit.','Pohon di pulau dapat ditebang menggunakan kapak.','Simpan progres secara berkala dari menu jeda.','Pulau baru menyimpan peti dan sumber daya unik.'];
 const render=()=>{const result=startupDiagnostics?.progress();const n=result?result.percent:0;fill.style.width=n+'%';percent.textContent=Math.round(n)+'%';const current=result&&result.currentLabel;stage.textContent=current|| (n>=100?'GAME_READY':'Menunggu proses');if(result&&current)title.textContent=current};return {show(t='Menyiapkan dunia',d='Menyiapkan rakit dan lingkungan…'){shown=true;title.textContent=t;sub.textContent=d;el.classList.add('visible');render();clearInterval(timer);timer=setInterval(()=>{tipIndex=(tipIndex+1)%tips.length;tip.innerHTML='<b>Tips:</b> '+tips[tipIndex];render()},500)},update(p,t,d){render();if(t)title.textContent=t;if(d)sub.textContent=d},updateTask(p,t,d){const n=Math.max(0,Math.min(100,Number(p)||0));fill.style.width=n+'%';percent.textContent=Math.round(n)+'%';stage.textContent='Pemulihan simpanan';if(t)title.textContent=t;if(d)sub.textContent=d},hide(){shown=false;clearInterval(timer);el.classList.remove('visible');setTimeout(()=>{if(!shown)fill.style.width='0%'},320)} };
})();
async function waitForInitialWorld(){
 startupDiagnostics?.begin('ISLAND_STREAMING','raft.js:waitForInitialWorld',25000);
 const stream=window.RAFT_ISLAND_STREAM;if(!stream)throw new Error('RAFT_ISLAND_STREAM belum tersedia setelah world initialization.');
 const index=0;stream.request(index);window.RAFT_VEGETATION?.requestIsland(index);
 const ready=await stream.waitFor(index,20000);
 if(!ready){const stats=stream.stats();const island=window.ISX?.[index];const failure=new Error('Pulau awal gagal dibangun dalam 20 detik. Pulau='+index+', coreError='+(island?.coreError||'timeout')+', stats='+JSON.stringify(stats));if(island?.coreStack)failure.cause=new Error(island.coreStack);throw failure;}
 startupDiagnostics?.updateProgress('ISLAND_STREAMING',1,1,{module:'raft.js:island-0'});
 startupDiagnostics?.complete('ISLAND_STREAMING','raft.js:island-0');
 return true;
}
async function confirmGameReady(moduleName){
 startupDiagnostics?.begin('GAME_READY',moduleName||'raft.js:game-ready',15000);
 const before=R.getStats().renderFrame,startedAt=performance.now();
 while(R.getStats().renderFrame<=before&&performance.now()-startedAt<5000)await nextWorldFrame();
 const stats=R.getStats();
 if(!Number.isFinite(stats.renderFrame)||stats.renderFrame<=before)throw new Error('Babylon scene tidak berhasil menyelesaikan frame render setelah pulau awal selesai dibangun.');
 startupDiagnostics?.complete('GAME_READY',moduleName||'raft.js:game-ready');
 return stats;
}
let deferStartInput=false;
function startGame(){wasInWater=false;swimDepth=.45;dive=0;if(window.RAFT_REQUIRE_ONLINE&&!(window.RAFT_ITEM_TX&&window.RAFT_ITEM_TX.online&&window.RAFT_ITEM_TX.online())){toast('Mode offline dinonaktifkan. Sambungkan ke server Raft untuk bermain.');return false}started=true;$('st').classList.add('out');setTimeout(()=>$('st').style.display='none',480);$('hb').style.display='flex';if(touch)try{const e=document.documentElement;(e.requestFullscreen?e.requestFullscreen():Promise.reject()).then(()=>screen.orientation.lock('landscape')).catch(()=>{})}catch(_){}chk();if(!touch&&!deferStartInput)R.domElement.requestPointerLock&&R.domElement.requestPointerLock();ui();toast('Mode '+DF.n+' · WASD jalan · Space naik · Ctrl menyelam · Shift lari · B bangun');return true}
function frameInitialCamera(){if(!COARSE)return false;const p=Number(P.pitch),y=Number(P.yaw);if(Number.isFinite(p)&&p<=-.26&&p>=-.42&&Number.isFinite(y)&&Math.abs(y)<.75)return false;P.pitch=-.34;P.yaw=0;return true}
function startGameDeferred(){deferStartInput=true;try{const ok=startGame();if(ok)frameInitialCamera();return ok}finally{deferStartInput=false}}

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
 drivingBoat=null;if(boatExitButton)boatExitButton.style.display='none';raft.children.slice().forEach(child=>S.remove(child));cells.clear();cellSamples.length=0;cellCoordSum.x=0;cellCoordSum.z=0;props.length=0;fences.length=0;floors.clear();decks.clear();floorMeshes.clear();deckMeshes.clear();doors.length=0;sorters.length=0;items.forEach(it=>S.remove(it.m));items.length=0;gh=null;bgl=null;mg=null;
}
function* restoreWorldOps(d){
 clearWorldForLoad();
 const keys=Array.isArray(d.cells)&&d.cells.length?d.cells:['0,0','1,0','0,1','1,1'];
 for(const k of keys)yield ()=>{const [i,j]=k.split(',').map(Number);if(Number.isFinite(i)&&Number.isFinite(j))addCell(i,j)};
 for(const k of (d.floors||[]))yield ()=>{const cell=cells.get(k);if(cell){floors.add(k);const o=mk(8);o.position.y=.19;cell.add(o);floorMeshes.set(k,o)}};
 for(const deck0 of (d.decks||[]))yield ()=>{const k=typeof deck0==='string'?deck0:deck0?.k,cell=cells.get(k);if(cell&&floors.has(k)){decks.add(k);const o=mk(8);o.position.y=.19+3;cell.add(o);deckMeshes.set(k,o)}};
 for(const f0 of (d.fences||[]))yield ()=>{const f={...f0,level:Number.isInteger(f0.level)?f0.level:0,open:0};let best=null,bd=Infinity;cells.forEach((_,k)=>{const [i,j]=k.split(',').map(Number),dd=Math.hypot(f.x-i*TS,f.z-j*TS);if(dd<bd){bd=dd;best=k}});if(!best)return;const [i,j]=best.split(',').map(Number),o=mk(f.t);o.position.set(f.x-i*TS,.19+(f.level||0)*3,f.z-j*TS);o.rotation.y=f.ax?Math.PI/2:0;cells.get(best).add(o);f.cell=best;f.mesh=o;fences.push(f);if(f.t===5)doors.push({f,panel:o.userData.panel,o:0})};
 for(const p0 of (d.props||[]))yield ()=>{const p={...p0,level:Number.isInteger(p0.level)?p0.level:0};const cell=cells.get(p.k);if(!cell)return;const [i,j]=p.k.split(',').map(Number);if(p.t===8){const o=mk(8);o.position.y=.19+p.level*3;cell.add(o);if(p.level===0){floors.add(p.k);floorMeshes.set(p.k,o)}else if(p.level===1){decks.add(p.k);deckMeshes.set(p.k,o)}return;}if(p.t===31){p.boatLevel=Number.isInteger(p.boatLevel)?Math.max(1,Math.min(3,p.boatLevel)):1;p.boatFuel=Number.isFinite(p.boatFuel)?Math.max(0,p.boatFuel):0;}const o=mk(p.t,{boatLevel:p.boatLevel||1});o.position.set(p.x-i*TS,.19+p.level*3,p.z-j*TS);o.rotation.y=p.rot||0;cell.add(o);p.mesh=o;
  if(p.t===6){p.o={x:p.x,z:p.z,hx:p.hx||.22,hz:p.hz||.22,c:Math.cos(p.rot||0),s:Math.sin(p.rot||0)}}
  else if(p.t===7){const direction=RAFT_BUILDING.stairDirection(p.rot,p.dx,p.dz);p.dx=direction.dx;p.dz=direction.dz;p.o={x:p.x,z:p.z,hx:1.4,hz:1.25,c:Math.cos(p.rot||0),s:Math.sin(p.rot||0)}}
  else if(p.t>=9){p.o={x:p.x,z:p.z,hx:p.hx||.8,hz:p.hz||.55,c:Math.cos(p.rot||0),s:Math.sin(p.rot||0)}}
  if(p.t===22)p.light=o.userData.torchLight;
  if(p.t===13)p.storage=p.storage||{};if(p.t===16)p.crop=p.crop||null;if(p.t===14)p.job=p.job||null;if(p.t===21)p.dryJob=p.dryJob||null;if(p.t===28)p.tank=Number.isFinite(p.tank)?p.tank:0;if(p.t===26)p.fuel=Number.isFinite(p.fuel)?p.fuel:0;if(p.t===29)p.storage=p.storage||{};if(p.t===26)gear.mesin=true;if(p.t===30)gear.kemudi=true;props.push(p);if(p.t===9)sorters.push(o);if(p.t===5&&o.userData.panel)doors.push({f:{x:p.x,z:p.z,open:0},panel:o.userData.panel,o:0})};
 for(const it of (d.items||[]))yield ()=>{const v=V(Number(it.x)||0,Number(it.y)||0,Number(it.z)||0);if(ItemSystem.isItemId(it.id)){const m=makeDroppedItemMesh(it.id);m.position.copy(v);S.add(m);items.push({m,p:v,k:-1,ph:Number(it.ph)||0,h:0,dropId:it.id,dropQuantity:Number.isSafeInteger(it.quantity)&&it.quantity>0?Math.min(it.quantity,ItemSystem.MAX_COUNT):1,serverDropId:typeof it.serverDropId==='string'?it.serverDropId:undefined,floating:it.floating===true,serverDropPending:false});return}const k=Number(it.k);if(!IT[k])return;const m=bake(IT[k][0]());m.position.copy(v);m.rotation.y=Number(it.ry)||0;m.traverse(o=>{o.castShadow=false});S.add(m);items.push({m,p:v,k,ph:Number(it.ph)||0,h:0})};
 yield ()=>{raft.position.set(0,d.raft?.y||0,0);raft.rotation.set(d.raft?.rx||0,d.raft?.ry||0,d.raft?.rz||0);cen.set(0,0,0);let ax=0,az=0;cells.forEach((_,k)=>{const [i,j]=k.split(',').map(Number);ax+=i;az+=j});if(cells.size)cen.set(ax/cells.size*TS,0,az/cells.size*TS);if(bm){bm=false;$('bb').style.display='none';$('bBuild').classList.remove('on')}};
}
function restoreWorld(d){for(const op of restoreWorldOps(d))op()}
const nextWorldFrame=()=>new Promise(resolve=>(window.requestAnimationFrame||((fn)=>setTimeout(fn,16)))(resolve));
async function restoreWorldProgressive(d,onProgress=()=>{}){
 const total=Math.max(1,((d.cells||[]).length||4)+(d.floors||[]).length+(d.decks||[]).length+(d.fences||[]).length+(d.props||[]).length+(d.items||[]).length+1);
 let done=0,batch=0,frameStart=performance.now();
 for(const op of restoreWorldOps(d)){
  op();done++;batch++;
  if(batch>=4||performance.now()-frameStart>=4.2){onProgress(Math.min(1,done/total));await nextWorldFrame();batch=0;frameStart=performance.now()}
 }
 onProgress(1);
}
function loadGame(sourceData){
 let d;try{if(sourceData&&typeof sourceData==='object'&&!Array.isArray(sourceData))d=sourceData;else{const raw=localStorage.getItem(SAVE_KEY);if(!raw){toast('Belum ada data simpanan.');return false}d=JSON.parse(raw)}if(!d||![1,2,3].includes(d.version))throw new Error('Versi simpanan tidak cocok');for(const key of ['cells','floors','decks','fences','props','items'])if(!Array.isArray(d[key]))d[key]=[];}catch(e){startupDiagnostics?.recordError(e,'raft.js:loadGame:validate-save');console.error('[RAFT loadGame: data]',e);toast('Data simpanan rusak atau tidak cocok.');return false}
 try{
 Object.keys(inv).forEach(k=>inv[k]=0);Object.assign(inv,ItemSystem.normaliseLegacyInventory(d.inventory||{}));Object.keys(gear).forEach(k=>delete gear[k]);Object.assign(gear,d.gear||{});Object.keys(durability).forEach(k=>delete durability[k]);if(d.durability&&typeof d.durability==='object'&&!Array.isArray(d.durability))Object.assign(durability,ItemSystem.normaliseDurabilityMap(d.durability));Object.keys(researched).forEach(k=>delete researched[k]);Object.assign(researched,BASE_RESEARCH,d.researched||{});Object.assign(st,SURVIVAL.normalizeStatus(d.status||{}));
 HB=Array.isArray(d.hotbar)?d.hotbar.slice(0,5):['hook',null,null,null,null];while(HB.length<5)HB.push(null);hbA=cp(Number(d.selected)||0,0,4);
 const q=d.player||{};P.p.set(Number(q.x)||1.5,Number(q.y)||2,Number(q.z)||1.5);P.v.set(Number(q.vx)||0,0,Number(q.vz)||0);P.vy=Number(q.vy)||0;P.yaw=Number(q.yaw)||0;P.pitch=Number(q.pitch)||0;P.sy=Number(q.sy)||P.p.y;
 const ti=d.time||{};tm=Number(ti.tm)||0;tod=Number(ti.tod)||.3;dayN=Number(ti.dayN)||1;wtgt=WX.find(w=>w.n===ti.weather)||WX[0];wtm=Number(ti.weatherTimer)||45;if(ti.wea)Object.assign(wea,ti.wea);
 DF=DIFFS.find(x=>x.n===d.difficulty)||DIFFS[1];
 for(const c of'abcd')sbin[c]={};if(d.storage)for(const c of'abcd')Object.assign(sbin[c],d.storage[c]||{});sAuto=d.autoSort!==false;
 restoreWorld(d);H.st=0;H.its=[];P.gr=0;jump=0;dive=0;swimDepth=.45;wasInWater=false;js={x:0,y:0};Object.keys(K).forEach(k=>delete K[k]);if(d.shark){shark.position.set(Number(d.shark.x)||14,Number(d.shark.y)||0,Number(d.shark.z)||0);shark.rotation.y=Number(d.shark.ry)||0;sa=Number(d.shark.sa)||0;bite=Number(d.shark.bite)||0;lunge=Number(d.shark.lunge)||0}itT=2;nearS=false;nearStationType=0;autoSaveTick=0;ui();
 $('hb').style.display='flex';toast('Simpanan berhasil dimuat · Hari '+dayN);return true;
 }catch(e){startupDiagnostics?.recordError(e,'raft.js:loadGame:restore');console.error('[RAFT loadGame: restore]',e);toast('Dunia gagal dimuat. Data simpanan tidak dihapus; periksa diagnostik.');return false}
}
async function loadGameProgressive(sourceData,onProgress=()=>{}){
 let d;try{if(sourceData&&typeof sourceData==='object'&&!Array.isArray(sourceData))d=sourceData;else{const raw=localStorage.getItem(SAVE_KEY);if(!raw){toast('Belum ada data simpanan.');return false}d=JSON.parse(raw)}if(!d||![1,2,3].includes(d.version))throw new Error('Versi simpanan tidak cocok');for(const key of ['cells','floors','decks','fences','props','items'])if(!Array.isArray(d[key]))d[key]=[];}catch(e){startupDiagnostics?.recordError(e,'raft.js:loadGameProgressive:validate-save');console.error('[RAFT loadGame: data]',e);toast('Data simpanan rusak atau tidak cocok.');return false}
 try{
  Object.keys(inv).forEach(k=>inv[k]=0);Object.assign(inv,ItemSystem.normaliseLegacyInventory(d.inventory||{}));Object.keys(gear).forEach(k=>delete gear[k]);Object.assign(gear,d.gear||{});Object.keys(durability).forEach(k=>delete durability[k]);if(d.durability&&typeof d.durability==='object'&&!Array.isArray(d.durability))Object.assign(durability,ItemSystem.normaliseDurabilityMap(d.durability));Object.keys(researched).forEach(k=>delete researched[k]);Object.assign(researched,BASE_RESEARCH,d.researched||{});Object.assign(st,SURVIVAL.normalizeStatus(d.status||{}));
  HB=Array.isArray(d.hotbar)?d.hotbar.slice(0,5):['hook',null,null,null,null];while(HB.length<5)HB.push(null);hbA=cp(Number(d.selected)||0,0,4);
  const q=d.player||{};P.p.set(Number(q.x)||1.5,Number(q.y)||2,Number(q.z)||1.5);P.v.set(Number(q.vx)||0,0,Number(q.vz)||0);P.vy=Number(q.vy)||0;P.yaw=Number(q.yaw)||0;P.pitch=Number(q.pitch)||0;P.sy=Number(q.sy)||P.p.y;
  const ti=d.time||{};tm=Number(ti.tm)||0;tod=Number(ti.tod)||.3;dayN=Number(ti.dayN)||1;wtgt=WX.find(w=>w.n===ti.weather)||WX[0];wtm=Number(ti.weatherTimer)||45;if(ti.wea)Object.assign(wea,ti.wea);
  DF=DIFFS.find(x=>x.n===d.difficulty)||DIFFS[1];for(const c of'abcd')sbin[c]={};if(d.storage)for(const c of'abcd')Object.assign(sbin[c],d.storage[c]||{});sAuto=d.autoSort!==false;
  await restoreWorldProgressive(d,onProgress);if(d.story&&window.RAFT_STORY_SYNC)window.RAFT_STORY_SYNC.restore(d.story);H.st=0;H.its=[];P.gr=0;jump=0;dive=0;swimDepth=.45;wasInWater=false;js={x:0,y:0};Object.keys(K).forEach(k=>delete K[k]);if(d.shark){shark.position.set(Number(d.shark.x)||14,Number(d.shark.y)||0,Number(d.shark.z)||0);shark.rotation.y=Number(d.shark.ry)||0;sa=Number(d.shark.sa)||0;bite=Number(d.shark.bite)||0;lunge=Number(d.shark.lunge)||0}itT=2;nearS=false;nearStationType=0;autoSaveTick=0;ui();$('hb').style.display='flex';toast('Simpanan berhasil dimuat · Hari '+dayN);return true;
 }catch(e){startupDiagnostics?.recordError(e,'raft.js:loadGameProgressive:restore');console.error('[RAFT loadGame: progressive restore]',e);toast('Dunia gagal dimuat. Data simpanan tidak dihapus; periksa diagnostik.');return false}
}

async function continueGame(){if(!hasSave()){toast('Belum ada simpanan. Mulai Game Baru dulu.');return false}worldLoading.show('Membuka simpanan','Memulihkan rakit dan progres dunia…');if(!startGameDeferred()){worldLoading.hide();return false}paused=true;menu=true;startupDiagnostics?.begin('SAVE_RESTORE','raft.js:continueGame');try{const ok=await loadGameProgressive(undefined,p=>{startupDiagnostics?.updateProgress('SAVE_RESTORE',p,1,{module:'raft.js:restoreWorldProgressive'});worldLoading.update(p,'Memulihkan rakit','Memuat bagian dunia '+Math.round(p*100)+'%')});if(!ok)throw new Error('Save restore mengembalikan status gagal; data simpanan tidak dihapus.');frameInitialCamera();startupDiagnostics?.complete('SAVE_RESTORE','raft.js:continueGame');await waitForInitialWorld();await confirmGameReady('raft.js:continueGame');await new Promise(r=>setTimeout(r,350));paused=false;menu=false;worldLoading.hide();if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock();return true}catch(error){startupDiagnostics?.recordError(error,'raft.js:continueGame');started=false;menu=true;paused=false;clearInputs();$('hb').style.display='none';$('st').classList.remove('out');$('st').style.display='block';worldLoading.hide();return false}}
async function pauseAction(i){if(i===0){resumeGame();return}if(i===1){saveGame();renderPs();return}if(i===2){worldLoading.show('Memuat simpanan','Memulihkan kondisi rakit…');const ok=await loadGameProgressive(undefined,p=>worldLoading.updateTask(p*100,'Memuat simpanan','Memulihkan bagian dunia '+Math.round(p*100)+'%'));if(ok){worldLoading.updateTask(100,'Simpanan siap','Melanjutkan petualangan…');await new Promise(r=>setTimeout(r,250));worldLoading.hide();resumeGame()}else worldLoading.hide();return}if(i===3){saveGame(true);location.reload()}}
let autosaveMessage=0;
addEventListener('beforeunload',()=>{if(started)saveGame(true)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started)saveGame(true)});
addEventListener('keydown',e=>{if(!paused)return;if(e.code==='ArrowDown'||e.code==='KeyS'){psel=(psel+1)%4;renderPs();e.preventDefault()}else if(e.code==='ArrowUp'||e.code==='KeyW'){psel=(psel+3)%4;renderPs();e.preventDefault()}else if(e.code==='Enter'||e.code==='Space'){pauseAction(psel);e.preventDefault()}});
$('bRot').onclick=rotB;$('bSort').onclick=openNearStation;$('spx').onclick=closeMenu;$('spa').onclick=()=>{sAuto=!sAuto;renderSp()};$('stationClose').onclick=closeStation;$('stationAction').onclick=useStation;$('bAct').onpointerdown=e=>{e.preventDefault();act()};
let jt=null,lt=null,jo=null,lp=null;const tz=$('tz'),joyBase=$('joyBase'),joyKnob=$('joyKnob'),JOY_R=32;
function setHeldButton(id,setter){const el=$(id);if(!el)return;let activePointer=null;const release=e=>{if(activePointer===e.pointerId){activePointer=null;setter(0)}};el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();activePointer=e.pointerId;try{el.setPointerCapture(e.pointerId)}catch(_){}setter(1)});el.addEventListener('pointerup',release);el.addEventListener('pointercancel',release);el.addEventListener('lostpointercapture',()=>{if(activePointer!==null){activePointer=null;setter(0)}})}
setHeldButton('bJ',v=>jump=v);setHeldButton('bDive',v=>dive=v);
function showJoystick(x,y){if(!joyBase||!joyKnob)return;joyBase.style.display='flex';joyBase.style.left=(x-56)+'px';joyBase.style.top=(y-56)+'px';joyBase.style.bottom='auto';joyBase.classList.add('active');joyKnob.style.transform='translate(0px,0px)'}
function moveJoystick(x,y){if(!jo)return;let dx=x-jo[0],dy=y-jo[1],len=Math.hypot(dx,dy);if(len>JOY_R){dx=dx/len*JOY_R;dy=dy/len*JOY_R}js.x=cp(dx/JOY_R,-1,1);js.y=cp(-dy/JOY_R,-1,1);if(joyKnob)joyKnob.style.transform='translate('+dx+'px,'+dy+'px)'}
function releaseTouch(e){if(e.pointerId===jt){jt=null;jo=null;js={x:0,y:0};if(joyBase){joyBase.classList.remove('active');joyBase.style.left='18px';joyBase.style.top='auto';joyBase.style.bottom='24px';if(joyKnob)joyKnob.style.transform='translate(0px,0px)'}}if(e.pointerId===lt){lt=null;lp=null}}
if(touch){document.body.classList.add('touch-controls');}
tz.addEventListener('pointerdown',e=>{if(!touch||e.pointerType==='mouse'||!started||menu)return;e.preventDefault();try{tz.setPointerCapture(e.pointerId)}catch(_){}if(e.clientX<innerWidth*.48&&jt===null){jt=e.pointerId;jo=[e.clientX,e.clientY];showJoystick(e.clientX,e.clientY);moveJoystick(e.clientX,e.clientY)}else if(lt===null){lt=e.pointerId;lp=[e.clientX,e.clientY]} });
tz.addEventListener('pointermove',e=>{if(e.pointerId===jt){e.preventDefault();moveJoystick(e.clientX,e.clientY)}else if(e.pointerId===lt&&!menu){const dx=e.clientX-lp[0],dy=e.clientY-lp[1];P.yaw-=dx*.0042;P.pitch=cp(P.pitch-dy*.0042,-1.5,1.5);lp=[e.clientX,e.clientY]}});
tz.addEventListener('pointerup',releaseTouch);tz.addEventListener('pointercancel',releaseTouch);tz.addEventListener('lostpointercapture',releaseTouch);
function clearInputs(){for(const k of Object.keys(K))K[k]=0;jump=0;dive=0;js={x:0,y:0};jt=lt=null;jo=lp=null;if(joyBase){joyBase.classList.remove('active');joyBase.style.left='18px';joyBase.style.top='auto';joyBase.style.bottom='24px';if(joyKnob)joyKnob.style.transform='translate(0px,0px)'}}
addEventListener('blur',clearInputs);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInputs()});$('ivx').onclick=closeMenu;$('iv').onclick=e=>{if(e.target===$('iv'))closeMenu()};document.querySelectorAll('.tab[data-v]').forEach(b=>b.onclick=()=>{tab=+b.dataset.v;cf=null;closeDt();showTab()});
const chk=()=>{$('rot').style.display=touch&&innerHeight>innerWidth?'flex':'none'};addEventListener('resize',()=>{chk();R.setSize(innerWidth,innerHeight);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()});
// ===== LOGIKA KAIL =====
function sweep(r){const w=wh(H.p.x,H.p.z,tm);if(H.p.y>w+1.2)return;let n=0;for(const it of items){if(it.hooked)continue;const dx=H.p.x-it.p.x,dz=H.p.z-it.p.z;if(dx*dx+dz*dz<r*r){it.hooked=1;H.its.push(it);H.dn.set(0,1,0);splash(it.p,8);n++}}if(n&&H.st==2)H.cw=.8}
const _a=V(),_b=V(),_d=V(),_top=V(),_renderEmitter=V();
const _hookLineStart=V();
function drawRope(hand){hk.localToWorld(hookEyelet,_top);const length=_top.distanceTo(hand),sag=Math.min(.12,length*.0045);hookRope.update(hand,_top,sag);hookRope.setVisible(length>.08)}
function hookStep(dt,tm){C.updateMatrixWorld(true);arm.localToWorld(hookLineGuide,_hookLineStart);const hand=_hookLineStart;
if(H.st==0){if(hk.parent!==arm)arm.add(hk);if(!hk.visible){hookRope.setVisible(false);return}
const dyw=(P.yaw-lYaw)/Math.max(dt,.001),dpt=(P.pitch-lPit)/Math.max(dt,.001);lYaw=P.yaw;lPit=P.pitch;const sp=Math.hypot(P.v.x,P.v.z),tx=cp(dyw*.05,-.5,.5)+Math.sin(tm*1.7)*.035,ty=cp(dpt*.04,-.3,.3)+Math.sin(tm*1.3+1)*.03+sp*.03+cp(arV*.05,-.6,.6);
SW.vx+=((tx-SW.x)*70-SW.vx*7)*dt;SW.x+=SW.vx*dt;SW.vy+=((ty-SW.y)*70-SW.vy*7)*dt;SW.y+=SW.vy*dt;
const aim=V(SW.x,cp(SW.y,-.12,.12),-1).normalize(),dir=V(aim.x,-.18,aim.z).normalize(),sc=hk.scale.x;hk.quaternion.setFromUnitVectors(UP,dir.clone().negate());hk.position.set(0,-.04,-.1).addScaledVector(dir,.58+.3*sc);hk.scale.setScalar(sc+(.5-sc)*Math.min(1,dt*10));
ringW.visible=false;drawRope(hand);return}
if(H.st==1){H.v.y-=16*dt;H.p.addScaledVector(H.v,dt);{_q.setFromUnitVectors(UP,H.v.clone().normalize().negate());hk.quaternion.slerp(_q,Math.min(1,dt*12))}const w=wh(H.p.x,H.p.z,tm);if(H.p.y<=w){H.p.y=w;splash(H.p);H.st=2;H.t=0;H.v.set(0,0,0);hk.quaternion.identity()}else{if(H.p.distanceTo(hand)>(gear.jangkar?48:34))H.st=3}}
else if(H.st==2){H.t+=dt;H.p.y=wh(H.p.x,H.p.z,tm)+.05;sweep(gear.jangkar?1.5:1.05);
if(H.cw>0){H.cw-=dt;if(H.cw<=0)H.st=3}else if(H.t>9)H.st=3;
hk.rotation.set(Math.sin(H.t*3)*.08,H.t*.8,Math.cos(H.t*2.3)*.08)}
else{const dir=hand.clone().sub(H.p),d=dir.length();if(d<1.4){if(H.its&&H.its.length){const tot={};let srt=0;for(const it of H.its){if(window.RAFT_ITEM_TX?.online()&&!it.serverDropId){S.remove(it.m);const localIndex=items.indexOf(it);if(localIndex>=0)items.splice(localIndex,1);continue}if(it.serverDropId&&window.RAFT_ITEM_TX?.online()){if(!it.serverDropPending){const request=window.RAFT_ITEM_TX.request('pickup',{dropId:it.serverDropId,pickupMethod:'hook'});if(request)it.serverDropPending=true;else{it.hooked=0;toast('Kail belum dapat mengirim klaim item. Coba tarik lagi.')}}continue}const loot=it.dropId?{[it.dropId]:it.dropQuantity||1}:(IT[it.k]?.[1]||{});for(const k in loot){const q=loot[k],n=Array.isArray(q)?Math.round(rnd(q[0],q[1])):q;if(n>0){const m=it.dropId?n:Math.max(1,Math.round(n*DF.lt));if(give(k,m))srt=1;tot[k]=(tot[k]||0)+m}}S.remove(it.m);const q=items.indexOf(it);if(q>=0)items.splice(q,1)}if(Object.keys(tot).length)toast(Object.keys(tot).map(k=>'+'+tot[k]+' '+NM[k]+(srt?' ⚙':'')).join('\n'));H.its=[];ui()}splash(V(hand.x,wh(hand.x,hand.z,tm),hand.z),10);H.st=0;return}
const sp=13+(gear.sarung?7:0)+(gear.jangkar?3:0);H.p.addScaledVector(dir.normalize(),sp*dt);sweep(gear.jangkar?1.3:.95);H.dn.copy(dir);const ty=d<8?hand.y:wh(H.p.x,H.p.z,tm)+.1;H.p.y+=(ty-H.p.y)*Math.min(1,dt*(d<8?2.5:8));hk.quaternion.setFromUnitVectors(UP,dir)}
hk.scale.setScalar(hk.scale.x+(.8-hk.scale.x)*Math.min(1,dt*10));hk.position.copy(H.p);ringW.visible=H.st==2;if(H.st==2){ringW.position.set(H.p.x,H.p.y+.03,H.p.z);ringW.scale.setScalar((gear.jangkar?1.5:1.05)/.45*(1+Math.sin(H.t*4)*.04));ringW.material.opacity=.3+Math.sin(H.t*4)*.1}
if(H.its)H.its.forEach((it,i)=>{const a=i*2.4,r=i?.3+.12*i:0,tg=H.p.clone().addScaledVector(H.dn,-.26);tg.x+=Math.cos(a)*r;tg.z+=Math.sin(a)*r;it.p.lerp(tg,Math.min(1,dt*14))})
drawRope(hand)}
// ===== LOOP =====
let last=performance.now(),raftFloatTimer=0,raftTargetY=0,raftTargetPitch=0,raftTargetRoll=0,raftSafeSurface=false;
function step(dt){tm+=dt;const ctl=started&&!menu;
W.position.set(Math.round(C.position.x/CS)*CS,-.22,Math.round(C.position.z/CS)*CS);
if(waterTexture){waterTexture.offset.x=(waterTexture.offset.x+dt*.0018)%1;waterTexture.offset.y=(waterTexture.offset.y+dt*.0009)%1;}if(mobileWaterWaveMaterial)mobileWaterWaveMaterial.setFloat('uWaveTime',tm);
// rakit
raftFloatTimer-=dt;if(raftFloatTimer<=0){raftFloatTimer=.12;let cx=0,cz=0,hm=0;const n=cellSamples.length||1;for(let i=0;i<cellSamples.length;i++){const p=cellSamples[i];p.h=wh(p.x,p.z,tm);cx+=p.x;cz+=p.z;hm+=p.h}cx/=n;cz/=n;hm/=n;let sxx=0,szz=0,sxz=0,sxh=0,szh=0;for(let i=0;i<cellSamples.length;i++){const p=cellSamples[i],a=p.x-cx,b=p.z-cz,c=p.h-hm;sxx+=a*a;szz+=b*b;sxz+=a*b;sxh+=a*c;szh+=b*c}const det=sxx*szz-sxz*sxz||1,bx=(sxh*szz-szh*sxz)/det,bz=(szh*sxx-sxh*sxz)/det;let mx=0;for(let i=0;i<cellSamples.length;i++){const p=cellSamples[i];mx=Math.max(mx,p.h-(hm+bx*(p.x-cx)+bz*(p.z-cz)))}raftTargetY=hm-bx*cx-bz*cz+mx*.8+.03;raftTargetPitch=-Math.atan(bz);raftTargetRoll=Math.atan(bx)}
rs.vy+=((raftTargetY-raft.position.y)*40-rs.vy*7)*dt;raft.position.y+=rs.vy*dt;rs.vp+=((raftTargetPitch-raft.rotation.x)*28-rs.vp*5)*dt;raft.rotation.x+=rs.vp*dt;rs.vr+=((raftTargetRoll-raft.rotation.z)*28-rs.vr*5)*dt;raft.rotation.z+=rs.vr*dt


// pemain
const wy=wh(P.p.x,P.p.z,tm),swimUp=ctl&&!!(K.Space||jump),swimDown=ctl&&!!(K.ControlLeft||K.ControlRight||dive),inW=!drivingBoat&&(window.RAFT_SWIM_CORE?RAFT_SWIM_CORE.inWater(P.p.y,wy,swimUp):P.p.y<wy-.15||(swimUp&&P.p.y<wy+.7));let groundAtPlayer=null;
if(inW){if(!wasInWater)swimDepth=window.RAFT_SWIM_CORE?RAFT_SWIM_CORE.enterDepth(wy,P.p.y):cp(wy-P.p.y,.45,22);if(ctl){const axis=swimUp?1:swimDown?-1:0;swimDepth=window.RAFT_SWIM_CORE?RAFT_SWIM_CORE.stepDepth(swimDepth,axis,dt):cp(swimDepth-axis*5*dt,-.55,22)}}
if(ctl){if(drivingBoat){const kx=(K.KeyD?1:0)-(K.KeyA?1:0)+js.x,ky=(K.KeyW?1:0)-(K.KeyS?1:0)+js.y,turn=cp(kx,-1,1),throttle=cp(ky,-1,1),level=drivingBoat.boatLevel||1,motor=level>=3&&(drivingBoat.boatFuel||0)>0;P.yaw+=turn*dt*(level>=2?1.85:1.5);const speed=(motor?9.2:level>=2?6.6:5.1)*(staggerTime>0?.72:1),vx=-Math.sin(P.yaw)*throttle*speed,vz=-Math.cos(P.yaw)*throttle*speed;P.v.x+=(vx-P.v.x)*Math.min(1,dt*5);P.v.z+=(vz-P.v.z)*Math.min(1,dt*5);P.p.x+=P.v.x*dt;P.p.z+=P.v.z*dt;P.p.y=wh(P.p.x,P.p.z,tm)+.9;P.vy=0;P.gr=1;P.sy=P.p.y;const bp=drivingBoat,off=boatCellOffset(bp);bp.x=P.p.x;bp.z=P.p.z;bp.rot=P.yaw;bp.dx=Math.cos(P.yaw);bp.dz=-Math.sin(P.yaw);bp.o={x:bp.x,z:bp.z,hx:.66,hz:1.5,c:Math.cos(P.yaw),s:Math.sin(P.yaw)};bp.mesh.position.set(bp.x-off.i,wh(bp.x,bp.z,tm)-raft.position.y-.1,bp.z-off.j);bp.mesh.rotation.y=P.yaw;if(motor)bp.boatFuel=Math.max(0,(bp.boatFuel||0)-dt);sprintingNow=false;}else{const kx=(K.KeyD?1:0)-(K.KeyA?1:0)+js.x,ky=(K.KeyW?1:0)-(K.KeyS?1:0)+js.y,sy=Math.sin(P.yaw),cy=Math.cos(P.yaw);let wx=-sy*ky+cy*kx,wz=-cy*ky-sy*kx;const l=Math.hypot(wx,wz);if(l>1){wx/=l;wz/=l}const wantsSprint=!inW&&(K.ShiftLeft||K.ShiftRight)&&l>.1;sprintingNow=!!(wantsSprint&&SURVIVAL.canSprint(st));const sp=(inW?(gear.sepatu?4.4:2.6):(sprintingNow?6.3:4.2))*(staggerTime>0?.62:1);P.v.x+=(wx*sp-P.v.x)*Math.min(1,dt*9);P.v.z+=(wz*sp-P.v.z)*Math.min(1,dt*9);if((K.Space||jump)&&!inW&&P.gr){P.vy=6.5;P.gr=0}}}else if(!drivingBoat){sprintingNow=false;P.v.multiplyScalar(.8)}else{P.v.set(0,0,0);sprintingNow=false}
if(!drivingBoat){P.p.x+=P.v.x*dt;P.p.z+=P.v.z*dt;if(inW){const targetY=window.RAFT_SWIM_CORE?RAFT_SWIM_CORE.targetY(wy,swimDepth):wy-swimDepth;P.vy+=((targetY-P.p.y)*10-P.vy*3.5)*dt;P.p.y+=P.vy*dt;if(swimDepth>=22&&P.p.y<targetY){P.p.y=targetY;P.vy=Math.max(0,P.vy)}if(swimDepth<=-.55&&P.p.y>targetY){P.p.y=targetY;P.vy=Math.min(0,P.vy)}}else{P.vy-=20*dt;P.p.y+=P.vy*dt}groundAtPlayer=ground(P.p.x,P.p.z,P.p.y);const gb=base(P.p.x,P.p.z);P.gr=0;if(groundAtPlayer!=null&&P.p.y<groundAtPlayer+.1&&P.vy<=.5){P.p.y=groundAtPlayer;P.vy=0;P.gr=1}raftSafeSurface=!inW&&groundAtPlayer!=null}else{P.p.y=wh(P.p.x,P.p.z,tm)+.9;P.vy=0;P.gr=1;P.sy=P.p.y;raftSafeSurface=false}wasInWater=inW

const gb=base(P.p.x,P.p.z);if(!drivingBoat&&gb!=null&&P.p.y<gb+8.4){const activeLevel=Math.max(0,Math.min(2,Math.floor((P.p.y-gb+.25)/3)));for(const p of props){if((p.level||0)!==activeLevel||!p.r)continue;if(p.hx){const c=Math.cos(p.rot),sn=Math.sin(p.rot),wx=P.p.x-p.x,wz=P.p.z-p.z;let lx=c*wx-sn*wz,lz=sn*wx+c*wz;const pd=.22,qx=Math.max(-p.hx,Math.min(p.hx,lx)),qz=Math.max(-p.hz,Math.min(p.hz,lz)),ex=lx-qx,ez=lz-qz,dd=Math.hypot(ex,ez);
if(dd<pd){if(dd>1e-5){lx=qx+ex/dd*pd;lz=qz+ez/dd*pd}else if(p.hx-Math.abs(lx)<p.hz-Math.abs(lz))lx=(lx<0?-1:1)*(p.hx+pd);else lz=(lz<0?-1:1)*(p.hz+pd);P.p.x=p.x+c*lx+sn*lz;P.p.z=p.z-sn*lx+c*lz}continue}
const dx=P.p.x-p.x,dz=P.p.z-p.z,d=Math.hypot(dx,dz);if(d<p.r&&d>0){P.p.x=p.x+dx/d*p.r;P.p.z=p.z+dz/d*p.r}}
for(const p of props){if(p.t!=7||(p.level||0)!==activeLevel)continue;const u=(P.p.x-p.x)*p.dx+(P.p.z-p.z)*p.dz,v=(P.p.z-p.z)*p.dx-(P.p.x-p.x)*p.dz,pd=.22;if(Math.abs(u)>=1.5+pd||Math.abs(v)>=1.4+pd)continue;const n=Math.min(5,Math.max(0,Math.floor((Math.max(-1.49,Math.min(1.49,u))+1.5)/.5))),s=(n+1)*.5+(p.level||0)*3;if(s<=P.p.y-gb+.55)continue;
const eu=1.5+pd-Math.abs(u),ev=1.4+pd-Math.abs(v);let nu=u,nv=v;if(eu<ev)nu=(u<0?-1:1)*(1.5+pd);else nv=(v<0?-1:1)*(1.4+pd);P.p.x=p.x+nu*p.dx-nv*p.dz;P.p.z=p.z+nu*p.dz+nv*p.dx}
for(const f of fences){if((f.level||0)!==activeLevel)continue;const a=f.ax?P.p.x:P.p.z,b=f.ax?P.p.z:P.p.x;if(f.t==5&&f.open>.55&&Math.abs(b-f.c)<.6)continue;if(Math.abs(b-f.c)<=1.55&&Math.abs(a-f.p)<.3){const n=f.p+(Math.sign(a-f.p)||1)*.3;f.ax?P.p.x=n:P.p.z=n}}}
let shadowSurfaceY=groundAtPlayer,islandShadow=false;if(shadowSurfaceY==null){for(const island of(window.ISX||[])){if(!island?.g?.visible)continue;const ip=island.g.position;if(Math.hypot(P.p.x-ip.x,P.p.z-ip.z)<island.R*.98){shadowSurfaceY=1.645;islandShadow=true;break}}}const shadowSupported=shadowSurfaceY!=null&&!inW&&!drivingBoat;localShadowCaster.visible=!!(started&&!menu&&!paused&&shadowSupported);if(localShadowCaster.visible){localShadowCaster.position.set(P.p.x,shadowSurfaceY+.02,P.p.z);localShadowCaster.rotation.y=P.yaw;}
const bob=P.gr?Math.sin(tm*9)*.035*Math.min(1,Math.hypot(P.v.x,P.v.z)/4):0;
if(P.gr&&Math.abs(P.p.y-P.sy)<1.2)P.sy+=(P.p.y-P.sy)*Math.min(1,dt*14);else P.sy=P.p.y;if(drivingBoat){C.position.set(P.p.x+Math.sin(P.yaw)*3.6,P.sy+2.35,P.p.z+Math.cos(P.yaw)*3.6);C.lookAt(P.p.x,P.sy+.58,P.p.z)}else{C.position.set(P.p.x,P.sy+1.6+bob,P.p.z);C.rotation.set(P.pitch,P.yaw,P.gr?raft.rotation.z*.4:0)}C.updateMatrixWorld();_renderEmitter.set(P.p.x,wh(P.p.x,P.p.z,tm)+.35,P.p.z);renderFx.update({time:tm,coverage:wea.cv,sunDirection:sunD,emitterPosition:_renderEmitter});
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
arV=(rx-arm.rotation.x)/Math.max(dt,.001);const hid0=bm?'hammer':HB[hbA];if(hid0!==lastHid){lastHid=hid0;swP=0}swP=Math.min(1,swP+dt/.45);const sk1=1-Math.pow(1-swP,3),sd1=1-sk1;eatT=Math.max(0,eatT-dt);const hs=hamT>0?Math.sin((1-hamT/.35)*Math.PI):0;hamT=Math.max(0,hamT-dt);const ek=eatT>0?Math.sin((1-eatT/.6)*Math.PI):0;const PO=POSE[hid0]||POSE._;for(let i=0;i<6;i++)AP[i]+=(PO.a[i]-AP[i])*Math.min(1,dt*8);arm.rotation.set(rx-ek*.8-hs*.9+sd1*.6+AP[0],ry-ek*.15+AP[1],rz+AP[2]);arm.position.set(px-ek*.1+AP[3],py+ek*.16-sd1*.7+AP[4]+Math.sin(tm*1.8)*.014,pz+ek*.2+AP[5]);
{const br=Math.sin(tm*1.2)*.012;FR.forEach((f,fi)=>{f.gv+=(PO.f[fi]*gr-f.gv)*Math.min(1,dt*14);f.js.forEach((o,i)=>o.rotation.x=f.base[i]*(f.gv+br))})}
thS+=(PO.t-thS)*Math.min(1,dt*10);_q2.setFromAxisAngle(UP,op*.4+thS);TH.g.quaternion.copy(_q2).multiply(TH.q);
const hid=HB[hbA],hv=hid&&hid!='hook'&&inv[hid]>0;for(const k in held)held[k].visible=hid===k&&inv[k]>0;hk.visible=(hid=='hook'&&!bm)||H.st!=0;hdl.visible=hk.visible;arm.visible=true;glow.visible=!!hv&&!bm;if(bm)for(const k in held)held[k].visible=false;held.hammer.visible=bm;glow.material.opacity=.28+Math.sin(tm*2.4)*.08;if(hv&&held[hid]&&!bm){const hh=held[hid],u=hh.userData.h;if(u){hh.scale.setScalar(u[0]*(.5+.5*sk1));hh.rotation.set(u[1]+Math.sin(tm*1.7)*.035+ek*.4,u[2]+Math.sin(tm*1.1)*.1,u[3]+Math.sin(tm*1.4)*.03);hh.position.y=u[4]+Math.sin(tm*1.9)*.008}}}
// air bawah
const under=C.position.y<wh(C.position.x,C.position.z,tm);
tod+=dt/1200;if(tod>=1){tod-=1;dayN++}
const torchGlow=RAFT_TORCH.lightIntensity(tod);for(const p of props)if(p.t===22&&p.light){p.light.intensity=torchGlow*(.96+Math.sin(tm*7+p.x*.7+p.z)*.04)}
const ea=(tod-.25)*6.2832,se=Math.sin(ea);sunD.set(Math.cos(ea)*.8,se,-.55).normalize();
wtm-=dt;if(wtm<=0){let k;do k=WX[Math.random()*WX.length|0];while(k==wtgt);wtgt=k;wtm=rnd(70,130);0}
for(const p of['cv','rn','fg','ws'])wea[p]+=(wtgt[p]-wea[p])*Math.min(1,dt*.25);WS=wea.ws;
if(wtgt.n=='Badai'&&Math.random()<dt*.15)lg=1;lg*=Math.pow(.003,dt);
const dK=cp((se+.12)/.37,0,1),nK=1-dK,dsk=Math.exp(-Math.pow(se/.2,2)),grc=wea.cv*.75,U=sky.material.uniforms;
U.hz.value.copy(HZ.n).lerp(HZ.d,dK).lerp(HZ.s,dsk*(1-grc)*.9).lerp(HZ.g,grc*dK).addScalar(lg*.5);
U.zn.value.copy(ZN.n).lerp(ZN.d,dK).lerp(ZN.s,dsk*(1-grc)*.9).lerp(ZN.g,grc*dK).addScalar(lg*.4);
U.t.value=tm;U.cv.value=wea.cv;U.ng.value=nK;
NG=nK*(1-.7*wea.cv);hemi.intensity=.1+.65*dK*(1-.35*wea.cv)+lg*.9;hemi.diffuse.copyFrom(U.hz.value);sun.intensity=1.6*cp(se*3,0,1)*(1-.72*wea.cv);{const on=se>.03&&GFX.shadowsOn();if(sun.castShadow!==on)sun.castShadow=on}sun.diffuse.copyFromFloats(1,.92-.35*dsk,.8-.5*dsk);
sun.position.set(1.5+sunD.x*40,Math.max(sunD.y,.05)*40,1.5+sunD.z*40);moon.position.set(1.5-sunD.x*40,Math.max(-sunD.y,.2)*40,1.5-sunD.z*40);moon.intensity=.45*nK*(1-.6*wea.cv);
rain.visible=wea.rn>.03&&!under;rain.material.opacity=.45*wea.rn;rain.position.copy(C.position);
if(rain.visible){for(let i=0;i<NR;i++){let y=rx[i*3+1]-26*dt;if(y<-4){y=14;rx[i*3]=rnd(-14,14);rx[i*3+2]=rnd(-14,14)}rx[i*3+1]=y;const x=rx[i*3],z=rx[i*3+2],o=i*6;rp[o]=x;rp[o+1]=y;rp[o+2]=z;rp[o+3]=x-.15;rp[o+4]=y-.65;rp[o+5]=z}rg.attributes.position.needsUpdate=true}
if(under!==uwS){uwS=under;$('uw').style.display=under?'block':'none'}sky.visible=!under;if(under)S.fog.color.copyFrom(N.Color(0x0a2a5e)).multiplyScalar(.15+.85*dK);else S.fog.color.copy(U.hz.value);S.fog.density=under?(gear.kacamata?.03:.09):.0105+wea.fg;R.setClearColor(0x0a2a5e);
const sg=cp((wea.ws-1.3)/.7,0,1);applyWaterStyle(activeWaterStyle,sg);
stx('tw',(HB[hbA]?nm(HB[hbA])+'  ·  ':'')+`Hari ${dayN} · ${String(Math.floor(tod*24)).padStart(2,'0')}:${String(Math.floor(tod*24%1*60)).padStart(2,'0')}`);
sky.position.copy(C.position);
// barang
if(!ctl&&!started){}
for(const it of items){if(it.hooked){it.m.position.copy(it.p);it.m.rotation.y+=dt*2;continue}if(it.serverDropId){if(it.floating){const p=it.p;if(Number.isFinite(it.vx))p.x+=it.vx*dt;if(Number.isFinite(it.vz))p.z+=it.vz*dt;if(it.netTarget){const a=1-Math.exp(-dt*3.2);p.x+=(it.netTarget.x-p.x)*a;p.z+=(it.netTarget.z-p.z)*a;if(Math.hypot(it.netTarget.x-p.x,it.netTarget.z-p.z)<.15)it.netTarget=null}const water=wh(p.x,p.z,tm);it.m.position.set(p.x,water+.13+Math.sin(tm*2.1+it.ph)*.035,p.z);it.m.rotation.y=it.ph+tm*.22;it.m.rotation.z=(wh(p.x+.55,p.z,tm)-wh(p.x-.55,p.z,tm))*.95;it.m.rotation.x=-(wh(p.x,p.z+.55,tm)-wh(p.x,p.z-.55,tm))*.95}else it.m.position.copy(it.p);continue}const p=it.p;p.x+=(Number.isFinite(it.vx)?it.vx:-.8)*dt;p.z+=(Number.isFinite(it.vz)?it.vz:0)*dt+Math.sin(tm*.3+it.ph)*.12*dt;
if(cells.has(Math.round(p.x/TS)+','+Math.round(p.z/TS))){const dx=p.x-cen.x,dz=p.z-cen.z,d=Math.hypot(dx,dz)||1;p.x+=dx/d*3*dt;p.z+=dz/d*3*dt}
p.y+=(wh(p.x,p.z,tm)+.06-p.y)*Math.min(1,dt*7);it.m.position.copy(p);it.m.rotation.y+=dt*.12;it.m.rotation.z=(wh(p.x+.5,p.z,tm)-wh(p.x-.5,p.z,tm));it.m.rotation.x=-(wh(p.x,p.z+.5,tm)-wh(p.x,p.z-.5,tm))}
for(let i=items.length-1;i>=0;i--)if(!items[i].serverDropId&&(Math.hypot(items[i].p.x-cen.x,items[i].p.z-cen.z)>105||items[i].p.x<-180)&&!items[i].hooked){S.remove(items[i].m);items.splice(i,1)}
// Render culling is visual only: server/world items remain authoritative and pickup logic is unchanged.
const itemCullNow=performance.now();if(itemCullNow-itemCullAt>100){itemCullAt=itemCullNow;C.updateMatrixWorld();const maxView=COARSE?26:44,maxViewSq=maxView*maxView,forward=C.getWorldDirection(V());for(const it of items){if(it.hooked||it.serverDropPending){it.m.visible=true;continue}const dx=it.p.x-C.position.x,dy=it.p.y-C.position.y,dz=it.p.z-C.position.z,distSq=dx*dx+dy*dy+dz*dz;if(distSq>maxViewSq){it.m.visible=false;continue}const ahead=dx*forward.x+dy*forward.y+dz*forward.z;it.m.visible=ahead>-5}}
itT-=dt;if(!window.RAFT_ITEM_TX?.online()&&itT<0&&items.length<LOCAL_ITEM_CAP){spawn();itT=rnd(7.5,12.5)}
// hiu
const sd=Math.hypot(P.p.x-shark.position.x,P.p.z-shark.position.z),chase=window.RAFT_HAZARD_CORE?.canSharkChase?.(inW,groundAtPlayer!=null,sd,DF.ch)??(inW&&groundAtPlayer==null&&sd<DF.ch),serverShark=!!window.RAFT_ITEM_TX?.online();sa+=dt*.4;
if(chase&&sd>5&&sd<DF.ch*.82)lunge=Math.min(1,lunge+dt*1.05);else lunge=Math.max(0,lunge-dt*.9);
const lead=chase?(.22+lunge*.52):0,orbit=chase&&sd>5?2.4*(1-lunge):0;
const tx=chase?P.p.x+P.v.x*lead+Math.cos(sa*1.8)*orbit:cen.x+Math.cos(sa)*16,tz2=chase?P.p.z+P.v.z*lead+Math.sin(sa*1.8)*orbit:cen.z+Math.sin(sa)*16,dx=tx-shark.position.x,dz=tz2-shark.position.z,dl=Math.hypot(dx,dz)||1,spd=(chase?5.1+2.7*lunge:3.2)*DF.ss;
{let da=Math.atan2(dx,dz)-shark.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));if(!serverShark){const motion=window.RAFT_SHARK_MOTION;if(motion){localSharkMotionPos.x=shark.position.x;localSharkMotionPos.z=shark.position.z;localSharkMotionPos.ry=shark.rotation.y;motion.stepTowards(localSharkMotionPos,localSharkVelocity,{x:tx,z:tz2},dt,spd,3.2,chase?3.8:2.4);shark.position.x=localSharkMotionPos.x;shark.position.z=localSharkMotionPos.z;shark.rotation.y=localSharkMotionPos.ry}else{shark.rotation.y+=da*Math.min(1,dt*(chase?5.2:1.6));shark.position.x+=Math.sin(shark.rotation.y)*spd*dt;shark.position.z+=Math.cos(shark.rotation.y)*spd*dt;}}else if(shark.userData.netTarget){const target=shark.userData.netTarget,motion=window.RAFT_SHARK_MOTION;shark.position.x=motion?motion.smoothValue(shark.position.x,target.x,dt,7.5):shark.position.x+(target.x-shark.position.x)*Math.min(1,dt*7.5);shark.position.z=motion?motion.smoothValue(shark.position.z,target.z,dt,7.5):shark.position.z+(target.z-shark.position.z)*Math.min(1,dt*7.5);shark.rotation.y=motion?motion.smoothAngle(shark.rotation.y,target.ry,dt,8):shark.rotation.y+da*Math.min(1,dt*8);if(Math.hypot(target.x-shark.position.x,target.z-shark.position.z)<.05)shark.userData.netTarget=null;}
const nearTarget=chase&&sd<5?1:0;shark.userData.attackBlend=(Number.isFinite(shark.userData.attackBlend)?shark.userData.attackBlend:0)+(nearTarget-(Number.isFinite(shark.userData.attackBlend)?shark.userData.attackBlend:0))*Math.min(1,dt*4.5);const sharkAttackBlend=shark.userData.attackBlend,near=sharkAttackBlend>.52,sy2=wh(shark.position.x,shark.position.z,tm)-.3+sharkAttackBlend*.25;shark.position.y+=(sy2-shark.position.y)*Math.min(1,dt*6);shark.userData.ph=(shark.userData.ph||0)+dt*(2.2+spd*.5);const ph=shark.userData.ph;
SK.a.rotation.y=Math.sin(ph)*.05+Math.sin(tm*9)*.045*sharkAttackBlend;SK.b.rotation.y=Math.sin(ph-.8)*.16;SK.c.rotation.y=Math.sin(ph-1.6)*.3;SK.jaw.rotation.x+=( (.05+.9*sharkAttackBlend)-SK.jaw.rotation.x)*Math.min(1,dt*7);shark.rotation.x=-.22*sharkAttackBlend;shark.rotation.z=Math.sin(ph)*.04}
sop('fear',cp(1-sd/19,0,.9));bite-=dt;if(!serverShark&&chase&&sd<3.2&&bite<=0){st.hp-=DF.bd*(lunge>.65?1.15:1);bite=1.55;lunge=0;toast('🦈 Hiu menerjang dari samping! Naik ke rakit!')}
// status
if(started&&!window.RAFT_ITEM_TX?.online()){const result=SURVIVAL.advance(st,dt,{active:true,difficultyMultiplier:DF.df,hungerDrain:.12,hydrationDrain:gear.topi?.1:.18,starvationDamage:2,healthRegen:.8,moving:Math.hypot(P.v.x,P.v.z)>.6,sprintRequested:sprintingNow,inWater:inW,sprintDrain:18,regenMoving:9,regenIdle:18});Object.assign(st,result.status);if(result.fainted){sprintingNow=false;P.p.set(cen.x,3,cen.z);P.v.set(0,0,0);toast('Kamu pingsan… terbangun di rakit')}}
sw('bh',st.hp);sw('bf',st.f);sw('bw',st.w);stx('bht',Math.round(st.hp)+'/100');stx('bft',Math.round(st.f)+'/100');stx('bwt',Math.round(st.w)+'/100');
// bangun
if(bm&&gh){if(demolitionMode)gh.visible=false;else{const g=target();if(g){const materialsReady=can(B[bt].c),researchReady=!(B[bt].req||[]).some(k=>!researched[k]);gh.visible=true;gh.position.set(g.pos[0],.19+(g.level||0)*3,g.pos[2]);gh.rotation.y=g.rot;gm.color.copyFrom(N.Color(!materialsReady?0xff3030:!researchReady?0xffa32f:g.ok?0x55ff88:0xffa32f));gm.opacity=materialsReady?.52:.78}else gh.visible=false}}
for(const d of doors){const wx=d.f.x,wz=d.f.z,near=Math.hypot(P.p.x-wx,P.p.z-wz)<2.4&&P.p.y<(gb==null?0:gb)+2.4?1:0;d.o+=(near-d.o)*Math.min(1,dt*6);d.panel.rotation.y=-d.o*1.7;d.f.open=d.o}
for(const o of sorters)o.userData.cog.rotation.z+=dt*1.6;
{let found=null,bd=4.2;if(started&&!menu&&!bm)for(const p of props)if(STN.has(p.t)){const dd=Math.hypot(P.p.x-p.x,P.p.z-p.z);if(dd<bd){bd=dd;found=p}}const ns=!!found;nearStationProp=found||null;if(ns){nearStationType=found.t;const labels={1:'E · Buka Kerajinan',9:'E · Buka Penyaring',10:'Gunakan Pemurni Air',11:'Gunakan Panggangan',12:'Buka Meja Riset',13:'Buka Peti',14:'Gunakan Pelebur',15:'Info Jaring',16:'Gunakan Lahan Tanam',19:'Gunakan Panci Masak',20:'Gunakan Juicer',21:'Gunakan Rak Pengering',26:'Operasikan Mesin Kapal',27:'Buka Workshop Upgrade',28:'Isi Penyiram Otomatis',29:'Buka Gudang Panen',30:'Operasikan Roda Kemudi',31:'Naiki / Upgrade Perahu'};$('bSortLabel').textContent=labels[found.t]||'Gunakan Stasiun'}else{nearStationType=0;nearStationProp=null}if(ns!==nearS){nearS=ns;$('bSort').style.display=ns?'block':'none'}}
processStations(dt);autoNetCollect();
if(started&&!menu){autoSaveTick+=dt;if(autoSaveTick>=35){autoSaveTick=0;saveGame(true)}}
hookStep(dt,tm);
for(let i=0;i<NP;i++){if(pl[i]>0){pl[i]-=dt*1.4;pv[i*3+1]-=12*dt;pp[i*3]+=pv[i*3]*dt;pp[i*3+1]+=pv[i*3+1]*dt;pp[i*3+2]+=pv[i*3+2]*dt}else pp[i*3+1]=-100}pg.attributes.position.needsUpdate=true}
const GFX=window.RAFT?.graphics||{gate:()=>true,frame(){},idle(){},shadowsOn:()=>true,attach(){},ui(){},disposeTree(){}},STN=new Set([1,9,10,11,12,13,14,15,16,19,20,21,26,27,28,29,30,31]);
let shadowCX=NaN,shadowCZ=NaN,shadowSunX=NaN,shadowSunY=NaN,shadowSunZ=NaN,shadowRefreshAt=0;
function updateShadowAnchor(){
 if(!started||!sun.castShadow||!GFX.core||!GFX.core.snapShadowCenter)return;
 const half=COARSE?20:26,map=sun.shadow.mapSize.x||512;
 // Pusat shadow disnap ke texel dan refresh dibatasi agar gerak kamera tidak memaksa render shadow map setiap frame.
 const a=GFX.core.snapShadowCenter(P.p.x,P.p.z,map/4,half),now=performance.now();
 const moved=!Number.isFinite(shadowCX)||Math.abs(a.x-shadowCX)>1e-6||Math.abs(a.z-shadowCZ)>1e-6;
 const sunMoved=!Number.isFinite(shadowSunX)||Math.abs(sunD.x-shadowSunX)>.002||Math.abs(sunD.y-shadowSunY)>.002||Math.abs(sunD.z-shadowSunZ)>.002;
 if((moved||sunMoved)&&(!shadowRefreshAt||now-shadowRefreshAt>=(COARSE?125:85))){shadowCX=a.x;shadowCZ=a.z;shadowSunX=sunD.x;shadowSunY=sunD.y;shadowSunZ=sunD.z;shadowRefreshAt=now;R.shadowMap.needsUpdate=true;}
 const centerX=Number.isFinite(shadowCX)?shadowCX:a.x,centerZ=Number.isFinite(shadowCZ)?shadowCZ:a.z;
 // Cahaya tetap bergerak kontinu, sedangkan tekstur shadow diperbarui pada interval terkontrol.
 sun.target.position.set(centerX,0,centerZ);sun.position.set(centerX+sunD.x*40,Math.max(sunD.y,.05)*40,centerZ+sunD.z*40);sun.target.updateMatrixWorld(true);sun.updateMatrixWorld(true);sun.__raftSyncDirection?.();
}
function loop(now){requestAnimationFrame(loop);if(!GFX.gate(now))return;const dt=Math.min((now-last)/1000,.05);last=now;const shouldStep=(started&&!paused)||(!started&&warm++<20);if(shouldStep){try{step(dt)}catch(e){reportRaftFrameError('simulation',e)}try{if(started)updateShadowAnchor()}catch(e){reportRaftFrameError('shadow update',e)}try{R.render(S,C);if(!raftFrameError)clearRaftFrameError()}catch(e){reportRaftFrameError('Babylon native render',e)}try{GFX.frame(now)}catch(e){reportRaftFrameError('graphics',e)}}else{try{R.render(S,C)}catch(e){reportRaftFrameError('Babylon native render',e)}GFX.idle()}}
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
async function startNewGame(){worldLoading.show('Menyiapkan dunia','Membangun rakit dan pulau terdekat…');if(!startGameDeferred()){worldLoading.hide();return false}startupDiagnostics?.skip('SAVE_RESTORE','Game baru tidak memulihkan simpanan.','raft.js:startNewGame');paused=true;menu=true;try{await waitForInitialWorld();await confirmGameReady('raft.js:startNewGame');await new Promise(r=>setTimeout(r,350));paused=false;menu=false;worldLoading.hide();if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock();return true}catch(error){startupDiagnostics?.recordError(error,'raft.js:startNewGame');paused=false;menu=true;worldLoading.hide();toast('Game gagal memuat pulau awal. Buka diagnostic log untuk detail.');return false}}
function mconf(){if(mscr=='main'){if(msel==0){mscr='diff';msel=1;mr()}else if(msel==2)void continueGame()}else{Object.assign(st,{hp:100,f:100,w:100,s:100});DF=DIFFS[msel];autoSaveTick=0;void startNewGame()}}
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
function openPause(){if(!started||paused)return;if(menu)closeMenu();clearInputs();saveGame(true);tpSet(false);paused=true;menu=true;psel=0;psConf=false;renderPs();$('ps').style.display='flex';document.exitPointerLock&&document.exitPointerLock()}
function resumeGame(){paused=false;menu=false;$('ps').style.display='none';$('station').style.display='none';$('sp').style.display='none';if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock()}
function initIcons(){const bi=(id,n,label)=>{const e=$(id);if(!e)return;e.classList.add('ib');e.style.backgroundImage='url('+uiIc(n)+')';e.textContent='';if(label){e.title=label;e.setAttribute('aria-label',label)}};
bi('bSettings','gear','Pengaturan grafis');bi('bBuild','hammer','Mode bangun');bi('bRot','rot','Putar bangunan');bi('bCraft','list','Kerajinan');bi('bJ','up','Naik / lompat');bi('bDive','up','Menyelam');if($('bDive'))$('bDive').style.transform='rotate(180deg)';
bi('ma','sword','Serang');bi('bChop','axe','Tebang pohon');bi('mg2','swap','Ganti senjata');bi('mc','chat','Buka chat');actIc();tpSet(false);
document.querySelectorAll('.bar em').forEach((e,i)=>{const n=['heart','drop','food'][i];e.innerHTML='<img src="'+uiIc(n,'w')+'" alt="" style="width:13px;height:13px;display:block">'});
$('ivx').innerHTML='<img src="'+uiIc('x')+'" alt="" style="width:38px;height:38px;display:block">';$('spx').innerHTML='<img src="'+uiIc('x')+'" alt="" style="width:32px;height:32px;display:block">';
$('sgi').src=uiIc('gear','w');$('sbi').src=uiIc('gear','w');document.documentElement.style.setProperty('--lock','url('+uiIc('lock','w')+')');
$('tpT').onclick=()=>tpSet(!tpOpen);$('bCraft').onclick=()=>{if(!started||paused)return;tpSet(false);openMenu(2)};$('bBuild').onclick=()=>{tb();tpSet(false)}}

initIcons();mainMenu();chk();ui();startupDiagnostics?.complete('MATERIAL_INITIALIZATION','raft.js:primary-materials');startupDiagnostics?.begin('PLAYER_INITIALIZATION','raft.js:player-and-hud');if(!P?.p||!P?.v||!S.activeCamera)throw new Error('Player initialization tidak lengkap: transform pemain atau active camera tidak tersedia.');startupDiagnostics?.complete('PLAYER_INITIALIZATION','raft.js:player-and-hud');requestAnimationFrame(loop);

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
startupDiagnostics?.begin('WORLD_INITIALIZATION','raft.js:world-and-island-metadata',30000);
const IWC=window.RAFT_ISLAND_WORLD;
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
const SN=ST.map(row=>row.slice());
const EXTRA=IWC.generateExtras(IWC.DEFAULT_SEED),MAP=IWC.allIslands(IWC.DEFAULT_SEED);
EXTRA.forEach(q=>SN.push([q.name,q.distance,q.x,'',q.description,{},q.radius]));
const M=(c,g,x,y,z,e)=>{const m=new N.Mesh(g,new N.MeshStandardMaterial({color:c,flatShading:true,roughness:.9}));if(e)m.material.emissive.setHex(e);m.position.set(x||0,y||0,z||0);m.castShadow=true;m.receiveShadow=true;return m};
const Y=(a,b,h,s)=>new N.CylinderGeometry(a,b,h,s||8),X=(w,h,d)=>new N.BoxGeometry(w,h,d),Q=Math.PI;
function mk(i){const row=SN[i];if(!row)throw new RangeError('Metadata pulau tidak ditemukan: '+i);const R=row[6],g=new N.Group(),A=(...m)=>g.add(...m),biome=IWC.BIOMES[MAP[i]?.biome]||IWC.BIOMES.tropical;
A(M(biome.land,Y(R*.72,R*1.05,4,28),0,-.4,0),M(biome.grass,Y(R*.70,R*.72,.05,24),0,1.62,0));
for(let k=0;k<7;k++){const a=k*2.4+i,r=R*(.12+.3*((k*37+i*11)%10)/10),s=.8+((k+i)%3)*.25,h=4*s,x=Math.cos(a)*r,z=Math.sin(a)*r,c=M(0x2f8a3a,new N.SphereGeometry(1.5*s,6,4),x,1.6+h,z);c.scale.y=.4;A(M(0x7a5632,Y(.2*s,.3*s,h,6),x,1.6+h/2,z),c)}
if(i==0)A(M(0x9a9a9a,Y(.5,.9,28,6),6,15,4),M(0xc0392b,Y(.62,.7,3,6),6,24,4),M(0xdddddd,new N.SphereGeometry(2,8,6,0,6.3,0,1.2),6,29,4));
if(i==1){const h=M(0x6b4a3a,X(22,7,7),R*.8,1,7);h.rotation.z=.25;A(h,M(0x555555,Y(.25,.25,16,5),R*.8-4,9,7),M(0x555555,Y(.25,.25,12,5),R*.8+4,8,7))}
if(i==2){const f=M(0x8a3a2a,new N.ConeGeometry(4.2,2.4,4),-6,5.8,5);f.rotation.y=.78;A(M(0xb08a5a,X(5,3,5),-6,3.1,5),f,M(0x7a5632,X(10,.3,2),R*.75,.2,0))}
if(i==3)for(let k=0;k<3;k++)A(M(0xf0efe8,X(6,3,3),-9+k*8,3.1,6-k*2));
if(i==4)A(M(0x884433,X(30,9,9),R*.7,1.5,10),M(0xcccccc,X(8,6,7),R*.7+8,7,10),M(0xc03030,Y(1.4,1.4,6,8),R*.7-4,9,10));
if(i==5){for(let k=0;k<4;k++)A(M(0x77777a,new N.ConeGeometry(4,12,6),Math.cos(k*1.6+.4)*R*.85,5,Math.sin(k*1.6+.4)*R*.85));A(M(0xffffff,Y(1.4,2,14,8),-8,9,-6),M(0xc0392b,Y(1.7,1.7,2,8),-8,17.5,-6))}
if(i==6){for(let k=0;k<8;k++)A(M(0x8d8f93,Y(.9,1,9,6),Math.cos(k*.785)*14,6,Math.sin(k*.785)*14));A(M(0x2a1a3a,new N.SphereGeometry(3,10,8),0,7,0,0x331155))}
if(i==7){const r=M(0xffd27a,new N.TorusGeometry(11,.4,6,24),0,1.8,0,0xaa7a20);r.rotation.x=Q/2;A(M(0xf4f1e6,new N.SphereGeometry(10,16,10,0,6.3,0,1.57),0,1.6,0,0x222018),r);for(let k=0;k<4;k++)A(M(0xffffff,Y(1.2,1.5,16,8),Math.cos(k*1.57+.8)*14,9.6,Math.sin(k*1.57+.8)*14))}
return g}
const IS=SN.map((s,i)=>{const g=new N.Group(),R=s[6],q={g,R,ch:[],nx:R*.1,nz:-R*.3,biome:MAP[i]?.biome||'tropical',index:i,coreBuilt:false,coreQueued:false,coreFailed:false,coreError:null,coreStack:null};g.visible=false;S.add(g);
for(let k=0;k<3;k++){const off=IWC.cacheOffsets(i)[k],x=off.x,z=off.z,m=M(0x8a5a2b,X(.9,.6,.6),x,1.9,z,0x553300);g.add(m);q.ch.push({x,z,m,index:k})}
const n=M(0x66e0ff,Y(.45,.45,3.2,8),q.nx,3.2,q.nz,0x2aa8cc);n.material.transparent=true;n.material.opacity=.65;g.add(n);return q});
const islandCoreQueue=[];let islandCoreFrame=0,islandCoreBusy=false;
const islandFrame=window.requestAnimationFrame||((fn)=>setTimeout(()=>fn(performance.now()),16));
function requestIslandCore(k){const q=IS[k];if(!q||q.coreBuilt||q.coreQueued||q.coreFailed)return;q.coreQueued=true;islandCoreQueue.push(k);scheduleIslandCore()}
function scheduleIslandCore(){if(islandCoreFrame||islandCoreBusy||!islandCoreQueue.length)return;islandCoreBusy=true;islandCoreFrame=islandFrame(()=>{islandCoreFrame=0;const k=islandCoreQueue.shift(),q=IS[k];if(q&&!q.coreBuilt){try{const core=mk(k);while(core.children.length)q.g.add(core.children[0]);q.coreBuilt=true;q.coreError=null}catch(e){q.coreFailed=true;q.coreError=String(e&&e.message||e);q.coreStack=String(e&&e.stack||'');startupDiagnostics?.recordError(e,'raft.js:island-core:'+k);console.error('[RAFT island core]',k,e)}}if(q)q.coreQueued=false;islandCoreBusy=false;if(islandCoreQueue.length)scheduleIslandCore()})}
window.RAFT_ISLAND_STREAM=Object.freeze({request:requestIslandCore,waitFor(k,timeoutMs=3000){return new Promise(resolve=>{const started=performance.now();let settled=false;const finish=ok=>{if(settled)return;settled=true;resolve(ok)};const check=()=>{const q=IS[k];if(!q){finish(false);return}if(q.coreBuilt){finish(true);return}if(q.coreFailed||performance.now()-started>=Math.max(100,timeoutMs)){finish(false);return}requestIslandCore(k);islandFrame(check)};check()})},stats(){return{built:IS.filter(q=>q.coreBuilt).length,failed:IS.filter(q=>q.coreFailed).length,errors:IS.map((q,index)=>q.coreFailed?{index,error:q.coreError,stack:q.coreStack}:null).filter(Boolean),queued:islandCoreQueue.length,total:IS.length}}});
if(IS.length!==16)throw new Error('World harus memuat tepat 16 pulau, ditemukan '+IS.length);
startupDiagnostics?.complete('WORLD_INITIALIZATION','raft.js:16-island-metadata');
const SG=window.SGX={D:0,i:0,r:Array(IS.length).fill(0),cut:[],e:Array(IS.length*3).fill(0),X:0};window.STX=ST;window.ISLAND_META=SN;window.ISX=IS;let spd=0,hold=0,lastTxt='';
const nav=$('nav'),sailN=()=>props.filter(p=>p.t===17).length,anchored=()=>props.some(p=>p.t===18);
const loot=(j,c)=>{const L=IWC.cacheReward(j,c),o=[];if(!L)return false;for(const k in L){give(k,L[k]);o.push(nm(k)+' ×'+L[k])}toast('Peti: '+o.join(', '));ui();return true};window.RAFT_OPEN_CHEST_REWARD=loot;
const syncCacheFlags=flags=>{if(Array.isArray(flags))SG.e=Array.from({length:IS.length*3},(_,i)=>flags[i]?1:0);for(let i=0;i<IS.length;i++)for(let c=0;c<3;c++){const got=!!SG.e[i*3+c];IS[i].ch[c].m.userData.got=got;IS[i].ch[c].m.visible=!got}};
window.RAFT_CACHE_SYNC=Object.freeze({apply:syncCacheFlags});
const restoreStoryState=source=>{const state=window.RAFT_STORY_CORE?window.RAFT_STORY_CORE.normalise(source,IS.length):{D:0,i:0,r:Array(IS.length).fill(0),cut:[],e:Array(IS.length*3).fill(0),X:0};SG.D=state.D;SG.i=state.i;SG.r=state.r.slice();SG.r.length=IS.length;SG.cut=state.cut.slice();SG.e=state.e.slice();SG.X=window.RAFT_NAV_CORE?.courseX(state.X)||0;syncCacheFlags(SG.e);refreshMapAccess();window.RAFT_TREE_SYNC?.apply();return state};
window.RAFT_STORY_SYNC=Object.freeze({restore:restoreStoryState,apply:restoreStoryState,merge(source){const state=window.RAFT_STORY_CORE?window.RAFT_STORY_CORE.merge(SG,source,IS.length):source;return restoreStoryState(state)},snapshot:()=>({D:SG.D,i:SG.i,r:SG.r.slice(0,IS.length),cut:SG.cut.slice(0,192),e:SG.e.slice(0,IS.length*3),X:SG.X})});
const end=()=>{const e=$('en');e.style.display='flex';e.innerHTML='<h1>TAMAT</h1><p>Kubah Utopia terbuka. Di dalam ada kebun, air jernih, dan ribuan tabung tidur. Suara di radio ternyata mesin yang sama dengan rekaman Dr. Halden, terus memanggil penyintas agar Utopia tidak pernah kosong. Di dinding ada satu tuas: bangunkan semuanya, atau biarkan mereka bermimpi. Rakitmu menunggu di dermaga. Lautan masih terbuka.</p><p>Hari ke-'+dayN+'</p><div><button>Lanjut bermain</button><button>Simpan dan ke menu</button></div>';const b=e.querySelectorAll('button');b[0].onclick=()=>e.style.display='none';b[1].onclick=()=>{saveGame(true);location.reload()}};
const note=j=>{const row=SN[j];if(!row||SG.r[j])return;SG.r[j]=1;SG.r.length=IS.length;if(j<8)SG.i=Math.max(SG.i,j+1);const e=$('nt');e.innerHTML='<b>'+row[0]+'</b>'+row[4]+(j===0?'<br><br><b>🗺️ PETA NAVIGASI DIPEROLEH</b> · Sekarang peta menampilkan posisi kamu dan pulau-pulau tujuan. Tekan M atau tombol Peta.':'')+'<br><button>Tutup</button>';e.style.display='block';e.querySelector('button').onclick=()=>{e.style.display='none';if(j==7)end()};toast(j===0?'🗺️ Peta Navigasi diperoleh!':'Pulau ditemukan · '+row[0]);window.RAFT_EXPLORATION?.publishStory();saveGame(true);if(j===0)refreshMapAccess()};
const mod=dt=>{if(!started||paused)return;
const j=Math.min(SG.i,7),t=ST[j],go=SG.i<8,need=go&&t[3]&&!gear[t[3]],dist=t[1]-SG.D;
hold=go&&dist<46&&(!SG.r[j]||Math.hypot(P.p.x,P.p.z)>14);
const engineProp=props.find(p=>p.t===26),engineOn=!!(engineProp&&engineProp.fuel>0);if(engineOn)engineProp.fuel=Math.max(0,engineProp.fuel-dt);let v=.5+sailN()*2.6+(engineOn?7:0)+(gear.kemudi?1.2:0);if(anchored()||need||hold)v=0;
SG.D+=v*dt;spd=v;
for(let k=0;k<IS.length;k++){const q=IS[k],meta=SN[k];if(!meta)continue;const z=SG.D-meta[1],gx=meta[2]-(SG.X||0);q.g.position.set(gx,0,z);const vis=Math.abs(z)<420;q.g.visible=vis;if(!vis)continue;window.RAFT_ISLAND_STREAM?.request(k);window.RAFT_VEGETATION?.requestIsland(k);
const d=Math.hypot(P.p.x-gx,P.p.z-z);
if(d<q.R*1.05){const h=d<q.R*.72?1.6:1.6-(d-q.R*.72)/(q.R*.33)*4;if(P.p.y<h+.1&&P.vy<=.5){P.p.y=h;P.vy=0;P.gr=1}}
if(d<q.R){for(const c of q.ch)if(!c.m.userData.got&&!c.m.userData.pending&&Math.hypot(P.p.x-gx-c.x,P.p.z-z-c.z)<2.8){window.CN={c,k,ci:c.index}}
if(!SG.r[k]&&Math.hypot(P.p.x-gx-q.nx,P.p.z-z-q.nz)<2.6)note(k)}}};
const hud=()=>{if(!started){nav.style.display='none';return}refreshMapAccess();const j=Math.min(SG.i,7),t=ST[j],go=SG.i<8,need=go&&t[3]&&!gear[t[3]];
let s='⛵ '+spd.toFixed(1)+' m/d · Haluan '+(SG.X<-.5?'Kiri':SG.X>.5?'Kanan':'Tengah')+(anchored()?' · ⚓ Jangkar':'');
s+=go?(need?'\n📡 Butuh '+nm(t[3])+' untuk melanjutkan':'\n🏝 '+t[0]+' · '+Math.max(0,(t[1]-SG.D)|0)+' m'+(hold?'\nBerlabuh: jelajahi pulau, baca catatan, lalu kembali ke rakit':(sailN()||gear.mesin?'':'\nBangun Layar atau Mesin agar lebih cepat'))):'\n🌅 Utopia tercapai · berlayar bebas';
if(s!==lastTxt){lastTxt=s;nav.textContent=s}nav.style.display='block'};

// F11.9: peta berada di toolbar; perahu kecil menjadi kendaraan terpisah dari rakit utama.
let mapOpen=false,mapCanvas=null,mapCtx=null,mapStatus=null;
const mapButton=document.createElement('button');mapButton.id='raftMapButton';mapButton.type='button';mapButton.textContent='🗺️';mapButton.setAttribute('aria-label','Buka peta navigasi');mapButton.title='Peta Navigasi';mapButton.style.cssText='display:none;pointer-events:auto;padding:0;border:1px solid #d8bd78;border-radius:14px;background:#123b4b;color:#fff;font:700 22px system-ui;box-shadow:0 4px 14px #0008';document.getElementById('tp')?.appendChild(mapButton);
const mapOverlay=document.createElement('div');mapOverlay.id='raftMapOverlay';mapOverlay.style.cssText='position:fixed;inset:0;z-index:100130;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(0,8,16,.86);font:14px system-ui;color:#fff;pointer-events:auto';
mapOverlay.innerHTML='<section style="width:min(560px,96vw);max-height:94dvh;display:flex;flex-direction:column;gap:8px;background:#102b39;border:1px solid #d3b46d;border-radius:18px;padding:12px;box-shadow:0 18px 55px #000b"><header style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b>🗺️ PETA SAMUDRA</b><button id="raftMapClose" type="button" style="border:0;border-radius:9px;padding:8px 12px;background:#315366;color:white;font-weight:700">Tutup ✕</button></header><canvas id="raftMapCanvas" width="560" height="650" style="width:100%;max-height:68dvh;object-fit:contain;border-radius:10px;background:#082638"></canvas><div id="raftMapStatus" style="font-size:12px;opacity:.86;text-align:center">Posisi kamu ditandai panah merah.</div></section>';
document.body.appendChild(mapOverlay);mapCanvas=mapOverlay.querySelector('#raftMapCanvas');mapCtx=mapCanvas.getContext('2d');mapStatus=mapOverlay.querySelector('#raftMapStatus');
function refreshMapAccess(){mapButton.style.display=SG.r[0]?'block':'none';if(!SG.r[0]&&mapOpen)closeMap()}
function drawMap(){if(!mapCtx)return;const g=mapCtx,w=mapCanvas.width,h=mapCanvas.height;g.clearRect(0,0,w,h);g.fillStyle='#082638';g.fillRect(0,0,w,h);for(let x=35;x<w-20;x+=48){g.strokeStyle='rgba(160,210,220,.08)';g.beginPath();g.moveTo(x,18);g.lineTo(x,h-20);g.stroke()}for(let y=35;y<h-20;y+=48){g.strokeStyle='rgba(160,210,220,.08)';g.beginPath();g.moveTo(18,y);g.lineTo(w-18,y);g.stroke()}
 const minX=-80,maxX=80,maxD=4300,px=x=>30+(x-minX)/(maxX-minX)*(w-60),py=d=>h-34-(Math.max(0,Math.min(maxD,d))/maxD)*(h-76);
 g.strokeStyle='rgba(95,197,218,.3)';g.lineWidth=2;g.setLineDash([5,8]);g.beginPath();g.moveTo(px(0),py(0));g.lineTo(px(0),py(maxD));g.stroke();g.setLineDash([]);
 for(let d=0;d<=maxD;d+=500){g.fillStyle='rgba(225,243,248,.48)';g.font='10px system-ui';g.fillText(d+' m',6,py(d)-4)}
 for(let k=0;k<SN.length;k++){const row=SN[k],x=row[2],d=row[1],visited=!!SG.r[k],target=k===Math.min(SG.i,7);g.beginPath();g.arc(px(x),py(d),target?8:visited?6:4,0,6.283);g.fillStyle=visited?'#62d6a4':target?'#ffd36a':'#7898a7';g.fill();g.strokeStyle=target?'#fff1bd':'rgba(255,255,255,.55)';g.lineWidth=target?2:1;g.stroke();g.fillStyle='#eaf7ff';g.font=target?'bold 12px system-ui':'10px system-ui';g.fillText(row[0],px(x)+9,py(d)+3)}
 const pos=window.RAFT_NAV_CORE?.mapPosition(SG.D,P.p.z,P.p.x,SG.X)||{x:P.p.x+SG.X,d:SG.D-P.p.z};g.save();g.translate(px(pos.x),py(pos.d));g.rotate(0);g.fillStyle='#ff5d5d';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(0,-12);g.lineTo(9,9);g.lineTo(0,5);g.lineTo(-9,9);g.closePath();g.fill();g.stroke();g.restore();g.fillStyle='#fff';g.font='bold 11px system-ui';g.fillText('KAMU',px(pos.x)+12,py(pos.d)-8);mapStatus.textContent='Posisi: '+Math.round(pos.x)+' X · '+Math.max(0,Math.round(pos.d))+' m dari awal | Haluan: '+Math.round(SG.X)+' | '+(window.RAFT_NAV?.getStatus?.()||'');}
function openMap(){if(!SG.r[0])return toast('Peta ditemukan di Menara Radio, pulau pertama.');mapOpen=true;mapOverlay.style.display='flex';drawMap()}
function closeMap(){mapOpen=false;mapOverlay.style.display='none'}
mapButton.addEventListener('click',openMap);mapOverlay.querySelector('#raftMapClose').addEventListener('click',closeMap);mapOverlay.addEventListener('click',e=>{if(e.target===mapOverlay)closeMap()});
const targetCourse=()=>{const j=Math.min(SG.i,7);return ST[j]?.[2]||0};
const canPilot=()=>window.RAFT_EXPLORATION?.isHost?.()!==false;
const setCourse=x=>{if(!canPilot())return toast('Hanya kapten/host yang dapat mengendalikan haluan.');SG.X=window.RAFT_NAV_CORE.courseX(x);window.RAFT_EXPLORATION?.publishStory();saveGame(true);drawMap();return SG.X};
window.RAFT_NAV=Object.freeze({canControl:canPilot,steer(direction){if(!canPilot())return false;const next=window.RAFT_NAV_CORE.steer(SG.X,direction,4);setCourse(next);toast('Haluan '+(direction<0?'ke kiri':'ke kanan')+' · '+Math.round(SG.X));return true},center(){setCourse(0);toast('Haluan kembali ke tengah.');return true},align(){const next=window.RAFT_NAV_CORE.courseForIsland(targetCourse(),P.p.x);setCourse(next);toast('Haluan diarahkan ke '+ST[Math.min(SG.i,7)][0]+'.');return true},getStatus(){const j=Math.min(SG.i,7);return 'Tujuan: '+(ST[j]?.[0]||'Samudra')+' · haluan '+(SG.X<-.5?'kiri':SG.X>.5?'kanan':'tengah')},getCourse(){return SG.X}});
const mapTimer=setInterval(()=>{if(mapOpen)drawMap()},650);
document.addEventListener('keydown',e=>{if(mapOpen){if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeMap()}return}if(e.code==='KeyM'&&SG.r[0]&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();openMap();return}const station=document.getElementById('station'),title=document.getElementById('stationTitle')?.textContent||'';if(station?.style.display==='flex'&&/RODA KEMUDI|PERAHU KECIL/.test(title)){if(e.code==='KeyA'||e.code==='ArrowLeft'){e.preventDefault();e.stopImmediatePropagation();window.RAFT_NAV.steer(-1)}else if(e.code==='KeyD'||e.code==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();window.RAFT_NAV.steer(1)}}},true);
const _sd=saveData,_lg=loadGame,_sg=startGame,_st=step;
saveData=function(){const o=_sd();o.story=window.RAFT_STORY_SYNC?.snapshot?.()||JSON.parse(JSON.stringify(SG));return o};
loadGame=function(sourceData){const r=_lg.apply(this,arguments);if(r){let data=sourceData;try{if(!data||typeof data!=='object')data=JSON.parse(localStorage.getItem(SAVE_KEY))}catch(e){startupDiagnostics?.recordWarning(e,'raft.js:story-save-read');data=null}if(data?.story)window.RAFT_STORY_SYNC?.restore(data.story)}return r};
startGame=function(){SG.D=0;SG.i=0;SG.r=Array(IS.length).fill(0);SG.cut=[];SG.e=Array(IS.length*3).fill(0);SG.X=0;syncCacheFlags(SG.e);closeMap();refreshMapAccess();for(const q of IS)for(const c of q.ch){c.m.userData.got=0;c.m.userData.pending=0;c.m.visible=true}return _sg.apply(this,arguments)};
step=function(dt){_st(dt);try{mod(dt);hud()}catch(e){if(!step.err){step.err=1;startupDiagnostics?.recordError(e,'raft.js:simulation-step');console.error(e)}}};
})();

/* ===== Script inline berikutnya ===== */

(()=>{
const NI={tangan:['👊','Tangan Kosong'],belati:['🔪','Belati'],pedang:['🗡️','Pedang Kayu'],pedangbesi:['⚔️','Pedang Besi'],kerangbakar:['🐚','Kerang Bakar'],pepesikan:['🍲','Pepes Ikan'],supkentang:['🥣','Sup Kentang'],nasikelapa:['🍚','Nasi Kelapa'],saladbuah:['🥗','Salad Buah'],ikanasap:['🍢','Ikan Asap'],bahanbakar:['⛽','Bahan Bakar'],panah:['🏹','Anak Panah'],panahbesi:['🎯','Panah Baja'],parang:['🔪','Parang'],tombak:['🔱','Tombak'],kapak:['🪓','Kapak'],kapakbesi:['🪓','Kapak Baja'],tombakbesi:['🗡️','Tombak Besi'],busur:['🏹','Busur'],zirah:['🛡️','Zirah Rakit'],zirahkuat:['🛡️','Zirah Tebal']};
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
R2('panah','Anak Panah ×5','Perlengkapan','Amunisi untuk Busur.',{kayu:2,besi:1,bulu:1},{out:5,tb:1});
R2('panahbesi','Panah Baja ×4','Perlengkapan','Amunisi Busur yang lebih kuat.',{kayu:2,ingotbesi:1,bulu:2},{out:4,tb:1});
G('parang','Parang','Senjata jarak dekat yang cepat.',{kayu:3,besi:2,tali:1});
G('tombak','Tombak','Jangkauan panjang untuk menusuk hiu.',{kayu:4,besi:2,tali:2});
G('kapak','Kapak','Pukulan berat, lambat.',{kayu:3,ingotbesi:2,tali:2});G('belati','Belati','Cepat, damage kecil.',{kayu:2,besi:2,tali:1});G('pedang','Pedang Kayu','Seimbang, jangkauan sedang.',{kayu:5,besi:2,tali:2});G('pedangbesi','Pedang Besi','Tajam dan kuat.',{kayu:3,ingotbesi:4,tali:2});
G('tombakbesi','Tombak Besi','Tombak terkuat dengan mata logam.',{kayu:3,ingotbesi:3,tali:2});
G('busur','Busur','Senjata jarak jauh. Butuh Anak Panah.',{kayu:3,tali:4,daun:2});
G('zirah','Zirah Rakit','Mengurangi 40% kerusakan gigitan hiu.',{plastik:10,besi:6,tali:4});
if(!ItemSystem.registerRecipes(RC.map(r=>({id:r.id,out:r.id,cost:r.c,quantity:r.out||1,equipment:!!r.once,category:r.cat,station:r.tb?'workbench':'hand'}))))console.error('[Bagian 2] Ada resep yang tidak cocok dengan katalog item.');
// senjata: id, damage, jangkauan, jeda
const FIST=['tangan',8,2.8,.6],WP=[['parang',14,3.4,.45],['tombak',20,4.6,.7],['kapak',26,3.4,.9],['kapakbesi',32,3.5,.85],['tombakbesi',34,4.8,.8],['busur',0,0,.9],['belati',10,2.8,.28],['pedang',22,3.8,.45],['pedangbesi',36,4.0,.5]];
let cur=0,cd=0,pb=0,fT=0,sT=0,mg=null,mf=0,ws=null,ct=0,fr=0;const sh={hp:100,dead:0,flee:0},AR=[],RP={},CH=[],ci=$('ci'),touch2=document.body.classList.contains('t');window.RAFT_REMOTE_PLAYERS=RP;
const M=(c,g,x,y,z)=>{const m=new N.Mesh(g,new N.MeshStandardMaterial({color:c}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m},owned=()=>[FIST,...WP.filter(w=>gear[w[0]])],mx=()=>80+40*(DF.k||1);
const hit=d=>{if(window.RAFT_ITEM_TX?.online())return;sh.hp-=d;sh.flee=4;toast('Kena! −'+d);if(sh.hp<=0){sh.dead=75;shark.visible=false;give('ikan',3);give('kulit',1);ui();toast('🦈 Hiu tumbang! Dapat Ikan ×3 dan Kulit ×1')}};
window.RAFT_SHARK_SYNC={apply(state){if(!state)return;const target={x:Number(state.x)||0,z:Number(state.z)||0,ry:Number(state.ry)||0};if(!shark.userData.netReady){shark.position.x=target.x;shark.position.z=target.z;shark.rotation.y=target.ry;shark.userData.netReady=true}else shark.userData.netTarget=target;sh.hp=Number.isFinite(state.hp)?state.hp:100;sh.dead=state.deadUntil>Date.now()?(state.deadUntil-Date.now())/1000:0;shark.visible=sh.dead<=0},attack:()=>false};
const atk=()=>{if(!started||paused||menu||cd>0)return;const o=owned(),w=o[cur%o.length],dir=C.getWorldDirection(V());cd=w[3];
if(w[0]=='busur'){const a=inv.panahbesi>0?'panahbesi':inv.panah>0?'panah':0;if(!a){cd=0;return toast('Anak panah habis.')}const online=!!window.RAFT_ITEM_TX?.online();if(!online){inv[a]--;wearEquipment('busur',1)}ui();const m=M(0xd9c08a,new N.BoxGeometry(.04,.04,.9),C.position.x,C.position.y,C.position.z);m.position.addScaledVector(dir,1);S.add(m);AR.push({m,v:dir.clone().multiplyScalar(42),dmg:a=='panahbesi'?30:18,weapon:'busur',ammo:a,t:3});return}
const mobHit=!!(window.MON&&MON.melee(C.position,dir,w[2],w[1],w[0]));const to=shark.position.clone().sub(C.position),d=to.length(),sharkHit=!!(shark.visible&&d<w[2]+1.3&&to.normalize().dot(dir)>.5);if(sharkHit){if(window.RAFT_ITEM_TX?.online())window.RAFT_SHARK_SYNC?.attack(w[0]);else hit(w[1])}if(!mobHit&&!sharkHit)toast(w[0]==='tangan'?'👊 Tidak ada target di depanmu.':'Tidak ada target dalam jangkauan.');else if(sharkHit&&!mobHit)wearEquipment(w[0],1);else if(!window.RAFT_ITEM_TX?.online())wearEquipment(w[0],1);return mobHit||sharkHit};
const cyc=()=>{const o=owned();if(!o.length)return;cur=(cur+1)%o.length;toast('Senjata: '+nm(o[cur][0]))};
// motor
const mkM=()=>{const g=new N.Group(),p=new N.Group();g.add(M(0x2b2f35,new N.BoxGeometry(.6,.6,.6),0,.5,0),M(0xc0392b,new N.BoxGeometry(.64,.25,.64),0,.9,0),M(0x555a60,new N.CylinderGeometry(.06,.06,1.1,6),0,-.1,.1));for(let k=0;k<3;k++){const b=M(0x888d93,new N.BoxGeometry(.7,.08,.18),0,0,0);b.rotation.z=k*2.09;p.add(b)}p.position.set(0,-.65,.1);g.add(p);g.userData.p=p;return g};
const mtr=()=>{if(!mg)mg=mkM();if(mg.parent!==raft)raft.add(mg);let b=null;cells.forEach((_,k)=>{const[i,j]=k.split(',').map(Number);if(!b||j>b[1])b=[i,j]});if(b)mg.position.set(b[0]*TS,.2,b[1]*TS+TS/2+.35)};
// multiplayer
const log=m=>{CH.push(m);if(CH.length>5)CH.shift();$('cl2').textContent=CH.join('\n');clearTimeout(ct);ct=setTimeout(()=>{CH.length=0;$('cl2').textContent=''},15000)};
const av=(id,n)=>{const g=new N.Group();g.add(M(new N.Color('hsl('+(id*47)%360+',60%,50%)'),new N.CylinderGeometry(.28,.28,.8,8),0,.85,0),M(0x2b3a55,new N.CylinderGeometry(.1,.1,.45,6),-.13,.225,0),M(0x2b3a55,new N.CylinderGeometry(.1,.1,.45,6),.13,.225,0),M(0xf1c9a0,new N.SphereGeometry(.24,8,6),0,1.5,0));const cv=document.createElement('canvas');cv.width=256;cv.height=64;const x=cv.getContext('2d');x.font='700 30px system-ui';x.textAlign='center';x.lineWidth=5;x.strokeStyle='#000';x.fillStyle='#fff';x.strokeText(n,128,42);x.fillText(n,128,42);const s=new N.Sprite(new N.SpriteMaterial({map:new N.CanvasTexture(cv),depthTest:false}));s.scale.set(2,.5,1);s.position.y=2.2;g.add(s);S.add(g);return g};
const up=m=>{let r=RP[m.id];if(!r)r=RP[m.id]={g:av(m.id,String(m.n||'Pemain').slice(0,16))};r.x=+m.x||0;r.y=+m.y||0;r.z=+m.z||0;if(r.g.position.lengthSq()==0)r.g.position.set(r.x,r.y,r.z)};
const drop=()=>{for(const k in RP){S.remove(RP[k].g);GFX.disposeTree(RP[k].g);delete RP[k]}};
function conn(){const u=new URLSearchParams(location.search),q=u.get('mp');if(!(window.MP||q!==null))return;
// Sambungan dibuat oleh bootstrap sebelum scene 3D dibangun; gunakan ulang agar tidak ada dua socket.
const endpoint=q&&/^wss?:/.test(q)?q:(location.protocol=='https:'?'wss://':'ws://')+location.host+'/game/raft/';
try{
 const boot=window.RAFT_MP_BOOT;
 if(boot&&boot.socket&&boot.socket.readyState<2)ws=boot.socket;
 else{ws=new WebSocket(endpoint);if(boot)boot.attachSocket(ws,true)}
}catch(e){ws=null;window.RAFT_MP_BOOT?.setStatus('Gagal membuka WebSocket: '+String(e&&e.message||e));return}
ws.onopen=()=>{const n=u.get('name');if(n)ws.send(JSON.stringify({t:'j',n}))};
ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}if(m.t=='hi')(m.o||[]).forEach(up);else if(m.t=='p')up(m);else if(m.t=='q'){const r=RP[m.id];if(r){S.remove(r.g);GFX.disposeTree(r.g);delete RP[m.id]}}else if(m.t=='c')log(String(m.n).slice(0,16)+': '+String(m.m).slice(0,120))};
ws.onclose=()=>{ws=null;drop();setTimeout(conn,4000)};ws.onerror=()=>{}}
window.WSX=()=>ws;const online=()=>ws&&ws.readyState==1,openC=()=>{if(!online())return toast('Multiplayer tidak terhubung.');ci.style.display='block';ci.focus()};
ci.onkeydown=e=>{e.stopPropagation();if(e.key=='Enter'){const t=ci.value.trim();if(t&&online())ws.send(JSON.stringify({t:'c',m:t}));ci.value='';ci.style.display='none';ci.blur()}else if(e.key=='Escape'){ci.style.display='none';ci.blur()}};
window.RAFT_COMBAT=Object.freeze({currentWeapon:()=>{const list=owned();return list.length?list[cur%list.length][0]:null},hasWeapon:id=>!!gear[id]});
addEventListener('keydown',e=>{if(!started||paused||menu||e.target===ci)return;if(e.code=='KeyF')atk();else if(e.code=='KeyG')cyc();else if(e.code=='KeyT'){e.preventDefault();openC()}});
$('ma').onclick=atk;$('mg2').onclick=cyc;$('mc').onclick=openC;
const wp=$('wp');let last='';
const hd=()=>{if(!started){wp.style.display='none';return}const o=owned(),w=o.length?o[cur%o.length][0]:0,axeReady=w==='kapak'||w==='kapakbesi';let s=w?NI[w][0]+' '+NI[w][1]+(w=='busur'?'  🏹 '+((inv.panah|0)+(inv.panahbesi|0)):'')+(touch2?'':'  [F] serang · [G] ganti'+(axeReady?' · [H] tebang':'')):'';
if(gear.mesin)s+='\n⛽ '+(inv.bahanbakar|0)+(mf?'':' · mesin mati');if(online())s+='\n👥 '+(Object.keys(RP).length+1)+' pemain'+(touch2?'':' · [T] chat');if(sh.dead)s+='\n🦈 Hiu muncul lagi '+Math.ceil(sh.dead)+'d';
if(s!==last){last=s;wp.textContent=s}wp.style.display=s?'block':'none';for(const b of['ma','mg2'])$(b).style.display=touch2&&o.length?'block':'none';const chopButton=$('bChop');if(chopButton)chopButton.style.display=touch2&&axeReady?'block':'none';$('mc').style.display=touch2&&online()?'block':'none'};
const _s2=step;
step=function(dt){_s2(dt);try{if(!started||paused){hd();return}
cd=Math.max(0,cd-dt);mf=gear.mesin&&inv.bahanbakar>0?1:0;window.MO=mf;if(mf&&!props.some(p=>p.t===18)){fT+=dt;if(fT>40){fT=0;inv.bahanbakar--;ui()}}
if(gear.mesin){if(!mg||(++fr%60==0))mtr();mg.visible=true;mg.userData.p.rotation.z+=dt*(mf?30:0)}else if(mg)mg.visible=false;
if(!window.RAFT_ITEM_TX?.online()&&sh.dead>0){sh.dead-=dt;if(sh.dead<=0){sh.dead=0;sh.hp=mx();shark.visible=true}}if(!window.RAFT_ITEM_TX?.online()&&sh.flee>0)sh.flee-=dt;
if(!window.RAFT_ITEM_TX?.online()&&(sh.dead>0||sh.flee>0)){const dx=shark.position.x-P.p.x,dz=shark.position.z-P.p.z,d=Math.hypot(dx,dz)||1,r=Math.max(d,sh.dead>0?260:24);shark.position.x=P.p.x+dx/d*r;shark.position.z=P.p.z+dz/d*r}
if(!window.RAFT_ITEM_TX?.online()&&gear.zirah&&bite>1.15&&pb<=1.15)st.hp=Math.min(100,st.hp+DF.bd*.4);pb=bite;
for(let i=AR.length-1;i>=0;i--){const a=AR[i];a.v.y-=9*dt;a.m.position.addScaledVector(a.v,dt);a.m.lookAt(a.m.position.clone().add(a.v));a.t-=dt;if(window.MON&&MON.arrow(a.m.position,a.dmg,a.weapon,a.ammo))a.t=0;if(shark.visible&&a.m.position.distanceTo(shark.position)<1.7){if(window.RAFT_ITEM_TX?.online())window.RAFT_SHARK_SYNC?.attack('busur',a.ammo);else hit(a.dmg);a.t=0}if(a.t<=0||a.m.position.y<-.4){S.remove(a.m);AR.splice(i,1)}}
for(const k in RP){const r=RP[k],e=Math.min(1,dt*10);r.g.position.x+=(r.x-r.g.position.x)*e;r.g.position.y+=(r.y-r.g.position.y)*e;r.g.position.z+=(r.z-r.g.position.z)*e}
sT+=dt;if(sT>.1&&online()){sT=0;ws.send(JSON.stringify({t:'s',x:+P.p.x.toFixed(2),y:+P.p.y.toFixed(2),z:+P.p.z.toFixed(2),r:+P.yaw.toFixed(2),safe:raftSafeSurface}))}
hd()}catch(e){if(!step.e2){step.e2=1;startupDiagnostics?.recordError(e,'raft.js:multiplayer-step-v1');console.error(e)}}};
conn();
})();

/* ===== Script inline berikutnya ===== */

// ===== MULTIPLAYER v2: nama + cookie, rakit bersama, monster pulau =====
(()=>{
if(!window.MP)return;
const $$=i=>document.getElementById(i),gc=k=>{const m=document.cookie.split('; ').find(c=>c.startsWith(k+'='));return m?decodeURIComponent(m.slice(k.length+1)):''};
{const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');g.font='128px serif';g.textAlign='center';g.textBaseline='middle';g.fillText('🥩',96,104);IC.daging=c.toDataURL();NM.daging='🥩 Daging Mentah';CAT.daging='c';FOOD.daging=[22,0,'Daging mentah, lumayan mengenyangkan!',2,4]}
let sock=null,joined=false,mt={},MN={},isl=-1,sentIsl=false,lh='',seen=0,a1=0,a2=0,a3=0,a4=0,worldRev=0,hostId=0,selfId=0;
const send=o=>{if(sock&&sock.readyState==1)sock.send(JSON.stringify(o));else window.RAFT_MP_BOOT?.send(o)};
if(window.RAFT_SHARK_SYNC)window.RAFT_SHARK_SYNC.attack=(weapon,ammo)=>send({t:'h',target:'shark',weapon,ammo});
let serverInventoryState=null,serverInventoryRevision=0,serverInventoryReady=false,itemTxInFlight=null,itemTxLastSent=0,itemTxTimer=0;
const itemTxPending=new Map(),itemTxQueue=[];
const itemRequestId=()=>{try{return crypto.randomUUID().replace(/-/g,'')}catch(_){return 'rq'+Date.now().toString(36)+Math.random().toString(36).slice(2,20)}};
function flushItemTxQueue(){if(itemTxInFlight||!joined||!sock||sock.readyState!==1||!serverInventoryReady||!itemTxQueue.length)return;const wait=190-(Date.now()-itemTxLastSent);if(wait>0){if(!itemTxTimer)itemTxTimer=setTimeout(()=>{itemTxTimer=0;flushItemTxQueue()},wait);return}const request=itemTxQueue.shift();if(!Number.isSafeInteger(request.baseRevision))request.baseRevision=serverInventoryRevision;itemTxInFlight=request.requestId;itemTxLastSent=Date.now();const pending=itemTxPending.get(request.requestId);if(pending)pending.request=request;send(request)}
function applyServerInventory(message){if(!message||typeof message!=='object')return false;const state=message.inventoryState;if(state&&window.RAFT_ITEM_INVENTORY?.validate(state)){serverInventoryState=state;serverInventoryRevision=state.revision;serverInventoryReady=true}if(message.inventory&&typeof message.inventory==='object'){Object.keys(inv).forEach(k=>delete inv[k]);Object.assign(inv,message.inventory)}if(message.durability&&typeof message.durability==='object'){Object.keys(durability).forEach(k=>delete durability[k]);Object.assign(durability,message.durability)}if(message.gear&&typeof message.gear==='object')Object.assign(gear,message.gear);if(Number.isSafeInteger(message.revision))serverInventoryRevision=message.revision;if(message.inventoryState||message.inventory){saveGame(true);ui();flushItemTxQueue()}return true}
function requestItemTransaction(action,payload={}){if(!joined||!sock||sock.readyState!==1||!serverInventoryReady||itemTxQueue.length>=64)return false;const requestId=itemRequestId();const request={t:'IT',requestId,baseRevision:null,action,...payload};if(itemTxPending.has(requestId))return false;itemTxPending.set(requestId,{action,createdAt:Date.now(),dropId:payload.dropId,pickupMethod:payload.pickupMethod,island:payload.island,slot:payload.slot,foodEffect:Array.isArray(payload.foodEffect)?payload.foodEffect.slice(0,5):null,cleanseVenom:payload.cleanseVenom===true,request:null});itemTxQueue.push(request);flushItemTxQueue();return requestId}
window.RAFT_ITEM_TX=Object.freeze({online:()=>joined&&!!sock&&sock.readyState===1,state:()=>serverInventoryState,revision:()=>serverInventoryRevision,ready:()=>serverInventoryReady,request:requestItemTransaction});
window.RAFT_EXPLORATION=Object.freeze({isHost:()=>joined&&selfId>0&&selfId===hostId,claim:(i,c)=>{if(!joined||!sock||sock.readyState!==1)return false;if(!serverInventoryReady)send({t:'P',me:pers()});send({t:'E',i,c});return true},publishStory:()=>{const g=window.SGX;if(g&&joined&&sock&&sock.readyState===1)send({t:'S',s:{D:g.D,i:g.i,r:g.r,cut:g.cut||[],X:window.RAFT_NAV_CORE?.courseX(g.X)||0}})},getIsland:()=>isl,requestDeath:y=>{if(!joined||!sock||sock.readyState!==1||st.hp>0)return false;send({t:'X'});return true},claimDrop:id=>{if(!joined||!sock||sock.readyState!==1)return false;send({t:'Y',id});return true}});
const ov=window.RAFT_MP_BOOT?.overlay||document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#06202e;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:20px';
if(!window.RAFT_MP_BOOT?.overlay){ov.innerHTML='<div style="max-width:340px;width:100%"><div style="font-size:54px">🛶</div><h2 style="margin:6px 0">Rakit Bersama</h2><p id="mpm" style="opacity:.85;font-size:15px">Menyambung ke server…</p><input id="mpi" maxlength="16" placeholder="Nama pemain" autocomplete="off" style="display:none;width:100%;box-sizing:border-box;padding:12px;font-size:18px;border-radius:10px;border:0;margin:8px 0;text-align:center"><button id="mpb" style="display:none;width:100%;padding:12px;font-size:18px;border:0;border-radius:10px;background:#2fb4d6;color:#fff;font-weight:700">Masuk ke Dunia</button></div>';document.body.appendChild(ov)}
const msg=t=>{$$('mpm').textContent=t};
function form(){const i=$$('mpi'),b=$$('mpb');i.style.display=b.style.display='block';msg('Buat nama pemainmu, lalu kamu langsung masuk ke rakit bersama.');if(!i.value)i.value=gc('rname');
 const go=()=>{const n=i.value.trim();if(n.length<2)return msg('Nama minimal 2 karakter.');document.cookie='rname='+encodeURIComponent(n)+';path=/;max-age=31536000;samesite=lax';window.GFS&&GFS();send({t:'j',n})};
 b.onclick=go;i.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')go()};i.onkeyup=i.onkeypress=e=>e.stopPropagation()}
// ----- data dunia & pribadi -----
const RG=['penerima','antena','mesin','kemudi'],rg=()=>{const o={};for(const k of RG)if(gear[k])o[k]=1;return o};
const wsn=()=>{const d=saveData();return{cells:d.cells,floors:d.floors,decks:d.decks,fences:d.fences,props:d.props,rg:rg()}};
let buildProposalPending=false;window.RAFT_MP_BUILD_REQUEST=(snapshot,itemName)=>{if(!joined||!sock||sock.readyState!==1||!serverInventoryReady||buildProposalPending)return false;buildProposalPending=true;send({t:'BP',w:snapshot,base:worldRev,name:String(itemName||'Bangunan').slice(0,40)});return true};
const pers=()=>RAFT_PLAYER_STATE.snapshot(saveData());
const hs=()=>{const w=wsn();w.props=(w.props||[]).map(p=>{const q={...p};for(const key of ['storage','crop','job','dryJob','cook','tank'])delete q[key];return q});return RAFT_WORLD_STATE.signature(w)};
function applyWorld(w){try{w=JSON.parse(JSON.stringify(w));w.props=RAFT_WORLD_STATE.mergeMissingProps(w.props||[],props);
 const it=items.map(i=>({k:i.k,id:i.dropId||undefined,quantity:i.dropId?i.dropQuantity||1:undefined,serverDropId:i.serverDropId||undefined,floating:!!i.floating,x:i.p.x,y:i.p.y,z:i.p.z,ry:i.m.rotation.y,ph:i.ph})),px=P.p.x,py=P.p.y,pz=P.p.z;
 restoreWorld({cells:w.cells,floors:w.floors,decks:w.decks,fences:w.fences,props:w.props,items:it,raft:{y:raft.position.y,rx:raft.rotation.x,ry:raft.rotation.y,rz:raft.rotation.z}});
 P.p.set(px,py,pz);for(const k in w.rg||{})gear[k]=true;ui();lh=hs()}catch(e){startupDiagnostics?.recordError(e,'raft.js:multiplayer-apply-world');console.error(e)}}
const proposalOverlay=document.createElement('div');proposalOverlay.style.cssText='position:fixed;inset:0;z-index:100001;display:none;align-items:center;justify-content:center;background:rgba(0,10,20,.72);padding:20px;font-family:system-ui,sans-serif;color:#fff';proposalOverlay.innerHTML='<div style="max-width:340px;width:100%;background:#0b2a3c;border:1px solid #39748a;border-radius:16px;padding:18px;box-shadow:0 12px 50px #0008"><h3 style="margin:0 0 8px">🛶 Persetujuan Rakit</h3><p id="mpProposalText" style="font-size:14px;line-height:1.5">Pemain mengajukan perubahan rakit.</p><div style="display:flex;gap:8px"><button id="mpProposalYes" style="flex:1;padding:11px;border:0;border-radius:9px;background:#238a64;color:#fff;font-weight:700">Setujui</button><button id="mpProposalNo" style="flex:1;padding:11px;border:0;border-radius:9px;background:#76505a;color:#fff;font-weight:700">Tolak</button></div></div>';document.body.appendChild(proposalOverlay);
const proposalQueue=[];let activeProposal=null;
function showWorldProposal(){while(!activeProposal&&proposalQueue.length){const next=proposalQueue.shift();if(next.base!==worldRev){send({t:'WD',proposal:next.proposal});continue}activeProposal=next}if(!activeProposal){proposalOverlay.style.display='none';return}$$('mpProposalText').textContent=(activeProposal.fromName||'Pemain lain')+' mengajukan perubahan pada rakit. Setujui snapshot dunia ini?';proposalOverlay.style.display='flex'}
function decideWorldProposal(approve){const proposal=activeProposal;if(!proposal)return;activeProposal=null;if(approve&&proposal.base===worldRev){applyWorld(proposal.w);send({t:'W',w:wsn(),base:worldRev,proposal:proposal.proposal})}else send({t:'WD',proposal:proposal.proposal});showWorldProposal()}
$$('mpProposalYes').onclick=()=>decideWorldProposal(true);$$('mpProposalNo').onclick=()=>decideWorldProposal(false);
function queueWorldProposal(m){if(!Number.isSafeInteger(m.proposal)||m.base!==worldRev||!m.w){send({t:'WD',proposal:m.proposal});return}proposalQueue.push(m);showWorldProposal()}
const tradeOverlay=document.createElement('div');tradeOverlay.id='raftTradeOverlay';tradeOverlay.style.cssText='position:fixed;inset:0;z-index:100002;display:none;align-items:center;justify-content:center;background:rgba(0,10,20,.76);padding:16px;font-family:system-ui,sans-serif;color:#fff';document.body.appendChild(tradeOverlay);
let tradePanel=false,tradeOfferPending=false;
function renderTradePanel(){if(!tradePanel){tradeOverlay.style.display='none';return}tradeOverlay.style.display='flex';tradeOverlay.innerHTML='<section style="max-width:390px;width:100%;max-height:82vh;overflow:auto;background:#102f3d;border:1px solid #547d83;border-radius:18px;padding:16px;box-shadow:0 18px 60px #0009"><header style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b>🧑‍🌾 Pedagang Pulau</b><button id="tradeClose">Tutup</button></header><p style="opacity:.8;font-size:13px">Barter material langka dengan koin dan hasil berburu.</p><div id="tradeOffers"></div><small style="opacity:.65">Transaksi multiplayer divalidasi server.</small></section>';const list=tradeOverlay.querySelector('#tradeOffers');for(const offer of window.RAFT_NPC?.OFFERS||[]){const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-top:1px solid #ffffff22';const info=document.createElement('div'),title=document.createElement('b'),desc=document.createElement('small'),button=document.createElement('button');title.textContent=offer.name;desc.textContent=offer.detail+' · Biaya: '+Object.entries(offer.cost).map(([k,v])=>v+' '+(NM[k]||k)).join(' + ');desc.style.display='block';desc.style.fontSize='12px';info.append(title,desc);button.textContent=tradeOfferPending?'Memproses…':'Tukar';button.disabled=tradeOfferPending||!Object.entries(offer.cost).every(([k,v])=>(inv[k]||0)>=v);button.onclick=()=>requestTrade(offer.id);row.append(info,button);list.appendChild(row)}tradeOverlay.querySelector('#tradeClose').onclick=()=>{tradePanel=false;renderTradePanel()}}
function requestTrade(offerId){if(tradeOfferPending)return;const offer=window.RAFT_NPC?.findOffer(offerId);if(!offer)return;if(!Object.entries(offer.cost).every(([k,v])=>(inv[k]||0)>=v))return toast('Bahan barter belum cukup.');if(joined&&sock&&sock.readyState===1){if(!serverInventoryReady)return toast('Inventaris server sedang disinkronkan. Coba lagi.');tradeOfferPending=true;renderTradePanel();const request=requestItemTransaction('trade',{offerId});if(!request){tradeOfferPending=false;renderTradePanel();return toast('Transaksi barter belum dapat dikirim.')}setTimeout(()=>{if(tradeOfferPending){tradeOfferPending=false;renderTradePanel();toast('Permintaan barter tidak mendapat jawaban.')}} ,5000)}else{const result=window.RAFT_NPC?.applyTrade(inv,offerId);if(!result?.ok)return toast(result?.reason||'Barter gagal.');Object.keys(inv).forEach(k=>inv[k]=0);Object.assign(inv,result.inventory);saveGame(true);ui();renderTradePanel();toast('Barter berhasil: '+result.offer.name)}}
function syncVendorModels(){
 if(!window.ISX||!window.RAFT_NPC)return;
 for(const index of window.RAFT_NPC.VENDOR_ISLANDS){
  const island=window.ISX[index];if(!island?.g||island.g.userData.vendorBuilt)continue;
  const g=new N.Group(),wood=new N.MeshStandardMaterial({color:0x93643b}),cloth=new N.MeshStandardMaterial({color:0x397f72}),skin=new N.MeshStandardMaterial({color:0xd1a078}),dark=new N.MeshStandardMaterial({color:0x322b26}),trim=new N.MeshStandardMaterial({color:0xd2ad69,metalness:.25,roughness:.6});
  const box=(w,h,d,mat,x,y,z)=>{const mesh=new N.Mesh(new N.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=true;g.add(mesh);return mesh};
  const sph=(mat,x,y,z,sx,sy,sz)=>{const mesh=new N.Mesh(new N.SphereGeometry(.5,10,8),mat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;g.add(mesh);return mesh};
  box(1.8,.12,1.2,wood,0,.85,1.1);for(const x of[-.78,.78])box(.1,1,.1,wood,x,.42,1.1);
  box(1.95,.12,1.35,cloth,0,1.55,1.1);box(.12,.15,1.35,trim,0,1.56,.4);
  const npc=new N.Group();npc.position.set(0,0,.1);g.add(npc);
  const torso=new N.Mesh(new N.CylinderGeometry(.22,.34,.78,7),cloth);torso.position.y=.64;torso.castShadow=true;npc.add(torso);
  const belt=new N.Mesh(new N.CylinderGeometry(.31,.31,.09,8),trim);belt.position.y=.56;npc.add(belt);
  const headPivot=new N.Group();headPivot.position.set(0,1.18,.08);npc.add(headPivot);
  const head=sph(skin,0,1.18,.08,.42,.46,.4);g.remove(head);head.position.set(0,0,0);headPivot.add(head);
  const hat=new N.Mesh(new N.CylinderGeometry(.28,.36,.14,8),wood);hat.position.y=.28;headPivot.add(hat);
  const brim=new N.Mesh(new N.CylinderGeometry(.42,.42,.055,8),trim);brim.position.y=.2;headPivot.add(brim);
  for(const x of[-.15,.15]){const eye=new N.Mesh(new N.SphereGeometry(.035,6,5),dark);eye.position.set(x,.04,.34);headPivot.add(eye)}
  const arms=[];for(const side of[-1,1]){const arm=new N.Group();arm.position.set(side*.28,.91,.05);npc.add(arm);const limb=new N.Mesh(new N.CylinderGeometry(.075,.09,.56,6),skin);limb.position.y=-.22;limb.rotation.z=side*.18;arm.add(limb);arms.push(arm)}
  for(const side of[-1,1]){const leg=new N.Mesh(new N.BoxGeometry(.14,.38,.17),dark);leg.position.set(side*.13,.16,0);npc.add(leg)}
  box(.42,.72,.32,cloth,0,.57,.12);box(.38,.38,.34,skin,0,1.12,.12);box(.4,.16,.36,dark,0,1.36,.12);box(.48,.12,.4,wood,0,1.58,.12);for(const x of[-.18,.18])box(.05,.05,.04,dark,x,1.17,-.055);
  const sign=box(.66,.3,.06,trim,0,1.96,1.16);sign.rotation.x=-.12;
  island.g.add(g);island.g.userData.vendorBuilt=true;island.g.userData.vendor=g;island.g.userData.vendorNpc=npc;island.g.userData.vendorHead=headPivot;island.g.userData.vendorArms=arms;
 }
}
function applyStory(s){const G=window.SGX;if(!s||!G)return;window.RAFT_STORY_SYNC?.merge(s);}
function welcome(m){const b=$$('mpb'),i=$$('mpi');i.style.display='none';b.style.display='block';b.disabled=false;msg('Selamat datang kembali, '+m.n+'!');b.onclick=()=>{if(window.RAFT_MP_BOOT)window.RAFT_MP_BOOT.enterRequested=false;window.GFS&&GFS();void enter(m)};if(window.RAFT_MP_BOOT?.enterRequested)queueMicrotask(()=>{if(b.isConnected&&!b.disabled)b.click()})}
let enteringWorld=false;const worldEntryMessages=[];
async function enter(m){
 if(enteringWorld)return false;
 if(!m||typeof m!=='object'){msg('Respons dunia dari server tidak valid. Coba sambungkan ulang.');return false}
 if(!sock||sock.readyState!==1){msg('Koneksi server belum siap. Menunggu sambungan WebSocket…');return false}
 mt=m.mt||mt;worldRev=Number.isSafeInteger(m.rev)&&m.rev>=0?m.rev:0;hostId=Number.isInteger(m.host)?m.host:0;selfId=Number.isInteger(m.id)?m.id:0;
 if(m.inventoryState)applyServerInventory({inventoryState:m.inventoryState,inventory:m.me?.inventory,durability:m.me?.durability,gear:m.me?.gear});
 if(started){joined=true;paused=false;menu=false;ov.remove();if(m.s&&typeof m.s==='object')applyStory(m.s);if(Array.isArray(m.e))window.RAFT_CACHE_SYNC?.apply(m.e);if(m.me?.status&&typeof m.me.status==='object'){Object.assign(st,SURVIVAL.normalizeStatus(m.me.status));st.venom=Number.isFinite(m.me.status.venom)?Math.max(0,m.me.status.venom):0}window.RAFT_ITEM_DROPS?.clearLocal();window.RAFT_TREE_SYNC?.hydrate(m.harvestedTrees||{});window.RAFT_FLORA?.hydrate(m.harvestedFlora||{});window.RAFT_SHARK_SYNC?.apply(m.shark);window.RAFT_DEATH_UI?.syncServerDrops(m.deaths||[]);window.RAFT_ITEM_DROPS?.sync(m.itemDrops||[]);if(!serverInventoryReady)send({t:'P',me:pers()});saveGame(true);ui();return true}
 const d=saveData();if(m.me&&typeof m.me==='object')Object.assign(d,m.me);if(m.w&&typeof m.w==='object')Object.assign(d,m.w);if(m.s&&typeof m.s==='object')d.story=m.s;
 DF=DIFFS.find(x=>x.n===d.difficulty)||DIFFS[1];let entryNeedsFraming=false;enteringWorld=true;joined=true;worldLoading.show('Memasuki dunia','Menyambungkan rakit dan memulihkan dunia bersama…');
 try{
  if(!startGameDeferred())throw new Error('Sesi server belum siap untuk memulai dunia.');
  paused=true;menu=true;startupDiagnostics?.begin('SAVE_RESTORE','raft.js:multiplayer-enter');
  if(!await loadGameProgressive(d,p=>{startupDiagnostics?.updateProgress('SAVE_RESTORE',p,1,{module:'raft.js:server-save-restore'});worldLoading.update(p,'Memulihkan dunia','Menyinkronkan bagian dunia '+Math.round(p*100)+'%')}))throw new Error('Data dunia dari server tidak bisa dipulihkan.');
  // A straight-ahead zero-pitch spawn hides the raft beneath the camera and leaves the sea at the horizon.
  entryNeedsFraming=!Number.isFinite(P.pitch)||P.pitch>-.26||P.pitch<-.42||!Number.isFinite(P.yaw)||Math.abs(P.yaw)>.75;if(entryNeedsFraming){P.pitch=-.34;P.yaw=0;}
  startupDiagnostics?.complete('SAVE_RESTORE','raft.js:multiplayer-enter');
  if(d.story)window.RAFT_STORY_SYNC?.restore(d.story);
 }catch(e){
  started=false;joined=false;enteringWorld=false;worldEntryMessages.length=0;menu=true;paused=false;clearInputs();$('hb').style.display='none';$('st').classList.remove('out');$('st').style.display='block';worldLoading.hide();if(ov.isConnected){ov.style.display='flex';msg(String(e&&e.message||'Gagal memuat dunia.'))}else{document.body.appendChild(ov);ov.style.display='flex';msg(String(e&&e.message||'Gagal memuat dunia.'))}console.error('[RAFT world entry]',e);return false;
 }
 for(const k in(m.w&&m.w.rg)||{})gear[k]=true;
 if(Array.isArray(m.e))window.RAFT_CACHE_SYNC?.apply(m.e);
 try{P.p.set(cen.x,2.5,cen.z);P.v.set(0,0,0);ui();lh=m.w?hs():'';joined=true;paused=true;menu=true;ov.remove();window.RAFT_ITEM_DROPS?.clearLocal();window.RAFT_TREE_SYNC?.hydrate(m.harvestedTrees||{});window.RAFT_FLORA?.hydrate(m.harvestedFlora||{});window.RAFT_SHARK_SYNC?.apply(m.shark);window.RAFT_DEATH_UI?.syncServerDrops(m.deaths||[]);window.RAFT_ITEM_DROPS?.sync(m.itemDrops||[]);if(!serverInventoryReady)send({t:'P',me:pers()});await waitForInitialWorld();await confirmGameReady('raft.js:multiplayer-enter');await new Promise(r=>setTimeout(r,350));worldLoading.hide();paused=false;menu=false;enteringWorld=false;window.RAFT_MP_BOOT?.markGameReady();if(!touch&&R.domElement.requestPointerLock)R.domElement.requestPointerLock();const pendingEntryMessages=worldEntryMessages.splice(0);for(const queued of pendingEntryMessages){try{onm({data:JSON.stringify(queued)})}catch(error){startupDiagnostics?.recordError(error,'raft.js:queued-multiplayer-message');console.warn('[RAFT queued multiplayer message]',error)}}return true}catch(e){startupDiagnostics?.recordError(e,'raft.js:multiplayer-island-entry');started=false;joined=false;enteringWorld=false;worldEntryMessages.length=0;menu=true;paused=false;clearInputs();$('hb').style.display='none';$('st').classList.remove('out');$('st').style.display='block';worldLoading.hide();if(ov.isConnected){ov.style.display='flex';msg(String(e&&e.message||'Gagal membangun pulau awal.'))}else{document.body.appendChild(ov);ov.style.display='flex';msg(String(e&&e.message||'Gagal membangun pulau awal.'))}console.error('[RAFT island entry]',e);return false}
}

// ----- monster -----
const MON_RENDER_DISTANCE=COARSE?22:36;
const mobBuildQueue=[];let mobBuildEpoch=0,mobBuildScheduled=false;
const scheduleMobBuild=()=>{if(mobBuildScheduled||!mobBuildQueue.length)return;mobBuildScheduled=true;const raf=window.requestAnimationFrame||((fn)=>setTimeout(()=>fn(Date.now()),16));raf(()=>{mobBuildScheduled=false;const job=mobBuildQueue.shift();if(job&&job.epoch===mobBuildEpoch){const {id,row,parent}=job;row.pending=false;const island=window.ISX?.[isl];if(MN[id]===row&&!row.g&&row.hp>0&&island?.g===parent&&Math.hypot(P.p.x-parent.position.x-row.x,P.p.z-parent.position.z-row.z)<=MON_RENDER_DISTANCE){try{row.g=mk(row.ty);parent.add(row.g);row.g.position.set(row.x,row.y,row.z);row.g.rotation.y=row.ry;row.g.visible=row.hp>0}catch(error){startupDiagnostics?.recordWarning(error,'raft.js:mob-model:'+id);console.warn('[RAFT mob model]',error)}}}if(mobBuildQueue.length)scheduleMobBuild()})};
const clr=()=>{mobBuildEpoch++;mobBuildQueue.length=0;for(const k in MN){const o=MN[k];if(o.g)S.remove(o.g);delete MN[k]}};
function mk(ty){
 const d=mt[ty]||{},g=new N.Group(),sc=d.sc||1,c=d.c||0x884422;
 const mat=(color,roughness=.82)=>new N.MeshStandardMaterial({color,roughness}),accent=mat(d.accent||0xc58b55);
 const body=mat(c,.78),dark=mat(0x352a22,.9),light=mat(0xe0b27b,.82),black=mat(0x171513,.65),belly=mat(0x9b7652,.9);
 const put=(geo,material,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0)=>{const o=new N.Mesh(geo,material);o.position.set(x*sc,y*sc,z*sc);o.scale.set(sx*sc,sy*sc,sz*sc);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;g.add(o);return o};
 const box=(material,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>put(new N.BoxGeometry(1,1,1),material,x,y,z,sx,sy,sz,rx,ry,rz);
 const sph=(material,x,y,z,sx,sy,sz)=>put(new N.SphereGeometry(.5,14,10),material,x,y,z,sx,sy,sz);
 const cyl=(material,x,y,z,r,h,rx=0,ry=0,rz=0)=>put(new N.CylinderGeometry(r,r,h,8),material,x,y,z,1,1,1,rx,ry,rz);
 const cone=(material,x,y,z,r,h,rx=0,ry=0,rz=0)=>put(new N.ConeGeometry(r,h,8),material,x,y,z,1,1,1,rx,ry,rz);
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
  const tail=put(new N.TorusGeometry(.14,.035,6,12),dark,0,.88,-.62,.7,.7,.7,Math.PI/2,0,0);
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
  const tail=put(new N.ConeGeometry(.2,.85,6),mat(0x1c8fc4),0,.22,-.55,1,1,1,Math.PI,0,0);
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
  for(const side of[-1,1]){const wing=box(dark,side*.78,.92,-.03,1.05,.09,.52,0,side*.1,side*.12);wing.__raftGeometry.translate(side*.16,0,0);cone(dark,side*1.48,.92,-.02,.12,.4,0,0,side*.3);cone(dark,side*.22,1.48,.25,.12,.24,0,0,side*.18);}
  sph(black,-.13,1.25,.58,.045,.05,.04);sph(black,.13,1.25,.58,.045,.05,.04);
 }else if(d.family==='fish'){
  if(ty==='moray'){
   const points=[];for(let j=0;j<9;j++){const t=j/8;points.push(V(Math.sin(t*5.4)*(.035+.13*t),.26+Math.sin(t*3.2)*.035,1.22-t*2.25))}
   const eel=new N.Mesh(new N.TubeGeometry(new N.CatmullRomCurve3(points),30,.145,8,false),body);eel.castShadow=true;g.add(eel);
   for(let j=1;j<7;j++){const t=j/8,xp=Math.sin(t*5.4)*(.035+.13*t),zp=1.22-t*2.25;sph(dark,xp,.26,zp,.151,.151,.06)}
   sph(body,points[0].x,.29,1.22,.34,.28,.38);sph(black,-.14,.38,1.36,.045,.05,.04);sph(black,.14,.38,1.36,.045,.05,.04);box(dark,0,.17,1.47,.22,.035,.12);
  }else{
   const accent=mat(d.accent||0x9bb5c3,.72),finMat=mat(d.accent||0x9bb5c3,.78);
   // Fish are aligned nose-forward on +Z; the previous wider-than-long body and reversed tail made them look malformed.
   sph(body,0,.36,0,.66,.48,1.22);sph(accent,0,.39,-.03,.52,.27,1.04);
   const tailShape=new N.Shape();tailShape.moveTo(0,0);tailShape.quadraticCurveTo(-.26,.28,-.4,.48);tailShape.quadraticCurveTo(-.3,.12,-.33,-.42);tailShape.quadraticCurveTo(0,-.22,0,0);tailShape.quadraticCurveTo(.3,-.12,.33,-.42);tailShape.quadraticCurveTo(.3,.12,.4,.48);tailShape.quadraticCurveTo(.26,.28,0,0);
   const tail=new N.Mesh(new N.ShapeGeometry(tailShape),new N.MeshStandardMaterial({color:d.c||c,roughness:.8,side:N.DoubleSide}));tail.position.set(0,.37,-1.12);tail.scale.setScalar(sc);tail.castShadow=true;g.add(tail);
   cone(finMat,0,.76,-.18,.2,.42,0,0,0);cone(finMat,0,.16,-.24,.12,.3,Math.PI,0,0);
   for(const side of[-1,1]){cone(finMat,side*.54,.31,-.12,.19,.48,0,0,side*.72);sph(black,side*.36,.49,.78,.06,.07,.05);box(dark,side*.53,.35,.31,.025,.2,.04,0,0,side*.08)}
   if(ty==='clownfish'){for(const side of[-1,1])for(const z of[.25,-.27])box(light,side*.54,.39,z,.025,.37,.095,0,0,.08)}
   box(dark,0,.19,.99,.24,.025,.055);
  }
 }else if(d.family==='marine-mammal'){
  if(ty==='dolphin'){
   sph(body,0,.52,-.02,.68,.48,1.38);sph(body,0,.55,.79,.52,.38,.62);sph(light,0,.42,1.16,.22,.18,.55);
   cone(body,0,.94,-.22,.17,.48,0,0,0);
   for(const side of[-1,1]){box(body,side*.62,.32,.18,.26,.075,.72,0,side*.18,side*.12);sph(black,side*.37,.63,.92,.045,.05,.04)}
   const fluke=new N.Shape();fluke.moveTo(0,0);fluke.quadraticCurveTo(-.3,.13,-.52,.42);fluke.quadraticCurveTo(-.38,.04,-.26,-.18);fluke.lineTo(0,-.08);fluke.lineTo(.26,-.18);fluke.quadraticCurveTo(.38,.04,.52,.42);fluke.quadraticCurveTo(.3,.13,0,0);
   const tail=new N.Mesh(new N.ShapeGeometry(fluke),new N.MeshStandardMaterial({color:d.c||c,roughness:.78,side:N.DoubleSide}));tail.position.set(0,.49,-1.31);tail.scale.setScalar(sc);g.add(tail);
  }else{
   sph(body,0,.5,-.02,1.02,.56,1.16);sph(body,0,.55,.77,.61,.48,.58);sph(light,0,.4,1.03,.42,.2,.38);
   for(const side of[-1,1]){box(body,side*.62,.3,.36,.3,.1,.65,0,side*.18,side*.18);box(body,side*.42,.2,-.86,.36,.08,.5,0,side*.22,0);sph(black,side*.34,.69,.93,.04,.045,.04)}
   box(body,0,.4,-1.22,.52,.18,.3);
  }
 }else if(d.family==='ray'){
  // Broad, flat pectoral disc and a thin trailing tail replace the old pair of cone-shaped wings.
  sph(body,0,.3,0,1.0,.2,.88);
  const wingShape=new N.Shape();wingShape.moveTo(0,.78);wingShape.quadraticCurveTo(.58,.58,1.48,-.28);wingShape.quadraticCurveTo(.9,.22,.43,.42);wingShape.quadraticCurveTo(0,.6,-.43,.42);wingShape.quadraticCurveTo(-.9,.22,-1.48,-.28);wingShape.quadraticCurveTo(-.58,.58,0,.78);
  const wing=new N.Mesh(new N.ShapeGeometry(wingShape),new N.MeshStandardMaterial({color:d.c||c,roughness:.76,side:N.DoubleSide}));wing.rotation.x=Math.PI/2;wing.position.set(0,.32,0);wing.scale.setScalar(sc);g.add(wing);
  sph(body,0,.32,.72,.2,.13,.28);for(const side of[-1,1]){sph(black,side*.32,.48,.48,.05,.035,.05);sph(accent,side*.33,.46,.47,.075,.022,.07)}
  const tailCurve=new N.CatmullRomCurve3([V(0,.28,-.66),V(0,.25,-1.05),V(.025,.22,-1.48),V(.03,.2,-1.9)]);put(new N.TubeGeometry(tailCurve,18,.025,6,false),dark,0,0,0);
  for(let j=0;j<4;j++)sph(accent,0,.46,-.25-j*.15,.035,.025,.045);
 }else if(d.family==='octopus'){
  sph(body,0,.7,.1,.72,.82,.68);sph(accent,0,.47,.56,.48,.29,.28);sph(light,0,.42,.72,.22,.1,.08);
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4,side=Math.cos(a),front=Math.sin(a),pts=[V(side*.2,.34,.1+front*.2),V(side*.46,.22,.18+front*.46),V(side*.75,.17+Math.sin(a*2)*.08,.12+front*.73),V(side*1.05,.12+Math.sin(a*2+.7)*.09,-.02+front*.94),V(side*1.18,.14+Math.sin(a*2+1)*.08,-.18+front*1.08)];
   const armCurve=new N.CatmullRomCurve3(pts),armMesh=new N.Mesh(new N.TubeGeometry(armCurve,18,.07,7,false),body);armMesh.castShadow=true;g.add(armMesh);
   for(const t of[.34,.56,.77]){const q=armCurve.getPoint(t);sph(accent,q.x,q.y-.045,q.z,.055,.025,.055)}
  }
  for(const side of[-1,1]){sph(black,side*.2,.82,.67,.052,.062,.04);sph(light,side*.2,.82,.704,.022,.026,.012)}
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
 const sprite=new N.Sprite(new N.SpriteMaterial({map:new N.CanvasTexture(cv),depthTest:false}));sprite.scale.set(2.4,.6,1);sprite.position.y=1.95*sc+.4;g.add(sprite);
 const hpBar=new N.Sprite(new N.SpriteMaterial({color:0x44dd55,depthTest:false}));hpBar.scale.set(1.2,.14,1);hpBar.position.y=1.7*sc+.15;g.add(hpBar);g.userData.h=hpBar;
 g.userData.mobType=ty;return g
}
const W3=new N.Vector3();
window.MON={
 sync(m){if(m.i!==isl||!window.ISX||!Array.isArray(m.m))return;seen=Date.now();const par=ISX[m.i]?.g;if(!par)return;const px=P.p.x-par.position.x,pz=P.p.z-par.position.z;
  for(const a of m.m){if(!Array.isArray(a)||a.length<6)continue;let o=MN[a[0]];if(!o)o=MN[a[0]]={g:null,pending:false,ty:a[1]};
   o.x=a[2];o.z=a[3];o.y=Number.isFinite(a[6])?a[6]:((mt[a[1]]||{}).height??1.6);o.ry=a[5];o.hp=a[4];
   const near=Math.hypot(px-o.x,pz-o.z)<=MON_RENDER_DISTANCE;
   if(near&&!o.g&&!o.pending){o.pending=true;mobBuildQueue.push({id:a[0],row:o,parent:par,epoch:mobBuildEpoch});scheduleMobBuild()}
   if(o.g){o.g.visible=o.hp>0&&near;o.g.userData.h.scale.x=1.2*Math.max(.02,o.hp/((mt[o.ty]||{}).hp||1))}}
 },
 melee(p,dir,rg,dmg,weapon){if(!joined||isl<0||!weapon)return false;let b=null,bd=1e9;
  for(const k in MN){const o=MN[k];if(o.hp<=0||!o.g||!o.g.visible)continue;o.g.getWorldPosition(W3);W3.y+=.6;const to=W3.clone().sub(p),d=to.length()-((mt[o.ty]||{}).sc||1)*.4;if(d<rg+1.3&&to.normalize().dot(dir)>.4&&d<bd){bd=d;b=k}}
  if(b){send({t:'P',me:pers()});send({t:'h',i:isl,id:+b,weapon});toast('⚔ Serangan dikirim');return true}return false},
 arrow(p,dmg,weapon,ammo){if(!joined||isl<0||!weapon)return 0;
  for(const k in MN){const o=MN[k];if(o.hp<=0||!o.g||!o.g.visible)continue;o.g.getWorldPosition(W3);W3.y+=.6;if(W3.distanceTo(p)<1.1*((mt[o.ty]||{}).sc||1)+.5){send({t:'P',me:pers()});send({t:'h',i:isl,id:+k,weapon,ammo:ammo==='panahbesi'?'panahbesi':'panah'});return 1}}return 0}};
// ----- pesan dari server -----
function onm(e){let m;try{m=JSON.parse(e.data)}catch(_){return}if(enteringWorld&&m.t!=='w'){worldEntryMessages.push(m);return}window.VCM&&VCM(m);
 switch(m.t){
 case 'w':m.need?form():(started?void enter(m):welcome(m));break;
 case 'e':msg(m.m);if(!joined)form();break;
 case 'W':if(joined){if(Number.isSafeInteger(m.rev)&&m.rev>=worldRev){worldRev=m.rev;applyWorld(m.w)}}break;
 case 'WU':if(joined)window.RAFT_PROP_SYNC?.update(m.id,m.prop);break;
 case 'TH':if(joined)window.RAFT_TREE_SYNC?.applyHit(m.island,m.slot,m.hits,m.cut);break;
 case 'FU':if(joined)window.RAFT_FLORA?.applyGather(m.island,m.slot);break;
 case 'SH':if(joined)window.RAFT_SHARK_SYNC?.apply(m.shark);break;
 case 'WP':if(joined)queueWorldProposal(m);break;
 case 'BR':break;
 case 'BS':if(joined&&(m.requester===selfId||m.requester===undefined)){buildProposalPending=false;toast(m.message||(m.status==='accepted'?'Bangunan berhasil dipasang.':'Pembangunan ditolak server.'))}break;
 case 'WR':if(joined&&Number.isSafeInteger(m.rev)&&m.rev>=worldRev){worldRev=m.rev;if(m.w)applyWorld(m.w);toast(m.m||'Dunia disinkronkan ulang.')}break;
 case 'H':hostId=Number.isInteger(m.id)?m.id:0;break;
 case 'S':if(joined)applyStory(m.s);break;
 case 'E':if(joined&&Number.isInteger(m.i)&&Number.isInteger(m.c)){const index=m.i*3+m.c;if(window.SGX)window.SGX.e[index]=1;const chest=window.ISX?.[m.i]?.ch?.[m.c];if(chest){chest.m.userData.got=1;chest.m.userData.pending=0;chest.m.visible=false}if(window.CN&&window.CN.k===m.i&&window.CN.ci===m.c)window.CN=null;saveGame(true)}break;
 case 'ED':if(joined){const chest=window.ISX?.[m.i]?.ch?.[m.c];if(chest)chest.m.userData.pending=0;toast(m.m||'Peti tidak dapat dibuka.')}break;
 case 'KD':applyServerInventory(m);if(m.status){Object.assign(st,SURVIVAL.normalizeStatus(m.status));st.venom=Number.isFinite(m.status.venom)?m.status.venom:0}window.RAFT_DEATH_UI?.handleCreated(m);break;
 case 'GD':window.RAFT_DEATH_UI?.addServerDrop(m.drop);break;
 case 'GX':window.RAFT_DEATH_UI?.removeDrop(m.id);break;
 case 'YD':applyServerInventory(m);window.RAFT_DEATH_UI?.handleClaim(m);break;
 case 'M':MON.sync(m);break;
 case 'SV':if(m.status&&typeof m.status==='object'){Object.assign(st,SURVIVAL.normalizeStatus(m.status));st.venom=Number.isFinite(m.status.venom)?Math.max(0,m.status.venom):0;if(m.gear&&typeof m.gear==='object'){Object.keys(gear).forEach(k=>delete gear[k]);Object.assign(gear,m.gear)}if(m.durability&&typeof m.durability==='object'){Object.keys(durability).forEach(k=>delete durability[k]);Object.assign(durability,m.durability)}if(m.inventoryState)applyServerInventory(m);if(m.fx==='venom')toast('☠ '+(m.source||'Musuh')+' memberi efek racun!');else if(m.fx==='stagger'){staggerTime=Math.max(staggerTime,1.8);toast('💥 '+(m.source||'Serangan')+' membuat gerak melambat sebentar!')}else if(m.source)toast('💥 '+m.source+' menyerang! −'+Math.round(m.damage||0))}break;
 case 'D':break;
 case 'TR':tradeOfferPending=false;applyServerInventory(m);toast(m.m||'Barter gagal.');if(tradePanel)renderTradePanel();break;
 case 'IS':applyServerInventory(m);break;
 case 'ITR':{const pending=itemTxPending.get(m.requestId);if(pending)itemTxPending.delete(m.requestId);if(Number.isSafeInteger(m.revision))serverInventoryRevision=m.revision;applyServerInventory(m);if(pending?.action==='trade'){tradeOfferPending=false;if(tradePanel)renderTradePanel()}if(!m.ok&&pending?.action==='pickup'&&pending.dropId)window.RAFT_ITEM_DROPS?.setPending(pending.dropId,false);if(!m.ok&&pending?.action==='gatherFlora')window.RAFT_FLORA?.setPending(pending.island,pending.slot,false);if(m.ok){if(m.status){Object.assign(st,SURVIVAL.normalizeStatus(m.status));st.venom=Number.isFinite(m.status.venom)?m.status.venom:0}if(m.pickedDropId)window.RAFT_ITEM_DROPS?.remove(m.pickedDropId);if(pending?.action==='consume'&&pending.foodEffect){eatT=.6;saveGame(true);toast(pending.foodEffect[2]||'Item berhasil dikonsumsi.')}else if(pending?.action==='craft')toast('Crafting berhasil diproses server.');else if(pending?.action==='drop')toast('Item berhasil dibuang ke dunia.');else if(pending?.action==='pickup')toast('Item berhasil dipungut.');else if(pending?.action==='trade')toast('Barter berhasil diproses server.');else if(pending?.action==='chopTree')toast(m.treeUpdate?.cut?'🌴 Pohon tumbang · hadiah diberikan server.':'Kapak mengenai pohon · hasil divalidasi server.');else if(pending?.action==='gatherFlora')toast('Material tumbuhan berhasil dikumpulkan.');else if(['plantCrop','fertilizeCrop','harvestCrop','collectSaltWater','startStation','collectProcess','storageTransfer'].includes(pending?.action))toast('Aksi dunia berhasil diproses server.');else if(pending?.action==='damage'&&m.damage?.broken)toast((NM[m.damage.itemId]||m.damage.itemId)+' rusak · perlu dibuat ulang.')}else toast(m.reason||'Transaksi item ditolak server.');if(tradePanel)renderTradePanel();ui();if(itemTxInFlight===m.requestId)itemTxInFlight=null;flushItemTxQueue();break}
 case 'ID':window.RAFT_ITEM_DROPS?.upsert(m.drop);break;
 case 'DS':window.RAFT_ITEM_DROPS?.sync(m.drops||[]);break;
 case 'IX':window.RAFT_ITEM_DROPS?.remove(m.id);break;
 case 'L':if(m.inventory)applyServerInventory(m);else for(const k in m.it||{})give(k,m.it[k]);ui();toast(m.m+' '+Object.entries(m.it||{}).map(([k,v])=>nm(k)+' ×'+v).join(', '));break}}
setInterval(()=>{const w=window.WSX&&WSX();if(!w){if(sock&&sock.readyState>1)sock=null;return}if(w===sock||w.readyState>1)return;sock=w;if(window.RAFT_MP_BOOT)window.RAFT_MP_BOOT.attachConsumer(onm);else{w.addEventListener('message',onm);const hi=()=>send({t:'j'});w.readyState==1?hi():w.addEventListener('open',hi)}w.addEventListener('error',()=>{if(!joined)msg('Koneksi WebSocket gagal. Memeriksa koneksi server…')});w.addEventListener('close',()=>{if(sock===w)sock=null;buildProposalPending=false;if(itemTxTimer){clearTimeout(itemTxTimer);itemTxTimer=0}if(itemTxInFlight){const pending=itemTxPending.get(itemTxInFlight);if(pending?.request)itemTxQueue.unshift(pending.request);itemTxInFlight=null}if(joined){joined=false;paused=true;menu=true;if(!ov.isConnected)document.body.appendChild(ov);ov.style.display='flex';msg('Koneksi server terputus. Permainan dijeda sampai tersambung kembali…')}else msg('Koneksi terputus. Mencoba menyambung ulang…')})},750);
setTimeout(()=>{if(joined)return;const w=window.WSX&&WSX();if(!w)msg('WebSocket belum tersedia. Periksa alamat server dan muat ulang halaman.');else if(w.readyState===0)msg('Server ditemukan, tetapi koneksi WebSocket belum terbuka. Mencoba ulang…');else if(w.readyState===1)msg('WebSocket tersambung. Menunggu respons server…');else msg('Koneksi terputus. Mencoba menyambung ulang…')},8000);
addEventListener('pagehide',()=>{if(joined)send({t:'P',me:pers()})});
// ----- tiap frame -----
const tradeHint=document.createElement('button');tradeHint.id='raftTradeHint';tradeHint.textContent='🪙 Pedagang · Buka Barter';tradeHint.style.cssText='position:fixed;left:50%;bottom:calc(88px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100000;display:none;background:#163e4c;color:#fff;border:1px solid #d8bd78;border-radius:12px;padding:11px 16px;font:700 13px system-ui;box-shadow:0 5px 18px #0006';document.body.appendChild(tradeHint);tradeHint.onclick=()=>{tradePanel=true;renderTradePanel()};
const _s=step;let venomTick=0;step=function(dt){_s(dt);try{syncVendorModels();for(let vi=0;vi<(window.ISX||[]).length;vi++){const vg=window.ISX[vi].g.userData,vn=vg.vendorNpc;if(vn){vn.position.y=1.6+Math.sin(tm*1.7+vi)*.025;vn.rotation.y=Math.sin(tm*.48+vi)*.16;if(vg.vendorHead)vg.vendorHead.rotation.y=Math.sin(tm*.8+vi)*.12;if(vg.vendorArms)vg.vendorArms.forEach((a,ai)=>{a.rotation.z=(ai?1:-1)*(.08+Math.sin(tm*1.4+vi+ai)*.04)})}}if(started&&!paused&&!window.RAFT_ITEM_TX?.online()&&st.venom>0){st.venom=Math.max(0,st.venom-dt);venomTick+=dt;if(venomTick>=1){venomTick=0;st.hp=Math.max(0,st.hp-1.5);}}if(!joined||!started||paused||!window.SGX)return;
 staggerTime=Math.max(0,staggerTime-dt);let k2=-1,lx=0,lz=0;const islandMeta=window.ISLAND_META||STX;for(let k=0;k<islandMeta.length;k++){const z=SGX.D-islandMeta[k][1],gx=islandMeta[k][2]-(SGX.X||0);if(Math.hypot(P.p.x-gx,P.p.z-z)<ISX[k].R*1.05){k2=k;lx=P.p.x-gx;lz=P.p.z-z;break}}
 if(k2!==isl){isl=k2;clr()}
 tradeHint.style.display='none';if(started&&!menu&&!paused&&isl>=0&&window.RAFT_NPC?.hasVendor(isl)){const vx=P.p.x-ISX[isl].g.position.x,vz=P.p.z-ISX[isl].g.position.z;tradeHint.style.display=window.RAFT_NPC.nearVendor(isl,vx,vz,4.0)?'block':'none'}
 if(Date.now()-seen>2500)clr();
 a1+=dt;if(a1>.12){a1=0;if(isl>=0)send({t:'m',i:isl,x:+lx.toFixed(2),z:+lz.toFixed(2),tod:+tod.toFixed(4)});else if(sentIsl)send({t:'m',i:-1});sentIsl=isl>=0}
 const e=Math.min(1,dt*10),mx=isl>=0?P.p.x-ISX[isl].g.position.x:0,mz=isl>=0?P.p.z-ISX[isl].g.position.z:0;for(const k in MN){const o=MN[k],g=o.g;if(!g)continue;const near=Math.hypot(mx-o.x,mz-o.z)<=MON_RENDER_DISTANCE;g.visible=o.hp>0&&near;if(!near)continue;g.position.x+=(o.x-g.position.x)*e;g.position.y+=(o.y-g.position.y)*e;g.position.z+=(o.z-g.position.z)*e;let da=o.ry-g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));g.rotation.y+=da*e}
 a2+=dt;if(a2>1){a2=0;const h=hs();if(h!==lh){lh=h;send({t:'W',w:wsn(),base:worldRev})}}
 a3+=dt;if(a3>3){a3=0;send({t:'S',s:{D:+SGX.D.toFixed(1),i:SGX.i,r:SGX.r,cut:SGX.cut||[],X:window.RAFT_NAV_CORE?.courseX(SGX.X)||0}})}
 a4+=dt;if(a4>12){a4=0;send({t:'P',me:pers()})}
}catch(e){if(!step.e3){step.e3=1;startupDiagnostics?.recordError(e,'raft.js:multiplayer-step-v2');console.error(e)}}};
})();

/* ===== Script inline berikutnya ===== */

// ===== v3: layar penuh, grafik, voice chat, riset & masak berwaktu (pola Raft), cerita =====
(()=>{
const $$=i=>document.getElementById(i),fmt=s=>s>=60?Math.floor(s/60)+' mnt '+Math.ceil(s%60)+' dtk':Math.ceil(s)+' dtk';
// ---------- layar penuh ----------
window.GFS=()=>{const e=document.documentElement;if(document.fullscreenElement||!e.requestFullscreen)return;e.requestFullscreen({navigationUI:'hide'}).then(()=>{try{screen.orientation.lock('landscape').catch(()=>{})}catch(_){}}).catch(()=>{})};
const _sg=startGame;startGame=function(){try{GFS()}catch(_){}const r=_sg.apply(this,arguments);try{PRO()}catch(_){}return r};
// ---------- grafik: dikelola oleh js/graphics.js (window.RAFT.graphics); GFX dideklarasikan di dekat loop() ----------
// ---------- panel pengaturan (tombol ⚙ atau tekan O) ----------
const bt=$$('bSettings');bt.title='Pengaturan grafis (O)';bt.setAttribute('aria-label','Pengaturan grafis');
const pn=document.createElement('div');pn.style.cssText='position:fixed;inset:0;z-index:9000;display:none;align-items:center;justify-content:center;background:rgba(0,10,20,.6);font-family:system-ui,sans-serif;color:#fff';
document.body.append(pn);
const BS='padding:10px 12px;margin:3px;border:0;border-radius:9px;font-size:15px;color:#fff;background:';
let open=false;
function drw(){pn.innerHTML='<div style="background:#0b2a3c;border-radius:16px;padding:18px;max-width:360px;width:92%;max-height:90%;overflow:auto"><h3 style="margin:0 0 8px;display:flex;align-items:center;gap:8px"><img alt="" src="'+uiIc('gear','w')+'" style="width:22px;height:22px">Pengaturan Grafis</h3><div id="gfxsec"></div>'+'<div style="margin-top:8px"><button id="gfs" style="'+BS+'rgba(255,255,255,.14)">Layar penuh</button></div>'+(window.MP?'<div><button id="gvc" style="'+BS+(VC.on?'#2fb4d6':'rgba(255,255,255,.14)')+'">Voice chat: '+(VC.on?'ON':'OFF')+' (V)</button></div>':'')+'<div style="margin-top:8px"><button id="gpause" style="'+BS+'rgba(255,255,255,.14)">Jeda permainan</button></div>'+'<div style="margin-top:8px"><button id="gx" style="'+BS+'rgba(255,255,255,.14)">Tutup</button></div></div>';
 GFX.ui($$('gfxsec'));$$('gfs').onclick=()=>{document.fullscreenElement?document.exitFullscreen():GFS()};
 const v=$$('gvc');if(v)v.onclick=()=>{VC.on?vcOff():vcOn()};$$('gpause').onclick=()=>{shut();openPause()};$$('gx').onclick=shut}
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
GFX.attach({native:N,R,S,C,sun,water:W,started:()=>started,setWaterStyle:style=>applyWaterStyle(style,cp((wea.ws-1.3)/.7,0,1))});story();
})();

/* ===== Script inline berikutnya ===== */

/* PEMBARUAN RAFT: jam ala Minecraft, grafik Kustom + refleksi, pohon bisa ditebang, peti diketuk, tombol ambil/hook, ikon cadangan */
(function(){
const $e=id=>document.getElementById(id),tr=(f,module='raft.js:optional-feature')=>{try{f()}catch(e){startupDiagnostics?.recordError(e,module);console.warn('patch raft:',e)}};
const BX='position:fixed;z-index:60;font:600 14px system-ui;color:#fff;background:rgba(0,0,0,.55);pointer-events:none;display:none;';
/* 1) Jam: 06:00 = matahari terbit, 1 hari = 20 menit */
tr(()=>{const ck=document.createElement('div');ck.style.cssText=BX+'top:10px;left:50%;transform:translateX(-50%);padding:4px 12px;border-radius:14px';document.body.appendChild(ck);
 setInterval(()=>{if(!started||typeof tod!='number'){ck.style.display='none';return}const m=Math.floor(tod*1440)%1440,h=m/60|0,n=m%60;ck.style.display='block';ck.textContent=(h>=6&&h<18?'☀️ ':'🌙 ')+String(h).padStart(2,'0')+':'+String(n).padStart(2,'0')+' · Hari '+((dayN|0)+1)},500)});
 /* 2) Efek grafik: dipindah ke js/graphics.js (window.RAFT.graphics). Blok lama tidak pernah berjalan karena ReferenceError (drw di luar scope). */
/* 3) Vegetasi progresif: geometri pulau jauh dibuat saat pulau mendekati pemain. */
tr(()=>{
 const TRS=[],FLORA=[],treeByKey=new Map(),treeState=new Map(),floraByKey=new Map(),floraState=new Map();
 const V=new N.Vector3(),islands=window.ISX;
 if(!Array.isArray(islands))throw new Error('Daftar pulau window.ISX tidak tersedia');
 const world=window.RAFT_ISLAND_WORLD;
 if(!world||typeof world.treeLayout!=='function'||typeof world.floraLayout!=='function')throw new Error('Data layout vegetasi belum tersedia');
 const treeLayouts=islands.map((q,k)=>world.treeLayout(k));
 const floraLayouts=islands.map((q,k)=>world.floraLayout(k));
 const treeMat=new Map();
 for(const q of islands){const biome=world.BIOMES[q.biome]||world.BIOMES.tropical;if(!treeMat.has(q.biome))treeMat.set(q.biome,new N.MeshStandardMaterial({color:biome.leaf,roughness:.8,side:N.DoubleSide}))}
 const trunkMat=new N.MeshStandardMaterial({color:0x7a5230,roughness:.9});
 // Shared geometry prevents hundreds of duplicate GPU buffers.
 const trunkGeo=new N.CylinderGeometry(.14,.22,1,7),leafGeo=new N.PlaneGeometry(.55,2.2);
 const floraMat={grass:new N.MeshStandardMaterial({color:0x4b9b42,roughness:1}),flower:new N.MeshStandardMaterial({color:0xe6bf55,roughness:.9}),fern:new N.MeshStandardMaterial({color:0x2f7d43,roughness:1}),aloe:new N.MeshStandardMaterial({color:0x5a9b57,roughness:.9}),poison:new N.MeshStandardMaterial({color:0x763d98,roughness:.8}),cactus:new N.MeshStandardMaterial({color:0x3f8d58,roughness:.9}),mangrove:new N.MeshStandardMaterial({color:0x4f8650,roughness:1}),coral:new N.MeshStandardMaterial({color:0xe47d6a,roughness:.9}),rami:new N.MeshStandardMaterial({color:0x8aa84b,roughness:1}),iceflower:new N.MeshStandardMaterial({color:0xbde4ed,roughness:.8})};
 const floraGeo={leaf:new N.ConeGeometry(.18,1,5),berry:new N.SphereGeometry(.12,7,6),flower:new N.SphereGeometry(.1,6,5),cactus:new N.CylinderGeometry(.12,.16,.9,6),cactusArm:new N.CylinderGeometry(.07,.09,.42,5),coral:new N.CylinderGeometry(.045,.08,.7,5)};
 const treeTasks=[],floraTasks=[];let taskFrame=0,taskRunning=false;
 const addTree=(k,i)=>{
  const q=islands[k],spec=treeLayouts[k][i],h=spec.height,g=new N.Group(),trunk=new N.Mesh(trunkGeo,trunkMat);
  trunk.scale.y=h;trunk.position.y=h/2;trunk.castShadow=true;g.add(trunk);
  const lm=treeMat.get(q.biome)||treeMat.values().next().value;
  for(let j=0;j<7;j++){const pivot=new N.Group();pivot.position.y=h;pivot.rotation.y=j*.9;const leaf=new N.Mesh(leafGeo,lm);leaf.rotation.x=1.2;leaf.position.set(0,.4,1);leaf.castShadow=true;leaf.receiveShadow=true;pivot.add(leaf);g.add(pivot)}
  g.position.set(Math.cos(spec.angle)*spec.radius,1.6,Math.sin(spec.angle)*spec.radius);
  const key=k+':'+i,prior=treeState.get(key)||{},cut=!!prior.cut||(window.SGX?.cut||[]).includes(key),hits=Math.max(0,Math.min(5,Number(prior.hits)||0));
  g.visible=!cut&&hits<5;q.g.add(g);
  const row={g,hp:Math.max(0,5-hits),sh:0,key,island:k,slot:i};TRS.push(row);treeByKey.set(key,row);
 };
 const addFlora=(k,j)=>{
  const q=islands[k],f=floraLayouts[k][j],g=new N.Group(),m=floraMat[f.type]||floraMat.grass,sc=f.scale;
  const leaf=(x,y,z,sx,sy,sz,rz=0)=>{const o=new N.Mesh(floraGeo.leaf,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=rz;g.add(o)};
  if(f.type==='poison'){for(let z=0;z<3;z++)leaf((z-1)*.18,.48,0,.9,1.25,.9,(z-1)*.34);const berry=new N.Mesh(floraGeo.berry,floraMat.poison);berry.position.set(.16,.65,.08);g.add(berry);g.userData.poison=true}
  else if(f.type==='flower'||f.type==='iceflower'){leaf(0,.35,0,.45,.9,.45);for(let z=0;z<4;z++){const b=new N.Mesh(floraGeo.flower,m);b.position.set(Math.cos(z*1.57)*.16,.78,Math.sin(z*1.57)*.16);g.add(b)}}
  else if(f.type==='cactus'){const stem=new N.Mesh(floraGeo.cactus,m);stem.position.y=.45;g.add(stem);for(const side of[-1,1]){const arm=new N.Mesh(floraGeo.cactusArm,m);arm.position.set(side*.18,.55,0);arm.rotation.z=side*.7;g.add(arm)}}
  else if(f.type==='coral'){for(let z=0;z<3;z++){const branch=new N.Mesh(floraGeo.coral,m);branch.position.set((z-1)*.16,.35,0);branch.scale.y=1+z*.12/.7;branch.rotation.z=(z-1)*.3;g.add(branch)}}
  else {for(let z=0;z<4;z++)leaf(Math.cos(z*1.57)*.12,.36,Math.sin(z*1.57)*.12,.55,1,.55,z*.32)}
  g.scale.setScalar(sc);g.position.set(Math.cos(f.angle)*f.radius,1.62,Math.sin(f.angle)*f.radius);
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  const key=k+':'+j,state=floraState.get(key)||{};g.userData.pending=!!state.pending;g.visible=!state.gathered;
  q.g.add(g);const row={g,type:f.type,island:k,slot:j};FLORA.push(row);floraByKey.set(key,row);
 };
 const queueIsland=k=>{
  if(!Number.isInteger(k)||k<0||k>=islands.length)return;
  if(requested.has(k))return;requested.add(k);
  for(let i=0;i<treeLayouts[k].length;i++)treeTasks.push(()=>addTree(k,i));
  for(let j=0;j<floraLayouts[k].length;j++)floraTasks.push(()=>addFlora(k,j));
  schedule();
 };
 const requested=new Set();
 function pump(){taskFrame=0;let done=0;const startAt=performance.now();
  while(done<2&&(performance.now()-startAt)<3.5){const task=treeTasks.shift()||floraTasks.shift();if(!task)break;try{task()}catch(e){startupDiagnostics?.recordWarning(e,'raft.js:vegetation-task');console.warn('[RAFT vegetation task]',e)}done++}
  taskRunning=false;if(treeTasks.length||floraTasks.length)schedule();
 }
 function schedule(){if(taskFrame||taskRunning)return;taskRunning=true;const raf=window.requestAnimationFrame||((fn)=>setTimeout(()=>fn(performance.now()),16));taskFrame=raf(pump)}
 const treeSync=Object.freeze({apply(){const cut=new Set(window.SGX?.cut||[]);for(const key of cut){const state=treeState.get(key)||{};treeState.set(key,{...state,cut:true});const t=treeByKey.get(key);if(t){t.hp=0;t.g.visible=false}}},hydrate(map={}){if(!map||typeof map!=='object')return;for(const [key,value] of Object.entries(map)){treeState.set(key,value||{});const t=treeByKey.get(key);if(t){const state=value||{};t.hp=Math.max(0,5-(Number(state.hits)||0));t.g.visible=!state.cut&&t.hp>0}}},applyHit(island,slot,hits,cut){const key=island+':'+slot,state={hits:Math.max(0,Number(hits)||0),cut:!!cut};treeState.set(key,state);const t=treeByKey.get(key);if(t){t.hp=Math.max(0,5-state.hits);t.sh=.35;t.g.visible=!state.cut&&t.hp>0}if(cut){const story=window.SGX;if(story&&!story.cut.includes(key)){story.cut.push(key);window.RAFT_EXPLORATION?.publishStory()}}saveGame(true)}});
 window.RAFT_TREE_SYNC=treeSync;
 const nearestFlora=()=>{let best=null,bd=2.7;for(const f of FLORA){if(!f.g.visible||f.g.userData.pending)continue;f.g.getWorldPosition(V);const d=Math.hypot(V.x-P.p.x,V.z-P.p.z);if(d<bd){bd=d;best=f}}return best};
 const floraRewards={rami:{seratrami:2,seedrami:1},aloe:{lidahbuaya:1},poison:{racun:1},mangrove:{kayu:1,daun:2},coral:{kerang:1,rumputlaut:1},cactus:{lidahbuaya:1},flower:{bunga:1},iceflower:{bunga:1},fern:{daun:1},grass:{daun:1}};
 const floraSync=Object.freeze({get count(){return floraLayouts.reduce((n,a)=>n+a.length,0)},get poison(){return floraLayouts.reduce((n,a)=>n+a.filter(f=>f.type==='poison').length,0)},get plants(){return FLORA},hydrate(map={}){if(!map||typeof map!=='object')return;for(const [key,value] of Object.entries(map)){const state={gathered:!!value};floraState.set(key,state);const f=floraByKey.get(key);if(f)f.g.visible=!state.gathered}},setPending(island,slot,value){const key=island+':'+slot,state={...(floraState.get(key)||{}),pending:!!value};floraState.set(key,state);const f=floraByKey.get(key);if(f)f.g.userData.pending=!!value},applyGather(island,slot){const key=island+':'+slot;floraState.set(key,{gathered:true,pending:false});const f=floraByKey.get(key);if(f){f.g.visible=false;f.g.userData.pending=false}saveGame(true)},gather:gatherFlora,nearest:nearestFlora});
 function gatherFlora(){if(!started||menu||paused)return;const f=nearestFlora();if(!f)return toast('Tidak ada tumbuhan yang bisa dikumpulkan di dekatmu.');if(window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('gatherFlora',{island:f.island,slot:f.slot});if(!request)return toast('Inventaris server belum siap.');floraSync.setPending(f.island,f.slot,true);toast('Meminta server mengumpulkan tumbuhan…');return}const rewards=floraRewards[f.type];if(!rewards)return toast('Tumbuhan ini belum dapat dikumpulkan.');for(const[id,qty]of Object.entries(rewards))give(id,qty);floraSync.applyGather(f.island,f.slot);ui();toast('Tumbuhan dikumpulkan · '+Object.entries(rewards).map(([id,qty])=>NM[id]+' ×'+qty).join(', '));}
 window.RAFT_FLORA=floraSync;
 window.RAFT_VEGETATION=Object.freeze({requestIsland:queueIsland,stats(){return{requested:requested.size,treesBuilt:TRS.length,floraBuilt:FLORA.length,treesQueued:treeTasks.length,floraQueued:floraTasks.length}}});
 const floraButton=$e('raftFloraGather')||document.createElement('button');floraButton.id='raftFloraGather';floraButton.type='button';floraButton.textContent='🌿 Kumpulkan';floraButton.style.cssText='position:fixed;z-index:100001;left:50%;bottom:calc(148px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;pointer-events:auto;padding:10px 15px;border:1px solid #89b97a;border-radius:12px;background:#173f32;color:#fff;font:700 14px system-ui';if(!floraButton.parentNode)document.body.appendChild(floraButton);floraButton.onclick=gatherFlora;setInterval(()=>{floraButton.style.display=started&&!menu&&!paused&&!!nearestFlora()?'block':'none'},350);
 let lm0=0;const chop=()=>{if(!started||menu||paused)return;const w=window.RAFT_COMBAT?.currentWeapon?.(),d=C.getWorldDirection(new N.Vector3());let best=null,bd=3.4;
  for(const t of TRS){if(!t.g.visible)continue;t.g.getWorldPosition(V);const dx=V.x-P.p.x,dz=V.z-P.p.z,dist=Math.hypot(dx,dz);if(dist<bd&&(dx*d.x+dz*d.z)/(dist||1)>.35){bd=dist;best=t}}
  if(!best)return;if(w!=='kapak'&&w!=='kapakbesi'){if(Date.now()-lm0>1500){lm0=Date.now();toast('Pakai Kapak untuk menebang pohon.')}return}
  if(window.RAFT_ITEM_TX?.online()){const request=window.RAFT_ITEM_TX.request('chopTree',{island:best.island,slot:best.slot,weapon:w});if(!request)return toast('Server belum siap menerima aksi tebang.');best.sh=.35;toast('Memvalidasi pukulan kapak di server…');return}best.hp--;best.sh=.35;wearEquipment(w,1);give('kayu',1);if(Math.random()<.4)give('daun',1);if(best.hp<=0){best.g.visible=false;treeState.set(best.key,{hits:5,cut:true});const state=window.SGX;if(state&&!state.cut.includes(best.key)){state.cut.push(best.key);window.RAFT_EXPLORATION?.publishStory()}give('kayu',3);if(Math.random()<.5)give('kelapa',1);toast('🌴 Pohon tumbang! Kayu +4');saveGame(true)}ui()};
 const shk=()=>{for(const t of TRS)if(t.sh>0){t.sh-=.016;t.g.rotation.z=t.sh>0?Math.sin(t.sh*60)*.06*(t.sh/.35):0}requestAnimationFrame(shk)};shk();
 addEventListener('keydown',e=>{if(e.code=='KeyH'&&!e.repeat)chop()});const chopButton=$e('bChop');if(chopButton)chopButton.addEventListener('click',chop);
});
/* 4) Peti pulau: prompt benar-benar berupa tombol dan tetap mendukung tombol E. */
tr(()=>{const hint=document.createElement('button');hint.id='raftCacheAction';hint.type='button';hint.setAttribute('aria-label','Buka peti pulau');hint.style.cssText=BX+'bottom:calc(92px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);padding:11px 16px;border-radius:12px;border:1px solid #d6bb7b;background:#17394a;color:#fff;font:700 14px system-ui;box-shadow:0 5px 18px #0008;max-width:90vw;display:none;pointer-events:auto';hint.textContent='📦 Buka Peti  [E]';document.body.appendChild(hint);
 const findNear=()=>{let best=null,dist=3.2;const islands=window.ISX||[];for(let k=0;k<islands.length;k++){const island=islands[k];if(!island?.g?.visible)continue;const pos=island.g.position;for(const chest of island.ch||[]){if(chest.m.userData.got||chest.m.userData.pending)continue;const d=Math.hypot(P.p.x-pos.x-chest.x,P.p.z-pos.z-chest.z);if(d<dist){dist=d;best={c:chest,k,ci:chest.index}}}}if(best)window.CN=best;return best};
 const open=()=>{if(!started||menu||paused)return false;const n=findNear();if(!n)return false;if(n.c.m.userData.pending)return false;const state=window.SGX,idx=n.k*3+n.ci;if(window.MP&&window.RAFT_EXPLORATION){if(!window.RAFT_EXPLORATION.claim(n.k,n.ci))return toast('Server belum tersambung.'),false;n.c.m.userData.pending=1;hint.disabled=true;hint.textContent='⏳ Membuka peti…';return true}if(state.e[idx])return false;if(!window.RAFT_OPEN_CHEST_REWARD?.(n.k,n.ci))return false;state.e[idx]=1;n.c.m.userData.got=1;n.c.m.visible=false;saveGame(true);window.CN=null;return true};
 hint.addEventListener('click',open);
 setInterval(()=>{const n=started&&!menu&&!paused?findNear():null;hint.style.display=n?'block':'none';if(!n){hint.disabled=false;hint.textContent='📦 Buka Peti  [E]'}else if(n.c.m.userData.pending){hint.disabled=true;hint.textContent='⏳ Membuka peti…'}else{hint.disabled=false;hint.textContent='📦 Buka Peti  [E]'}},250);
 addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.repeat&&findNear()&&started&&!menu&&!paused){e.preventDefault();open()}});});
/* 5) Ikon cadangan: id tanpa gambar diberi emoji (layar, meja kerja, meja, senjata, dll) */
tr(()=>{const EM=[[/layar|sail/,'⛵'],[/mejakerja|workbench/,'🛠️'],[/meja|table/,'🪑'],[/peti|chest|storage/,'📦'],[/jangkar|anchor/,'⚓'],[/pagar|fence/,'🚧'],[/tembok|wall/,'🧱'],[/jendela|window/,'🪟'],[/pintu|door/,'🚪'],[/pilar|pillar/,'🏛️'],[/tangga|stair/,'🪜'],[/lantai|floor/,'🟫'],[/pondasi|found/,'🟦'],[/penyaring|sorter/,'🧰'],[/murni|purif/,'🚰'],[/panggang|grill/,'🍖'],[/obor|torch/,'🔥'],[/riset|research/,'🔬'],[/lebur|smelt/,'🔥'],[/jaring|net/,'🕸️'],[/lahan|plot/,'🌱'],[/panci|pot/,'🍲'],[/juicer/,'🧃'],[/rak|dry/,'🪵'],[/belati|dagger/,'🔪'],[/pedangbesi/,'⚔️'],[/pedang|sword/,'🗡️'],[/palu|hammer/,'🔨'],[/kapak|axe/,'🪓'],[/busur|bow/,'🏹']];
 const i0=ico;ico=function(id){const c=i0(id);try{if(!c.__ok){c.__ok=1;const g=c.getContext('2d'),dt=g.getImageData(0,0,c.width,c.height).data;let blank=true;for(let i=3;i<dt.length;i+=4)if(dt[i]){blank=false;break}
  if(blank){const e=EM.find(x=>x[0].test(String(id).toLowerCase()));if(e){g.save();g.setTransform(1,0,0,1,0,0);g.font='128px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(e[1],96,104);g.restore()}}}}catch(_){}return c}});
/* 6) Animasi pemain lain: kaki dan tangan mengayun saat bergerak */
tr(()=>{const prv=new WeakMap();let tt=0,lastAnim=0;const lp=now=>{if(!document.hidden&&started&&!paused&&!menu&&now-lastAnim>=66){const animDt=Math.min(.12,(now-lastAnim)/1000);lastAnim=now;tt+=animDt;try{for(const k in (window.RAFT_REMOTE_PLAYERS||{})){const g=window.RAFT_REMOTE_PLAYERS[k].g;if(!g.userData.an){g.userData.an=1;const L=g.userData.lg=[];g.children.filter(c=>c.__raftGeometry&&c.__raftGeometry.parameters&&c.__raftGeometry.parameters.radiusTop==.1).forEach(c=>{const p=new N.Group();p.position.set(c.position.x,.45,0);c.position.set(0,-.225,0);g.remove(c);p.add(c);g.add(p);L.push(p)});
 [-1,1].forEach(s=>{const p=new N.Group();p.position.set(s*.37,1.25,0);const m=new N.Mesh(new N.CylinderGeometry(.08,.08,.6,6),new N.MeshStandardMaterial({color:0xf1c9a0}));m.position.y=-.3;p.add(m);g.add(p);L.push(p)})}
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
