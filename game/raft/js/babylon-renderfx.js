/* Raft Survival: procedural rendering layer for the Babylon-native scene.
 * Builds a continuously deforming braided hook line, physically based rope maps,
 * Rayleigh/Mie sky scattering, a low-step volumetric cloud shell and GPU particles
 * when the active WebGL device supports them (CPU fallback otherwise).
 */
(function (root) {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

  function buildRopeBuffers(points, radialSegments = 7, radius = 0.012, reuse = null) {
    if (!Array.isArray(points) || points.length < 2) throw new TypeError('Rope needs at least two points');
    radialSegments = Math.max(3, Math.floor(radialSegments));
    const ringCount = points.length;
    const vertexLength = ringCount * radialSegments * 3;
    const indexLength = (ringCount - 1) * radialSegments * 6;
    const positions = reuse && reuse.positions && reuse.positions.length === vertexLength ? reuse.positions : new Float32Array(vertexLength);
    const normals = reuse && reuse.normals && reuse.normals.length === vertexLength ? reuse.normals : new Float32Array(vertexLength);
    const indices = reuse && reuse.indices && reuse.indices.length === indexLength ? reuse.indices : new Uint32Array(indexLength);
    const uvs = reuse && reuse.uvs && reuse.uvs.length === ringCount * radialSegments * 2 ? reuse.uvs : new Float32Array(ringCount * radialSegments * 2);
    const vec = (a, b, c) => ({ x: a, y: b, z: c });
    const norm = v => {
      const n = Math.hypot(v.x, v.y, v.z) || 1;
      return vec(v.x / n, v.y / n, v.z / n);
    };
    const cross = (a, b) => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
    for (let i = 0; i < ringCount; i++) {
      const p = points[i], before = points[Math.max(0, i - 1)], after = points[Math.min(ringCount - 1, i + 1)];
      const tangent = norm(vec(after.x - before.x, after.y - before.y, after.z - before.z));
      const reference = Math.abs(tangent.y) > 0.92 ? vec(1, 0, 0) : vec(0, 1, 0);
      const normal = norm(cross(tangent, reference));
      const binormal = norm(cross(tangent, normal));
      for (let j = 0; j < radialSegments; j++) {
        const angle = j / radialSegments * Math.PI * 2;
        const nx = normal.x * Math.cos(angle) + binormal.x * Math.sin(angle);
        const ny = normal.y * Math.cos(angle) + binormal.y * Math.sin(angle);
        const nz = normal.z * Math.cos(angle) + binormal.z * Math.sin(angle);
        const q = (i * radialSegments + j) * 3;
        positions[q] = p.x + nx * radius; positions[q + 1] = p.y + ny * radius; positions[q + 2] = p.z + nz * radius;
        normals[q] = nx; normals[q + 1] = ny; normals[q + 2] = nz;
        const uv = (i * radialSegments + j) * 2; uvs[uv] = j / radialSegments; uvs[uv + 1] = i / Math.max(1, ringCount - 1) * 8;
      }
    }
    let k = 0;
    for (let i = 0; i < ringCount - 1; i++) for (let j = 0; j < radialSegments; j++) {
      const a = i * radialSegments + j, b = i * radialSegments + (j + 1) % radialSegments;
      const c = (i + 1) * radialSegments + j, d = (i + 1) * radialSegments + (j + 1) % radialSegments;
      indices[k++] = a; indices[k++] = b; indices[k++] = c;
      indices[k++] = b; indices[k++] = d; indices[k++] = c;
    }
    return { positions, normals, uvs, indices, ringCount, radialSegments };
  }

  function proceduralTextureData(size, mode) {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      const braidA = Math.sin((x + y * 0.92) * 0.30);
      const braidB = Math.sin((x - y * 0.92) * 0.30 + 1.3);
      const grain = Math.sin(x * 0.21 + Math.sin(y * 0.11) * 1.8) * 0.5 + Math.sin(y * 0.17) * 0.35;
      if (mode === 'normal') {
        const nx = clamp(128 + braidA * 22 + grain * 8, 0, 255);
        const ny = clamp(128 + braidB * 22 - grain * 7, 0, 255);
        data[p] = nx; data[p + 1] = ny; data[p + 2] = 246; data[p + 3] = 255;
      } else {
        const tone = clamp(190 + braidA * 18 + braidB * 11 + grain * 9, 154, 236);
        data[p] = clamp(tone * 1.00, 0, 255);
        data[p + 1] = clamp(tone * 0.90, 0, 255);
        data[p + 2] = clamp(tone * 0.70, 0, 255);
        data[p + 3] = 255;
      }
    }
    return data;
  }

  function createRopeMaterial(B, scene, coarse) {
    const size = coarse ? 64 : 128;
    const albedo = B.RawTexture.CreateRGBATexture(proceduralTextureData(size, 'albedo'), size, size, scene, true, false, B.Texture.TRILINEAR_SAMPLINGMODE);
    const normal = B.RawTexture.CreateRGBATexture(proceduralTextureData(size, 'normal'), size, size, scene, true, false, B.Texture.TRILINEAR_SAMPLINGMODE);
    albedo.gammaSpace = true; normal.gammaSpace = false;
    for (const tex of [albedo, normal]) {
      tex.wrapU = B.Texture.WRAP_ADDRESSMODE; tex.wrapV = B.Texture.WRAP_ADDRESSMODE;
      tex.anisotropicFilteringLevel = coarse ? 2 : 4;
    }
    const material = new B.PBRMaterial('raft braided hook line PBR', scene);
    material.albedoTexture = albedo;
    material.bumpTexture = normal;
    material.albedoColor = new B.Color3(1, 1, 1);
    material.metallic = 0.02;
    material.roughness = 0.86;
    material.bumpTexture.level = coarse ? 0.36 : 0.52;
    material.emissiveColor = new B.Color3(0.075, 0.052, 0.024);
    material.backFaceCulling = false;
    return { material, textures: [albedo, normal] };
  }

  function createRope(B, scene, options = {}) {
    const rings = options.rings || (options.coarse ? 20 : 28);
    const radial = options.radialSegments || 7;
    const radius = options.radius || 0.012;
    const points = Array.from({ length: rings + 1 }, () => ({ x: 0, y: 0, z: 0 }));
    const buffers = buildRopeBuffers(points, radial, radius);
    const mesh = new B.Mesh('raft procedural hook rope', scene);
    mesh.setVerticesData(B.VertexBuffer.PositionKind, buffers.positions, true, 3);
    mesh.setVerticesData(B.VertexBuffer.NormalKind, buffers.normals, true, 3);
    mesh.setVerticesData(B.VertexBuffer.UVKind, buffers.uvs, true, 2);
    mesh.setIndices(Array.from(buffers.indices));
    const pbr = createRopeMaterial(B, scene, !!options.coarse);
    mesh.material = pbr.material;
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    mesh.doNotSyncBoundingInfo = true;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.frustumCulling = false;
    mesh.renderingGroupId = 1;
    mesh.isVisible = false;

    function update(start, end, sag) {
      if (!start || !end) return;
      const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
      for (let i = 0; i <= rings; i++) {
        const t = i / rings, bend = sag * 4 * t * (1 - t), p = points[i];
        p.x = start.x + dx * t; p.y = start.y + dy * t - bend; p.z = start.z + dz * t;
      }
      buildRopeBuffers(points, radial, radius, buffers);
      mesh.updateVerticesData(B.VertexBuffer.PositionKind, buffers.positions, false, false);
      mesh.updateVerticesData(B.VertexBuffer.NormalKind, buffers.normals, false, false);
      mesh.isVisible = true;
    }
    function setVisible(value) { mesh.isVisible = !!value; }
    function dispose() { mesh.dispose(false, false); pbr.material.dispose(false, false); pbr.textures.forEach(t => t.dispose()); }
    return { mesh, update, setVisible, dispose, buffers };
  }

  function applyAtmosphericScattering(skyMaterial) {
    if (!skyMaterial || typeof skyMaterial.fragmentShader !== 'string') return false;
    const marker = 'gl_FragColor=vec4(c,1.);';
    if (skyMaterial.fragmentShader.includes('float raftRayleighPhase=')) return true;
    if (!skyMaterial.fragmentShader.includes(marker)) return false;
    const scattering = `
      float mu=clamp(dot(d,s),-1.0,1.0);
      float raftRayleighPhase=0.0596831*(1.0+mu*mu);
      float raftMieG=0.76;
      float raftMieDenom=max(1.0+raftMieG*raftMieG-2.0*raftMieG*mu,0.04);
      float raftMiePhase=(1.0-raftMieG*raftMieG)/(12.56637*pow(raftMieDenom,1.5));
      float raftAirMass=min(4.0,1.0/max(0.22+max(d.y,0.0),0.08));
      vec3 raftBetaR=vec3(0.0058,0.0135,0.0331);
      vec3 raftBetaM=vec3(0.0021,0.0021,0.0021);
      vec3 raftTransmittance=exp(-(raftBetaR+raftBetaM)*raftAirMass);
      vec3 raftInscatter=(raftBetaR*raftRayleighPhase+raftBetaM*raftMiePhase)*24.0;
      c=c*raftTransmittance+raftInscatter*vec3(1.0,0.91,0.78)*0.55;
    `;
    skyMaterial.fragmentShader = skyMaterial.fragmentShader.replace(marker, scattering + '\n' + marker);
    return true;
  }

  function createClouds(B, scene, camera, coarse) {
    const name = 'raftVolumetricCloud';
    const defaultQuality = coarse ? 1 : 2;
    let quality = defaultQuality;
    let steps = coarse ? 3 : 6;
    B.Effect.ShadersStore[name + 'VertexShader'] = `
      precision highp float;
      attribute vec3 position;
      uniform mat4 world;
      uniform mat4 worldViewProjection;
      varying vec3 vWorldPosition;
      void main(void){vec4 wp=world*vec4(position,1.0);vWorldPosition=wp.xyz;gl_Position=worldViewProjection*vec4(position,1.0);}
    `;
    B.Effect.ShadersStore[name + 'FragmentShader'] = `
      precision mediump float;
      varying vec3 vWorldPosition;
      uniform vec3 cameraPosition;
      uniform vec3 uSunDirection;
      uniform float uTime;
      uniform float uCoverage;
      uniform float uSteps;
      float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash2(i),hash2(i+vec2(1.0,0.0)),f.x),mix(hash2(i+vec2(0.0,1.0)),hash2(i+vec2(1.0,1.0)),f.x),f.y);}
      float densityAt(vec3 p){
        vec2 uv=p.xz*0.009+vec2(uTime*0.004,-uTime*0.0027);
        float large=noise2(uv),detail=noise2(uv*2.25+vec2(7.1,3.7));
        float shape=large*0.78+detail*0.22;
        float vertical=smoothstep(38.0,48.0,p.y)*(1.0-smoothstep(78.0,88.0,p.y));
        return smoothstep(0.48-uCoverage*0.12,0.76-uCoverage*0.10,shape)*vertical;
      }
      void main(void){
        vec3 ray=normalize(vWorldPosition-cameraPosition);
        if(ray.y<0.025||uCoverage<0.035) discard;
        float invY=1.0/max(ray.y,0.035);
        float t0=max(10.0,(38.0-cameraPosition.y)*invY);
        float t1=min(520.0,(88.0-cameraPosition.y)*invY);
        if(t1<=t0) discard;
        float accumulated=0.0;vec3 radiance=vec3(0.0);
        for(int i=0;i<6;i++){
          if(float(i)>=uSteps) break;
          float f=(float(i)+0.5)/max(uSteps,1.0);
          float dist=mix(t0,t1,f);
          vec3 p=cameraPosition+ray*dist;
          float density=densityAt(p);
          float alpha=density*0.30;
          float remain=1.0-accumulated;
          float sunLight=clamp(dot(normalize(uSunDirection),normalize(vec3(0.25,0.82,0.32)))*0.5+0.5,0.0,1.0);
          float heightLight=smoothstep(46.0,72.0,p.y);
          vec3 cloudLight=mix(vec3(0.34,0.40,0.50),vec3(0.96,0.98,1.0),0.28+sunLight*0.62+heightLight*0.10);
          radiance+=remain*alpha*cloudLight;
          accumulated+=remain*alpha;
        }
        if(accumulated<0.009) discard;
        float finalAlpha=clamp(accumulated*1.48,0.0,0.84);
        gl_FragColor=vec4(radiance/max(accumulated,0.001),finalAlpha);
      }
    `;
    const material = new B.ShaderMaterial('raft volumetric cloud material', scene, { vertex: name, fragment: name }, {
      attributes: ['position'],
      uniforms: ['world', 'worldViewProjection', 'cameraPosition', 'uSunDirection', 'uTime', 'uCoverage', 'uSteps'],
      needAlphaBlending: true,
      needAlphaTesting: false
    });
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    material.alphaMode = B.Engine.ALPHA_COMBINE;
    material.transparencyMode = B.Material.MATERIAL_ALPHABLEND;
    const mesh = B.MeshBuilder.CreateSphere('raft volumetric cloud shell', { diameter: 720, segments: coarse ? 12 : 20 }, scene);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    mesh.infiniteDistance = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.renderingGroupId = 0;
    mesh.position.copyFrom(camera.position);
    material.setVector3('cameraPosition', camera.position);
    material.setVector3('uSunDirection', new B.Vector3(0.5, 0.42, -0.7));
    material.setFloat('uTime', 0);
    material.setFloat('uCoverage', 0.48);
    material.setFloat('uSteps', steps);
    function setQuality(level) {
      quality = Math.max(0, Math.min(coarse ? 1 : 2, Math.round(Number(level) || 0)));
      steps = quality === 0 ? 0 : quality === 1 ? 3 : 6;
      mesh.isVisible = quality > 0;
      material.setFloat('uSteps', Math.max(steps, 1));
      return quality;
    }
    setQuality(defaultQuality);
    return {
      mesh,
      setQuality,
      getQuality() { return quality; },
      getSteps() { return steps; },
      follow() { mesh.position.copyFrom(camera.position); material.setVector3('cameraPosition', camera.position); },
      update(time, coverage, sunDirection) {
        if (quality === 0) return;
        if (sunDirection) material.setVector3('uSunDirection', sunDirection);
        material.setFloat('uTime', Number.isFinite(time) ? time : 0);
        material.setFloat('uCoverage', clamp(0.30 + clamp(coverage, 0, 1) * 0.58, 0.30, 1));
      },
      dispose() { mesh.dispose(false, false); material.dispose(false, false); }
    };
  }

  function createParticleSystem(B, scene, coarse) {
    const size = 32, pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const r = Math.hypot((x + 0.5 - size / 2) / (size / 2), (y + 0.5 - size / 2) / (size / 2));
      const alpha = Math.pow(clamp(1 - r, 0, 1), 2.2);
      const p = (y * size + x) * 4;
      pixels[p] = 255; pixels[p + 1] = 255; pixels[p + 2] = 255; pixels[p + 3] = Math.round(alpha * 255);
    }
    const texture = B.RawTexture.CreateRGBATexture(pixels, size, size, scene, false, false, B.Texture.BILINEAR_SAMPLINGMODE);
    let system = null, kind = 'cpu';
    try {
      if (B.GPUParticleSystem && B.GPUParticleSystem.IsSupported) {
        system = new B.GPUParticleSystem('raft GPU sea-spray particles', { capacity: coarse ? 256 : 640 }, scene);
        kind = 'gpu';
      }
    } catch (_) { system = null; }
    if (!system) system = new B.ParticleSystem('raft sea-spray fallback particles', coarse ? 64 : 160, scene);
    system.particleTexture = texture;
    system.emitter = new B.Vector3(0, 0, 0);
    system.minEmitBox = new B.Vector3(-8, -0.12, -8);
    system.maxEmitBox = new B.Vector3(8, 0.2, 8);
    system.color1 = new B.Color4(0.42, 0.76, 0.91, 0.44);
    system.color2 = new B.Color4(0.78, 0.91, 1.0, 0.32);
    system.colorDead = new B.Color4(0.55, 0.72, 0.82, 0.0);
    system.minSize = coarse ? 0.035 : 0.045;
    system.maxSize = coarse ? 0.10 : 0.14;
    system.minLifeTime = 1.1;
    system.maxLifeTime = 2.8;
    system.emitRate = coarse ? 5 : 12;
    system.minEmitPower = 0.18;
    system.maxEmitPower = 0.72;
    system.direction1 = new B.Vector3(-0.25, 0.34, -0.25);
    system.direction2 = new B.Vector3(0.25, 1.2, 0.25);
    system.gravity = new B.Vector3(0, -0.14, 0);
    system.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
    system.updateSpeed = 0.012;
    system.start();
    return {
      system,
      kind,
      update(emitterPosition, coverage) {
        if (emitterPosition) {
          if (system.emitter && typeof system.emitter.copyFrom === 'function') system.emitter.copyFrom(emitterPosition);
          else system.emitter = emitterPosition.clone ? emitterPosition.clone() : new B.Vector3(emitterPosition.x, emitterPosition.y, emitterPosition.z);
        }
        system.emitRate = (coarse ? 5 : 12) + Math.round(clamp(coverage, 0, 1) * (coarse ? 3 : 8));
      },
      dispose() { system.dispose(); texture.dispose(); }
    };
  }

  function create(B, scene, camera, options = {}) {
    if (!B || !scene || !camera) throw new TypeError('Babylon, scene, and camera are required for Raft render effects');
    const coarse = !!options.coarse;
    if (options.skyMaterial) applyAtmosphericScattering(options.skyMaterial);
    let clouds;
    try { clouds = createClouds(B, scene, camera, coarse); }
    catch (_) { clouds = { mesh:null, setQuality(){return 0;}, getQuality(){return 0;}, getSteps(){return 0;}, follow(){}, update(){}, dispose(){}, fallback:true }; }
    const particles = createParticleSystem(B, scene, coarse);
    let effectTick = 0, lastCoverage = 0;
    const api = {
      createRope(options = {}) { return createRope(B, scene, { coarse, ...options }); },
      setCloudQuality(level) { return clouds.setQuality(level); },
      update(frame = {}) {
        const time = Number.isFinite(frame.time) ? frame.time : 0;
        clouds.follow(); effectTick += 1;
        if (effectTick % (coarse ? 8 : 4) === 0 || effectTick === 1) {
          lastCoverage = clamp(frame.coverage, 0, 1);
          clouds.update(time, lastCoverage, frame.sunDirection);
          particles.update(frame.emitterPosition, lastCoverage);
        }
      },
      stats() { return { particles: particles.kind, cloudSteps: clouds.getSteps(), cloudQuality: clouds.getQuality(), cloudShellCount: clouds.mesh ? 1 : 0, cloudFallback: !!clouds.fallback, rope: 'single dynamic braided PBR mesh' }; },
      dispose() { clouds.dispose(); particles.dispose(); }
    };
    return api;
  }

  const api = Object.freeze({ buildRopeBuffers, createRope, create, applyAtmosphericScattering, proceduralTextureData });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RAFT_BABYLON_RENDERFX = api;
})(typeof window !== 'undefined' ? window : globalThis);
