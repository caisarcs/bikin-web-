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
  let toggle = null;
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
  }

  function errorParts(value) {
    if (value && typeof value === 'object') {
      return {
        message: Core.formatArgs([value]),
        stack: typeof value.stack === 'string' ? Core.redactText(value.stack).slice(0, Core.MAX_STACK) : ''
      };
    }
    return { message: Core.formatArgs([value]), stack: '' };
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

  function updateBadge() {
    if (!toggle) return;
    const counts = Core.summarize(entries);
    toggle.textContent = 'LOG ' + (counts.errors || counts.warnings ? counts.errors + counts.warnings : '0');
    toggle.setAttribute('aria-label', 'Buka log error: ' + counts.errors + ' error, ' + counts.warnings + ' peringatan');
    toggle.title = 'Log diagnostik — ' + counts.errors + ' error, ' + counts.warnings + ' peringatan (F9)';
    toggle.dataset.hasErrors = counts.errors > 0 ? 'true' : 'false';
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

  function mountUI() {
    if (panel || !document.body) return;
    toggle = document.getElementById('raftLogToggle');
    if (!toggle) {
      toggle = create('button', 'ib raft-log-toggle', 'LOG 0');
      toggle.id = 'raftLogToggle';
      document.body.appendChild(toggle);
    }
    toggle.type = 'button';
    toggle.addEventListener('click', () => setOpen(!isOpen));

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
    actions.appendChild(makeAction('Hapus log', 'raft-log-action raft-log-clear', clearLogs));
    panel.appendChild(actions);

    entryList = create('div', 'raft-log-entries');
    panel.appendChild(entryList);
    document.body.appendChild(panel);
    updateBadge();
    renderEntries();
  }

  ['error', 'warn'].forEach(method => {
    const original = typeof console[method] === 'function' ? console[method] : function () {};
    originalConsole[method] = original;
    console[method] = function () {
      try { original.apply(console, arguments); } catch (_) {}
      try { record(method === 'error' ? 'error' : 'warn', 'console.' + method, Core.formatArgs(arguments), '', pageSource()); } catch (_) {}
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

  document.addEventListener('keydown', event => {
    if (!event || event.key !== 'F9' || event.repeat) return;
    const target = event.target;
    if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName || '')) return;
    event.preventDefault();
    setOpen(!isOpen);
  });

  window.RAFT_ERROR_LOGGER = Object.freeze({
    record,
    getEntries: () => entries.slice(),
    clear: clearLogs,
    export: exportLogs,
    open: () => setOpen(true),
    close: () => setOpen(false),
    getSummary: () => Core.summarize(entries)
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI, { once: true });
  else mountUI();
})(window, document);
