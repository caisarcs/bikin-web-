/* Pure helpers for the in-game diagnostic log. No DOM, browser, or Three.js dependency. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RAFT_ERROR_LOG_CORE = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MAX_ENTRIES = 250;
  const MAX_MESSAGE = 2400;
  const MAX_STACK = 5000;
  const SECRET_KEY = /(?:token|password|passwd|secret|authorization|cookie|credential|api[_-]?key|session)/i;
  const SECRET_TEXT = /((?:authorization\s*[:=]\s*)(?:bearer\s+)?|(?:access[_-]?token|refresh[_-]?token|token|password|passwd|secret|api[_-]?key|cookie|session)\s*[:=]\s*)(["']?)[^\s,;&"']+/gi;

  function redactText(value) {
    return String(value == null ? '' : value)
      .replace(SECRET_TEXT, '$1$2[REDACTED]')
      .slice(0, MAX_MESSAGE);
  }

  function safeValue(value, depth, seen) {
    if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
    if (typeof value === 'string') return redactText(value);
    if (typeof value === 'bigint') return String(value) + 'n';
    if (typeof value === 'function') return '[Function' + (value.name ? ': ' + value.name : '') + ']';
    if (typeof value !== 'object') return String(value);
    if (depth > 4) return '[Nested object omitted]';
    if (seen.has(value)) return '[Circular]';
    seen.add(value);

    if (value instanceof Error || (typeof value.message === 'string' && (typeof value.stack === 'string' || typeof value.name === 'string'))) {
      return {
        name: redactText(value.name || 'Error').slice(0, 120),
        message: redactText(value.message || String(value)),
        stack: typeof value.stack === 'string' ? redactText(value.stack).slice(0, MAX_STACK) : ''
      };
    }

    if (Array.isArray(value)) return value.slice(0, 30).map(item => safeValue(item, depth + 1, seen));
    const result = {};
    let count = 0;
    for (const key of Object.keys(value)) {
      if (count++ >= 40) { result.__truncated__ = true; break; }
      if (SECRET_KEY.test(key)) result[key] = '[REDACTED]';
      else {
        try { result[key] = safeValue(value[key], depth + 1, seen); }
        catch (_) { result[key] = '[Unreadable]'; }
      }
    }
    return result;
  }

  function formatArgs(args) {
    return Array.from(args || []).map(value => {
      const safe = safeValue(value, 0, new WeakSet());
      if (typeof safe === 'string') return safe;
      try { return JSON.stringify(safe); }
      catch (_) { return '[Unserializable value]'; }
    }).join(' ').slice(0, MAX_MESSAGE);
  }

  function normalizeEntry(entry) {
    const source = entry && typeof entry === 'object' ? entry : {};
    const level = source.level === 'warn' || source.level === 'info' ? source.level : 'error';
    return {
      id: String(source.id || ''),
      timestamp: String(source.timestamp || new Date().toISOString()).slice(0, 40),
      level,
      type: redactText(source.type || 'runtime').slice(0, 80),
      message: redactText(source.message || '(empty log)'),
      stack: redactText(source.stack || '').slice(0, MAX_STACK),
      source: redactText(source.source || '').slice(0, 240)
    };
  }

  function append(entries, entry, limit) {
    const max = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 1000) : MAX_ENTRIES;
    const base = Array.isArray(entries) ? entries.slice(-(max - 1)) : [];
    base.push(normalizeEntry(entry));
    return base.slice(-max);
  }

  function parseStored(raw) {
    if (typeof raw !== 'string' || !raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.slice(-MAX_ENTRIES).map(normalizeEntry);
    } catch (_) { return []; }
  }

  function summarize(entries) {
    const rows = Array.isArray(entries) ? entries : [];
    return rows.reduce((summary, row) => {
      if (row && row.level === 'error') summary.errors++;
      else if (row && row.level === 'warn') summary.warnings++;
      else summary.info++;
      return summary;
    }, { errors: 0, warnings: 0, info: 0, total: rows.length });
  }

  function formatForClipboard(entries, page) {
    const rows = (Array.isArray(entries) ? entries : []).map(normalizeEntry);
    const output = [
      'RAFT SURVIVAL - LOG DIAGNOSTIK',
      'Halaman: ' + redactText(page || ''),
      'Jumlah catatan: ' + rows.length,
      ''
    ];
    rows.forEach((row, index) => {
      output.push('[' + row.timestamp + '] ' + row.level.toUpperCase() + ' - ' + row.type);
      output.push('Pesan: ' + row.message);
      if (row.source) output.push('Sumber: ' + row.source);
      if (row.stack) output.push('Stack trace:\n' + row.stack);
      if (index < rows.length - 1) output.push('');
    });
    return output.join('\n').slice(0, 500000);
  }

  return Object.freeze({ MAX_ENTRIES, MAX_MESSAGE, MAX_STACK, redactText, safeValue, formatArgs, normalizeEntry, append, parseStored, summarize, formatForClipboard });
});
