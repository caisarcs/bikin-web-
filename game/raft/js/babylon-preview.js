(() => {
  'use strict';
  const canvas = document.getElementById('babylonCanvas');
  const status = document.getElementById('engineStatus');
  const metrics = document.getElementById('metrics');
  const previewHint = document.getElementById('previewHint');
  const viewModeBtn = document.getElementById('viewModeBtn');
  const fpsReticle = document.getElementById('fpsReticle');
  const errorPanel = document.getElementById('errorPanel');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const state = { paused: false, low: coarse, elapsed: 0, shark: null, fish: [], water: null, engine: null, scene: null, camera: null, fpsCamera: null, firstPerson: false };
  const setStatus = value => { status.textContent = value; };
  const showError = error => {
    const message = String(error && error.message || error || 'Unknown error').slice(0, 500);
    errorPanel.hidden = false;
    errorPanel.textContent = 'Babylon.js gagal diinisialisasi: ' + message + '. Periksa koneksi CDN atau dukungan WebGL perangkat.';
    setStatus('Engine tidak tersedia');
    console.error('[Raft Babylon preview]', error);
  };
  const boot = B => {
    if (!B) { showError('Library Babylon.js tidak termuat'); return; }
  let engine;
  try {
    engine = new B.Engine(canvas, !coarse, { preserveDrawingBuffer: false, stencil: true, powerPreference: 'high-performance', adaptToDeviceRatio: true });
  } catch (firstError) {
    try { engine = new B.Engine(canvas, false, { preserveDrawingBuffer: false, stencil: true }); }
    catch (secondError) { showError(secondError || firstError); return; }
  }
  state.engine = engine;
  engine.setHardwareScalingLevel(coarse ? 1.5 : 1);
  const scene = new B.Scene(engine);
  state.scene = scene;
  scene.clearColor = new B.Color4(0.48, 0.72, 0.84, 1);
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogDensity = coarse ? 0.0025 : 0.0018;
  scene.fogColor = new B.Color3(0.48, 0.72, 0.84);
  const camera = new B.ArcRotateCamera('raftPreviewCamera', -Math.PI / 2.2, 1.05, 18, new B.Vector3(0, 0.1, 0), scene);
  camera.lowerRadiusLimit = 7;
  camera.upperRadiusLimit = 34;
  camera.wheelDeltaPercentage = 0.01;
  camera.panningSensibility = 0;
  camera.attachControl(canvas, true);
  state.camera = camera;
  const fpsCamera = window.RAFT_BABYLON_PLAYER_CAMERA.create(B, scene, canvas, {
    coarse,
    enabled: false,
    makeActive: false,
    initialPose: { x: 0, y: 2.5, z: -7, yaw: 0, pitch: 0.25 },
    mouseSensitivity: 0.0023,
    touchSensitivity: 0.004
  });
  state.fpsCamera = fpsCamera;
  const hemi = new B.HemisphericLight('skyFill', new B.Vector3(0, 1, 0), scene);
  hemi.intensity = 0.9;
  hemi.groundColor = new B.Color3(0.08, 0.19, 0.26);
  const sun = new B.DirectionalLight('sun', new B.Vector3(-0.45, -1, 0.3), scene);
  sun.position = new B.Vector3(8, 18, -6);
  sun.intensity = 1.45;
  const shadows = new B.ShadowGenerator(coarse ? 512 : 1024, sun);
  shadows.useBlurExponentialShadowMap = true;
  shadows.blurKernel = coarse ? 12 : 24;
  shadows.bias = 0.0005;

  const material = (name, color, roughness = 0.82, metal = 0) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoColor = B.Color3.FromHexString(color);
    m.roughness = roughness;
    m.metallic = metal;
    return m;
  };
  const wood = material('warm raft wood', '#9a6638', 0.88);
  const woodLight = material('sunlit raft wood', '#bd8b50', 0.82);
  const rope = material('dark rope', '#51402f', 1);
  const sharkSkin = material('shark slate', '#526777', 0.55, 0.04);
  const sharkPale = material('shark underside', '#c5d0d0', 0.72);
  const dark = material('eyes and gills', '#142632', 0.4);
  const fishMat = material('reef fish gold', '#e8a846', 0.52);
  const fishFin = material('reef fish orange', '#dc7741', 0.63);

  const ocean = window.RAFT_BABYLON_OCEAN.create(B, scene, {
    coarse,
    segments: coarse ? 32 : 64,
    extent: 180,
    baseY: -0.45
  });
  const water = ocean.mesh;
  state.ocean = ocean;
  state.water = water;

  // Lightweight procedural ripple discs. Kept deliberately sparse on touch devices.
  const rippleMat = new B.StandardMaterial('ripple material', scene);
  rippleMat.diffuseColor = new B.Color3(0.42, 0.76, 0.81);
  rippleMat.emissiveColor = new B.Color3(0.025, 0.08, 0.095);
  rippleMat.alpha = 0.17;
  rippleMat.disableLighting = true;
  const rippleCount = coarse ? 12 : 24;
  const ripples = [];
  for (let i = 0; i < rippleCount; i++) {
    const r = B.MeshBuilder.CreateTorus('surface ripple ' + i, { diameter: 0.8 + (i % 4) * 0.25, thickness: 0.012, tessellation: 24 }, scene);
    r.position.set(Math.sin(i * 12.7) * 27, -0.39, Math.cos(i * 4.9) * 27);
    r.material = rippleMat;
    r.isPickable = false;
    ripples.push({ mesh: r, phase: i * 0.61 });
  }

  // A small floating raft made from transform-parented meshes.
  const raft = new B.TransformNode('raft root', scene);
  function addBox(name, size, pos, mat, parent = raft) {
    const mesh = B.MeshBuilder.CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, scene);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.material = mat;
    mesh.parent = parent;
    mesh.receiveShadows = true;
    mesh.isPickable = false;
    shadows.addShadowCaster(mesh, true);
    return mesh;
  }
  for (let z = -1.5; z <= 1.5; z += 1) {
    addBox('deck plank ' + z, [5.7, 0.22, 0.92], [0, 0.18, z], woodLight);
  }
  for (const x of [-2.45, 2.45]) {
    for (const z of [-1.5, 1.5]) {
      const barrel = B.MeshBuilder.CreateCylinder('raft float', { height: 0.78, diameter: 0.62, tessellation: coarse ? 10 : 16 }, scene);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(x, -0.31, z);
      barrel.material = wood;
      barrel.parent = raft;
      shadows.addShadowCaster(barrel, true);
    }
  }
  for (const x of [-2.2, 2.2]) addBox('cross beam ' + x, [0.22, 0.24, 4.05], [x, 0.03, 0], rope);
  const crate = addBox('small crate', [0.92, 0.62, 0.86], [0.8, 0.62, -0.55], wood);
  crate.isPickable = true; crate.metadata = { raftTarget: true };
  const crateLid = addBox('crate lid', [1.0, 0.11, 0.94], [0.8, 0.99, -0.55], woodLight);
  crateLid.isPickable = true; crateLid.metadata = { raftTarget: true };

  // Hiu stylized, animated and grouped so the entire mob can move as one entity.
  const sharkRoot = new B.TransformNode('shark root', scene);
  state.shark = sharkRoot;
  const body = B.MeshBuilder.CreateSphere('shark body', { segments: coarse ? 12 : 20, diameter: 1 }, scene);
  body.scaling.set(0.68, 0.48, 2.25);
  body.position.y = -1.1;
  body.material = sharkSkin;
  body.metadata = { raftTarget: true };
  body.parent = sharkRoot;
  const belly = B.MeshBuilder.CreateSphere('shark belly', { segments: 12, diameter: 1 }, scene);
  belly.scaling.set(0.57, 0.22, 1.75);
  belly.position.set(0, -1.38, 0.05);
  belly.material = sharkPale;
  belly.parent = sharkRoot;
  function fin(name, size, pos, rot) {
    const f = B.MeshBuilder.CreateCylinder(name, { height: size[1], diameterTop: 0, diameterBottom: size[0], tessellation: 3 }, scene);
    f.scaling.z = size[2];
    f.position.set(pos[0], pos[1], pos[2]);
    f.rotation.set(rot[0], rot[1], rot[2]);
    f.material = sharkSkin;
    f.parent = sharkRoot;
    return f;
  }
  fin('dorsal fin', [0.76, 0.88, 0.52], [0, -0.65, -0.15], [0, 0, Math.PI]);
  fin('tail upper lobe', [0.55, 0.78, 0.42], [0, -0.98, -2.12], [0, 0, Math.PI]);
  fin('tail lower lobe', [0.43, 0.68, 0.37], [0, -1.28, -2.13], [0, 0, 0]);
  fin('left pectoral', [0.8, 0.62, 0.46], [-0.6, -1.35, -0.25], [0, 0, -0.35]);
  fin('right pectoral', [0.8, 0.62, 0.46], [0.6, -1.35, -0.25], [0, 0, 0.35]);
  for (const side of [-1, 1]) {
    const eye = B.MeshBuilder.CreateSphere('shark eye', { segments: 8, diameter: 0.11 }, scene);
    eye.position.set(side * 0.54, -0.93, 0.76);
    eye.material = dark;
    eye.parent = sharkRoot;
    for (let g = 0; g < 4; g++) {
      const gill = B.MeshBuilder.CreateBox('gill slit', { width: 0.018, height: 0.24, depth: 0.035 }, scene);
      gill.position.set(side * 0.57, -1.13, 0.28 - g * 0.13);
      gill.rotation.z = -0.14;
      gill.material = dark;
      gill.parent = sharkRoot;
    }
  }
  sharkRoot.position.set(0, 0, 6.5);
  sharkRoot.scaling.setAll(1.15);

  // Decorative fish schools give the scene a little life without expensive skeletons.
  for (let i = 0; i < (coarse ? 4 : 8); i++) {
    const root = new B.TransformNode('reef fish ' + i, scene);
    const b = B.MeshBuilder.CreateSphere('fish body', { segments: 8, diameter: 1 }, scene);
    b.scaling.set(0.22, 0.13, 0.38);
    b.material = fishMat;
    b.metadata = { raftTarget: true };
    b.parent = root;
    const tail = B.MeshBuilder.CreateCylinder('fish tail', { height: 0.2, diameterTop: 0, diameterBottom: 0.3, tessellation: 3 }, scene);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.42;
    tail.material = fishFin;
    tail.parent = root;
    root.position.set(Math.sin(i * 5.2) * 4, -1.8 - (i % 3) * 0.6, Math.cos(i * 3.4) * 5);
    state.fish.push({ root, phase: i * 0.8, radius: 2 + (i % 4) });
  }

  // Keep the raft itself as the main focus; shadows are limited to the objects above.
  setStatus('Babylon.js aktif · WebGL scene siap · Mode orbit');
  const webgl = engine.webGLVersion >= 2 ? 'WebGL 2' : 'WebGL 1';
  const originalRadius = camera.radius;
  const animate = () => {
    if (state.paused) return;
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
    state.elapsed += dt;
    const t = state.elapsed;
    state.oceanFrame = (state.oceanFrame || 0) + 1;
    if (state.oceanFrame % 3 === 0) {
      const focus = state.firstPerson ? fpsCamera.camera.position : camera.target;
      ocean.update({ time: t, centerX: focus.x, centerZ: focus.z, waveScale: 1, nightGlow: 0.12 });
    }
    raft.position.y = Math.sin(t * 1.2) * 0.045;
    raft.rotation.z = Math.sin(t * 0.65) * 0.012;
    sharkRoot.position.x = Math.sin(t * 0.22) * 5.3;
    sharkRoot.position.z = 6.5 + Math.cos(t * 0.22) * 2.5;
    sharkRoot.position.y = Math.sin(t * 1.5) * 0.13;
    sharkRoot.rotation.y = Math.atan2(Math.cos(t * 0.22) * 1.16, -Math.sin(t * 0.22) * 1.16);
    for (const f of state.fish) {
      f.root.position.x = Math.sin(t * 0.38 + f.phase) * f.radius;
      f.root.position.z = Math.cos(t * 0.38 + f.phase) * f.radius;
      f.root.position.y = -1.7 - (Math.sin(t * 2 + f.phase) + 1) * 0.35;
      f.root.rotation.y = -Math.atan2(Math.cos(t * 0.38 + f.phase), -Math.sin(t * 0.38 + f.phase));
    }
    for (const r of ripples) {
      const s = 0.75 + (Math.sin(t * 0.65 + r.phase) + 1) * 0.18;
      r.mesh.scaling.set(s, s, s);
      r.mesh.visibility = 0.18 + (Math.sin(t + r.phase) + 1) * 0.12;
    }
  };
  engine.runRenderLoop(() => {
    if (!state.paused) animate();
    scene.render();
  });
  let metricAt = 0;
  scene.onAfterRenderObservable.add(() => {
    const now = performance.now();
    if (now - metricAt > 600) {
      metricAt = now;
      let targetText = '';
      if (state.firstPerson) {
        const pick = fpsCamera.pickCenter(12, mesh => !!(mesh.metadata && mesh.metadata.raftTarget));
        targetText = pick ? ` · Bidik: ${pick.pickedMesh.name}` : ' · Bidik: —';
      }
      metrics.textContent = `FPS ${Math.round(engine.getFps())} · ${webgl} · ${coarse ? 'Profil sentuh' : 'Profil desktop'}${targetText}`;
    }
  });
  window.addEventListener('resize', () => engine.resize(), { passive: true });
  document.getElementById('qualityBtn').addEventListener('click', () => {
    state.low = !state.low;
    engine.setHardwareScalingLevel(state.low ? 1.6 : 1);
    shadows.blurKernel = state.low ? 12 : 24;
    document.getElementById('qualityBtn').textContent = `Kualitas: ${state.low ? 'Rendah' : 'Tinggi'}`;
  });
  document.getElementById('pauseBtn').addEventListener('click', event => {
    state.paused = !state.paused;
    event.currentTarget.textContent = state.paused ? 'Lanjut animasi' : 'Jeda animasi';
  });
  viewModeBtn.addEventListener('click', () => {
    state.firstPerson = !state.firstPerson;
    if (state.firstPerson) {
      camera.detachControl();
      scene.activeCamera = fpsCamera.camera;
      fpsCamera.setEnabled(true);
      viewModeBtn.textContent = 'Mode: First-person';
      viewModeBtn.setAttribute('aria-pressed', 'true');
      previewHint.textContent = coarse ? 'Geser satu jari pada layar untuk melihat sekitar · bidikan tengah menguji raycast.' : 'Klik area dunia untuk mengunci mouse · gerakkan mouse untuk melihat · bidikan tengah menguji raycast.';
      document.body.classList.add('fps-view');
      setStatus('Babylon.js aktif · Kamera first-person dan raycast');
    } else {
      fpsCamera.setEnabled(false);
      scene.activeCamera = camera;
      camera.attachControl(canvas, true);
      viewModeBtn.textContent = 'Mode: Orbit';
      viewModeBtn.setAttribute('aria-pressed', 'false');
      previewHint.textContent = 'Geser layar untuk memutar kamera · cubit untuk zoom · uji rakit, air, dan hiu.';
      document.body.classList.remove('fps-view');
      setStatus('Babylon.js aktif · WebGL scene siap · Mode orbit');
    }
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    if (state.firstPerson) {
      fpsCamera.setPose({ x: 0, y: 2.5, z: -7, yaw: 0, pitch: 0.25 });
      return;
    }
    camera.setTarget(new B.Vector3(0, 0.1, 0));
    camera.alpha = -Math.PI / 2.2;
    camera.beta = 1.05;
    camera.radius = originalRadius;
  });
  window.addEventListener('beforeunload', () => { fpsCamera.dispose(); ocean.dispose(); scene.dispose(); engine.dispose(); }, { once: true });
  };
  if (window.BABYLON) {
    boot(window.BABYLON);
  } else {
    setStatus('Library Babylon.js lokal belum tersedia');
    showError('Babylon.js tidak ditemukan. Pastikan file ./assets/vendor/babylon.js ada dan dimuat sebelum babylon-preview.js.');
  }
})();
