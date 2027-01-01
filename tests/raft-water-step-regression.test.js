'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const startup = fs.readFileSync(path.join(__dirname, '../game/raft/js/startup-auth.js'), 'utf8');

// Water-state and ground-state variables must both be available to the shark update
// later in step(); this guards against the old block-scoped `g2` ReferenceError.
assert.match(source, /const activeCave=window\.RAFT_CAVE_RUNTIME\?\.getActive\?\.\(\)\|\|null,inCave=!!activeCave;const wy=wh\(P\.p\.x,P\.p\.z,tm\),inW=!inCave&&!adminFlying&&!drivingBoat&&P\.p\.y<wy-\.15;let groundAtPlayer=null;/);
assert.match(source, /groundAtPlayer=ground\(P\.p\.x,P\.p\.z,P\.p\.y\)/);
assert.match(source, /canSharkChase\?\.\(inW,groundAtPlayer!=null,sd,DF\.ch\)/);
assert.doesNotMatch(source, /chase=inW&&!g2/);
assert.ok(startup.indexOf("'./js/hazard-core.js'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'"), 'hazard-core must load before the gameplay loop');
console.log('raft-water-step-regression: scope air/tanah, kondisi hiu, dan urutan modul lulus');
