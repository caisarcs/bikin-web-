/* Browser-side Raft diagnostics: catches runtime errors, rejected promises,
   failed resources, WebGL context loss, and existing console.error/warn calls. */
(function (window, document) {
  'use strict';
  if (window.RAFT_ERROR_LOGGER) return;

  const Core = window.RAFT_ERROR_LOG_CORE;
  if (!Core) {
    try { console.error('[RAFT diagnostics] error-log-core.js belum dimuat.'); } catch (_) {}
    return;
  }

  const STORAGE_KEY = 'raft.diagnostics.v1';
  const MAX_VISIBLE = 100;
  let entries = [];
  let panel = null;
  let entryList = null;
  let summaryNode = null;
  let errorScreen = null;
  let errorMessageNode = null;
  let errorSourceNode = null;
  let errorStackNode = null;
  let errorStackDetails = null;
  let visibleErrorEntry = null;
  let pendingError = null;
  let isOpen = false;
  let writeFailed = false;
  let serial = 0;
  const originalConsole = {};

  try { entries = Core.parseStored(window.localStorage.getItem(STORAGE_KEY)); } catch (_) { entries = []; }

  function pageSource(value) {
    if (!value) return window.location && window.location.pathname ? window.location.pathname : '';
    try { return new URL(String(value), window.location.href).pathname; }
    catch (_) { return String(value).split(/[?#]/)[0].slice(0, 240); }
  }

  function persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
      writeFailed = false;
    } catch (_) { writeFailed = true; }
  }

  function showErrorScreen(entry) {
    if (!errorScreen || !entry) {
      pendingError = entry || pendingError;
      return;
    }
    visibleErrorEntry = entry;
    errorMessageNode.textContent = entry.message || 'Terjadi error yang tidak memiliki pesan.';
    errorSourceNode.textContent = (entry.source || pageSource()) + ' · ' + entry.timestamp;
    errorStackNode.textContent = entry.stack || 'Stack trace tidak tersedia untuk error ini.';
    errorStackDetails.hidden = !entry.stack;
    errorScreen.hidden = false;
    errorScreen.dataset.errorId = entry.id;
    pendingError = null;
  }

  function hideErrorScreen() {
    if (errorScreen) errorScreen.hidden = true;
  }

  function record(level, type, message, stack, source) {
    const now = Date.now();
    serial += 1;
    entries = Core.append(entries, {
      id: String(now) + '-' + String(serial),
      timestamp: new Date(now).toISOString(),
      level,
      type,
      message: message || '(empty log)',
      stack: stack || '',
      source: pageSource(source)
    });
    persist();
    updateBadge();
    if (isOpen) renderEntries();
    if (level === 'error') showErrorScreen(entries[entries.length - 1]);
  }

  function errorParts(value) {
    const values = Array.isArray(value) ? value : [value];
    const error = values.find(item => item && typeof item === 'object' && typeof item.stack === 'string');
    return {
      message: Core.formatArgs(values),
      stack: error ? Core.redactText(error.stack).slice(0, Core.MAX_STACK) : ''
    };
  }

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function makeAction(label, className, handler) {
    const button = create('button', className || 'raft-log-action', label);
    button.type = 'button';
    button.addEventListener('click', handler);
    return button;
  }

  async function writeClipboard(value) {
    const clipboard = window.navigator && window.navigator.clipboard;
    if (clipboard && typeof clipboard.writeText === 'function') {
      try {
        await clipboard.writeText(value);
        return true;
      } catch (_) { /* Continue to the legacy browser fallback. */ }
    }

    let textarea = null;
    try {
      textarea = create('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.setAttribute('aria-hidden', 'true');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      if (typeof textarea.focus === 'function') textarea.focus();
      if (typeof textarea.select === 'function') textarea.select();
      if (typeof textarea.setSelectionRange === 'function') textarea.setSelectionRange(0, textarea.value.length);
      return typeof document.execCommand === 'function' && !!document.execCommand('copy');
    } catch (_) {
      return false;
    } finally {
      if (textarea && typeof textarea.remove === 'function') textarea.remove();
      else if (textarea && textarea.parentNode) textarea.parentNode.removeChild(textarea);
    }
  }

  async function copyRows(button, rows, idleLabel) {
    if (!button) return false;
    const payload = Core.formatForClipboard(rows, pageSource());
    button.disabled = true;
    button.textContent = 'Menyalin...';
    const copied = await writeClipboard(payload);
    button.disabled = false;
    button.textContent = copied ? 'Tersalin ✓' : 'Gagal menyalin';
    button.title = copied ? 'Log berhasil disalin ke clipboard.' : 'Clipboard tidak tersedia. Coba gunakan Ekspor JSON.';
    setTimeout(() => {
      button.textContent = idleLabel;
      button.title = '';
    }, 1800);
    return copied;
  }

  function updateBadge() {
    const counts = Core.summarize(entries);
    if (summaryNode) summaryNode.textContent = counts.errors + ' error · ' + counts.warnings + ' peringatan · ' + counts.total + ' catatan' + (writeFailed ? ' · penyimpanan lokal gagal' : '');
  }

  function renderEntries() {
    if (!entryList) return;
    while (entryList.firstChild) entryList.removeChild(entryList.firstChild);
    const latest = entries.slice(-MAX_VISIBLE).reverse();
    if (!latest.length) {
      entryList.appendChild(create('p', 'raft-log-empty', 'Belum ada error atau peringatan. Kalau terjadi error, catatannya muncul di sini.'));
      return;
    }
    latest.forEach(row => {
      const item = create('article', 'raft-log-item raft-log-' + row.level);
      const meta = create('div', 'raft-log-meta', new Date(row.timestamp).toLocaleString());
      const label = create('span', 'raft-log-level', row.level.toUpperCase() + ' · ' + row.type);
      const message = create('pre', 'raft-log-message', row.message);
      item.appendChild(label);
      item.appendChild(meta);
      item.appendChild(message);
      if (row.source) item.appendChild(create('div', 'raft-log-source', row.source));
      if (row.stack) {
        const details = create('details', 'raft-log-details');
        details.appendChild(create('summary', '', 'Detail / stack trace'));
        details.appendChild(create('pre', 'raft-log-stack', row.stack));
        item.appendChild(details);
      }
      entryList.appendChild(item);
    });
  }

  function exportLogs() {
    const payload = {
      app: 'Raft Survival',
      exportedAt: new Date().toISOString(),
      page: pageSource(),
      userAgent: String(navigator.userAgent || '').slice(0, 300),
      counts: Core.summarize(entries),
      entries
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = create('a');
    link.href = url;
    link.download = 'raft-error-log-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function clearLogs() {
    entries = [];
    persist();
    updateBadge();
    renderEntries();
  }

  function setOpen(next) {
    isOpen = !!next;
    if (!panel) return;
    panel.hidden = !isOpen;
    if (isOpen) renderEntries();
  }

  function mountErrorScreen() {
    if (errorScreen || !document.body) return;
    errorScreen = create('section', 'raft-error-screen');
    errorScreen.id = 'raftErrorScreen';
    errorScreen.hidden = true;
    errorScreen.setAttribute('role', 'alertdialog');
    errorScreen.setAttribute('aria-modal', 'true');
    errorScreen.setAttribute('aria-labelledby', 'raftErrorTitle');
    errorScreen.setAttribute('aria-describedby', 'raftErrorMessage');
    errorScreen.setAttribute('tabindex', '-1');

    const card = create('div', 'raft-error-card');
    const eyebrow = create('div', 'raft-error-eyebrow', 'RAFT SURVIVAL · DIAGNOSTIK');
    const title = create('h2', 'raft-error-title', 'Terjadi kesalahan');
    title.id = 'raftErrorTitle';
    errorMessageNode = create('pre', 'raft-error-message');
    errorMessageNode.id = 'raftErrorMessage';
    errorSourceNode = create('div', 'raft-error-source');
    errorSourceNode.id = 'raftErrorSource';
    errorStackDetails = create('details', 'raft-error-details');
    const stackSummary = create('summary', '', 'Lihat detail teknis / stack trace');
    errorStackNode = create('pre', 'raft-error-stack');
    errorStackNode.id = 'raftErrorStack';
    errorStackDetails.appendChild(stackSummary);
    errorStackDetails.appendChild(errorStackNode);

    const actions = create('div', 'raft-error-actions');
    actions.appendChild(makeAction('Buka log lengkap', 'raft-error-open-log', () => {
      hideErrorScreen();
      setOpen(true);
    }));
    const copyCurrentError = makeAction('Salin error', 'raft-error-copy', () =>
      copyRows(copyCurrentError, visibleErrorEntry ? [visibleErrorEntry] : [], 'Salin error'));
    actions.appendChild(copyCurrentError);
    actions.appendChild(makeAction('Tutup layar', 'raft-error-dismiss', hideErrorScreen));
    actions.appendChild(makeAction('Muat ulang', 'raft-error-reload', () => {
      if (window.location && typeof window.location.reload === 'function') window.location.reload();
    }));

    card.appendChild(eyebrow);
    card.appendChild(title);
    card.appendChild(create('p', 'raft-error-help', 'Game mendeteksi error. Catatan teknis disimpan di panel LOG agar bisa diperiksa atau diekspor.'));
    card.appendChild(errorMessageNode);
    card.appendChild(errorSourceNode);
    card.appendChild(errorStackDetails);
    card.appendChild(actions);
    errorScreen.appendChild(card);
    document.body.appendChild(errorScreen);
  }

  function mountUI() {
    if (panel || !document.body) return;
    panel = create('section', 'raft-log-panel');
    panel.id = 'raftLogPanel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Log diagnostik Raft');

    const header = create('div', 'raft-log-header');
    const heading = create('strong', '', 'LOG DIAGNOSTIK RAFT');
    const close = makeAction('Tutup', 'raft-log-close', () => setOpen(false));
    header.appendChild(heading);
    header.appendChild(close);
    panel.appendChild(header);

    summaryNode = create('div', 'raft-log-summary', '0 error · 0 peringatan · 0 catatan');
    panel.appendChild(summaryNode);

    const actions = create('div', 'raft-log-actions');
    actions.appendChild(makeAction('Ekspor JSON', 'raft-log-action', exportLogs));
    const copyAllLogs = makeAction('Salin semua log', 'raft-log-action raft-log-copy', () =>
      copyRows(copyAllLogs, entries.slice(), 'Salin semua log'));
    actions.appendChild(copyAllLogs);
    actions.appendChild(makeAction('Hapus log', 'raft-log-action raft-log-clear', clearLogs));
    panel.appendChild(actions);

    entryList = create('div', 'raft-log-entries');
    panel.appendChild(entryList);
    document.body.appendChild(panel);
    mountErrorScreen();
    updateBadge();
    renderEntries();
    if (pendingError) showErrorScreen(pendingError);
  }

  ['error', 'warn'].forEach(method => {
    const original = typeof console[method] === 'function' ? console[method] : function () {};
    originalConsole[method] = original;
    console[method] = function () {
      try { original.apply(console, arguments); } catch (_) {}
      try {
        const parts = errorParts(Array.from(arguments));
        record(method === 'error' ? 'error' : 'warn', 'console.' + method, parts.message, method === 'error' ? parts.stack : '', pageSource());
      } catch (_) {}
    };
  });

  window.addEventListener('error', event => {
    try {
      const target = event && event.target;
      if (target && target !== window) {
        const tag = String(target.tagName || 'resource').toLowerCase();
        const resource = target.src || target.href || '';
        record('error', 'resource-load', 'Gagal memuat ' + tag + (resource ? ': ' + pageSource(resource) : ''), '', resource);
        return;
      }
      const message = event && event.message ? event.message : 'JavaScript runtime error';
      const stack = event && event.error && event.error.stack ? event.error.stack : '';
      record('error', 'window.error', message, stack, event && event.filename);
    } catch (_) {}
  }, true);

  window.addEventListener('unhandledrejection', event => {
    try {
      const parts = errorParts(event && event.reason);
      record('error', 'unhandledrejection', parts.message, parts.stack, pageSource());
    } catch (_) {}
  });

  document.addEventListener('webglcontextlost', event => {
    record('error', 'webgl-context', 'WebGL context lost' + (event && event.statusMessage ? ': ' + event.statusMessage : ''), '', pageSource());
  }, true);
  document.addEventListener('webglcontextrestored', () => {
    record('info', 'webgl-context', 'WebGL context restored', '', pageSource());
  }, true);
  window.addEventListener('offline', () => record('warn', 'network', 'Koneksi jaringan terputus.', '', pageSource()));
  window.addEventListener('online', () => record('info', 'network', 'Koneksi jaringan kembali tersedia.', '', pageSource()));

  window.RAFT_ERROR_LOGGER = Object.freeze({
    record,
    getEntries: () => entries.slice(),
    clear: clearLogs,
    export: exportLogs,
    open: () => setOpen(true),
    close: () => setOpen(false),
    dismissErrorScreen: hideErrorScreen,
    isErrorScreenVisible: () => !!(errorScreen && !errorScreen.hidden),
    getSummary: () => Core.summarize(entries)
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI, { once: true });
  else mountUI();
})(window, document);
