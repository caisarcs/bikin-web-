'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const scriptPaths = Array.from(startup.matchAll(/["'](\.\/js\/[^"']+|\.\/assets\/vendor\/[^"']+|\.\/shaders\/[^"']+)["']/g), match => match[1]);
assert.match(html, /startup-auth\.js/, 'bootstrap auth menjadi pemuat modul browser');
const relevant = new Set(['./js/items.js', './js/item-system-core.js', './js/torch-core.js', './js/item-recipes-core.js']);
const orderedPaths = scriptPaths.filter(src => relevant.has(src));

assert.ok(orderedPaths.indexOf('./js/torch-core.js') < orderedPaths.indexOf('./js/item-recipes-core.js'),
  'torch-core.js harus dimuat sebelum item-recipes-core.js di browser');

const browser = { console };
browser.window = browser;
vm.createContext(browser);
for (const src of orderedPaths) {
  const filename = path.join(root, 'game/raft', src.replace(/^\.\//, ''));
  vm.runInContext(fs.readFileSync(filename, 'utf8'), browser, { filename });
}

assert.ok(browser.RAFT_TORCH && browser.RAFT_TORCH.recipe, 'metadata resep obor sudah tersedia saat katalog resep diproses');
assert.deepEqual({ ...browser.RAFT_ITEM_SYSTEM.recipes().obor.cost }, { kayu: 3, daun: 2, plastik: 1 });
assert.equal(browser.RAFT_ITEM_RECIPES.find('obor').out, 'obor');
console.log('raft-item-recipes-load-order: browser script order and torch recipe registration PASS');
