/* F11.51: GLB tree asset forest. Three.js r128, embedded textures, instanced LOD. */
(function (root) {
  'use strict';

  const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const TYPES = {
    5120: { bytes: 1, read: (v, o) => v.getInt8(o), min: -128, max: 127 },
    5121: { bytes: 1, read: (v, o) => v.getUint8(o), min: 0, max: 255 },
    5122: { bytes: 2, read: (v, o) => v.getInt16(o, true), min: -32768, max: 32767 },
    5123: { bytes: 2, read: (v, o) => v.getUint16(o, true), min: 0, max: 65535 },
    5125: { bytes: 4, read: (v, o) => v.getUint32(o, true), min: 0, max: 4294967295 },
    5126: { bytes: 4, read: (v, o) => v.getFloat32(o, true) }
  };
  const documents = new Map();
  const textures = new Map();

  function decodeGLB(buffer) {
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 20) throw new Error('GLB pohon terlalu kecil.');
    const view = new DataView(buffer);
    if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== buffer.byteLength) {
      throw new Error('Header GLB pohon tidak valid.');
    }
    let offset = 12, json = null, binary = null;
    while (offset + 8 <= buffer.byteLength) {
      const length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true);
      offset += 8;
      if (offset + length > buffer.byteLength) throw new Error('Chunk GLB pohon terpotong.');
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, offset, length)).replace(/[\u0000\s]+$/g, ''));
      else if (type === 0x004e4942) binary = new Uint8Array(buffer, offset, length);
      offset += length;
    }
    if (!json || !binary || json.asset?.version !== '2.0') throw new Error('GLB pohon bukan glTF 2.0 lengkap.');
    if (json.extensionsRequired?.length) throw new Error('Ekstensi GLB wajib tidak didukung: ' + json.extensionsRequired.join(', '));
    return { json, binary };
  }

  function readAccessor(doc, binary, index) {
    const a = doc.accessors?.[index], bv = a && doc.bufferViews?.[a.bufferView];
    if (!a || !bv || a.sparse) throw new Error('Accessor GLB pohon tidak valid: ' + index);
    const component = TYPES[a.componentType], width = COMPONENTS[a.type];
    if (!component || !width) throw new Error('Format accessor pohon tidak didukung: ' + a.type + '/' + a.componentType);
    const stride = bv.byteStride || component.bytes * width;
    const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const view = new DataView(binary.buffer, binary.byteOffset, binary.byteLength);
    const normalized = !!a.normalized && a.componentType !== 5126;
    const out = normalized ? new Float32Array(a.count * width) :
      (a.componentType === 5126 ? new Float32Array(a.count * width) :
        a.componentType === 5125 ? new Uint32Array(a.count * width) :
          a.componentType === 5123 ? new Uint16Array(a.count * width) :
            a.componentType === 5121 ? new Uint8Array(a.count * width) :
              a.componentType === 5122 ? new Int16Array(a.count * width) : new Int8Array(a.count * width));
    for (let row = 0; row < a.count; row++) for (let col = 0; col < width; col++) {
      let value = component.read(view, start + row * stride + col * component.bytes);
      if (normalized) value = component.min < 0 ? Math.max(value / component.max, -1) : value / component.max;
      out[row * width + col] = value;
    }
    return { array: out, count: a.count, itemSize: width, componentType: a.componentType };
  }

  function matrixForNode(node, T) {
    const matrix = new T.Matrix4();
    if (Array.isArray(node.matrix) && node.matrix.length === 16) return matrix.fromArray(node.matrix);
    const t = node.translation || [0, 0, 0], r = node.rotation || [0, 0, 0, 1], s = node.scale || [1, 1, 1];
    return matrix.compose(new T.Vector3(t[0], t[1], t[2]), new T.Quaternion(r[0], r[1], r[2], r[3]), new T.Vector3(s[0], s[1], s[2]));
  }

  function loadTexture(doc, binary, textureIndex, T, namespace, colorTexture) {
    const definition = doc.textures?.[textureIndex];
    if (!definition) return Promise.resolve(null);
    const image = doc.images?.[definition.source];
    if (!image || image.bufferView === undefined) return Promise.resolve(null);
    const key = [namespace, textureIndex, image.bufferView, image.mimeType].join(':');
    if (textures.has(key)) return textures.get(key);
    const view = doc.bufferViews[image.bufferView];
    const bytes = binary.slice(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: image.mimeType || 'image/png' }));
    const promise = new Promise((resolve, reject) => {
      new T.TextureLoader().load(blobUrl, texture => {
        URL.revokeObjectURL(blobUrl);
        texture.flipY = false;
        texture.encoding = colorTexture ? T.sRGBEncoding : T.LinearEncoding;
        texture.generateMipmaps = true;
        texture.minFilter = T.LinearMipmapLinearFilter;
        texture.magFilter = T.LinearFilter;
        const sampler = doc.samplers?.[definition.sampler] || {};
        texture.wrapS = sampler.wrapS === 10497 ? T.RepeatWrapping : T.ClampToEdgeWrapping;
        texture.wrapT = sampler.wrapT === 10497 ? T.RepeatWrapping : T.ClampToEdgeWrapping;
        texture.anisotropy = 2;
        texture.needsUpdate = true;
        resolve(texture);
      }, undefined, error => { URL.revokeObjectURL(blobUrl); reject(error || new Error('Tekstur pohon gagal dimuat.')); });
    });
    textures.set(key, promise);
    return promise;
  }

  async function makeMaterial(doc, binary, index, T, namespace) {
    const def = doc.materials?.[index] || {}, pbr = def.pbrMetallicRoughness || {};
    const base = Array.isArray(pbr.baseColorFactor) ? pbr.baseColorFactor : [1, 1, 1, 1];
    const map = pbr.baseColorTexture ? await loadTexture(doc, binary, pbr.baseColorTexture.index, T, namespace, true) : null;
    const normalMap = def.normalTexture ? await loadTexture(doc, binary, def.normalTexture.index, T, namespace, false) : null;
    const ormMap = pbr.metallicRoughnessTexture ? await loadTexture(doc, binary, pbr.metallicRoughnessTexture.index, T, namespace, false) : null;
    const alphaMode = def.alphaMode || 'OPAQUE';
    const foliageMaterial = alphaMode === 'MASK' || /foliage|leaf/i.test(def.name || '');
    const material = new T.MeshStandardMaterial({
      name: def.name || 'raft-tree-material', color: new T.Color(base[0], base[1], base[2]), map,
      normalMap, roughnessMap: ormMap, metalnessMap: ormMap,
      roughness: foliageMaterial ? Math.max(.76, Number.isFinite(pbr.roughnessFactor) ? pbr.roughnessFactor : .82) : (Number.isFinite(pbr.roughnessFactor) ? pbr.roughnessFactor : .82),
      metalness: Number.isFinite(pbr.metallicFactor) ? pbr.metallicFactor : 0,
      alphaTest: alphaMode === 'MASK' ? Math.max(.35, Math.min(.72, Number(def.alphaCutoff) || .5)) : 0,
      transparent: alphaMode === 'BLEND' || base[3] < 1, opacity: Number.isFinite(base[3]) ? base[3] : 1,
      side: def.doubleSided ? T.DoubleSide : T.FrontSide, vertexColors: true
    });
    material.name = def.name || material.name;
    if (foliageMaterial) {
      // Gentle green bounce keeps leaf albedo legible in canopy shade without a neon tint.
      material.emissive = new T.Color(0x102408);
      material.emissiveIntensity = .16;
      material.color.setRGB(base[0] * 1.015, base[1] * 1.045, base[2] * .985);
    }
    material.normalScale?.set?.(.72, .72);
    material.needsUpdate = true;
    return material;
  }

  function makeGeometry(primitive, doc, binary, T) {
    const attributes = primitive.attributes || {};
    if (attributes.POSITION === undefined) throw new Error('Mesh pohon tidak mempunyai POSITION.');
    const geometry = new T.BufferGeometry();
    const position = readAccessor(doc, binary, attributes.POSITION);
    geometry.setAttribute('position', new T.BufferAttribute(position.array, 3));
    if (attributes.NORMAL !== undefined) {
      const normal = readAccessor(doc, binary, attributes.NORMAL);
      geometry.setAttribute('normal', new T.BufferAttribute(normal.array, 3));
    }
    if (attributes.TEXCOORD_0 !== undefined) {
      const uv = readAccessor(doc, binary, attributes.TEXCOORD_0);
      geometry.setAttribute('uv', new T.BufferAttribute(uv.array, 2));
    }
    if (attributes.COLOR_0 !== undefined) {
      const color = readAccessor(doc, binary, attributes.COLOR_0);
      geometry.setAttribute('color', new T.BufferAttribute(color.array, color.itemSize));
    }
    if (primitive.indices !== undefined) {
      const index = readAccessor(doc, binary, primitive.indices);
      geometry.setIndex(new T.BufferAttribute(index.array, 1));
    }
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    return geometry;
  }

  function create(options) {
    const opts = options && typeof options === 'object' ? options : {};
    const T = opts.THREE || root.THREE;
    if (!T) throw new Error('Three.js belum tersedia untuk Tree Asset Forest.');
    const baseUrl = String(opts.baseUrl || './assets/tree-library/').replace(/\/?$/, '/');
    const treeRenderer = opts.treeRenderer || root.RAFT_TREE_RENDERER;
    const catalogUrl = baseUrl + 'metadata/catalog.json';
    let catalogPromise = null;
    const assetPromises = new Map();
    const assets = new Map();
    const islands = new Map();
    const zero = new T.Matrix4().makeScale(0, 0, 0);
    const worldPos = new T.Vector3();
    let lastUpdate = 0;

    async function catalog() {
      if (!catalogPromise) catalogPromise = fetch(catalogUrl, { credentials: 'same-origin', cache: 'force-cache' }).then(response => {
        if (!response.ok) throw new Error('Katalog pohon gagal dimuat: HTTP ' + response.status);
        return response.json();
      }).then(value => {
        if (!value || !Array.isArray(value.assets) || value.assets.length !== 25) throw new Error('Katalog pohon tidak lengkap.');
        return value;
      });
      return catalogPromise;
    }

    async function loadAsset(name) {
      if (assets.has(name)) return assets.get(name);
      if (assetPromises.has(name)) return assetPromises.get(name);
      const promise = (async () => {
        const cat = await catalog(), meta = cat.assets.find(row => row.name === name);
        if (!meta) throw new Error('Model pohon tidak dikenal: ' + name);
        const url = baseUrl + meta.file;
        let docPromise = documents.get(url);
        if (!docPromise) {
          docPromise = fetch(url, { credentials: 'same-origin', cache: 'force-cache' }).then(response => {
            if (!response.ok) throw new Error('Model pohon gagal dimuat: ' + response.status + ' ' + url);
            return response.arrayBuffer();
          }).then(decodeGLB);
          documents.set(url, docPromise);
        }
        const doc = await docPromise, lods = [[], [], []], materialCache = new Map();
        for (const node of doc.json.nodes || []) {
          const lod = node.extras && Number(node.extras.lod);
          if (!Number.isInteger(lod) || lod < 0 || lod > 2 || !Number.isInteger(node.mesh)) continue;
          const mesh = doc.json.meshes?.[node.mesh];
          if (!mesh) continue;
          for (const primitive of mesh.primitives || []) {
            if (primitive.mode !== undefined && primitive.mode !== 4) continue;
            const geometry = makeGeometry(primitive, doc.json, doc.binary, T);
            const materialIndex = Number.isInteger(primitive.material) ? primitive.material : -1;
            const cacheKey = String(materialIndex);
            if (!materialCache.has(cacheKey)) materialCache.set(cacheKey, await makeMaterial(doc.json, doc.binary, materialIndex, T, url));
            lods[lod].push({ geometry, material: materialCache.get(cacheKey), materialName: materialCache.get(cacheKey).name });
          }
        }
        if (lods.some(rows => !rows.length)) throw new Error('LOD 0/1/2 tidak lengkap pada model ' + name);
        const asset = { name, meta, lods, materials: Array.from(materialCache.values()) };
        assets.set(name, asset);
        return asset;
      })();
      assetPromises.set(name, promise);
      try { return await promise; } catch (error) { assetPromises.delete(name); throw error; }
    }

    function makeWindMaterial(source) {
      if (treeRenderer?.windMaterial) {
        const foliage = source.alphaTest > 0 || /foliage|leaf/i.test(source.name || '');
        return treeRenderer.windMaterial(T, source, { amplitude: foliage ? .052 : .008, frequency: foliage ? .74 : .42 });
      }
      const material = source.clone();
      material.userData = material.userData || {};
      material.userData.raftTreeForestOwned = true;
      return material;
    }

    function applyRecord(record, desiredLod, dirtyMeshes) {
      const active = record.tree.g.visible && !record.tree.lod.culled ? desiredLod : -1;
      if (active === record.appliedLod) return false;
      const bucket = record.bucket;
      for (let lod = 0; lod < 3; lod++) {
        const meshes = bucket.meshes[lod];
        const matrix = active === lod ? record.matrix : zero;
        for (const mesh of meshes) {
          mesh.setMatrixAt(record.index, matrix);
          if (dirtyMeshes) dirtyMeshes.add(mesh);
          else mesh.instanceMatrix.needsUpdate = true;
        }
      }
      record.appliedLod = active;
      record.lod = desiredLod;
      return true;
    }

    async function attachIsland(island, layout, treeRows) {
      if (!island || !island.g || !Array.isArray(layout) || !Array.isArray(treeRows)) return false;
      const byName = new Map(), treeBySlot = new Map();
      for (const tree of treeRows) if (tree && Number.isSafeInteger(tree.slot)) treeBySlot.set(tree.slot, tree);
      for (let slot = 0; slot < layout.length; slot++) {
        const name = layout[slot] && layout[slot].assetName;
        const tree = treeBySlot.get(slot);
        if (!name || !tree || !tree.g) continue;
        if (!byName.has(name)) byName.set(name, []);
        byName.get(name).push(tree);
      }
      if (!byName.size) return false;
      const loaded = await Promise.all(Array.from(byName.keys(), loadAsset));
      if (!island.g.parent) return false;
      island.g.updateMatrixWorld(true);
      const inverseIsland = new T.Matrix4().getInverse(island.g.matrixWorld);
      const forest = new T.Group();
      forest.name = 'RAFT_TREE_ASSET_FOREST_' + island.index;
      forest.userData.raftTreeAssetForest = true;
      island.g.add(forest);
      const records = [], initialDirtyMeshes = new Set();
      for (const asset of loaded) {
        const trees = byName.get(asset.name) || [];
        if (!trees.length) continue;
        const bucket = { asset, trees, meshes: [[], [], []] };
        const windMaterials = new Map();
        for (let lod = 0; lod < 3; lod++) for (let partIndex = 0; partIndex < asset.lods[lod].length; partIndex++) {
          const part = asset.lods[lod][partIndex];
          let material = windMaterials.get(part.material);
          if (!material) {
            material = makeWindMaterial(part.material);
            material.userData = material.userData || {};
            material.userData.raftTreeForestOwned = true;
            windMaterials.set(part.material, material);
          }
          const mesh = new T.InstancedMesh(part.geometry, material, trees.length);
          mesh.name = asset.name + '_LOD' + lod + '_PART' + partIndex;
          mesh.castShadow = lod === 0;
          mesh.receiveShadow = true;
          // r128 does not derive an InstancedMesh bound from instance matrices.
          // Use one conservative island-local bound so the whole batch can be culled safely.
          const sourceGeometry = mesh.geometry;
          mesh.geometry = sourceGeometry.clone();
          mesh.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 5, 0), Math.max(12, (Number(island.R) || 48) + 18));
          mesh.frustumCulled = true;
          mesh.userData.raftTreeAssetBatch = true;
          mesh.userData.raftConservativeInstanceBounds = true;
          mesh.userData.raftTreeAssetName = asset.name;
          mesh.userData.raftTreeLod = lod;
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
          const foliagePart = part.material.alphaTest > 0 || /foliage|leaf/i.test(part.materialName || '');
          if (foliagePart && typeof mesh.setColorAt === 'function') {
            for (let treeIndex = 0; treeIndex < trees.length; treeIndex++) {
              const tree = trees[treeIndex];
              const hash = (Math.imul((tree.slot | 0) + 1, 0x9e3779b1) ^ Math.imul((tree.island | 0) + 17, 0x85ebca6b)) >>> 0;
              const variation = (hash & 1023) / 1023;
              mesh.setColorAt(treeIndex, new T.Color().setRGB(.94 + variation * .06, 1.01 + variation * .10, .90 + variation * .08));
            }
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
          }
          forest.add(mesh);
          bucket.meshes[lod].push(mesh);
        }
        for (let index = 0; index < trees.length; index++) {
          const tree = trees[index];
          tree.g.updateMatrixWorld(true);
          const relative = new T.Matrix4().multiplyMatrices(inverseIsland, tree.g.matrixWorld);
          const position = new T.Vector3(), quaternion = new T.Quaternion(), modelScale = new T.Vector3();
          relative.decompose(position, quaternion, modelScale);
          // Retain per-tree width/height variation from the procedural placement transform.
          // GLB metadata supplies each species' native proportions; this scale controls its target size.
          const sx = Math.max(.42, Math.min(2.2, Math.abs(modelScale.x) || 1));
          const sy = Math.max(.42, Math.min(2.8, Math.abs(modelScale.y) || 1));
          const sz = Math.max(.42, Math.min(2.2, Math.abs(modelScale.z) || 1));
          const matrix = new T.Matrix4().compose(position, quaternion, new T.Vector3(sx, sy, sz));
          const record = { tree, bucket, index, matrix, lod: 0, appliedLod: -2, _world: new T.Vector3() };
          tree.assetVisual = record;
          records.push(record);
          applyRecord(record, 0, initialDirtyMeshes);
        }
      }
      // Mark each affected GPU instance buffer once after the initial per-tree matrices are complete.
      for (const mesh of initialDirtyMeshes) mesh.instanceMatrix.needsUpdate = true;
      // Only hide the former procedural tree batches after GLB instances are ready.
      island.g.traverse(object => {
        if (object !== forest && object.userData && object.userData.raftTreeForest && object.isInstancedMesh) object.visible = false;
      });
      for (const list of forest.children) if (list.isInstancedMesh && !list.userData.raftConservativeInstanceBounds) list.computeBoundingSphere?.();
      islands.set(island.index, { island, forest, records });
      return { island: island.index, trees: records.length, assets: loaded.map(asset => asset.name), lods: 3 };
    }

    function sync(record, alive) {
      if (!record) return false;
      if (alive === false) return applyRecord(record, -1);
      return applyRecord(record, record.lod >= 0 ? record.lod : 0);
    }

    function update(camera, maxDistance, now, options = {}) {
      if (!camera || !Number.isFinite(maxDistance)) return 0;
      const timestamp = Number.isFinite(now) ? now : (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const intervalMs = Number.isFinite(options.intervalMs) ? Math.max(160, Math.min(1600, options.intervalMs)) : 240;
      if (timestamp - lastUpdate < intervalMs) return 0;
      lastUpdate = timestamp;
      const max = Math.max(160, Math.min(5000, maxDistance));
      const lod0Range = Math.min(88, Math.max(58, max * 0.025));
      const lod1Range = Math.min(520, Math.max(260, max * 0.108));
      const lod0Sq = lod0Range * lod0Range, lod1Sq = lod1Range * lod1Range, lod2Sq = (max + 48) * (max + 48);
      camera.getWorldPosition(worldPos);
      let changed = 0;
      const dirtyMeshes = new Set();
      for (const state of islands.values()) {
        // A parent island hidden by world distance/frustum needs no per-tree LOD work.
        if (!state.island || !state.island.g || !state.island.g.visible) continue;
        for (const record of state.records) {
          const position = record.tree.g.getWorldPosition(record._world);
          const dx = position.x - worldPos.x, dy = position.y - worldPos.y, dz = position.z - worldPos.z;
          const distanceSq = dx * dx + dy * dy + dz * dz;
          let lod = distanceSq <= lod0Sq ? 0 : distanceSq <= lod1Sq ? 1 : distanceSq <= lod2Sq ? 2 : -1;
          if (!record.tree.g.visible || record.tree.lod.culled) lod = -1;
          if (applyRecord(record, lod, dirtyMeshes)) changed++;
        }
      }
      // Three.js increments the GPU buffer version when needsUpdate is set. Do that once per
      // changed instance batch, not once per tree record; setMatrixAt already wrote the data.
      for (const mesh of dirtyMeshes) mesh.instanceMatrix.needsUpdate = true;
      return changed;
    }

    function detachIsland(id) {
      const state = islands.get(id);
      if (!state) return false;
      for (const record of state.records) record.tree.assetVisual = null;
      const disposedMaterials = new Set();
      for (const mesh of state.forest.children || []) {
        // Each instanced batch owns its cloned geometry; cached GLB source geometry stays shared.
        if (mesh.userData?.raftConservativeInstanceBounds && mesh.geometry && typeof mesh.geometry.dispose === 'function') mesh.geometry.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
          if (!material || disposedMaterials.has(material) || !material.userData?.raftTreeForestOwned) continue;
          disposedMaterials.add(material);
          if (treeRenderer?.disposeWindMaterial && material.userData.raftTreeWind) treeRenderer.disposeWindMaterial(material);
          else if (typeof material.dispose === 'function') material.dispose();
        }
      }
      state.island.g.remove(state.forest);
      islands.delete(id);
      return true;
    }

    function state() {
      let treeCount = 0, batchCount = 0;
      for (const value of islands.values()) { treeCount += value.records.length; batchCount += value.forest.children.length; }
      return { assetsLoaded: assets.size, islandsAttached: islands.size, trees: treeCount, batches: batchCount, catalogEntries: 25 };
    }

    return Object.freeze({ catalog, loadAsset, attachIsland, sync, update, detachIsland, state });
  }

  root.RAFT_TREE_ASSET_FOREST = Object.freeze({ create, decodeGLB, readAccessor });
  if (typeof module === 'object' && module.exports) module.exports = root.RAFT_TREE_ASSET_FOREST;
})(typeof window !== 'undefined' ? window : globalThis);
