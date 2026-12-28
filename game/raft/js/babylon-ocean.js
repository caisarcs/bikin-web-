(function (root) {
  'use strict';

  function createBabylonOcean(B, scene, options = {}) {
    if (!B || !B.Mesh || !B.VertexData) throw new Error('Babylon.js Mesh dan VertexData diperlukan');
    const core = root.RAFT_WATER_CORE;
    if (!core) throw new Error('RAFT_WATER_CORE belum dimuat');
    const coarse = !!options.coarse;
    const grid = core.createGrid(options.segments || (coarse ? 32 : 64), options.extent || 180);
    core.fillGrid(grid, { time: 0, scale: 1, originX: 0, originZ: 0, nightGlow: 0 });

    const mesh = new B.Mesh('raft procedural ocean', scene);
    const vertexData = new B.VertexData();
    vertexData.positions = grid.positions;
    vertexData.normals = grid.normals;
    vertexData.colors = grid.colors;
    vertexData.indices = grid.indices;
    vertexData.applyToMesh(mesh, true);
    mesh.position.y = Number.isFinite(options.baseY) ? options.baseY : -0.45;
    mesh.isPickable = false;
    mesh.receiveShadows = true;

    const material = new B.PBRMaterial('raft ocean PBR', scene);
    material.albedoColor = new B.Color3(1, 1, 1);
    material.useVertexColors = true;
    material.metallic = 0.04;
    material.roughness = 0.22;
    material.alpha = 0.95;
    material.backFaceCulling = false;
    if (material.clearCoat) {
      material.clearCoat.isEnabled = true;
      material.clearCoat.intensity = 0.35;
      material.clearCoat.roughness = 0.28;
    }

    let normalTexture = null;
    try {
      const size = coarse ? 64 : 128;
      normalTexture = new B.DynamicTexture('raft ocean normal', { width: size, height: size }, scene, false, B.Texture.BILINEAR_SAMPLINGMODE);
      const context = normalTexture.getContext();
      const image = context.createImageData(size, size);
      const k = Math.PI * 2;
      const heightAt = (x, y) => Math.sin(x * k * 3 / size + Math.sin(y * k * 2 / size) * 2) * 0.5 +
        Math.sin((x + y) * k * 5 / size) * 0.3 +
        Math.sin((x - y * 2) * k * 7 / size + 1) * 0.2 +
        Math.sin(y * k * 9 / size + x * k * 2 / size) * 0.12;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = heightAt(x + 1, y) - heightAt(x - 1, y);
          const dy = heightAt(x, y + 1) - heightAt(x, y - 1);
          const length = Math.hypot(dx, dy, 0.5);
          const p = (y * size + x) * 4;
          image.data[p] = (-dx / length * 0.5 + 0.5) * 255;
          image.data[p + 1] = (-dy / length * 0.5 + 0.5) * 255;
          image.data[p + 2] = (0.5 / length * 0.5 + 0.5) * 255;
          image.data[p + 3] = 255;
        }
      }
      context.putImageData(image, 0, 0);
      normalTexture.update(false);
      normalTexture.wrapU = B.Texture.WRAP_ADDRESSMODE;
      normalTexture.wrapV = B.Texture.WRAP_ADDRESSMODE;
      normalTexture.uScale = 70;
      normalTexture.vScale = 70;
      normalTexture.level = 0.32;
      material.bumpTexture = normalTexture;
    } catch (_) {
      // The ocean remains valid without the optional normal map on low-memory devices.
    }

    mesh.material = material;
    let lastOriginX = NaN;
    let lastOriginZ = NaN;
    const step = grid.extent / grid.segments;
    function update(frame = {}) {
      const time = Number.isFinite(frame.time) ? frame.time : 0;
      const centerX = Number.isFinite(frame.centerX) ? frame.centerX : 0;
      const centerZ = Number.isFinite(frame.centerZ) ? frame.centerZ : 0;
      const originX = Math.round(centerX / step) * step;
      const originZ = Math.round(centerZ / step) * step;
      const waveScale = Number.isFinite(frame.waveScale) ? frame.waveScale : 1;
      const nightGlow = Number.isFinite(frame.nightGlow) ? frame.nightGlow : 0;
      core.fillGrid(grid, { time, scale: waveScale, originX, originZ, nightGlow });
      if (normalTexture) { normalTexture.uOffset = (time * 0.012) % 1; normalTexture.vOffset = (time * 0.008) % 1; }
      mesh.updateVerticesData(B.VertexBuffer.PositionKind, grid.positions, false, false);
      mesh.updateVerticesData(B.VertexBuffer.NormalKind, grid.normals, false, false);
      mesh.updateVerticesData(B.VertexBuffer.ColorKind, grid.colors, false, false);
      if (originX !== lastOriginX || originZ !== lastOriginZ) {
        mesh.position.x = originX;
        mesh.position.z = originZ;
        lastOriginX = originX;
        lastOriginZ = originZ;
      }
    }
    update({ time: 0 });
    return {
      mesh,
      material,
      grid,
      update,
      dispose() {
        mesh.dispose(false, false);
        material.dispose(false, false);
        if (normalTexture) normalTexture.dispose();
      }
    };
  }

  const api = Object.freeze({ create: createBabylonOcean });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RAFT_BABYLON_OCEAN = api;
})(typeof window !== 'undefined' ? window : globalThis);
