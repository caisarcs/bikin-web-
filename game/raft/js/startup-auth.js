/* Raft startup gate. Authenticate first, then load all modules and warm the world under one visible loading screen. */
(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const gate = byId('raftAuthGate');
  if (!gate) return;
  const form = byId('raftAuthForm');
  const status = byId('raftAuthStatus');
  const title = byId('raftAuthTitle');
  const user = byId('raftAuthUser');
  const password = byId('raftAuthPass');
  const oldPassword = byId('raftAuthOld');
  const confirmPassword = byId('raftAuthConfirm');
  const userWrap = byId('raftAuthUserWrap');
  const oldWrap = byId('raftAuthOldWrap');
  const passwordWrap = byId('raftAuthPassWrap');
  const confirmWrap = byId('raftAuthConfirmWrap');
  const passLabel = byId('raftAuthPassLabel');
  const hint = byId('raftAuthHint');
  const submit = byId('raftAuthSubmit');
  const toggle = byId('raftAuthToggle');
  const retry = byId('raftAuthRetry');
  const loading = byId('raftShaderLoading');
  const loadingTitle = byId('raftShaderLoadTitle');
  const loadingStatus = byId('raftShaderLoadStatus');
  const loadingBar = byId('raftShaderLoadBar');
  const loadingPercent = byId('raftShaderLoadPercent');
  const loadingRetry = byId('raftShaderRetry');
  let mode = 'login';
  let busy = false;
  let scriptsStarted = false;
  let fatalBootError = false;
  let retryAction = null;
  let activeScript = null;
  let activeScriptRuntimeError = null;

  // Fail the boot for synchronous runtime exceptions raised while a dynamic module executes.
  window.addEventListener('error', event => {
    if (!activeScript) return;
    const requestedName = activeScript.split('?')[0].split('/').pop();
    const source = String(event && event.filename || '');
    if (source && !source.endsWith('/' + requestedName)) return;
    activeScriptRuntimeError = new Error('Kesalahan saat menjalankan modul ' + activeScript + ': ' + String(event && event.message || 'runtime error'));
  }, true);

  // Preserve the original script order from index.html (including the r128 vendor build).
  const gameScripts = [
    './js/error-log-core.js',
    './js/error-logger.js',
    './assets/vendor/three.r128.min.js',
    './js/three-fallback.js',
    './js/hook-rope-core.js?v=f1195.1-world-space-hook-rope',
    './js/core.js',
    './js/items.js',
    './js/item-system-core.js',
    './js/item-inventory-core.js',
    './js/torch-core.js',
    './js/item-recipes-core.js',
    './js/building.js',
    './js/worldtime.js',
    './js/survival-core.js',
    './js/survival.js',
    './js/underwater.js',
    './js/npc.js',
    './js/procedural-noise-core.js?v=f1145-advanced-procedural-noise',
    './js/biome-architecture-core.js?v=f1184-biome-architecture',
    './js/open-world-generator-core.js?v=f1181-terrain-heightfield-geology&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-habitat&f1186=dense-jungle-canopy&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1196=resource-distribution-rarity&f1197=environmental-objects-props',
    './js/island-world-core.js?v=f1150-modular-open-world',
    './js/cave-mining-core.js?v=f1177-cave-immersive-tunnel',
    './js/resource-node-core.js?v=f1196-biome-resource-distribution-rarity',
    './js/open-world-streaming-core.js?v=f1158-adaptive-stream-budget',
    './js/island-collision-core.js',
    './js/islands.js',
    './js/multiplayer.js',
    './js/graphics-core.js?v=f1175-mali-gpu-optimization' ,
    './js/pbr-core.js?v=f1147-advanced-bump-mapping',
    './js/softbox-key-light.js?v=f1146-softbox-key-light',
    './js/atmosphere-lighting-core.js?v=f1155-atmosphere-lighting',
    './js/graphics.js?v=f1175-mali-gpu-optimization',
    './js/demolition-core.js',
    './js/navigation-core.js?v=f1150-modular-open-world',
    './js/vessel-navigation-core.js?v=f1167-vessel-helm-wind-engine',
    './js/vessel-coordinate-core.js?v=f1169-vessel-coordinate-frame',
    './js/vessel-attachment-core.js?v=f1170-server-authoritative-vessel-attachments',
    './js/vessel-session-recovery-core.js?v=f1173-session-recovery',
    './js/vessel-visual-core.js?v=f1168-directional-vessel-visuals',
    './js/raft-admin-core.js?v=f1211-admin-test-commands-vegetation',
    './js/raft-island-test-core.js?v=f1211-admin-island-showcase-vegetation-lod-fix',
    './js/hazard-core.js',
    './js/world-state-core.js',
    './js/player-state-core.js',
    './js/shark-motion-core.js',
    './js/tree-interaction-core.js?v=f1194-tree-interaction',
    './js/tree-shake-core.js',
    './js/foliage-core.js?v=f1151-dense-ground-cover',
    './js/forest-ecosystem-core.js?v=f1154-layered-forest-ecosystem',
    './js/tree.js?v=f1144-glb-worldspace-tree-pbr-atmo-gpu-particles',
    './js/tree-asset-forest.js?v=f1160-batched-instance-lod',
    './shaders/sky.js?v=f1155-atmosphere-lighting',
    './shaders/gpu-rain.js?v=f1144-glb-worldspace-tree-pbr-atmo-gpu-particles',
    './js/gpu-particles.js?v=f1144-glb-worldspace-tree-pbr-atmo-gpu-particles',
    './js/shader-preloader.js',
    './js/raft-optimization-core.js?v=f1154-layered-forest-ecosystem',
    './js/render-diagnostics-core.js?v=f1175-mali-gpu-optimization',
    './js/render-lod-core.js?v=f1158-adaptive-world-render',
    './js/environmental-events-core.js?v=f1198-ambient-events',
    './js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation&f1209=acoustic-source-direction-terrain-edge-diffraction',
    './js/acoustic-canopy-core.js?v=f1205-wildlife-habitat-acoustic-zones',
    './js/ruins-core.js',
    './js/island-terrain-core.js',
    './js/island-scenery.js',
    './js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events' + '&f1199=spatial-ambient-audio&f1200=gameplay-audio-cues&f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures&f1203=spatial-wildlife-audio-behaviour&f1204=wildlife-ecosystem-acoustic-events&f1205=wildlife-habitat-acoustic-zones&f1206=acoustic-zone-transitions&f1207=acoustic-event-crossfades-doppler&f1208=acoustic-occlusion-dynamics-moving-source-attenuation&f1209=acoustic-source-direction-terrain-edge-diffraction&f1211=admin-island-showcase-vegetation-lod-fix&f1212=flora-bootstrap-isolation',
    './js/death-core.js?v=f1170-vessel-death-crate-frame',
    './js/f10.2-world.js?v=f1170-vessel-death-crate-frame'
  ];

  function say(message) { if (status) { status.classList.remove('is-error'); status.textContent = String(message || ''); } }
  function setLoadingProgress(value, message, titleText) {
    const amount = Math.max(0, Math.min(100, Math.round(value)));
    if (loading) { loading.hidden = false; loading.classList.remove('is-failed', 'is-ready'); }
    if (loadingTitle && titleText) loadingTitle.textContent = titleText;
    if (loadingStatus) loadingStatus.textContent = String(message || '');
    if (loadingBar) loadingBar.style.width = amount + '%';
    if (loadingPercent) loadingPercent.textContent = amount + '%';
    if (loadingRetry) loadingRetry.hidden = true;
  }
  function showModuleFailure(error) {
    const message = (error && error.message ? error.message : 'Modul game gagal dimuat.') + ' Muat ulang halaman untuk mencoba lagi.';
    fatalBootError = true;
    if (loading) { loading.hidden = false; loading.classList.add('is-failed'); loading.classList.remove('is-ready'); }
    if (loadingTitle) loadingTitle.textContent = 'Pemuatan Modul Gagal';
    if (loadingStatus) loadingStatus.textContent = message;
    if (loadingBar) loadingBar.style.width = '100%';
    if (loadingPercent) loadingPercent.textContent = 'GAGAL';
    if (loadingRetry) { loadingRetry.hidden = false; loadingRetry.textContent = 'Muat Ulang'; }
  }
  if (loadingRetry) loadingRetry.addEventListener('click', event => {
    if (!fatalBootError) return;
    event.preventDefault(); event.stopImmediatePropagation(); window.location.reload();
  }, true);
  function setBusy(value, label) {
    busy = !!value;
    submit.disabled = busy;
    submit.textContent = label || (mode === 'register' ? 'Buat Akun' : mode === 'change' ? 'Simpan Password Baru' : 'Masuk');
    toggle.disabled = busy;
    retry.disabled = busy;
  }
  function setMode(next, options) {
    mode = next;
    const changing = mode === 'change';
    const registering = mode === 'register';
    title.textContent = changing ? 'Amankan Akun' : registering ? 'Buat Akun Raft' : 'Masuk ke Dunia Raft';
    userWrap.hidden = changing;
    oldWrap.hidden = !changing;
    confirmWrap.hidden = !changing;
    passwordWrap.hidden = false;
    passLabel.textContent = changing ? 'Password baru' : 'Password';
    password.autocomplete = changing ? 'new-password' : 'current-password';
    password.placeholder = changing ? 'Password baru' : 'Password';
    password.value = '';
    oldPassword.value = options && options.oldPassword ? options.oldPassword : '';
    confirmPassword.value = '';
    toggle.hidden = changing;
    retry.hidden = true;
    retryAction = null;
    hint.textContent = changing
      ? 'Akun ini harus mengganti password sebelum dunia game dimuat.'
      : registering ? 'Nama akun 3–16 karakter. Password minimal 8 karakter.'
      : 'Login diperlukan sebelum aset game dan shader dimuat.';
    submit.textContent = changing ? 'Simpan Password Baru' : registering ? 'Buat Akun' : 'Masuk';
    say(changing ? 'Ganti password untuk melanjutkan.' : registering ? 'Isi data akun baru.' : 'Masukkan akun untuk melanjutkan.');
    setBusy(false);
  }

  async function api(path, body) {
    const response = await fetch(path, {
      method: body ? 'POST' : 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
    const result = await response.json().catch(() => ({ error: 'Respons server tidak valid.' }));
    if (!response.ok) {
      const error = new Error(result.error || 'Permintaan autentikasi gagal.');
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function loadOne(src, index) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      activeScript = src;
      activeScriptRuntimeError = null;
      script.onload = () => {
        const runtimeError = activeScriptRuntimeError;
        activeScript = null;
        activeScriptRuntimeError = null;
        if (runtimeError) reject(runtimeError); else resolve();
      };
      script.onerror = () => { activeScript = null; reject(new Error('Modul gagal dimuat: ' + src)); };
      document.head.appendChild(script);
      const percent = 4 + Math.round(((index + 1) / gameScripts.length) * 30);
      setLoadingProgress(percent, 'Memuat modul ' + (index + 1) + '/' + gameScripts.length + ': ' + src.split('/').pop().split('?')[0] + '…', 'Menyiapkan Modul Game');
    });
  }

  async function bootGame() {
    if (scriptsStarted) return;
    scriptsStarted = true;
    setBusy(true, 'Memuat game…');
    toggle.hidden = true;
    retry.hidden = true;
    // Switch from the auth form to the shared loading screen only after auth succeeds.
    if (loading) { loading.hidden = false; loading.classList.remove('is-failed', 'is-ready'); }
    if (loadingTitle) loadingTitle.textContent = 'Menyiapkan Modul Game';
    setLoadingProgress(2, 'Login terverifikasi. Menyiapkan modul inti dan dependensi…', 'Menyiapkan Modul Game');
    gate.hidden = true;
    try {
      const identityResponse = await api('/api/raft/world/identity');
      const identity = identityResponse && identityResponse.identity;
      const validIdentityVersion = identity && (identity.version === 1 || identity.version === 2 || identity.version === 3 || identity.version === 4 || identity.version === 5 || identity.version === 6 || identity.version === 7 || identity.version === 8 || identity.version === 9 || identity.version === 10 || identity.version === 11 || identity.version === 12 || identity.version === 13 || identity.version === 14 || identity.version === 15 || identity.version === 16 || identity.version === 17 || identity.version === 18);
      const validShapeVersion = identity && ((identity.version === 1 && identity.shapeVersion == null && identity.terrainVersion == null)
        || (identity.version === 2 && identity.shapeVersion === 2 && identity.terrainVersion == null)
        || (identity.version === 3 && identity.shapeVersion === 2 && identity.terrainVersion === 2)
        || (identity.version === 4 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2)
        || (identity.version === 5 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2)
        || (identity.version === 6 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2)
        || (identity.version === 7 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2)
        || (identity.version === 8 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2)
        || (identity.version === 9 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2)
        || (identity.version === 10 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2 && identity.swampVersion === 2)
        || (identity.version === 11 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2 && identity.swampVersion === 2 && identity.volcanoVersion === 2)
        || (identity.version === 12 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2 && identity.swampVersion === 2 && identity.volcanoVersion === 2 && identity.rareVersion === 2)
        || (identity.version === 13 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2 && identity.swampVersion === 2 && identity.volcanoVersion === 2 && identity.rareVersion === 2 && identity.biomeBlendVersion === 2)
        || (identity.version === 14 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2 && identity.swampVersion === 2 && identity.volcanoVersion === 2 && identity.rareVersion === 2 && identity.biomeBlendVersion === 2 && identity.treeVersion === 2)
        || (identity.version === 15 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2 && identity.swampVersion === 2 && identity.volcanoVersion === 2 && identity.rareVersion === 2 && identity.biomeBlendVersion === 2 && identity.treeVersion === 2 && identity.plantVersion === 2)
        || (identity.version === 16 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2 && identity.swampVersion === 2 && identity.volcanoVersion === 2 && identity.rareVersion === 2 && identity.biomeBlendVersion === 2 && identity.treeVersion === 2 && identity.plantVersion === 2 && identity.treeInteractionVersion === 2)
        || (identity.version === 17 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2 && identity.swampVersion === 2 && identity.volcanoVersion === 2 && identity.rareVersion === 2 && identity.biomeBlendVersion === 2 && identity.treeVersion === 2 && identity.plantVersion === 2 && identity.treeInteractionVersion === 2 && identity.resourceDistributionVersion === 2)
        || (identity.version === 18 && identity.shapeVersion === 2 && identity.terrainVersion === 2 && identity.coastVersion === 2 && identity.geologyVersion === 2 && identity.biomeVersion === 2 && identity.tropicalVersion === 2 && identity.jungleVersion === 2 && identity.mountainVersion === 2 && identity.swampVersion === 2 && identity.volcanoVersion === 2 && identity.rareVersion === 2 && identity.biomeBlendVersion === 2 && identity.treeVersion === 2 && identity.plantVersion === 2 && identity.treeInteractionVersion === 2 && identity.resourceDistributionVersion === 2 && identity.environmentalPropsVersion === 2));
      if (!identity || !validIdentityVersion || !validShapeVersion || typeof identity.id !== 'string'
        || !/^[a-z0-9][a-z0-9-]{7,63}$/.test(identity.id)
        || !Number.isInteger(identity.seed) || identity.seed < 0 || identity.seed > 0xffffffff
        || !Number.isSafeInteger(identity.createdAt) || identity.createdAt < 0
        || !['generated', 'legacy-default'].includes(identity.source)) {
        throw new Error('Identitas dunia dari server tidak valid. Save tidak diubah.');
      }
      window.RAFT_WORLD_IDENTITY = Object.freeze({ version: identity.version, id: identity.id, seed: identity.seed >>> 0,
        ...(identity.version >= 2 ? { shapeVersion: 2 } : {}),
        ...(identity.version >= 3 ? { terrainVersion: 2 } : {}),
        ...(identity.version >= 4 ? { coastVersion: 2 } : {}),
        ...(identity.version >= 5 ? { geologyVersion: 2 } : {}),
        ...(identity.version >= 6 ? { biomeVersion: 2 } : {}),
        ...(identity.version >= 7 ? { tropicalVersion: 2 } : {}),
        ...(identity.version >= 8 ? { jungleVersion: 2 } : {}),
        ...(identity.version >= 9 ? { mountainVersion: 2 } : {}),
        ...(identity.version >= 10 ? { swampVersion: 2 } : {}),
        ...(identity.version >= 11 ? { volcanoVersion: 2 } : {}),
        ...(identity.version >= 12 ? { rareVersion: 2 } : {}),
        ...(identity.version >= 13 ? { biomeBlendVersion: 2 } : {}),
        ...(identity.version >= 14 ? { treeVersion: 2 } : {}),
        ...(identity.version >= 15 ? { plantVersion: 2 } : {}),
        ...(identity.version >= 16 ? { treeInteractionVersion: 2 } : {}),
        ...(identity.version >= 17 ? { resourceDistributionVersion: 2 } : {}),
        ...(identity.version >= 18 ? { environmentalPropsVersion: 2 } : {}),
        createdAt: identity.createdAt, source: identity.source });
      for (let i = 0; i < gameScripts.length; i++) await loadOne(gameScripts[i], i);
      if (typeof window.RAFT_START_SHADER_PRELOAD !== 'function') throw new Error('Modul utama Raft tidak mendaftarkan tahap pemanasan dunia.');
      window.RAFT_AUTHENTICATED = true;
      window.RAFT_BOOT_MODULES_READY = true;
      setLoadingProgress(35, 'Semua modul game siap. Menyiapkan geometri, tekstur GPU, dan shader…', 'Menyiapkan Dunia 3D dan Shader');
      const preload = window.RAFT_START_SHADER_PRELOAD();
      if (preload && typeof preload.catch === 'function') preload.catch(error => {
        showModuleFailure(new Error('Persiapan dunia gagal: ' + (error && error.message ? error.message : String(error))));
      });
    } catch (error) {
      scriptsStarted = false;
      showModuleFailure(error);
      submit.textContent = 'Muat Ulang';
      submit.disabled = false;
      toggle.hidden = true;
      retry.hidden = false;
      retry.textContent = 'Muat Ulang';
      retryAction = () => window.location.reload();
    }
  }

  async function inspectSession() {
    setBusy(true, 'Memeriksa…');
    say('Memeriksa sesi akun…');
    try {
      const result = await api('/api/raft/auth/me');
      if (result.account && result.account.mustChangePassword) {
        setMode('change');
        say('Password akun perlu diperbarui sebelum game dimuat.');
        return;
      }
      await bootGame();
    } catch (error) {
      if (error && error.status === 401) setMode('login');
      else {
        setMode('login');
        say('Server autentikasi belum dapat dijangkau. Periksa koneksi lalu coba lagi.');
        retry.hidden = false;
        retryAction = inspectSession;
      }
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || scriptsStarted) return;
    if (fatalBootError) { window.location.reload(); return; }
    setBusy(true, 'Memeriksa…');
    try {
      if (mode === 'change') {
        const newPassword = password.value;
        if (newPassword !== confirmPassword.value) throw new Error('Konfirmasi password belum sama.');
        if (newPassword.length < 10) throw new Error('Password baru minimal 10 karakter.');
        await api('/api/raft/auth/change-password', { oldPassword: oldPassword.value, newPassword });
        say('Password berhasil diperbarui. Sekarang menyiapkan dunia…');
        oldPassword.value = ''; password.value = ''; confirmPassword.value = '';
        await bootGame();
        return;
      }
      const username = user.value.trim();
      const currentPassword = password.value;
      if (!username || !currentPassword) throw new Error('Nama akun dan password wajib diisi.');
      if (mode === 'register' && (username.length < 3 || username.length > 16)) throw new Error('Nama akun harus 3–16 karakter.');
      if (mode === 'register' && currentPassword.length < 8) throw new Error('Password minimal 8 karakter.');
      const result = await api('/api/raft/auth/' + (mode === 'register' ? 'register' : 'login'), { username, password: currentPassword });
      if (result.account && result.account.mustChangePassword) {
        setMode('change', { oldPassword: currentPassword });
        say('Akun ini memerlukan password baru sebelum game dimuat.');
        return;
      }
      say('Login berhasil. Memuat modul game…');
      await bootGame();
    } catch (error) {
      say(error && error.message ? error.message : 'Autentikasi gagal. Coba lagi.');
      status.classList.add('is-error');
      setBusy(false);
    }
  });

  toggle.addEventListener('click', () => setMode(mode === 'register' ? 'login' : 'register'));
  retry.addEventListener('click', () => { if (typeof retryAction === 'function') retryAction(); });
  const showPassword = byId('raftAuthShow');
  if (showPassword) showPassword.addEventListener('change', event => {
    [password, oldPassword, confirmPassword].forEach(input => { input.type = event.target.checked ? 'text' : 'password'; });
  });
  setMode('login');
  inspectSession();
})();
