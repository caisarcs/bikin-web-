'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Core = require('../game/raft/js/error-log-core.js');

assert.equal(typeof Core.formatForClipboard, 'function', 'core menyediakan formatter log untuk clipboard');
const formatted = Core.formatForClipboard([{
  timestamp: '2026-12-29T12:00:00.000Z', level: 'error', type: 'window.error',
  message: 'TypeError: recipe missing', source: '/game/raft/js/item-recipes-core.js',
  stack: 'TypeError: recipe missing\n    at item-recipes-core.js:26:32'
}], '/game/raft/');
assert.match(formatted, /TypeError: recipe missing/);
assert.match(formatted, /item-recipes-core\.js:26:32/);
assert.match(formatted, /2026-12-29T12:00:00\.000Z/);
assert.match(Core.formatForClipboard([{ message: 'token=should-not-leak' }]), /\[REDACTED\]/);
assert.doesNotMatch(Core.formatForClipboard([{ message: 'token=should-not-leak' }]), /should-not-leak/);

class FakeNode {
  constructor(tagName) {
    this.tagName = String(tagName || 'div').toUpperCase();
    this.children = [];
    this.listeners = Object.create(null);
    this.style = {};
    this.dataset = {};
    this.attributes = {};
    this.hidden = false;
    this.disabled = false;
    this.textContent = '';
    this.value = '';
    this.className = '';
    this.id = '';
    this.parentNode = null;
    this.firstChild = null;
  }
  appendChild(node) { node.parentNode = this; this.children.push(node); this.firstChild = this.children[0] || null; return node; }
  removeChild(node) { this.children = this.children.filter(child => child !== node); node.parentNode = null; this.firstChild = this.children[0] || null; return node; }
  addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); this.removed = true; }
  select() { this.selected = true; }
  setSelectionRange(start, end) { this.selection = [start, end]; }
  click() { return Promise.all((this.listeners.click || []).map(callback => callback({ target: this }))); }
}
function findByText(root, text) {
  if (root.textContent === text) return root;
  for (const child of root.children || []) {
    const found = findByText(child, text);
    if (found) return found;
  }
  return null;
}
function createEnvironment(clipboardAvailable) {
  const body = new FakeNode('body');
  const listeners = { window: Object.create(null), document: Object.create(null) };
  const copied = [];
  const navigator = { userAgent: 'test-agent' };
  if (clipboardAvailable) navigator.clipboard = { async writeText(value) { copied.push(value); } };
  const document = {
    readyState: 'complete', body, activeElement: body,
    createElement: tag => new FakeNode(tag),
    getElementById: () => null,
    addEventListener(name, callback) { (listeners.document[name] ||= []).push(callback); },
    execCommand(command) {
      assert.equal(command, 'copy');
      const textarea = body.children.find(node => node.tagName === 'TEXTAREA');
      assert.ok(textarea && textarea.selected, 'fallback memilih textarea berisi log');
      copied.push(textarea.value);
      return true;
    }
  };
  const window = {
    RAFT_ERROR_LOG_CORE: Core,
    location: { pathname: '/game/raft/', href: 'https://example.test/game/raft/' },
    navigator,
    localStorage: { getItem: () => null, setItem() {} },
    addEventListener(name, callback) { (listeners.window[name] ||= []).push(callback); }
  };
  const context = { window, document, console: { error() {}, warn() {} }, Date, JSON, URL, Blob,
    navigator, setTimeout, WeakSet };
  vm.runInNewContext(fs.readFileSync('game/raft/js/error-logger.js', 'utf8'), context, { filename: 'error-logger.js' });
  return { body, window, listeners, copied };
}

(async () => {
  const modern = createEnvironment(true);
  modern.window.RAFT_ERROR_LOGGER.record('error', 'test', 'TypeError: copied error', 'at example.js:1:2', '/game/raft/js/example.js');
  assert.equal(modern.body.children.some(node => node.id === 'raftLogToggle'), false, 'logger tidak membuat tombol toolbar');
  const panelCopy = findByText(modern.body, 'Salin semua log');
  const errorCopy = findByText(modern.body, 'Salin error');
  assert.ok(panelCopy, 'panel menyediakan tombol Salin semua log');
  assert.ok(errorCopy, 'layar error menyediakan tombol Salin error');
  await panelCopy.click();
  assert.match(modern.copied[0], /TypeError: copied error/);
  assert.match(modern.copied[0], /at example\.js:1:2/);
  await errorCopy.click();
  assert.match(modern.copied[1], /TypeError: copied error/);

  const legacy = createEnvironment(false);
  legacy.window.RAFT_ERROR_LOGGER.record('error', 'test', 'fallback copy works', 'at legacy.js:4:5', '/legacy.js');
  const fallbackCopy = findByText(legacy.body, 'Salin semua log');
  await fallbackCopy.click();
  assert.match(legacy.copied[0], /fallback copy works/);
  assert.ok(!legacy.body.children.some(node => node.tagName === 'TEXTAREA'), 'textarea fallback dibersihkan setelah menyalin');
  console.log('raft-error-log-copy: formatter, privacy redaction, clipboard API, fallback, and error-screen copy PASS');
})().catch(error => { console.error(error); process.exitCode = 1; });
