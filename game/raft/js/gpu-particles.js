/* Lightweight GPU-animated rain. Shader motion avoids float render-target requirements on mobile. */
(function (root) {
  'use strict';
  function createRain(THREE, count) {
    const shaders = root.RAFT_SHADERS;
    if (!THREE || !THREE.BufferGeometry || !THREE.ShaderMaterial || !THREE.Points ||
        !shaders || typeof shaders['gpu-rain.vert'] !== 'string' || typeof shaders['gpu-rain.frag'] !== 'string') return null;
    const total = Math.max(32, Math.min(640, count | 0));
    const positions = new Float32Array(total * 3);
    const seeds = new Float32Array(total);
    let seed = 0x71a7f00d;
    const random = () => {
      seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0;
      return ((seed ^ (seed >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < total; i++) {
      positions[i * 3] = (random() - .5) * 28;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = (random() - .5) * 28;
      seeds[i] = random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uWind: { value: 1 }, uIntensity: { value: 0 },
        uPointSize: { value: 3.0 }, uColor: { value: new THREE.Color(0xcbdce9) }
      },
      vertexShader: shaders['gpu-rain.vert'], fragmentShader: shaders['gpu-rain.frag'],
      transparent: true, depthWrite: false, depthTest: true
    });
    const points = new THREE.Points(geometry, material);
    points.name = 'raft-gpu-rain-particles';
    points.frustumCulled = false;
    points.renderOrder = 3;
    points.userData.raftGpuParticles = 'analytic-rain';
    return points;
  }
  function updateRain(points, time, camera, wind, intensity, underwater) {
    if (!points || !points.material || !points.material.uniforms) return false;
    points.visible = !underwater && Number.isFinite(intensity) && intensity > .035;
    if (camera && camera.position) points.position.copy(camera.position);
    const u = points.material.uniforms;
    u.uTime.value = Number.isFinite(time) ? time : 0;
    u.uWind.value = Number.isFinite(wind) ? wind : 1;
    u.uIntensity.value = points.visible ? Math.max(0, Math.min(1, intensity)) : 0;
    return true;
  }
  const api = Object.freeze({ createRain, updateRain });
  root.RAFT_GPU_PARTICLES = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
