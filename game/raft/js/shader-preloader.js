/* Load/initialize scene assets and compile all visible + hidden scene shaders before gameplay starts. */
(function (root) {
  'use strict';
  const documentRef = root.document;
  const overlay = documentRef && documentRef.getElementById('raftShaderLoading');
  const status = documentRef && documentRef.getElementById('raftShaderLoadStatus');
  const bar = documentRef && documentRef.getElementById('raftShaderLoadBar');
  const percent = documentRef && documentRef.getElementById('raftShaderLoadPercent');
  const retryButton = documentRef && documentRef.getElementById('raftShaderRetry');
  const title = documentRef && documentRef.getElementById('raftShaderLoadTitle');
  const state = { ready: false, promise: null, context: null, error: null, loopStarted: false };

  function updateProgress(value, message, failed) {
    const amount = Math.max(0, Math.min(100, Math.round(value)));
    // Reserve the first 35% for authenticated module loading; shader/world warmup owns 35–100%.
    const displayAmount = Math.min(100, Math.max(35, Math.round(35 + amount * 0.65)));
    if (status) status.textContent = message;
    if (bar) bar.style.width = displayAmount + '%';
    if (percent) percent.textContent = displayAmount + '%';
    if (title && !failed) title.textContent = 'Menyiapkan Dunia 3D dan Shader';
    if (overlay) {
      overlay.hidden = false;
      overlay.classList.toggle('is-failed', !!failed);
      overlay.classList.remove('is-ready');
    }
    if (retryButton) retryButton.hidden = !failed;
  }

  function nextFrame() {
    return new Promise(resolve => root.requestAnimationFrame(() => resolve()));
  }

  async function prepareSceneGeometry(scene, onProgress) {
    const objects = [];
    if (scene && typeof scene.traverse === 'function') scene.traverse(object => { if (object && object.geometry) objects.push(object); });
    let geometries = 0, frustumReady = 0, alwaysRendered = 0;
    const total = objects.length, batchSize = 40;
    for (let start = 0; start < total; start += batchSize) {
      const end = Math.min(total, start + batchSize);
      for (let i = start; i < end; i++) {
        const object = objects[i], geometry = object.geometry;
        geometries++;
        if (!geometry.boundingSphere && typeof geometry.computeBoundingSphere === 'function') geometry.computeBoundingSphere();
        if (!geometry.boundingBox && typeof geometry.computeBoundingBox === 'function') geometry.computeBoundingBox();
        if ((object.isMesh || object.isLine || object.isPoints) && object.frustumCulled === false) {
          if (object.userData && object.userData.raftAlwaysRender) alwaysRendered++;
          else if (!object.isInstancedMesh && geometry.attributes && geometry.attributes.position) { object.frustumCulled = true; frustumReady++; }
        } else if (object.isMesh || object.isLine || object.isPoints) frustumReady++;
      }
      if (typeof onProgress === 'function') onProgress({ phase: 'geometry', progress: end / Math.max(1, total), done: end, total, message: 'Menyiapkan batas geometri ' + end + '/' + total + '…' });
      if (end < total) await nextFrame();
    }
    return { geometries, frustumReady, alwaysRendered };
  }

  function compileIncludingHidden(renderer, scene, camera) {
    const changed = [];
    if (scene && typeof scene.traverse === 'function') {
      scene.traverse(object => {
        if (object && object.visible === false) {
          changed.push(object);
          object.visible = true;
        }
      });
    }
    try {
      renderer.compile(scene, camera);
    } finally {
      for (let i = changed.length - 1; i >= 0; i--) changed[i].visible = false;
    }
  }

  function getShaderFailure(renderer) {
    const programs = renderer && renderer.info && Array.isArray(renderer.info.programs) ? renderer.info.programs : [];
    for (let i = 0; i < programs.length; i++) {
      const diagnostics = programs[i] && programs[i].diagnostics;
      if (diagnostics && diagnostics.runnable === false) {
        const detail = diagnostics.programLog || diagnostics.vertexShader && diagnostics.vertexShader.log || diagnostics.fragmentShader && diagnostics.fragmentShader.log;
        return new Error('Shader tidak berhasil dikompilasi atau di-link.' + (detail ? '\n' + detail : ''));
      }
    }
    return null;
  }

  function revealFailure(error) {
    state.error = error;
    updateProgress(100, 'Shader belum siap. Periksa LOG lalu coba lagi.', true);
    if (root.console && typeof root.console.error === 'function') root.console.error('[RAFT shader preload]', error);
    return false;
  }

  async function run(context) {
    state.context = context;
    state.error = null;
    if (!context || !context.renderer || !context.scene || !context.camera) {
      return revealFailure(new Error('Konteks shader preloader tidak lengkap.'));
    }
    try {
      updateProgress(2, 'Mempersiapkan dunia dan menghitung aset yang tersedia…', false);
      await nextFrame();
      await nextFrame();

      const geometrySummary = await prepareSceneGeometry(context.scene, progress => {
        const pct = 4 + Math.round(progress.progress * 34);
        updateProgress(pct, progress.message, false);
      });
      updateProgress(39, 'Geometri selesai: ' + geometrySummary.geometries + ' aset siap dan batas culling diperiksa.', false);
      await nextFrame();

      let assetSummary = null;
      if (typeof context.prewarmAssets === 'function') {
        assetSummary = await context.prewarmAssets(progress => {
          const p = progress && Number.isFinite(progress.progress) ? progress.progress : 1;
          const done = progress && Number.isFinite(progress.done) ? progress.done : 0;
          const total = progress && Number.isFinite(progress.total) ? progress.total : 0;
          updateProgress(40 + Math.round(p * 18), progress && progress.message || ('Menyiapkan tekstur GPU ' + done + '/' + total + '…'), false);
        });
      }
      const textures = assetSummary && Number.isFinite(assetSummary.textures) ? assetSummary.textures : 0;
      const materials = assetSummary && Number.isFinite(assetSummary.materials) ? assetSummary.materials : 0;
      updateProgress(60, 'Tekstur selesai: ' + textures + ' tekstur GPU dan ' + materials + ' material diperiksa.', false);
      await nextFrame();

      updateProgress(64, 'Mengompilasi shader material dunia, termasuk pulau dan objek tersembunyi…', false);
      if (typeof context.renderer.compile !== 'function') {
        throw new Error('WebGLRenderer.compile tidak tersedia. Pastikan Three.js r128 dimuat.');
      }
      compileIncludingHidden(context.renderer, context.scene, context.camera);
      const compileFailure = getShaderFailure(context.renderer);
      if (compileFailure) throw compileFailure;
      const programs = context.renderer.info && Array.isArray(context.renderer.info.programs) ? context.renderer.info.programs.length : 0;
      updateProgress(82, 'Kompilasi selesai: ' + programs + ' program shader siap.', false);
      await nextFrame();

      updateProgress(86, 'Menggambar frame pemanasan untuk menyiapkan state GPU…', false);
      context.renderer.render(context.scene, context.camera);
      const renderFailure = getShaderFailure(context.renderer);
      if (renderFailure) throw renderFailure;
      await nextFrame();

      updateProgress(96, 'Pemeriksaan akhir selesai. Menyiapkan kontrol permainan…', false);
      if (root.RAFT && root.RAFT.renderLodCore && typeof root.RAFT.renderLodCore.distanceTier === 'function') root.RAFT_RENDER_LOD_READY = true;
      await nextFrame();
      state.ready = true;
      state.error = null;
      updateProgress(100, 'Semua tahap pemuatan selesai. Memasuki samudra…', false);
      if (overlay) overlay.classList.add('is-ready');
      if (!state.loopStarted && typeof context.onReady === 'function') {
        state.loopStarted = true;
        context.onReady();
      }
      root.setTimeout(() => { if (overlay) overlay.hidden = true; }, 360);
      return true;
    } catch (error) {
      state.ready = false;
      return revealFailure(error instanceof Error ? error : new Error(String(error)));
    }
  }

  function prepare(context) {
    if (state.ready) return Promise.resolve(true);
    if (state.promise) return state.promise;
    state.promise = run(context || state.context).finally(() => { state.promise = null; });
    return state.promise;
  }

  function retry() {
    if (!state.context || state.promise) return state.promise || Promise.resolve(false);
    state.ready = false;
    state.loopStarted = false;
    return prepare(state.context);
  }

  // The DOM overlay blocks pointer input; this capture guard also blocks menu hotkeys.
  if (documentRef && documentRef.addEventListener) {
    documentRef.addEventListener('keydown', event => {
      if (state.ready) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }
  if (retryButton) retryButton.addEventListener('click', () => { retry(); });

  const api = { prepare, retry, prepareSceneGeometry, compileIncludingHidden, get ready() { return state.ready; }, get error() { return state.error; } };
  root.RAFT_SHADER_PRELOADER = api;
})(window);
