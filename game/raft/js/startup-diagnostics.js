/* RAFT startup diagnostics: ordered, timed milestones with durable in-page logs. */
(function (root) {
  'use strict';
  if (root.RAFT_STARTUP_DIAGNOSTICS) return;

  const DEFINITIONS = [
    ['SCRIPT_LOADING', 'Memuat skrip', 5, 30000],
    ['RUNTIME_INITIALIZATION', 'Inisialisasi runtime', 7, 15000],
    ['ENGINE_INITIALIZATION', 'Inisialisasi engine Babylon.js', 9, 20000],
    ['SCENE_INITIALIZATION', 'Inisialisasi scene', 8, 15000],
    ['MATERIAL_INITIALIZATION', 'Memuat material', 8, 20000],
    ['WORLD_INITIALIZATION', 'Inisialisasi dunia', 12, 30000],
    ['ISLAND_STREAMING', 'Membangun pulau awal', 12, 20000],
    ['PLAYER_INITIALIZATION', 'Inisialisasi pemain', 8, 15000],
    ['MULTIPLAYER_INITIALIZATION', 'Inisialisasi multiplayer', 10, 45000],
    ['SAVE_RESTORE', 'Memulihkan simpanan', 10, 60000],
    ['GAME_READY', 'Dunia siap dimainkan', 11, 15000]
  ];
  const now = () => (root.performance && typeof root.performance.now === 'function') ? root.performance.now() : Date.now();
  const wallNow = () => new Date().toISOString();
  const stages = Object.create(null);
  const errors = [];
  let sequence = 0;
  let overlay = null;
  let overlayDetails = null;
  let overlayTitle = null;
  let overlayText = null;
  let overlayCopy = null;
  let overlayReload = null;

  for (const [id, label, weight, timeoutMs] of DEFINITIONS) {
    stages[id] = { id, label, weight, timeoutMs, status: 'pending', module: null, startedAt: null, endedAt: null, startedWall: null, endedWall: null, durationMs: null, progress: 0, error: null, attempts: 0, timer: null };
  }

  function cleanError(error) {
    if (error instanceof Error) return { name: error.name || 'Error', message: error.message || String(error), stack: error.stack || '' };
    if (error && typeof error === 'object') return { name: String(error.name || 'Error'), message: String(error.message || JSON.stringify(error)), stack: String(error.stack || '') };
    return { name: 'Error', message: String(error), stack: '' };
  }
  function latestRunning() {
    for (let i = DEFINITIONS.length - 1; i >= 0; i--) {
      const stage = stages[DEFINITIONS[i][0]];
      if (stage.status === 'running') return stage;
    }
    return null;
  }
  function snapshot() {
    return {
      app: 'Raft Survival',
      createdAt: wallNow(),
      page: root.location ? String(root.location.href || '') : '',
      userAgent: root.navigator ? String(root.navigator.userAgent || '') : '',
      renderer: root.RAFT_RENDERER_STATUS || null,
      progress: progress(),
      stages: DEFINITIONS.map(([id]) => {
        const s = stages[id];
        return { id: s.id, label: s.label, status: s.status, module: s.module, startedAt: s.startedAt, endedAt: s.endedAt, startedWall: s.startedWall, endedWall: s.endedWall, durationMs: s.durationMs, progress: s.progress, attempts: s.attempts, error: s.error };
      }),
      errors: errors.slice()
    };
  }
  function progress() {
    const total = DEFINITIONS.reduce((sum, item) => sum + item[2], 0);
    const complete = DEFINITIONS.reduce((sum, [id,,weight]) => {
      const s = stages[id];
      if (s.status === 'completed' || s.status === 'skipped') return sum + weight;
      if (s.status === 'running') return sum + weight * Math.max(0, Math.min(1, s.progress));
      return sum;
    }, 0);
    const current = latestRunning();
    return { percent: Math.max(0, Math.min(100, complete / total * 100)), currentStage: current ? current.id : null, currentLabel: current ? current.label : null };
  }
  function notify() {
    const detail = snapshot();
    try { root.dispatchEvent && root.dispatchEvent(new CustomEvent('raft-startup-diagnostic', { detail })); } catch (_) {}
  }
  function ensureOverlay() {
    if (overlay || !root.document || !root.document.body) return overlay;
    const doc = root.document;
    const style = doc.createElement('style');
    style.textContent = '#raftStartupFailure{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:18px;background:rgba(2,9,16,.96);color:#f7fbff;font:14px/1.5 system-ui,sans-serif}#raftStartupFailure .rs-card{box-sizing:border-box;width:min(680px,100%);max-height:92vh;overflow:auto;padding:22px;border:1px solid #b85b55;border-radius:16px;background:#10212d;box-shadow:0 20px 80px #000b}#raftStartupFailure h2{margin:0 0 7px;color:#ffb9ad}#raftStartupFailure p{margin:7px 0}#raftStartupFailure pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#07131d;padding:12px;border-radius:9px;max-height:34vh;overflow:auto;font:12px/1.4 ui-monospace,monospace}#raftStartupFailure button{margin:8px 8px 0 0;padding:10px 14px;border:0;border-radius:8px;background:#238ca5;color:white;font-weight:700}#raftStartupFailure button.secondary{background:#314653}';
    doc.head && doc.head.appendChild(style);
    overlay = doc.createElement('section');
    overlay.id = 'raftStartupFailure';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = '<div class="rs-card"><h2>Game gagal menyelesaikan startup</h2><p data-stage></p><p data-message></p><details open><summary>Diagnostic log lengkap</summary><pre data-details></pre></details><button type="button" data-copy>Salin diagnostic log</button><button type="button" class="secondary" data-reload>Muat ulang game</button></div>';
    (doc.body || doc.documentElement).appendChild(overlay);
    overlayTitle = overlay.querySelector('[data-stage]');
    overlayText = overlay.querySelector('[data-message]');
    overlayDetails = overlay.querySelector('[data-details]');
    overlayCopy = overlay.querySelector('[data-copy]');
    overlayReload = overlay.querySelector('[data-reload]');
    overlayCopy.addEventListener('click', copyLog);
    overlayReload.addEventListener('click', () => root.location && root.location.reload());
    return overlay;
  }
  function showFailure(stage, error) {
    if (!root.document) return;
    if (!overlay && root.document.body) ensureOverlay();
    if (!overlay) {
      root.document.addEventListener('DOMContentLoaded', () => { ensureOverlay(); showFailure(stage, error); }, { once: true });
      return;
    }
    const id = stage ? stage.id : 'GLOBAL_ERROR';
    overlayTitle.textContent = 'Tahap: ' + (stage ? stage.label + ' (' + id + ')' : id) + (stage && stage.module ? ' · ' + stage.module : '');
    overlayText.textContent = (error && error.name ? error.name + ': ' : '') + String(error && error.message || error || 'Unknown error');
    overlayDetails.textContent = JSON.stringify(snapshot(), null, 2);
    overlay.style.display = 'grid';
  }
  async function copyLog() {
    const value = JSON.stringify(snapshot(), null, 2);
    try {
      if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
        await root.navigator.clipboard.writeText(value);
        overlayCopy.textContent = 'Diagnostic tersalin';
        return true;
      }
    } catch (_) {}
    try {
      const area = root.document.createElement('textarea');
      area.value = value; area.style.position = 'fixed'; area.style.opacity = '0';
      root.document.body.appendChild(area); area.select();
      const copied = root.document.execCommand && root.document.execCommand('copy');
      area.remove();
      overlayCopy.textContent = copied ? 'Diagnostic tersalin' : 'Salin manual dari log';
      return !!copied;
    } catch (_) {
      overlayCopy.textContent = 'Salin manual dari log';
      return false;
    }
  }
  function recordError(error, module, stageId) {
    const detail = cleanError(error);
    const entry = { id: ++sequence, at: wallNow(), elapsedMs: now(), severity: 'error', module: module || 'unknown', stage: stageId || (latestRunning() && latestRunning().id) || null, ...detail };
    const active = stageId ? stages[stageId] : latestRunning();
    if (active && (active.status === 'running' || active.status === 'pending')) {
      fail(active.id, error, module);
      return errors[errors.length - 1];
    }
    errors.push(entry);
    if (errors.length > 100) errors.shift();
    notify();
    if (!stages.GAME_READY || stages.GAME_READY.status !== 'completed') showFailure(null, detail);
    return entry;
  }
  function recordWarning(error, module) {
    const detail = cleanError(error);
    const active = latestRunning();
    const entry = { id: ++sequence, at: wallNow(), elapsedMs: now(), severity: 'warning', module: module || 'unknown', stage: active ? active.id : null, ...detail };
    errors.push(entry);
    if (errors.length > 100) errors.shift();
    notify();
    return entry;
  }
  function begin(id, module, timeoutMs) {
    const s = stages[id];
    if (!s) throw new Error('Unknown RAFT startup stage: ' + id);
    if (s.status === 'completed' || s.status === 'skipped') return false;
    if (s.status === 'running') return true;
    if (s.timer) clearTimeout(s.timer);
    s.status = 'running'; s.module = module || s.module || 'unknown'; s.startedAt = now(); s.startedWall = wallNow(); s.endedAt = null; s.endedWall = null; s.durationMs = null; s.progress = 0; s.error = null; s.attempts += 1;
    const timeout = Math.max(0, Number(timeoutMs) || s.timeoutMs);
    if (timeout > 0) s.timer = setTimeout(() => fail(id, new Error('Startup timeout setelah ' + timeout + ' ms pada modul ' + s.module), s.module), timeout);
    notify();
    return true;
  }
  function finish(id, status, detail) {
    const s = stages[id];
    if (!s) throw new Error('Unknown RAFT startup stage: ' + id);
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    if (s.status === 'completed' || s.status === 'skipped') return false;
    if (s.status === 'pending') { s.startedAt = now(); s.startedWall = wallNow(); }
    s.endedAt = now(); s.endedWall = wallNow(); s.durationMs = Math.max(0, s.endedAt - s.startedAt); s.progress = 1; s.status = status;
    if (detail && detail.module) s.module = detail.module;
    if (status === 'failed') {
      s.error = cleanError(detail && detail.error !== undefined ? detail.error : detail);
      const entry = { id: ++sequence, at: s.endedWall, elapsedMs: s.endedAt, severity: 'error', stage: id, module: s.module, ...s.error };
      errors.push(entry); if (errors.length > 100) errors.shift();
      showFailure(s, s.error);
    }
    notify();
    return true;
  }
  function complete(id, module) { return finish(id, 'completed', { module }); }
  function skip(id, reason, module) { return finish(id, 'skipped', { module, reason }); }
  function fail(id, error, module) { return finish(id, 'failed', { module, error }); }
  function updateProgress(id, current, total, details) {
    const s = stages[id]; if (!s) throw new Error('Unknown RAFT startup stage: ' + id);
    if (s.status === 'pending') begin(id, details && details.module);
    if (s.status !== 'running') return progress();
    const n = Number(current), d = Number(total);
    s.progress = Number.isFinite(n) && Number.isFinite(d) && d > 0 ? Math.max(0, Math.min(1, n / d)) : 0;
    if (details && details.module) s.module = details.module;
    notify(); return progress();
  }
  const api = Object.freeze({ stages, definitions: DEFINITIONS.map(([id,label,weight,timeoutMs]) => ({ id,label,weight,timeoutMs })), begin, complete, skip, fail, updateProgress, recordError, recordWarning, snapshot, progress, copyLog,
    currentStage() { const s = latestRunning(); return s ? { id: s.id, label: s.label, module: s.module } : null; }
  });
  root.RAFT_STARTUP_DIAGNOSTICS = api;

  root.addEventListener && root.addEventListener('error', event => {
    const target = event && event.target;
    if (target && target !== root && String(target.tagName || '').toUpperCase() === 'SCRIPT') {
      recordError(new Error('Gagal memuat script: ' + String(target.src || target.getAttribute('src') || 'unknown')), 'script-loader', 'SCRIPT_LOADING');
      return;
    }
    if (event && (event.error || event.message)) recordError(event.error || new Error(event.message), 'window.error');
  }, true);
  root.addEventListener && root.addEventListener('unhandledrejection', event => recordError(event && event.reason || new Error('Unhandled promise rejection'), 'window.unhandledrejection'));
  if (root.document) {
    begin('SCRIPT_LOADING', 'game/raft/index.html');
    const loaded = () => complete('SCRIPT_LOADING', 'game/raft/index.html');
    if (root.document.readyState === 'interactive' || root.document.readyState === 'complete') setTimeout(loaded, 0);
    else root.document.addEventListener('DOMContentLoaded', loaded, { once: true });
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
