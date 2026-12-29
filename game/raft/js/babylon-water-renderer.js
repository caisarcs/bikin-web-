/* Adaptive GPU ocean renderer for Babylon.js 9.x. Visual-only: never owns water simulation. */
(function (root) {
  'use strict';
  function create(B, scene, options) {
    options = options || {};
    if (!B || !B.MeshBuilder || !B.ShaderMaterial || !B.Vector3) throw new Error('Babylon.js ShaderMaterial/Vector3 diperlukan');
    const coarse = !!options.coarse;
    const baseY = Number.isFinite(options.baseY) ? options.baseY : -.22;
    const mesh = B.MeshBuilder.CreateGround('raft-ocean-surface', {
      width: coarse ? 320 : 520, height: coarse ? 320 : 520,
      subdivisions: coarse ? 48 : 64,
      sideOrientation: B.Mesh.DOUBLESIDE
    }, scene);
    mesh.position.y = baseY;
    mesh.isPickable = false; mesh.receiveShadows = false; mesh.castShadow = false;
    mesh.alwaysSelectAsActiveMesh = true; mesh.renderingGroupId = 0;

    const vertexSource = `precision highp float;
attribute vec3 position; attribute vec2 uv;
uniform mat4 world; uniform mat4 worldViewProjection; uniform mat4 uReflectionMatrix;
uniform float uTime; uniform float uWaveScale;
varying vec2 vUv; varying vec3 vWorld; varying float vHeight; varying vec4 vReflect;
void main(void){ vec3 p=position; float a=sin(p.x*.11+p.z*.07+uTime*1.05); float b=sin(p.x*.24-p.z*.18-uTime*1.62); float c=sin(p.z*.15+p.x*.04+uTime*.72); float h=(a*.095+b*.035+c*.02)*uWaveScale; p.y+=h; vec4 wp=world*vec4(p,1.0); vWorld=wp.xyz; vUv=uv; vHeight=h; vReflect=uReflectionMatrix*wp; gl_Position=worldViewProjection*vec4(p,1.0); }`;
    const fragmentSource = `precision mediump float;
varying vec2 vUv; varying vec3 vWorld; varying float vHeight; varying vec4 vReflect;
uniform float uTime; uniform float uWeather; uniform float uStyle; uniform float uRain; uniform float uWind; uniform float uCloud; uniform float uNight; uniform float uQuality; uniform float uHasReflection;
uniform vec3 uCameraPosition; uniform vec3 uSunDirection; uniform sampler2D uReflection;
void main(void){
 vec2 uv1=vUv*vec2(32.0,24.0)+vec2(uTime*.012,-uTime*.009)*(.5+uWind);
 vec2 uv2=vUv*vec2(57.0,43.0)+vec2(-uTime*.008,uTime*.014);
 float n1=sin(uv1.x*6.283+sin(uv1.y*3.1))*0.5+0.5;
 float n2=sin(uv2.y*6.283+cos(uv2.x*2.2))*0.5+0.5;
 float ripple=(n1+n2)*.5;
 vec3 deep=uStyle<.5?vec3(.008,.16,.20):(uStyle<1.5?vec3(.012,.105,.27):vec3(.006,.12,.29));
 vec3 shallow=uStyle<.5?vec3(.025,.43,.46):(uStyle<1.5?vec3(.035,.27,.56):vec3(.055,.43,.72));
 deep=mix(deep,vec3(.012,.045,.10),uWeather*.55); shallow=mix(shallow,vec3(.025,.13,.29),uWeather*.52);
 float depth=clamp(.42+vHeight*2.2+(ripple-.5)*.22,0.0,1.0);
 vec3 color=mix(deep,shallow,depth);
 vec3 viewDir=normalize(uCameraPosition-vWorld); vec3 normal=normalize(vec3((n1-.5)*.22,(n2-.5)*.22,1.0));
 float fresnel=pow(1.0-max(dot(viewDir,normal),0.0),4.0);
 vec3 sky=mix(vec3(.015,.075,.18),vec3(.28,.57,.82),clamp(viewDir.y*.5+.55,0.0,1.0));
 float sun=pow(max(dot(reflect(-normalize(uSunDirection),normal),viewDir),0.0),mix(48.0,150.0,1.0-uRain));
 float sunBand=pow(max(0.0,1.0-abs(vUv.x-.53+(vUv.y-.5)*.11)*2.8),5.0);
 vec3 reflection=sky*(.45+fresnel*.7)+vec3(1.0,.84,.58)*sun*sunBand*1.25;
 if(uHasReflection>.5){ vec2 ruv=vReflect.xy/max(vReflect.w,.001); ruv=ruv*.5+.5; vec3 planar=texture2D(uReflection,clamp(ruv,0.002,0.998)).rgb; reflection=mix(reflection,planar,.72); }
 color=mix(color,reflection,clamp(fresnel*.82+.08,0.0,.92));
 float crest=smoothstep(.78,.98,ripple+vHeight*.65);
 float foam=crest*(.10+.30*uRain)*step(.8,uQuality);
 float edge=min(min(vUv.x,1.0-vUv.x),min(vUv.y,1.0-vUv.y));
 foam=max(foam,(1.0-smoothstep(.006,.035,edge))*.28*step(.8,uQuality));
 color=mix(color,vec3(.68,.86,.94),foam);
 float caustic=sin(vWorld.x*.34+uTime*.4)*sin(vWorld.z*.29-uTime*.33);
 color+=vec3(.035,.10,.15)*max(caustic,0.0)*step(2.8,uQuality);
 color*=1.0-uNight*.22; color=mix(color,vec3(.16,.25,.34),uCloud*.13);
 color+=vec3(.10,.18,.25)*sunBand*sun*.18;
 gl_FragColor=vec4(color,1.0);
}`;
    const material = new B.ShaderMaterial('raft-adaptive-ocean-material', scene,
      { vertexSource, fragmentSource }, {
        attributes: ['position', 'uv'],
        uniforms: ['world', 'worldViewProjection', 'uReflectionMatrix', 'uTime', 'uWaveScale', 'uWeather', 'uStyle', 'uRain', 'uWind', 'uCloud', 'uNight', 'uQuality', 'uHasReflection', 'uCameraPosition', 'uSunDirection'],
        samplers: ['uReflection']
      });
    material.backFaceCulling = false; material.fogEnabled = false; material.alpha = 1;
    const V = (x,y,z) => new B.Vector3(x,y,z);
    const cameraPosition = V(0,5,-8), sunDirection = V(.2,.8,.3);
    let quality = coarse ? Math.min(2, Number.isFinite(options.quality) ? options.quality : 2) : (Number.isFinite(options.quality) ? options.quality : 3);
    let reflectionQuality = Number.isFinite(options.reflectionQuality) ? options.reflectionQuality : (coarse ? 1 : 2);
    let style = 2, weather = { rain: 0, wind: 0, cloudCover: 0, night: 0 };
    let mirror = null, mirrorSize = 0, disposed = false, frame = 0, lastListFrame = -120;
    const fallbackMatrix = B.Matrix && B.Matrix.Identity ? B.Matrix.Identity() : null;
    function setUniforms() {
      material.setFloat('uQuality', quality);
      material.setFloat('uStyle', style);
      material.setFloat('uWeather', Math.max(weather.rain, weather.cloudCover * .65));
      material.setFloat('uRain', weather.rain);
      material.setFloat('uWind', weather.wind);
      material.setFloat('uCloud', weather.cloudCover);
      material.setFloat('uNight', weather.night);
      material.setFloat('uWaveScale', 1 + weather.wind * .65 + weather.rain * .15);
    }
    function disposeMirror() {
      if (!mirror) return;
      const i = scene.customRenderTargets && scene.customRenderTargets.indexOf(mirror);
      if (i >= 0) scene.customRenderTargets.splice(i, 1);
      mirror.dispose(); mirror = null; mirrorSize = 0; lastListFrame = -120;
      material.setFloat('uHasReflection', 0);
      if (fallbackMatrix && material.setMatrix) material.setMatrix('uReflectionMatrix', fallbackMatrix);
    }
    function refreshReflectionList(force) {
      if (!mirror || (!force && frame - lastListFrame < 120)) return;
      const candidates = typeof options.reflectionMeshes === 'function' ? options.reflectionMeshes() : scene.meshes;
      const cp = scene.activeCamera && (scene.activeCamera.globalPosition || scene.activeCamera.position);
      const max = coarse ? 48 : 96;
      const list = (Array.isArray(candidates) ? candidates : []).filter(m => m && m !== mesh && m !== mirror && m.name !== 'raft-ocean-surface' && m.isVisible !== false && (!m.isEnabled || m.isEnabled()) && !m.__raftUi);
      if (cp) list.sort((a,b) => { const ap=a.getAbsolutePosition?.()||a.position||{x:0,y:0,z:0}, bp=b.getAbsolutePosition?.()||b.position||{x:0,y:0,z:0}; const ad=(ap.x-cp.x)**2+(ap.y-cp.y)**2+(ap.z-cp.z)**2, bd=(bp.x-cp.x)**2+(bp.y-cp.y)**2+(bp.z-cp.z)**2; return ad-bd; });
      mirror.renderList = list.slice(0,max); lastListFrame=frame;
    }
    function makeMirror() {
      if (reflectionQuality < 2 || quality < 2 || !B.MirrorTexture) return;
      const mobile = coarse;
      const size = quality >= 3 ? (mobile ? 128 : 256) : (mobile ? 96 : 128);
      if (mirror && mirrorSize !== size) disposeMirror();
      if (mirror) return;
      try {
        mirror = new B.MirrorTexture('raft-ocean-reflection', size, scene, true); mirrorSize = size;
        mirror.mirrorPlane = B.Plane && B.Plane.FromPositionAndNormal
          ? B.Plane.FromPositionAndNormal(V(0, baseY, 0), V(0, -1, 0)) : null;
        refreshReflectionList(true);
        mirror.refreshRate = quality >= 3 ? (mobile ? 4 : 2) : (mobile ? 8 : 4);
        mirror.clearColor = B.Color4 ? new B.Color4(.025,.08,.15,1) : undefined;
        if (scene.customRenderTargets && scene.customRenderTargets.indexOf(mirror) < 0) scene.customRenderTargets.push(mirror);
        material.setTexture('uReflection', mirror);
        material.setFloat('uHasReflection', 1);
      } catch (_) { disposeMirror(); }
    }
    function syncReflection() {
      if (reflectionQuality <= 0 || quality <= 0) { disposeMirror(); return; }
      if (reflectionQuality === 1 || quality < 2 || !B.MirrorTexture) {
        disposeMirror(); material.setFloat('uHasReflection', 0); return;
      }
      makeMirror();
      refreshReflectionList(false);
      if (mirror && typeof mirror.getReflectionTextureMatrix === 'function' && material.setMatrix) {
        try { material.setMatrix('uReflectionMatrix', mirror.getReflectionTextureMatrix()); } catch (_) { }
      }
    }
    function setQuality(level) {
      const n = Number(level); quality = Number.isFinite(n) ? Math.max(0, Math.min(coarse ? 2 : 3, Math.round(n))) : 0;
      setUniforms(); syncReflection(); return quality;
    }
    function setReflectionQuality(level) {
      const n = Number(level); reflectionQuality = Number.isFinite(n) ? Math.max(0, Math.min(2, Math.round(n))) : 0;
      syncReflection(); return reflectionQuality;
    }
    function setStyle(value) { const n=Number(value); style=Number.isFinite(n)?Math.max(0,Math.min(2,Math.round(n))):2; setUniforms(); return style; }
    function setWeather(value) {
      value = value && typeof value === 'object' ? value : {};
      weather = { rain: clamp(value.rain), wind: clamp(value.wind), cloudCover: clamp(value.cloudCover), night: clamp(value.night) };
      setUniforms();
    }
    function update(frameState) {
      if (disposed) return;
      frameState = frameState || {}; frame++;
      material.setFloat('uTime', Number.isFinite(frameState.time) ? frameState.time : 0);
      const cam = frameState.camera;
      const cp = cam && (cam.globalPosition || cam.position);
      if (cp && Number.isFinite(cp.x) && Number.isFinite(cp.y) && Number.isFinite(cp.z)) {
        cameraPosition.x=cp.x; cameraPosition.y=cp.y; cameraPosition.z=cp.z;
      }
      const sd = frameState.sunDirection;
      if (sd && Number.isFinite(sd.x) && Number.isFinite(sd.y) && Number.isFinite(sd.z)) {
        sunDirection.x=sd.x; sunDirection.y=sd.y; sunDirection.z=sd.z;
      }
      if (material.setVector3) { material.setVector3('uCameraPosition', cameraPosition); material.setVector3('uSunDirection', sunDirection); }
      const x=Number.isFinite(frameState.centerX)?frameState.centerX:0, z=Number.isFinite(frameState.centerZ)?frameState.centerZ:0;
      mesh.position.x=Math.round(x/8)*8; mesh.position.z=Math.round(z/8)*8;
      refreshReflectionList(false);
      if (mirror && typeof mirror.getReflectionTextureMatrix === 'function' && material.setMatrix) {
        try { material.setMatrix('uReflectionMatrix', mirror.getReflectionTextureMatrix()); } catch (_) { }
      }
    }
    function stats() { return { quality, reflectionQuality, reflectionMode: reflectionQuality<=0||quality<=0?'off':(mirror?'planar':'analytic'), targetWidth: mirror ? (typeof mirror.getSize==='function' ? mirror.getSize().width : (typeof mirror.getSize==='object' ? mirror.getSize().width : mirror.size)) : 0, targetHeight: mirror ? (typeof mirror.getSize==='function' ? mirror.getSize().height : (typeof mirror.getSize==='object' ? mirror.getSize().height : mirror.size)) : 0, foamEnabled: quality>=1, causticsEnabled: quality>=3, frame }; }
    function dispose() { if (disposed) return; disposed=true; disposeMirror(); mesh.dispose(); material.dispose(); }
    mesh.material = material;
    material.setFloat('uHasReflection', 0);
    if (fallbackMatrix && material.setMatrix) material.setMatrix('uReflectionMatrix', fallbackMatrix);
    setUniforms(); syncReflection();
    return { mesh, material, setQuality, setReflectionQuality, setStyle, setWeather, update, stats, dispose };
  }
  function clamp(v) { const n=Number(v); return Number.isFinite(n)?Math.max(0,Math.min(1,n)):0; }
  root.RAFT_BABYLON_WATER = { create };
  if (typeof module === 'object' && module.exports) module.exports = root.RAFT_BABYLON_WATER;
})(typeof window !== 'undefined' ? window : globalThis);
