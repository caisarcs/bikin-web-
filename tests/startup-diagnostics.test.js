'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class FakeElement {
  constructor() { this.style = {}; this.handlers = {}; this.children = []; this.attributes = {}; this.classList = { add(){}, remove(){} }; this.isConnected = true; this.textContent = ''; this.value = ''; }
  set innerHTML(value) {
    this._html = value;
    this._query = new Map(['[data-stage]','[data-message]','[data-details]','[data-copy]','[data-reload]'].map(key => [key, new FakeElement()]));
  }
  get innerHTML() { return this._html || ''; }
  appendChild(child) { this.children.push(child); child.parentNode = this; return child; }
  addEventListener(type, fn) { this.handlers[type] = fn; }
  setAttribute(name, value) { this.attributes[name] = value; }
  querySelector(selector) { return this._query?.get(selector) || new FakeElement(); }
  remove() { this.isConnected = false; }
  select() {}
}

const listeners = Object.create(null);
const documentListeners = Object.create(null);
const timers = new Map();
let nextTimer = 1;
let time = 100;
let reloads = 0;
let copied = '';
const document = {
  readyState: 'loading',
  head: new FakeElement(),
  body: new FakeElement(),
  documentElement: new FakeElement(),
  createElement() { return new FakeElement(); },
  addEventListener(type, fn) { documentListeners[type] = fn; },
  execCommand() { return true; }
};
const root = {
  document,
  location: { href: 'http://localhost/game/raft/', reload() { reloads += 1; } },
  navigator: { userAgent: 'startup-diagnostics-test', clipboard: { async writeText(value) { copied = value; } } },
  performance: { now() { return time; } },
  addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
  dispatchEvent() { return true; }
};
const context = {
  window: root,
  document,
  CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
  setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { fn, ms }); return id; },
  clearTimeout(id) { timers.delete(id); },
  Date,
  Error,
  JSON,
  Math,
  console
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../game/raft/js/startup-diagnostics.js'), 'utf8'), context, { filename: 'startup-diagnostics.js' });
const diagnostics = root.RAFT_STARTUP_DIAGNOSTICS;
assert.ok(diagnostics, 'startup diagnostics must publish a browser API');

// SCRIPT_LOADING completes from the actual DOMContentLoaded event.
documentListeners.DOMContentLoaded();
assert.equal(diagnostics.stages.SCRIPT_LOADING.status, 'completed');

// Progress is computed from completed and real in-flight work, not an arbitrary percentage.
diagnostics.begin('RUNTIME_INITIALIZATION', 'test:runtime', 5000);
time += 25;
diagnostics.updateProgress('RUNTIME_INITIALIZATION', 1, 4, { module: 'test:runtime' });
assert.equal(diagnostics.stages.RUNTIME_INITIALIZATION.status, 'running');
assert.ok(diagnostics.progress().percent > 5 && diagnostics.progress().percent < 15);
diagnostics.complete('RUNTIME_INITIALIZATION', 'test:runtime');
assert.equal(diagnostics.stages.RUNTIME_INITIALIZATION.status, 'completed');

// A skipped stage is accounted for as intentionally inapplicable.
diagnostics.skip('ENGINE_INITIALIZATION', 'The test marks this stage as an explicit skip.', 'test');
assert.equal(diagnostics.stages.ENGINE_INITIALIZATION.status, 'skipped');

// Stage timeouts are real timers that fail with module identity and a useful stack.
diagnostics.begin('SAVE_RESTORE', 'test:save-restore', 17);
const timeout = [...timers.entries()].find(([, value]) => value.ms === 17);
assert.ok(timeout, 'stage timeout timer must be scheduled');
time += 18;
timers.delete(timeout[0]);
timeout[1].fn();
assert.equal(diagnostics.stages.SAVE_RESTORE.status, 'failed');
assert.equal(diagnostics.stages.SAVE_RESTORE.module, 'test:save-restore');
assert.match(diagnostics.stages.SAVE_RESTORE.error.message, /timeout/);
assert.ok(diagnostics.stages.SAVE_RESTORE.endedAt >= diagnostics.stages.SAVE_RESTORE.startedAt);
assert.equal(diagnostics.snapshot().errors.filter(item => item.stage === 'SAVE_RESTORE').length, 1, 'a stage timeout must be recorded exactly once');

diagnostics.recordError(new Error('island module failed'), 'test:island-module', 'WORLD_INITIALIZATION');
assert.equal(diagnostics.stages.WORLD_INITIALIZATION.status, 'failed');
assert.equal(diagnostics.snapshot().errors.filter(item => item.stage === 'WORLD_INITIALIZATION').length, 1, 'module errors must be recorded exactly once');
diagnostics.recordWarning(new Error('optional visual task'), 'test:optional-visual');
assert.equal(diagnostics.snapshot().errors.at(-1).severity, 'warning', 'recoverable warnings must be retained without failing a stage');

const overlay = document.body.children.find(item => item.id === 'raftStartupFailure');
assert.ok(overlay, 'fatal startup failure must show the diagnostic overlay');
assert.equal(overlay.style.display, 'grid');
const details = overlay.querySelector('[data-details]').textContent;
assert.match(details, /SAVE_RESTORE/);
assert.match(details, /test:save-restore/);

(async () => {
  await diagnostics.copyLog();
  assert.match(copied, /"SAVE_RESTORE"/);
  overlay.querySelector('[data-reload]').handlers.click();
  assert.equal(reloads, 1, 'recovery action must request a reload without deleting save data');
  assert.equal(diagnostics.snapshot().stages.length, 11);
  console.log('startup-diagnostics: stage lifecycle, real progress, timestamps, module/error trace, timeout, copy log and reload recovery PASS');
})().catch(error => { console.error(error); process.exitCode = 1; });
