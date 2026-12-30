/* F11.42.1: compact GLB 2.0 loader for the five static Mint island assets.
 * Handles the embedded textures and simple mesh accessors used by these CC0 files;
 * deliberately skips their water mesh because Raft supplies its own ocean renderer.
 */
(function (root) {
  'use strict';
  const documentCache = new Map();
  const textureCache = new Map();
  const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const COMPONENT_TYPES = {
    5121: { bytes: 1, read: (view, offset) => view.getUint8(offset) },
    5123: { bytes: 2, read: (view, offset) => view.getUint16(offset, true) },
    5125: { bytes: 4, read: (view, offset) => view.getUint32(offset, true) },
    5126: { bytes: 4, read: (view, offset) => view.getFloat32(offset, true) }
  };
  const SHAPES = Object.freeze({
    'radio-rocky': { tint: 0xe4ded0, roughness: 0.98, lakeCutRadius: 0.071 },
    'vasagatan-wreck': { tint: 0xf0e6d0, roughness: 0.96 },
    'balboa-lush': { tint: 0xf0f4df, roughness: 0.9 },
    'caravan-mangrove': { tint: 0xe4dec3, roughness: 0.96 },
    'tangaroa-urban': { tint: 0xd5d9d7, roughness: 0.94 }
  });
  function deform(kind, x, y, z) {
    const sea = 0.095, h = Math.max(0, y - sea), angle = Math.atan2(z, x);
    let factor = 1;
    if (kind === 'radio-rocky') {
      factor = 1 + 0.062 * Math.sin(5 * angle + 0.24) + 0.024 * Math.sin(9 * angle - 0.7);
      return [x * factor, sea + h * (1.16 + 0.08 * Math.cos(4 * angle)), z * factor];
    }
    if (kind === 'vasagatan-wreck') {
      factor = 1 + 0.025 * Math.sin(4 * angle + 0.8) + 0.012 * Math.sin(7 * angle);
      return [x * 1.075 * factor, sea + h * 0.83, z * 0.94 * factor];
    }
    if (kind === 'balboa-lush') {
      factor = 1 + 0.018 * Math.sin(6 * angle + 0.3) + 0.009 * Math.sin(11 * angle);
      return [x * factor, sea + h * 1.06, z * factor];
    }
    if (kind === 'caravan-mangrove') {
      factor = 1 + 0.035 * Math.sin(5 * angle - 0.4) + 0.012 * Math.sin(8 * angle + 0.7);
      return [x * 1.055 * factor, sea + h * 0.72, z * 0.955 * factor];
    }
    if (kind === 'tangaroa-urban') {
      factor = 1 + 0.022 * Math.sin(4 * angle - 0.5) + 0.015 * Math.sin(8 * angle + 0.3);
      return [x * 0.99 * factor, sea + h * 0.76, z * 1.035 * factor];
    }
    return [x, y, z];
  }
  async function fetchDocument(url) {
    if (!documentCache.has(url)) {
      const promise = fetch(url, { credentials: 'same-origin', cache: 'force-cache' }).then(async response => {
        if (!response.ok) throw new Error('GLB ' + response.status + ' saat memuat ' + url);
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength < 20) throw new Error('File GLB terlalu kecil: ' + url);
        const view = new DataView(buffer);
        if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== buffer.byteLength) {
          throw new Error('Header GLB 2.0 tidak valid: ' + url);
        }
        let offset = 12, json = null, binary = null;
        while (offset + 8 <= buffer.byteLength) {
          const length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true);
          offset += 8;
          if (offset + length > buffer.byteLength) throw new Error('Chunk GLB terpotong: ' + url);
          if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, offset, length)).replace(/[\u0000\s]+$/g, ''));
          else if (type === 0x004e4942) binary = new Uint8Array(buffer, offset, length);
          offset += length;
        }
        if (!json || !binary || json.asset?.version !== '2.0') throw new Error('Konten GLB 2.0 tidak lengkap: ' + url);
        if (json.extensionsRequired?.length) throw new Error('Ekstensi GLB wajib belum didukung: ' + json.extensionsRequired.join(', '));
        return { json, binary };
      });
      documentCache.set(url, promise);
    }
    return documentCache.get(url);
  }
  function readAccessor(doc, binary, index) {
    const accessor = doc.accessors[index], bufferView = accessor && doc.bufferViews[accessor.bufferView];
    if (!accessor || !bufferView || accessor.sparse) throw new Error('Accessor GLB tidak didukung: ' + index);
    const component = COMPONENT_TYPES[accessor.componentType], count = COMPONENTS[accessor.type];
    if (!component || !count) throw new Error('Format accessor GLB tidak didukung: ' + accessor.type + '/' + accessor.componentType);
    const stride = bufferView.byteStride || component.bytes * count;
    const start = (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
    const view = new DataView(binary.buffer, binary.byteOffset, binary.byteLength);
    const values = new Array(accessor.count * count);
    for (let row = 0; row < accessor.count; row++) {
      for (let col = 0; col < count; col++) values[row * count + col] = component.read(view, start + row * stride + col * component.bytes);
    }
    return { values, count: accessor.count, components: count, componentType: accessor.componentType };
  }
  function textureFor(doc, binary, textureIndex, T, namespace) {
    const textureDef = doc.textures?.[textureIndex];
    if (!textureDef) return Promise.resolve(null);
    const imageDef = doc.images?.[textureDef.source];
    if (!imageDef || imageDef.bufferView === undefined) return Promise.resolve(null);
    const key = [namespace || doc.asset?.generator || 'mint', textureIndex, imageDef.bufferView, imageDef.mimeType].join(':');
    if (textureCache.has(key)) return textureCache.get(key);
    const viewDef = doc.bufferViews[imageDef.bufferView];
    const bytes = binary.slice((viewDef.byteOffset || 0), (viewDef.byteOffset || 0) + viewDef.byteLength);
    const objectUrl = URL.createObjectURL(new Blob([bytes], { type: imageDef.mimeType || 'image/png' }));
    const promise = new Promise((resolve, reject) => {
      new T.TextureLoader().load(objectUrl, texture => {
        URL.revokeObjectURL(objectUrl);
        texture.flipY = false;
        texture.encoding = T.sRGBEncoding;
        texture.generateMipmaps = true;
        texture.minFilter = T.LinearMipmapLinearFilter;
        texture.magFilter = T.LinearFilter;
        const sampler = doc.samplers?.[textureDef.sampler] || {};
        texture.wrapS = sampler.wrapS === 10497 ? T.RepeatWrapping : T.ClampToEdgeWrapping;
        texture.wrapT = sampler.wrapT === 10497 ? T.RepeatWrapping : T.ClampToEdgeWrapping;
        texture.anisotropy = 2;
        texture.needsUpdate = true;
        resolve(texture);
      }, undefined, error => {
        URL.revokeObjectURL(objectUrl);
        reject(error || new Error('Tekstur GLB gagal dimuat.'));
      });
    });
    textureCache.set(key, promise);
    return promise;
  }
  async function materialFor(doc, binary, materialIndex, T, shape, namespace) {
    const definition = doc.materials?.[materialIndex] || {}, pbr = definition.pbrMetallicRoughness || {};
    const base = Array.isArray(pbr.baseColorFactor) ? pbr.baseColorFactor : [1, 1, 1, 1];
    const tint = new T.Color(shape.tint);
    const color = new T.Color(base[0], base[1], base[2]).multiply(tint);
    const map = pbr.baseColorTexture ? await textureFor(doc, binary, pbr.baseColorTexture.index, T, namespace) : null;
    const alphaMode = definition.alphaMode || 'OPAQUE';
    const material = new T.MeshStandardMaterial({
      color, map, roughness: Number.isFinite(pbr.roughnessFactor) ? pbr.roughnessFactor : shape.roughness,
      metalness: Number.isFinite(pbr.metallicFactor) ? pbr.metallicFactor : 0,
      transparent: alphaMode === 'BLEND' || base[3] < 1,
      opacity: base[3] ?? 1,
      alphaTest: alphaMode === 'MASK' ? (definition.alphaCutoff ?? 0.5) : 0,
      side: definition.doubleSided ? T.DoubleSide : T.FrontSide
    });
    material.name = definition.name || 'Mint CC0 island material';
    material.needsUpdate = true;
    return material;
  }

  function carveCentralLake(geometry, radius, T, options = {}) {
    const position = geometry.attributes && geometry.attributes.position;
    const values = position && position.array;
    if (!values || !Number.isFinite(radius) || radius <= 0) return { deformedVertices: 0, innerRadius: 0, outerRadius: 0 };
    const scale = Number.isFinite(options.modelScale) && options.modelScale > 0 ? options.modelScale : 1;
    const seaLevel = Number.isFinite(options.seaLevel) ? options.seaLevel : 0.095;
    const surfaceY = Number.isFinite(options.surfaceY) ? options.surfaceY : 0;
    const floorDepth = Number.isFinite(options.floorDepth) ? options.floorDepth : 0.6;
    // The source mesh has a coarse radial fan at its centre. Lowering its vertices
    // makes a continuous basin without leaving long triangles crossing the lake.
    const innerRadius = radius * 1.05;
    const outerRadius = radius * 2.2;
    const floorY = seaLevel + (surfaceY - floorDepth) / scale;
    let deformedVertices = 0;
    for (let i = 0; i < position.count; i++) {
      const offset = i * 3, x = values[offset], z = values[offset + 2], radial = Math.hypot(x, z);
      if (radial >= outerRadius) continue;
      const originalY = values[offset + 1];
      let blend = 0;
      if (radial > innerRadius) {
        const t = Math.max(0, Math.min(1, (radial - innerRadius) / (outerRadius - innerRadius)));
        blend = t * t * (3 - 2 * t);
      }
      const targetY = floorY + (originalY - floorY) * blend;
      if (Math.abs(targetY - originalY) > 1e-7) {
        values[offset + 1] = targetY;
        deformedVertices++;
      }
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return { deformedVertices, innerRadius, outerRadius, floorY };
  }


  // glTF node matrices are column-major and compose parent * local (T * R * S).
  // Keep these helpers independent of THREE so the offline loader tests can exercise
  // exact transform math without constructing a WebGL renderer.
  function multiplyMatrices(a, b) {
    const out = new Array(16).fill(0);
    for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 4; k++) out[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
    }
    return out;
  }
  function nodeLocalMatrix(node) {
    if (Array.isArray(node && node.matrix) && node.matrix.length === 16) return node.matrix.slice();
    const t = Array.isArray(node && node.translation) ? node.translation : [0, 0, 0];
    const q = Array.isArray(node && node.rotation) ? node.rotation : [0, 0, 0, 1];
    const s = Array.isArray(node && node.scale) ? node.scale : [1, 1, 1];
    const x = q[0], y = q[1], z = q[2], w = q[3];
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    return [
      (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
      (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
      (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
      t[0], t[1], t[2], 1
    ];
  }
  function transformPoint(point, matrix) {
    const x = point[0], y = point[1], z = point[2];
    const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
    const invW = Math.abs(w) > 1e-12 ? 1 / w : 1;
    return [
      (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) * invW,
      (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) * invW,
      (matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]) * invW
    ];
  }


  async function load(url, shapeId, T, options = {}) {
    if (!T || !T.BufferGeometry || !T.MeshStandardMaterial) throw new Error('Three.js belum tersedia untuk GLB island loader.');
    const shape = SHAPES[shapeId];
    if (!shape) throw new Error('Varian pulau tidak dikenal: ' + shapeId);
    const { json, binary } = await fetchDocument(url);
    const group = new T.Group();
    group.name = 'RAFT_MINT_CC0_' + shapeId;
    const sceneDef = json.scenes?.[json.scene || 0] || json.scenes?.[0];
    const allNodes = json.nodes || [];
    const parentedNodes = new Set();
    for (const node of allNodes) for (const child of (node.children || [])) parentedNodes.add(child);
    const roots = sceneDef?.nodes || allNodes.map((_, index) => index).filter(index => !parentedNodes.has(index));
    const visitedPath = new Set();
    const baseY = Number.isFinite(options.baseY) ? options.baseY :
      (Number.isFinite(options.lake?.baseY) ? options.lake.baseY :
        (Number.isFinite(options.seaLevel) ? options.seaLevel : 0.095));
    const modelScale = Number.isFinite(options.modelScale) && options.modelScale > 0 ? options.modelScale : 1;

    async function addNode(nodeIndex, parentWorldMatrix) {
      if (!Number.isInteger(nodeIndex) || nodeIndex < 0 || nodeIndex >= (json.nodes || []).length) return;
      if (visitedPath.has(nodeIndex)) throw new Error('Hierarki node GLB mengandung siklus pada node ' + nodeIndex);
      const node = json.nodes[nodeIndex];
      if (!node) return;
      const worldMatrix = multiplyMatrices(parentWorldMatrix, nodeLocalMatrix(node));
      visitedPath.add(nodeIndex);

      if (Number.isInteger(node.mesh)) {
        const meshDef = json.meshes?.[node.mesh];
        if (meshDef) {
          // Raft owns ocean reflections; runtime trees replace the merged static plants mesh.
          const meshName = String(meshDef.name || node.name || '').toLowerCase();
          if (meshName !== 'water' && meshName !== 'plants') {
            for (const primitive of (meshDef.primitives || [])) {
              if (primitive.mode !== undefined && primitive.mode !== 4) continue;
              const attributes = primitive.attributes || {};
              if (attributes.POSITION === undefined) continue;
              const source = readAccessor(json, binary, attributes.POSITION);
              const positions = new Float32Array(source.values.length);
              let maxRadius = 0;
              for (let i = 0; i < source.values.length; i += 3) {
                // Match renderer order exactly: source-local biome deformation, then glTF node hierarchy.
                const deformed = deform(shapeId, source.values[i], source.values[i + 1], source.values[i + 2]);
                const transformed = transformPoint(deformed, worldMatrix);
                positions[i] = transformed[0]; positions[i + 1] = transformed[1]; positions[i + 2] = transformed[2];
                maxRadius = Math.max(maxRadius, Math.hypot(transformed[0], transformed[2]));
              }
              const geometry = new T.BufferGeometry();
              geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
              if (attributes.TEXCOORD_0 !== undefined) {
                const uv = readAccessor(json, binary, attributes.TEXCOORD_0);
                geometry.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv.values), 2));
              }
              if (primitive.indices !== undefined) {
                const indices = readAccessor(json, binary, primitive.indices);
                const IndexArray = indices.componentType === 5125 ? Uint32Array : indices.componentType === 5121 ? Uint8Array : Uint16Array;
                geometry.setIndex(new T.BufferAttribute(new IndexArray(indices.values), 1));
              }
              if (shapeId === 'radio-rocky' && meshName === 'terrain' && shape.lakeCutRadius) {
                const lakeOptions = Object.assign({}, options.lake || options, {
                  modelScale,
                  seaLevel: baseY
                });
                const cut = carveCentralLake(geometry, shape.lakeCutRadius, T, lakeOptions);
                geometry.userData = geometry.userData || {};
                geometry.userData.raftLakeCut = cut;
              }
              geometry.computeVertexNormals();
              geometry.computeBoundingBox();
              geometry.computeBoundingSphere();
              const material = await materialFor(json, binary, primitive.material, T, shape, url);
              const mesh = new T.Mesh(geometry, material);
              mesh.name = meshDef.name || node.name || 'Island surface';
              mesh.castShadow = false;
              mesh.receiveShadow = true;
              mesh.frustumCulled = true;
              mesh.userData.raftMintSource = 'CC0 1.0';
              mesh.userData.raftModelMaxRadius = maxRadius;
              mesh.userData.raftGLBNodeIndex = nodeIndex;
              mesh.userData.raftGLBWorldMatrix = worldMatrix.slice();
              group.add(mesh);
            }
          }
        }
      }
      for (const childIndex of (node.children || [])) await addNode(childIndex, worldMatrix);
      visitedPath.delete(nodeIndex);
    }

    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (const nodeIndex of roots) await addNode(nodeIndex, identity);
    group.traverse(object => {
      if (object.isMesh) {
        object.castShadow = false;
        object.receiveShadow = true;
      }
    });
    if (!group.children.length) throw new Error('GLB tidak memiliki mesh yang dapat dimuat: ' + url);
    group.userData.raftGLBTransformBaked = true;
    group.userData.raftGLBTransformOrder = 'parent*local; source-deform-then-node-world';
    return group;
  }

  root.RAFT_GLTF_ISLAND_LOADER = Object.freeze({ load, deform, carveCentralLake, multiplyMatrices, nodeLocalMatrix, transformPoint, supportedShapeIds: Object.freeze(Object.keys(SHAPES)) });
})(typeof window !== 'undefined' ? window : globalThis);
