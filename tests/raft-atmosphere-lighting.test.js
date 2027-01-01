'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../game/raft/js/atmosphere-lighting-core.js');

assert.ok(api && typeof api.evaluate === 'function', 'pure atmosphere lighting API is available');
const noon = api.evaluate({ sunElevation: .85, cloudCoverage: .18, rain: 0, fog: 0, coarse: false });
const sunrise = api.evaluate({ sunElevation: .035, cloudCoverage: .58, rain: 0, fog: .00008, coarse: false });
const storm = api.evaluate({ sunElevation: .08, cloudCoverage: 1, rain: 1, fog: .00022, coarse: false });
const mobile = api.evaluate({ sunElevation: .035, cloudCoverage: .58, rain: 0, fog: .00008, coarse: true });

for (const state of [noon, sunrise, storm, mobile]) {
  for (const [key, value] of Object.entries(state)) {
    assert.ok(Number.isFinite(value), key + ' stays finite');
    assert.ok(value >= 0 && value <= 1.55, key + ' stays in safe bounds');
  }
}
assert.ok(sunrise.twilight > noon.twilight, 'sunrise/sunset has a distinct twilight response');
assert.ok(sunrise.shafts > 0, 'desktop receives atmospheric shafts around broken clouds');
assert.equal(mobile.shafts, 0, 'coarse/touch mode disables the additional shaft pattern');
assert.equal(storm.shafts, 0, 'fully covered storm does not show artificial sun shafts');
assert.ok(storm.horizonHaze > noon.horizonHaze, 'storm weather strengthens atmospheric horizon haze');
assert.ok(sunrise.mieStrength > noon.mieStrength, 'low sun enhances warm forward scattering');
assert.equal(api.evaluate({ sunElevation: NaN, cloudCoverage: Infinity }).shafts, 0, 'invalid input is safely clamped');

const root = path.join(__dirname, '..');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const shader = fs.readFileSync(path.join(root, 'game/raft/shaders/sky.js'), 'utf8');
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
assert.match(startup, /atmosphere-lighting-core\.js\?v=f1155-atmosphere-lighting/);
assert.ok(startup.indexOf("'./js/atmosphere-lighting-core.js?v=f1155-atmosphere-lighting'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'"), 'pure core loads before raft renderer');
assert.match(startup, /sky\.js\?v=f1155-atmosphere-lighting/);
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/);
assert.match(raft, /RAFT_ATMOSPHERE_LIGHTING\?\.evaluate/);
assert.match(raft, /U\.sh\.value=atm\.shafts/);
assert.match(raft, /U\.ha\.value=atm\.horizonHaze/);
assert.match(raft, /U\.mi\.value=atm\.mieStrength/);
assert.match(raft, /sun\.intensity=[^;]*atm\.sunEnergy/);
assert.match(raft, /hemi\.intensity=\([^;]*atm\.ambientEnergy/);
assert.match(shader, /uniform float sh, ha, mi/);
assert.match(shader, /rayPattern[\s\S]*cloudBreakup[\s\S]*rayEnergy/);
assert.match(shader, /clamp\(mi, 0\.75, 1\.6\)/);
assert.match(shader, /ha \* pow\(1\.0 - y/);
assert.ok(pkg.scripts.test.includes('tests/raft-atmosphere-lighting.test.js'), 'regression test is part of npm test');

console.log('raft-atmosphere-lighting: all checks passed');
