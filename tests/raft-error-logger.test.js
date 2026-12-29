'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Core = require('../game/raft/js/error-log-core.js');

const coreSource = 'game/raft/js/error-log-core.js';
const loggerSource = 'game/raft/js/error-logger.js';
assert.equal(Core.MAX_ENTRIES, 250);
assert.match(Core.formatArgs([{ token: 'private-value', ok: true }]), /\[REDACTED\]/);
assert.doesNotMatch(Core.formatArgs([{ token: 'private-value', ok: true }]), /private-value/);
assert.match(Core.formatArgs(['Authorization: Bearer abc123']), /\[REDACTED\]/i);
let capped = [];
for (let i = 0; i < 270; i++) capped = Core.append(capped, { level: 'error', message: 'E' + i });
assert.equal(capped.length, 250, 'riwayat dibatasi 250 entri');
assert.equal(capped[0].message, 'E20');
assert.deepEqual(Core.summarize([{ level: 'error' }, { level: 'warn' }, { level: 'info' }]),
  { errors: 1, warnings: 1, info: 1, total: 3 });

class FakeNode {
  constructor(tagName) {
    this.tagName = String(tagName || 'div').toUpperCase();
    this.children = [];
    this.listeners = Object.create(null);
    this.style = {};
    this.dataset = {};
    this.attributes = {};
    this.hidden = false;
    this.textContent = '';
    this.className = '';
    this.id = '';
    this.firstChild = null;
  }
  appendChild(node) { this.children.push(node); this.firstChild = this.children[0] || null; return node; }
  removeChild(node) { this.children = this.children.filter(child => child !== node); this.firstChild = this.children[0] || null; return node; }
  addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  remove() { this.removed = true; }
  click() { (this.listeners.click || []).forEach(callback => callback({ target: this })); }
}

const storage = new Map();
const windowListeners = Object.create(null);
const documentListeners = Object.create(null);
const body = new FakeNode('body');
const toggle = new FakeNode('button');
toggle.id = 'raftLogToggle';
const document = {
  readyState: 'complete',
  body,
  createElement: tag => new FakeNode(tag),
  getElementById: id => id === 'raftLogToggle' ? toggle : null,
  addEventListener(name, callback) { (documentListeners[name] ||= []).push(callback); }
};
const window = {
  RAFT_ERROR_LOG_CORE: Core,
  location: { pathname: '/game/raft/', href: 'https://example.test/game/raft/' },
  localStorage: {
    getItem(key) { return storage.has(key) ? storage.get(key) : null; },
    setItem(key, value) { storage.set(key, value); }
  },
  addEventListener(name, callback) { (windowListeners[name] ||= []).push(callback); }
};
const originalCalls = [];
const fakeConsole = {
  error(...args) { originalCalls.push(['error', ...args]); },
  warn(...args) { originalCalls.push(['warn', ...args]); }
};
const context = { window, document, console: fakeConsole, Date, JSON, URL, Blob, navigator: { userAgent: 'test-agent' }, setTimeout, WeakSet };
vm.runInNewContext(fs.readFileSync(loggerSource, 'utf8'), context, { filename: loggerSource });
const logger = window.RAFT_ERROR_LOGGER;
assert.ok(logger, 'logger terpasang sebelum game berjalan');
assert.equal(body.children.length, 1, 'panel log berhasil dipasang ke dokumen');

fakeConsole.error(new Error('renderer failed'));
fakeConsole.warn('preset', { value: 'low' });
assert.equal(originalCalls.length, 2, 'console asli tetap dipanggil');
assert.equal(logger.getSummary().errors, 1);
assert.equal(logger.getSummary().warnings, 1);

windowListeners.error[0]({
  target: window,
  message: 'script crashed',
  filename: 'https://example.test/game/raft/js/world.js?token=do-not-save',
  error: new Error('script stack')
});
windowListeners.unhandledrejection[0]({ reason: new Error('promise failed') });
windowListeners.error[0]({ target: { tagName: 'SCRIPT', src: 'https://cdn.test/three.js?api_key=do-not-save' } });
documentListeners.webglcontextlost[0]({ statusMessage: 'GPU reset' });
documentListeners.webglcontextrestored[0]();
windowListeners.offline[0]();
windowListeners.online[0]();

const rows = logger.getEntries();
assert.ok(rows.some(row => row.type === 'window.error' && row.source === '/game/raft/js/world.js'));
assert.ok(rows.some(row => row.type === 'unhandledrejection'));
assert.ok(rows.some(row => row.type === 'resource-load' && row.source === '/three.js'));
assert.ok(rows.some(row => row.type === 'webgl-context' && row.level === 'error'));
assert.ok(rows.some(row => row.type === 'network' && row.level === 'warn'));
assert.doesNotMatch(JSON.stringify(rows), /do-not-save/);
assert.ok(storage.has('raft.diagnostics.v1'), 'log tersimpan ke localStorage');

const keyHandler = documentListeners.keydown[0];
let prevented = false;
keyHandler({ key: 'F9', repeat: false, target: { tagName: 'BODY' }, preventDefault() { prevented = true; } });
assert.equal(prevented, true, 'F9 mencegah aksi browser default');
assert.equal(body.children[0].hidden, false, 'F9 membuka panel diagnostik');

toggle.click();
assert.equal(body.children[0].hidden, true, 'tombol toolbar menutup panel');
logger.clear();
assert.equal(logger.getEntries().length, 0, 'API clear menghapus riwayat');
assert.equal(logger.getSummary().total, 0);

console.log('raft-error-logger: sanitasi, batas riwayat, console, runtime, promise, resource, WebGL, jaringan, F9, dan clear lulus');
