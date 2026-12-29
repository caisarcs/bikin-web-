'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Core = require('../game/raft/js/error-log-core.js');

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
function findById(node, id) {
  if (node.id === id) return node;
  for (const child of node.children || []) {
    const found = findById(child, id);
    if (found) return found;
  }
  return null;
}
function findByClass(node, className) {
  if (String(node.className || '').split(/\s+/).includes(className)) return node;
  for (const child of node.children || []) {
    const found = findByClass(child, className);
    if (found) return found;
  }
  return null;
}

const storage = new Map();
const windowListeners = Object.create(null);
const documentListeners = Object.create(null);
const body = new FakeNode('body');
const document = {
  readyState: 'complete', body,
  createElement: tag => new FakeNode(tag),
  getElementById: () => null,
  addEventListener(name, callback) { (documentListeners[name] ||= []).push(callback); }
};
const window = {
  RAFT_ERROR_LOG_CORE: Core,
  location: {
    pathname: '/game/raft/', href: 'https://example.test/game/raft/',
    reload() { window.reloadCalled = true; }
  },
  localStorage: {
    getItem(key) { return storage.has(key) ? storage.get(key) : null; },
    setItem(key, value) { storage.set(key, value); }
  },
  addEventListener(name, callback) { (windowListeners[name] ||= []).push(callback); }
};
const fakeConsole = { error() {}, warn() {} };
const context = { window, document, console: fakeConsole, Date, JSON, URL, Blob, navigator: { userAgent: 'test-agent' }, setTimeout, WeakSet };
vm.runInNewContext(fs.readFileSync('game/raft/js/error-logger.js', 'utf8'), context, { filename: 'error-logger.js' });

const screen = findById(body, 'raftErrorScreen');
assert.ok(screen, 'layar error langsung disiapkan bersama UI logger');
assert.equal(body.children.some(node => node.id === 'raftLogToggle'), false, 'logger tidak membuat tombol toolbar/menu');
assert.equal(screen.hidden, true, 'layar error tidak tampil saat tidak ada error baru');
assert.equal(screen.attributes.role, 'alertdialog', 'layar error punya role alertdialog');
assert.equal(screen.attributes['aria-modal'], 'true', 'layar error menandai dialog modal');

fakeConsole.warn('this is only a warning');
assert.equal(screen.hidden, true, 'peringatan tidak memunculkan layar error');

fakeConsole.error(new Error('renderer crashed'));
assert.equal(screen.hidden, false, 'error langsung memunculkan layar penuh');
assert.match(findById(screen, 'raftErrorMessage').textContent, /renderer crashed/);
assert.match(findById(screen, 'raftErrorSource').textContent, /^\/game\/raft\//);
assert.match(findById(screen, 'raftErrorStack').textContent, /renderer crashed/);

findByClass(screen, 'raft-error-dismiss').click();
assert.equal(screen.hidden, true, 'tombol tutup menyembunyikan layar sampai error berikutnya');
fakeConsole.warn('warning after dismissal');
assert.equal(screen.hidden, true, 'warning berikutnya tidak membuka ulang layar error');

(documentListeners.webglcontextlost || []).forEach(callback => callback({ statusMessage: 'GPU context unavailable' }));
assert.equal(screen.hidden, false, 'WebGL context loss langsung memunculkan layar error');
assert.match(findById(screen, 'raftErrorMessage').textContent, /WebGL context lost/);
findByClass(screen, 'raft-error-dismiss').click();

windowListeners.error[0]({ target: window, message: 'script exploded', filename: 'https://example.test/raft.js', error: new Error('script exploded') });
assert.equal(screen.hidden, false, 'runtime error juga langsung memunculkan layar');
assert.match(findById(screen, 'raftErrorMessage').textContent, /script exploded/);

findByClass(screen, 'raft-error-open-log').click();
const logPanel = findById(body, 'raftLogPanel');
assert.equal(screen.hidden, true, 'aksi buka log menyembunyikan layar error');
assert.equal(logPanel.hidden, false, 'aksi buka log membuka panel diagnostik');

fakeConsole.error(new Error('second renderer crash'));
assert.equal(screen.hidden, false, 'error baru memperbarui dan memunculkan kembali layar');
assert.match(findById(screen, 'raftErrorMessage').textContent, /second renderer crash/);
findByClass(screen, 'raft-error-reload').click();
assert.equal(window.reloadCalled, true, 'aksi muat ulang memakai reload halaman');

console.log('raft-error-screen: muncul otomatis, warning tidak memicu, runtime error, detail, dismiss, buka log, dan reload lulus');
