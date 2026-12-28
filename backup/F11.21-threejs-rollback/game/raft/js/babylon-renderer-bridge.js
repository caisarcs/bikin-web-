/* Babylon.js production renderer bridge.
 * The legacy Three.js scene remains CPU-side authoring data while Babylon.js owns
 * the canvas, GPU engine, scene graph, shaders, materials, lights and frame draw.
 * This lets gameplay/save/multiplayer code remain stable during the visual migration.
 */
(function (root) {
  'use strict';

  const VERSION = '1.0.0';
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

  function createRenderer(options) {
    options = options || {};
    const B = options.BABYLON || root.BABYLON;
    const T = options.THREE || root.THREE;
    if (!B || !B.Engine || !B.Scene || !B.Mesh || !B.VertexData) throw new Error('Babylon.js runtime tidak tersedia atau API intinya tidak lengkap.');
    if (!options.canvas) throw new Error('Canvas renderer Raft tidak ditemukan.');

    const canvas = options.canvas;
    const coarse = !!options.coarse;
    const engine = new B.Engine(canvas, !coarse, {
      preserveDrawingBuffer: false,
      stencil: true,
      powerPreference: 'high-performance',
      doNotHandleContextLost: false
    }, false);
    const pixelRatio = clamp(options.pixelRatio || 1, 0.5, coarse ? 1.75 : 2.25);
    if (engine.setHardwareScalingLevel) engine.setHardwareScalingLevel(1 / pixelRatio);

    const scene = new B.Scene(engine);
    scene.useRightHandedSystem = true;
    scene.autoClear = true;
    scene.skipPointerMovePicking = true;
    if (scene.imageProcessingConfiguration) {
      scene.imageProcessingConfiguration.toneMappingEnabled = true;
      if (B.ImageProcessingConfiguration && B.ImageProcessingConfiguration.TONEMAPPING_ACES) {
        scene.imageProcessingConfiguration.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
      }
      scene.imageProcessingConfiguration.exposure = 1;
    }

    const CameraType = B.UniversalCamera || B.FreeCamera;
    const camera = new CameraType('raftProductionCamera', new B.Vector3(0, 2, 4), scene);
    camera.minZ = 0.1;
    camera.maxZ = 700;
    camera.fov = (72 * Math.PI) / 180;
    camera.inputs && camera.inputs.clear && camera.inputs.clear();
    camera.detachControl && camera.detachControl();
    scene.activeCamera = camera;

    const nodeBySource = new WeakMap();
    const materialBySource = new WeakMap();
    const materialUseCount = new WeakMap();
    const texturesByMaterial = new WeakMap();
    const textureUseCount = new WeakMap();
    const usedMaterialBySource = new WeakMap();
    const textureBySource = new WeakMap();
    const textureVersionBySource = new WeakMap();
    const textureImageBySource = new WeakMap();
    const geometryState = new WeakMap();
    const sourceNodes = new Map();
    const sourceLights = new Map();
    const shadowCasterFor = new WeakMap();
    const lineSources = new WeakMap();
    const pointSources = new WeakMap();
    const instanceSources = new WeakMap();
    let shadowGenerator = null;
    let directionalLight = null;
    let textureId = 0;
    let reflectionProbe = null;
    let reflectionConfig = null;
    let clearColor = new B.Color4(0.545, 0.733, 0.827, 1);
    let disposed = false;
    let renderFrame = 0;
    let exposure = 1;
    let requestedSize = { width: 0, height: 0 };

    const shadowMap = { enabled: true, autoUpdate: false, needsUpdate: true, type: 'pcf-soft' };
    const nodeWorldPosition = T && T.Vector3 ? new T.Vector3() : null;
    const nodeWorldQuaternion = T && T.Quaternion ? new T.Quaternion() : null;
    const nodeWorldScale = T && T.Vector3 ? new T.Vector3() : null;
    const lightWorldPosition = T && T.Vector3 ? new T.Vector3() : null;
    const lightTargetPosition = T && T.Vector3 ? new T.Vector3() : null;
    const cameraWorldPosition = T && T.Vector3 ? new T.Vector3() : null;

    const makeColor3 = (source, fallback) => {
      if (!source) return fallback || new B.Color3(1, 1, 1);
      if (source.r !== undefined) return new B.Color3(source.r, source.g, source.b);
      if (typeof source === 'number' && B.Color3.FromHexString) return B.Color3.FromHexString('#' + (source >>> 0).toString(16).padStart(6, '0').slice(-6));
      return fallback || new B.Color3(1, 1, 1);
    };
    const copy3 = (target, x, y, z) => {
      if (!target) return;
      if (target.copyFromFloats) target.copyFromFloats(x, y, z);
      else if (target.set) target.set(x, y, z);
      else { target.x = x; target.y = y; target.z = z; }
    };
    const copyQuat = (target, x, y, z, w) => {
      if (!target) return;
      if (target.copyFromFloats) target.copyFromFloats(x, y, z, w);
      else Object.assign(target, { x, y, z, w });
    };

    function createTexture(source) {
      if (!source) return null;
      const image = source.image || (source.source && source.source.data) || null;
      const cached = textureBySource.get(source);
      const version = Number.isFinite(source.version) ? source.version : 0;
      const isCanvas = !!(image && typeof image.getContext === 'function');
      const uploadImage = (texture, imageElement, canvasSource) => {
        if (!texture || !imageElement) return;
        if (canvasSource) {
          if (texture.update) texture.update();
          return;
        }
        const ctx = texture.getContext && texture.getContext();
        const width = imageElement.naturalWidth || imageElement.videoWidth || imageElement.width;
        const height = imageElement.naturalHeight || imageElement.videoHeight || imageElement.height;
        if (!ctx || !ctx.drawImage || !width || !height) return;
        if (ctx.clearRect) ctx.clearRect(0, 0, width, height);
        ctx.drawImage(imageElement, 0, 0, width, height);
        if (texture.update) texture.update();
      };
      if (cached) {
        const previousImage = textureImageBySource.get(source);
        if (textureVersionBySource.get(source) !== version || previousImage !== image) {
          uploadImage(cached, image, !!(image && typeof image.getContext === 'function'));
          textureVersionBySource.set(source, version);
          textureImageBySource.set(source, image);
        }
        return cached;
      }
      if (!image || !image.width && !image.naturalWidth && !image.videoWidth || !image.height && !image.naturalHeight && !image.videoHeight || !B.DynamicTexture) return null;
      const width = image.naturalWidth || image.videoWidth || image.width;
      const height = image.naturalHeight || image.videoHeight || image.height;
      const sampling = B.Texture && B.Texture.TRILINEAR_SAMPLINGMODE;
      const texture = new B.DynamicTexture('raft-canvas-texture-' + (++textureId), isCanvas ? image : { width, height }, scene, false, sampling);
      if (!isCanvas) uploadImage(texture, image, false);
      else if (texture.update) texture.update();
      texture.wrapU = source.wrapS === (T && T.RepeatWrapping) ? B.Texture.WRAP_ADDRESSMODE : B.Texture.CLAMP_ADDRESSMODE;
      texture.wrapV = source.wrapT === (T && T.RepeatWrapping) ? B.Texture.WRAP_ADDRESSMODE : B.Texture.CLAMP_ADDRESSMODE;
      const repeat = source.repeat || { x: 1, y: 1 };
      const offset = source.offset || { x: 0, y: 0 };
      texture.uScale = Number.isFinite(repeat.x) ? repeat.x : 1;
      texture.vScale = Number.isFinite(repeat.y) ? repeat.y : 1;
      texture.uOffset = Number.isFinite(offset.x) ? offset.x : 0;
      texture.vOffset = Number.isFinite(offset.y) ? offset.y : 0;
      texture.hasAlpha = !!source.hasAlpha;
      texture.gammaSpace = !!(T && source.encoding === T.sRGBEncoding);
      texture.anisotropicFilteringLevel = clamp(source.anisotropy || 1, 1, coarse ? 4 : 8);
      textureBySource.set(source, texture);
      textureVersionBySource.set(source, version);
      textureImageBySource.set(source, image);
      return texture;
    }

    function shaderMaterial(source, name) {
      const uniforms = source.uniforms || {};
      const uniformNames = Object.keys(uniforms);
      let vertex = String(source.vertexShader || '').replace(/projectionMatrix\s*\*\s*modelViewMatrix\s*\*\s*vec4\s*\(\s*position\s*,\s*1\.0?\s*\)/g, 'worldViewProjection * vec4(position, 1.0)');
      let fragment = String(source.fragmentShader || '');
      vertex = vertex.replace(/projectionMatrix\s*\*\s*modelViewMatrix\s*\*\s*vec4\s*\(\s*position\s*,\s*1\.\s*\)/g, 'worldViewProjection * vec4(position, 1.0)');
      const route = { vertexSource: vertex, fragmentSource: fragment };
      const native = new B.ShaderMaterial(name, scene, route, {
        attributes: ['position', 'normal', 'uv', 'color'],
        uniforms: Array.from(new Set(['world', 'worldView', 'worldViewProjection', 'view', 'projection'].concat(uniformNames))),
        samplers: uniformNames.filter(k => uniforms[k] && uniforms[k].value && (uniforms[k].value.isTexture || uniforms[k].value.image))
      });
      native.__raftShaderSource = source;
      return native;
    }

    function createMaterial(source, name) {
      if (!source) return new B.StandardMaterial(name + '-default', scene);
      let native = materialBySource.get(source);
      if (native) return native;
      if (source.isShaderMaterial && B.ShaderMaterial) native = shaderMaterial(source, name);
      else if (source.isMeshBasicMaterial || source.isSpriteMaterial || source.isLineBasicMaterial || source.isPointsMaterial) native = new B.StandardMaterial(name, scene);
      else {
        native = new B.PBRMaterial(name, scene);
        // The legacy Raft scene uses Three.js non-physical point-light attenuation.
        if ('usePhysicalLightFalloff' in native) native.usePhysicalLightFalloff = false;
      }
      materialBySource.set(source, native);
      return native;
    }

    function syncMaterial(source, name) {
      const native = createMaterial(source, name);
      if (!source || source.isShaderMaterial) {
        if (source && source.isShaderMaterial) {
          const uniforms = source.uniforms || {};
          Object.keys(uniforms).forEach(key => {
            const entry = uniforms[key];
            const value = entry && own(entry, 'value') ? entry.value : entry;
            if (typeof value === 'number') native.setFloat && native.setFloat(key, value);
            else if (value && value.isColor) native.setColor3 && native.setColor3(key, makeColor3(value));
            else if (value && value.x !== undefined && value.y !== undefined && value.z !== undefined) native.setVector3 && native.setVector3(key, new B.Vector3(value.x, value.y, value.z));
            else if (value && (value.isTexture || value.image)) { const texture = createTexture(value); if (texture && native.setTexture) native.setTexture(key, texture); }
          });
        }
        return native;
      }

      const color = makeColor3(source.color, new B.Color3(1, 1, 1));
      if (source.isMeshBasicMaterial || source.isSpriteMaterial || source.isLineBasicMaterial || source.isPointsMaterial) {
        native.disableLighting = true;
        native.diffuseColor = color;
        native.emissiveColor = color;
        native.diffuseTexture = source.map ? createTexture(source.map) : null;
        native.useAlphaFromDiffuseTexture = !!(source.map && (source.transparent || source.map.hasAlpha));
        native.emissiveTexture = source.emissiveMap ? createTexture(source.emissiveMap) : null;
        native.opacityTexture = source.alphaMap ? createTexture(source.alphaMap) : null;
      } else {
        native.albedoColor = color;
        native.roughness = clamp(source.roughness == null ? 0.8 : source.roughness, 0, 1);
        native.metallic = clamp(source.metalness || 0, 0, 1);
        native.useVertexColors = !!source.vertexColors;
        native.emissiveColor = makeColor3(source.emissive, new B.Color3(0, 0, 0));
        native.emissiveIntensity = Number.isFinite(source.emissiveIntensity) ? source.emissiveIntensity : 1;
        native.albedoTexture = source.map ? createTexture(source.map) : null;
        if (source.normalMap) {
          native.bumpTexture = createTexture(source.normalMap);
          if (source.normalScale) native.bumpLevel = Math.max(Math.abs(source.normalScale.x || 0), Math.abs(source.normalScale.y || 0));
        } else if (source.bumpMap) {
          native.bumpTexture = createTexture(source.bumpMap);
          native.bumpLevel = Number.isFinite(source.bumpScale) ? source.bumpScale : 1;
        } else native.bumpTexture = null;
        native.emissiveTexture = source.emissiveMap ? createTexture(source.emissiveMap) : null;
        native.opacityTexture = source.alphaMap ? createTexture(source.alphaMap) : null;
        native.ambientTexture = source.aoMap ? createTexture(source.aoMap) : null;
        native.ambientTextureStrength = Number.isFinite(source.aoMapIntensity) ? clamp(source.aoMapIntensity, 0, 1) : 1;
        // Babylon PBR packs roughness (green) and metalness (blue) into one texture.
        // For standalone Three.js maps, prefer roughness when supplied; otherwise use metalness.
        const mrMap = source.roughnessMap || source.metalnessMap || null;
        native.metallicTexture = mrMap ? createTexture(mrMap) : null;
        native.useRoughnessFromMetallicTextureAlpha = false;
        native.useRoughnessFromMetallicTextureGreen = !!source.roughnessMap;
        native.useMetallnessFromMetallicTextureBlue = false;
      }
      native.alpha = clamp(source.opacity == null ? 1 : source.opacity, 0, 1);
      native.backFaceCulling = !(T && source.side === T.DoubleSide);
      if (source.side === (T && T.BackSide)) native.sideOrientation = B.Mesh && B.Mesh.BACKSIDE ? B.Mesh.BACKSIDE : native.sideOrientation;
      else if (source.side !== (T && T.DoubleSide) && B.Mesh && B.Mesh.FRONTSIDE) native.sideOrientation = B.Mesh.FRONTSIDE;
      native.alphaMode = source.transparent && B.Material ? B.Material.MATERIAL_ALPHABLEND : native.alphaMode;
      if (T && source.blending === T.AdditiveBlending && B.Engine && B.Engine.ALPHA_ADD !== undefined) native.alphaMode = B.Engine.ALPHA_ADD;
      native.transparencyMode = (source.transparent || source.alphaMap || native.alpha < 1) && B.Material ? B.Material.MATERIAL_ALPHABLEND : native.transparencyMode;
      native.depthFunction = source.depthTest === false && B.Engine && B.Engine.ALWAYS !== undefined ? B.Engine.ALWAYS : 0;
      native.disableDepthWrite = source.depthWrite === false;
      native.disableColorWrite = source.colorWrite === false;
      native.wireframe = !!source.wireframe;
      native.useAlphaFromAlbedoTexture = !!(source.map && (source.transparent || source.map.hasAlpha));
      if (source.map && native.albedoTexture) native.albedoTexture.hasAlpha = !!source.map.hasAlpha;
      if (reflectionConfig && reflectionConfig.enabled && source === reflectionConfig.sourceWater.material && reflectionProbe) {
        native.reflectionTexture = reflectionProbe.cubeTexture;
        native.reflectionTexture.level = reflectionConfig.strength;
      } else if (source.envMap && native.reflectionTexture !== reflectionProbe?.cubeTexture) {
        // Legacy CubeTexture instances are deliberately not attached to Babylon.
        native.reflectionTexture = reflectionProbe ? reflectionProbe.cubeTexture : null;
      }
      return native;
    }

    function materialTextureSources(source) {
      const found = new Set();
      if (!source) return found;
      ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap'].forEach(key => {
        if (source[key]) found.add(source[key]);
      });
      const uniforms = source.uniforms || {};
      Object.keys(uniforms).forEach(key => {
        const entry = uniforms[key];
        const value = entry && own(entry, 'value') ? entry.value : entry;
        if (value && (value.isTexture || value.image)) found.add(value);
      });
      return found;
    }

    function releaseTexture(source) {
      if (!source) return;
      const count = (textureUseCount.get(source) || 0) - 1;
      if (count > 0) { textureUseCount.set(source, count); return; }
      textureUseCount.delete(source);
      const native = textureBySource.get(source);
      if (native) {
        textureBySource.delete(source);
        if (native.dispose) native.dispose();
      }
    }

    function syncMaterialTextureRefs(source) {
      const previous = texturesByMaterial.get(source) || new Set();
      const next = materialTextureSources(source);
      previous.forEach(texture => {
        if (!next.has(texture)) releaseTexture(texture);
      });
      next.forEach(texture => {
        if (!previous.has(texture)) {
          textureUseCount.set(texture, (textureUseCount.get(texture) || 0) + 1);
          createTexture(texture);
        }
      });
      texturesByMaterial.set(source, next);
    }

    function releaseMaterial(source) {
      if (!source) return;
      const count = (materialUseCount.get(source) || 0) - 1;
      if (count > 0) { materialUseCount.set(source, count); return; }
      materialUseCount.delete(source);
      const native = materialBySource.get(source);
      materialBySource.delete(source);
      const textures = texturesByMaterial.get(source);
      if (textures) {
        textures.forEach(texture => releaseTexture(texture));
        texturesByMaterial.delete(source);
      }
      if (native && native.dispose) native.dispose(false, false);
    }

    function bindMaterial(sourceNode, sourceMaterial, name) {
      const previous = usedMaterialBySource.get(sourceNode) || null;
      if (previous !== sourceMaterial) {
        if (previous) releaseMaterial(previous);
        if (sourceMaterial) {
          usedMaterialBySource.set(sourceNode, sourceMaterial);
          const count = materialUseCount.get(sourceMaterial) || 0;
          materialUseCount.set(sourceMaterial, count + 1);
          if (count === 0) syncMaterialTextureRefs(sourceMaterial);
        } else {
          usedMaterialBySource.delete(sourceNode);
        }
      } else if (sourceMaterial) {
        syncMaterialTextureRefs(sourceMaterial);
      }
      return sourceMaterial ? syncMaterial(sourceMaterial, name) : null;
    }

    function attribute(geometry, key) {
      return geometry && geometry.attributes && geometry.attributes[key] || (geometry && geometry.getAttribute && geometry.getAttribute(key)) || null;
    }
    function attrArray(attr) { return attr && attr.array ? attr.array : null; }
    function vertexKind(key) {
      if (key === 'position') return B.VertexBuffer.PositionKind || 'position';
      if (key === 'normal') return B.VertexBuffer.NormalKind || 'normal';
      if (key === 'uv') return B.VertexBuffer.UVKind || 'uv';
      if (key === 'color') return B.VertexBuffer.ColorKind || 'color';
      return key;
    }
    function copyFloatArray(source) { return source ? new Float32Array(source) : null; }

    function syncGeometry(source, native) {
      const geometry = source.geometry;
      if (!geometry) return false;
      const pos = attribute(geometry, 'position');
      const posArray = attrArray(pos);
      if (!posArray || posArray.length < 9) return false;
      const normal = attribute(geometry, 'normal');
      const uv = attribute(geometry, 'uv');
      const color = attribute(geometry, 'color');
      const index = geometry.index && geometry.index.array ? geometry.index.array : null;
      let geometryMeshes = geometryState.get(geometry);
      if (!geometryMeshes) { geometryMeshes = new WeakMap(); geometryState.set(geometry, geometryMeshes); }
      let state = geometryMeshes.get(native);
      const attrs = { position: pos, normal, uv, color };
      const arrays = { position: posArray, normal: attrArray(normal), uv: attrArray(uv), color: attrArray(color) };
      if (!state) {
        const positions = copyFloatArray(posArray);
        let indices = index ? Array.from(index) : Array.from({ length: positions.length / 3 }, (_, i) => i);
        const normals = arrays.normal ? copyFloatArray(arrays.normal) : new Float32Array(positions.length);
        if (!arrays.normal && B.VertexData.ComputeNormals) B.VertexData.ComputeNormals(Array.from(positions), indices, normals);
        native.setVerticesData(vertexKind('position'), positions, true, 3);
        native.setVerticesData(vertexKind('normal'), normals, true, 3);
        if (arrays.uv) native.setVerticesData(vertexKind('uv'), copyFloatArray(arrays.uv), true, 2);
        if (arrays.color) native.setVerticesData(vertexKind('color'), copyFloatArray(arrays.color), true, color.itemSize || 3);
        native.setIndices(indices);
        state = { attrs: {}, index: geometry.index, indexVersion: geometry.index && geometry.index.version, positionLength: positions.length };
        Object.keys(attrs).forEach(key => { state.attrs[key] = attrs[key] ? attrs[key].version || 0 : -1; });
        geometryMeshes.set(native, state);
        return true;
      }
      let changedPosition = false;
      Object.keys(attrs).forEach(key => {
        const a = attrs[key], values = arrays[key];
        if (!a || !values) return;
        const version = a.version || 0;
        if (state.attrs[key] !== version || (key === 'position' && state.positionLength !== values.length)) {
          native.updateVerticesData(vertexKind(key), copyFloatArray(values));
          state.attrs[key] = version;
          if (key === 'position') { changedPosition = true; state.positionLength = values.length; }
        }
      });
      const currentIndexVersion = geometry.index && geometry.index.version;
      let changedIndex = false;
      if (geometry.index !== state.index || currentIndexVersion !== state.indexVersion) {
        native.setIndices(index ? Array.from(index) : Array.from({ length: posArray.length / 3 }, (_, i) => i));
        state.index = geometry.index;
        state.indexVersion = currentIndexVersion;
        changedIndex = true;
      }
      if ((changedPosition || changedIndex) && !arrays.normal && B.VertexData.ComputeNormals) {
        const indices = index ? Array.from(index) : Array.from({ length: posArray.length / 3 }, (_, i) => i);
        const normals = new Float32Array(posArray.length);
        B.VertexData.ComputeNormals(Array.from(posArray), indices, normals);
        native.updateVerticesData(vertexKind('normal'), normals);
      }
      if (changedPosition && native.refreshBoundingInfo) native.refreshBoundingInfo();
      return true;
    }

    function getWorldPosition(source, scratch) {
      if (!source) return { x: 0, y: 0, z: 0 };
      if (source.matrixWorld && source.matrixWorld.decompose && scratch && nodeWorldQuaternion && nodeWorldScale) {
        source.matrixWorld.decompose(scratch, nodeWorldQuaternion, nodeWorldScale);
        return scratch;
      }
      if (source.getWorldPosition && scratch) return source.getWorldPosition(scratch);
      return source.position || { x: 0, y: 0, z: 0 };
    }

    function sourceWorldTransform(source, target, cameraPosition) {
      let p = source.position || { x: 0, y: 0, z: 0 };
      let q = source.quaternion || null;
      let s = source.scale || { x: 1, y: 1, z: 1 };
      if (source.matrixWorld && source.matrixWorld.decompose && nodeWorldPosition && nodeWorldQuaternion && nodeWorldScale) {
        source.matrixWorld.decompose(nodeWorldPosition, nodeWorldQuaternion, nodeWorldScale);
        p = nodeWorldPosition; q = nodeWorldQuaternion; s = nodeWorldScale;
      }
      if (source.isShaderSky && cameraPosition) p = cameraPosition;
      copy3(target.position, p.x || 0, p.y || 0, p.z || 0);
      if (!target.rotationQuaternion) target.rotationQuaternion = new B.Quaternion(0, 0, 0, 1);
      if (q) copyQuat(target.rotationQuaternion, q.x || 0, q.y || 0, q.z || 0, q.w == null ? 1 : q.w);
      copy3(target.scaling, s.x == null ? 1 : s.x, s.y == null ? 1 : s.y, s.z == null ? 1 : s.z);
    }

    function sourceVisible(source, parentVisible) {
      return parentVisible && source.visible !== false && source.isVisible !== false;
    }

    function buildLines(source, mesh) {
      const pos = attribute(source.geometry, 'position');
      if (!pos || !pos.array || !B.MeshBuilder || !B.MeshBuilder.CreateLineSystem) return null;
      const values = pos.array, lines = [];
      for (let i = 0; i + 5 < values.length; i += 6) {
        lines.push([new B.Vector3(values[i], values[i + 1], values[i + 2]), new B.Vector3(values[i + 3], values[i + 4], values[i + 5])]);
      }
      const line = B.MeshBuilder.CreateLineSystem(source.name || 'raft-lines', { lines, updatable: true, instance: mesh || undefined }, scene);
      const color = source.material && source.material.color;
      if (color) line.color = makeColor3(color);
      line.alpha = source.material && source.material.opacity != null ? source.material.opacity : 1;
      return line;
    }

    function buildPoints(source) {
      if (!B.MeshBuilder || !B.MeshBuilder.CreateSphere) return null;
      const mesh = B.MeshBuilder.CreateSphere(source.name || 'raft-points', { diameter: 1, segments: 4 }, scene);
      mesh.__raftPointCloud = true;
      return mesh;
    }

    function updatePoints(source, mesh) {
      const pos = attribute(source.geometry, 'position');
      if (!pos || !pos.array || !mesh.thinInstanceSetBuffer) return;
      const values = pos.array, count = Math.floor(values.length / 3);
      const size = Math.max(0.01, Number(source.material && source.material.size) || 0.12);
      let state = pointSources.get(source);
      if (!state) { state = { buffer: null, capacity: 0, version: -1, count: -1 }; pointSources.set(source, state); }
      let reallocated = false;
      if (!state.buffer || count > state.capacity) {
        state.capacity = Math.max(1, 2 ** Math.ceil(Math.log2(Math.max(1, count))));
        state.buffer = new Float32Array(state.capacity * 16);
        state.version = -1;
        reallocated = true;
      }
      const version = pos.version || 0;
      if (reallocated || version !== state.version || count !== state.count) {
        const data = state.buffer;
        for (let i = 0; i < count; i++) {
          const k = i * 16, p = i * 3;
          data[k] = data[k + 5] = data[k + 10] = size;
          data[k + 15] = 1;
          data[k + 12] = values[p]; data[k + 13] = values[p + 1]; data[k + 14] = values[p + 2];
        }
        if (reallocated) mesh.thinInstanceSetBuffer('matrix', data, 16, false);
        else if (mesh.thinInstanceBufferUpdated) mesh.thinInstanceBufferUpdated('matrix');
        state.version = version;
        state.count = count;
      }
      mesh.thinInstanceCount = count;
      mesh.__raftPointCount = count;
    }

    function updateInstances(source, mesh) {
      const instanceMatrix = source.instanceMatrix;
      const values = instanceMatrix && instanceMatrix.array;
      if (!values || !values.length || !mesh.thinInstanceSetBuffer) return;
      let state = instanceSources.get(source);
      if (!state) { state = { buffer: null, length: 0, version: -1 }; instanceSources.set(source, state); }
      const version = instanceMatrix.version || 0;
      if (!state.buffer || state.length !== values.length) {
        state.buffer = new Float32Array(values.length);
        state.length = values.length;
        state.version = -1;
      }
      if (state.version !== version) {
        state.buffer.set(values);
        if (state.version < 0) mesh.thinInstanceSetBuffer('matrix', state.buffer, 16, false);
        else if (mesh.thinInstanceBufferUpdated) mesh.thinInstanceBufferUpdated('matrix');
        state.version = version;
        mesh.thinInstanceCount = Number.isFinite(source.count) ? source.count : Math.floor(values.length / 16);
      }
    }

    function createOrUpdateRenderable(source, cameraPosition) {
      let native = nodeBySource.get(source);
      if (!native) {
        if (source.isSprite && B.MeshBuilder && B.MeshBuilder.CreatePlane) {
          native = B.MeshBuilder.CreatePlane(source.name || 'raft-sprite', { size: 1 }, scene);
          native.billboardMode = B.Mesh && B.Mesh.BILLBOARDMODE_ALL;
          native.__raftSprite = true;
        } else if (source.isPoints) {
          native = buildPoints(source);
        } else if (source.isLineSegments) {
          native = buildLines(source, null);
          if (!native) return null;
          native.__raftLines = true;
        } else {
          native = new B.Mesh(source.name || 'raft-mesh', scene);
          if (!syncGeometry(source, native)) { native.dispose(); return null; }
        }
        nodeBySource.set(source, native);
        sourceNodes.set(source, native);
      }
      if (source.isLineSegments) {
        const pos = attribute(source.geometry, 'position');
        const version = pos && pos.version || 0;
        if (native.__raftLineVersion !== version && B.MeshBuilder && B.MeshBuilder.CreateLineSystem) {
          const replacement = buildLines(source, native);
          if (replacement) { nodeBySource.set(source, replacement); sourceNodes.set(source, replacement); native = replacement; }
          native.__raftLineVersion = version;
        }
      } else if (source.isPoints) updatePoints(source, native);
      else if (!source.isSprite) syncGeometry(source, native);

      if (!source.isLineSegments) {
        const mats = Array.isArray(source.material) ? source.material : [source.material];
        native.material = bindMaterial(source, mats[0], source.name || 'raft-material');
        if (source.isSprite && source.scale) copy3(native.scaling, source.scale.x || 1, source.scale.y || 1, source.scale.z || 1);
      }
      if (source.matrixWorld && source.matrixWorld.decompose || source.position) sourceWorldTransform(source, native, source.isShaderSky ? cameraPosition : null);
      native.isVisible = sourceVisible(source, true);
      native.visibility = source.visible === false ? 0 : 1;
      native.isPickable = !!(source.userData && (source.userData.raftTarget || source.userData.pickable));
      native.receiveShadows = !!source.receiveShadow;
      if (source.castShadow && shadowGenerator) registerShadowCaster(source, native);
      if (source.frustumCulled === false) native.alwaysSelectAsActiveMesh = true;
      if (Number.isFinite(source.renderOrder)) native.renderingGroupId = clamp(Math.floor(source.renderOrder / 100), 0, 3);
      if (source.isInstancedMesh) updateInstances(source, native);
      return native;
    }

    function registerShadowCaster(source, native) {
      if (!shadowGenerator || !source || !native || !source.castShadow) return false;
      const previous = shadowCasterFor.get(source);
      if (previous && previous.generator === shadowGenerator && previous.native === native) return false;
      shadowGenerator.addShadowCaster(native, true);
      shadowCasterFor.set(source, { generator: shadowGenerator, native });
      return true;
    }

    function syncLight(source, visible) {
      let native = sourceLights.get(source);
      const p = getWorldPosition(source, lightWorldPosition);
      if (!native) {
        if (source.isHemisphereLight && B.HemisphericLight) native = new B.HemisphericLight(source.name || 'raft-hemi', new B.Vector3(0, 1, 0), scene);
        else if (source.isDirectionalLight && B.DirectionalLight) native = new B.DirectionalLight(source.name || 'raft-sun', new B.Vector3(0, -1, 0), scene);
        else if (source.isPointLight && B.PointLight) native = new B.PointLight(source.name || 'raft-point', new B.Vector3(p.x || 0, p.y || 0, p.z || 0), scene);
        if (!native) return null;
        sourceLights.set(source, native);
      }
      native.intensity = Number.isFinite(source.intensity) ? source.intensity : 1;
      if (source.isPointLight && Number.isFinite(source.distance)) native.range = Math.max(0, source.distance);
      native.diffuse = makeColor3(source.color, new B.Color3(1, 1, 1));
      if (source.isHemisphereLight) native.groundColor = makeColor3(source.groundColor, new B.Color3(0.15, 0.2, 0.25));
      if (source.isDirectionalLight) {
        if (source.castShadow) directionalLight = native;
        const targetSource = source.target;
        const target = targetSource ? getWorldPosition(targetSource, lightTargetPosition) : { x: 0, y: 0, z: 0 };
        const dx = (target.x || 0) - (p.x || 0), dy = (target.y || 0) - (p.y || 0), dz = (target.z || 0) - (p.z || 0);
        const len = Math.hypot(dx, dy, dz) || 1;
        copy3(native.direction, dx / len, dy / len, dz / len);
        if (source.castShadow && shadowMap.enabled) ensureShadowGenerator(source, native);
      } else if (source.isPointLight) copy3(native.position, p.x || 0, p.y || 0, p.z || 0);
      native.setEnabled ? native.setEnabled(visible !== false && source.visible !== false) : (native.isEnabled = visible !== false && source.visible !== false);
      return native;
    }

    function ensureShadowGenerator(sourceLight, nativeLight) {
      const requested = sourceLight.shadow && sourceLight.shadow.mapSize && sourceLight.shadow.mapSize.x || (coarse ? 512 : 1024);
      const size = clamp(requested, 256, coarse ? 1024 : 2048);
      if (!shadowGenerator || shadowGenerator.__raftSize !== size) {
        if (shadowGenerator && shadowGenerator.dispose) shadowGenerator.dispose();
        shadowGenerator = new B.ShadowGenerator(size, nativeLight);
        shadowGenerator.__raftSize = size;
        if ('usePercentageCloserFiltering' in shadowGenerator) shadowGenerator.usePercentageCloserFiltering = shadowMap.type === 'pcf';
        if ('useBlurExponentialShadowMap' in shadowGenerator) shadowGenerator.useBlurExponentialShadowMap = shadowMap.type === 'pcf-soft';
        shadowGenerator.bias = sourceLight.shadow && Number.isFinite(sourceLight.shadow.bias) ? Math.abs(sourceLight.shadow.bias) : 0.0003;
        shadowGenerator.normalBias = sourceLight.shadow && Number.isFinite(sourceLight.shadow.normalBias) ? Math.abs(sourceLight.shadow.normalBias) : 0.02;
        if (shadowGenerator.getShadowMap) {
          const map = shadowGenerator.getShadowMap();
          if (map) map.refreshRate = coarse ? 6 : 4;
        }
        sourceNodes.forEach((native, source) => {
          if (source && source.castShadow) registerShadowCaster(source, native);
        });
      }
      scene.shadowsEnabled = shadowMap.enabled;
      return shadowGenerator;
    }

    function syncCamera(source) {
      if (!source) return;
      if (source.updateMatrixWorld) source.updateMatrixWorld(true);
      const p = source.getWorldPosition && cameraWorldPosition ? source.getWorldPosition(cameraWorldPosition) : source.position || { x: 0, y: 0, z: 0 };
      const d = source.getWorldDirection && T && T.Vector3 ? source.getWorldDirection(new T.Vector3()) : { x: 0, y: 0, z: -1 };
      copy3(camera.position, p.x || 0, p.y || 0, p.z || 0);
      const target = new B.Vector3((p.x || 0) + (d.x || 0), (p.y || 0) + (d.y || 0), (p.z || 0) + (d.z == null ? -1 : d.z));
      camera.setTarget(target);
      camera.fov = Number.isFinite(source.fov) ? source.fov * Math.PI / 180 : camera.fov;
      camera.minZ = Number.isFinite(source.near) ? source.near : 0.1;
      camera.maxZ = Number.isFinite(source.far) ? source.far : 700;
      camera.getProjectionMatrix && camera.getProjectionMatrix(true);
      return p;
    }

    function syncFog(sourceScene) {
      const fog = sourceScene && sourceScene.fog;
      if (!fog) { scene.fogMode = B.Scene.FOGMODE_NONE || 0; return; }
      scene.fogMode = B.Scene.FOGMODE_EXP2;
      scene.fogDensity = Number.isFinite(fog.density) ? fog.density : 0.01;
      scene.fogColor = makeColor3(fog.color, clearColor);
    }

    function syncReflection() {
      if (!reflectionConfig || !reflectionConfig.enabled || !reflectionProbe) return;
      const water = reflectionConfig.sourceWater;
      const waterNative = water && nodeBySource.get(water);
      if (!waterNative) return;
      const list = [];
      sourceNodes.forEach((native, source) => {
        if (source !== water && source.visible !== false && !source.isShaderSky && !source.isPoints && !source.isLineSegments && native && !(native.isDisposed && native.isDisposed())) list.push(native);
      });
      reflectionProbe.renderList = list;
      if (reflectionProbe.position && waterNative.position) copy3(reflectionProbe.position, waterNative.position.x || 0, (waterNative.position.y || 0) + 0.22, waterNative.position.z || 0);
      const mats = Array.isArray(water.material) ? water.material : [water.material];
      const nativeMat = mats[0] && materialBySource.get(mats[0]);
      if (nativeMat) {
        nativeMat.reflectionTexture = reflectionProbe.cubeTexture;
        if (nativeMat.reflectionTexture) nativeMat.reflectionTexture.level = reflectionConfig.strength;
      }
    }

    function syncScene(sourceScene) {
      if (!sourceScene) return;
      if (sourceScene.updateMatrixWorld) sourceScene.updateMatrixWorld(true);
      syncFog(sourceScene);
      const cameraPosition = camera.position;
      const seen = new Set();
      const seenLights = new Set();
      const visit = (source, parentVisible) => {
        if (!source || source === sourceScene || source.isCamera || source.isBone) {
          (source && source.children || []).forEach(child => visit(child, parentVisible));
          return;
        }
        const visible = sourceVisible(source, parentVisible);
        if (source.isLight || source.isHemisphereLight || source.isDirectionalLight || source.isPointLight) {
          syncLight(source, visible);
          seenLights.add(source);
        } else if (source.isSprite || (source.geometry && (source.isMesh || source.isLineSegments || source.isPoints || source.isInstancedMesh))) {
          if (source.material && source.material.isShaderMaterial && source.geometry && source.geometry.type === 'SphereGeometry') source.isShaderSky = true;
          const native = createOrUpdateRenderable(source, cameraPosition);
          if (native) {
            native.isVisible = visible;
            native.setEnabled && native.setEnabled(visible);
            seen.add(source);
          }
        }
        (source.children || []).forEach(child => visit(child, visible));
      };
      (sourceScene.children || []).forEach(child => visit(child, true));
      sourceNodes.forEach((native, source) => {
        if (!seen.has(source)) {
          if (native && native.dispose) native.dispose(false, false);
          const usedMaterial = usedMaterialBySource.get(source);
          if (usedMaterial) {
            releaseMaterial(usedMaterial);
            usedMaterialBySource.delete(source);
          }
          sourceNodes.delete(source);
          nodeBySource.delete(source);
        }
      });
      sourceLights.forEach((native, source) => {
        if (!seenLights.has(source)) {
          if (native && native.dispose) native.dispose();
          sourceLights.delete(source);
          if (directionalLight === native) {
            directionalLight = null;
            if (shadowGenerator && shadowGenerator.dispose) shadowGenerator.dispose();
            shadowGenerator = null;
            scene.shadowsEnabled = false;
          }
        }
      });
      const sky = sourceScene.children && sourceScene.children.find(o => o && o.isShaderSky);
      if (sky) {
        const skyMesh = nodeBySource.get(sky);
        if (skyMesh) copy3(skyMesh.position, camera.position.x, camera.position.y, camera.position.z);
      }
      if (reflectionProbe) syncReflection();
    }

    function setShadowOptions(config) {
      config = config || {};
      shadowMap.enabled = !!config.enabled;
      shadowMap.type = config.soft ? 'pcf-soft' : 'pcf';
      shadowMap.needsUpdate = true;
      if (shadowGenerator) {
        scene.shadowsEnabled = shadowMap.enabled;
        if (!shadowMap.enabled) { shadowGenerator.dispose(); shadowGenerator = null; }
      }
      if (config.size && directionalLight) ensureShadowGenerator({ shadow: { mapSize: { x: config.size }, bias: config.bias, normalBias: config.normalBias } }, directionalLight);
    }

    function setReflectionProbe(config) {
      if (config === false || !config || !config.enabled) {
        reflectionConfig = null;
        if (reflectionProbe) { reflectionProbe.dispose(); reflectionProbe = null; }
        sourceNodes.forEach((native, source) => {
          const mats = Array.isArray(source.material) ? source.material : [source.material];
          mats.forEach(mat => { const target = mat && materialBySource.get(mat); if (target && target.reflectionTexture) target.reflectionTexture = null; });
        });
        return false;
      }
      reflectionConfig = { enabled: true, sourceWater: config.water || null, strength: clamp(config.strength || 1, 0, 2), size: clamp(config.size || (coarse ? 128 : 256), 64, coarse ? 256 : 512) };
      if (!reflectionProbe || reflectionProbe.__raftSize !== reflectionConfig.size) {
        if (reflectionProbe) reflectionProbe.dispose();
        reflectionProbe = new B.ReflectionProbe('raft-water-reflections', reflectionConfig.size, scene);
        reflectionProbe.__raftSize = reflectionConfig.size;
        reflectionProbe.refreshRate = coarse ? 240 : 120;
      }
      syncReflection();
      return true;
    }

    const renderer = {
      version: VERSION,
      isBabylonRenderer: true,
      domElement: canvas,
      engine,
      scene,
      camera,
      shadowMap,
      toneMappingExposure: exposure,
      outputEncoding: null,
      toneMapping: null,
      render(sourceScene, sourceCamera) {
        if (disposed) return;
        const cameraPosition = syncCamera(sourceCamera);
        syncScene(sourceScene);
        if (scene.imageProcessingConfiguration) scene.imageProcessingConfiguration.exposure = exposure;
        if (scene.shadowsEnabled !== shadowMap.enabled) scene.shadowsEnabled = shadowMap.enabled;
        if (shadowGenerator && shadowMap.needsUpdate) shadowMap.needsUpdate = false;
        scene.render();
        renderFrame++;
        return cameraPosition;
      },
      setPixelRatio(value) {
        const pr = clamp(value || 1, 0.5, coarse ? 1.75 : 2.25);
        if (engine.setHardwareScalingLevel) engine.setHardwareScalingLevel(1 / pr);
        renderer.pixelRatio = pr;
      },
      setSize(width, height) {
        requestedSize = { width: Math.max(1, Number(width) || 1), height: Math.max(1, Number(height) || 1) };
        if (engine.resize) engine.resize();
      },
      setClearColor(color, alpha) {
        const col = typeof color === 'number' ? makeColor3(color) : makeColor3(color);
        clearColor = new B.Color4(col.r, col.g, col.b, alpha == null ? 1 : alpha);
        scene.clearColor = clearColor;
      },
      getContext() { return engine._gl || (engine.getRenderingCanvas && engine.getRenderingCanvas().getContext('webgl2')); },
      getRenderTarget() { return null; },
      setRenderTarget() { return null; },
      setShadowOptions,
      setReflectionProbe,
      meshFor(source) { return nodeBySource.get(source) || null; },
      sourceFor(native) { for (const [source, node] of sourceNodes) if (node === native) return source; return null; },
      getStats() { return { renderFrame, meshes: sourceNodes.size, lights: sourceLights.size, engine: 'Babylon.js', version: B.Engine.Version || '9.x' }; },
      getShadowStats() {
        let casters = 0;
        sourceNodes.forEach((native, source) => {
          const registration = shadowCasterFor.get(source);
          if (source.castShadow && registration && registration.generator === shadowGenerator && registration.native === native) casters++;
        });
        return { enabled: !!(shadowMap.enabled && shadowGenerator), casters, generator: !!shadowGenerator };
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        if (reflectionProbe) reflectionProbe.dispose();
        if (shadowGenerator) shadowGenerator.dispose();
        scene.dispose();
        engine.dispose();
      }
    };
    Object.defineProperty(renderer, 'toneMappingExposure', {
      enumerable: true,
      get() { return exposure; },
      set(value) { exposure = clamp(value, 0.1, 4); if (scene.imageProcessingConfiguration) scene.imageProcessingConfiguration.exposure = exposure; }
    });
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x8bbbd3, 1);
    if (engine.onContextLostObservable && engine.onContextLostObservable.add) {
      engine.onContextLostObservable.add(() => { renderer.contextLost = true; });
    }
    if (engine.onContextRestoredObservable && engine.onContextRestoredObservable.add) {
      engine.onContextRestoredObservable.add(() => { renderer.contextLost = false; shadowMap.needsUpdate = true; });
    }
    return renderer;
  }

  root.RAFT_BABYLON_RENDERER = { version: VERSION, createRenderer };
})(typeof window !== 'undefined' ? window : globalThis);
