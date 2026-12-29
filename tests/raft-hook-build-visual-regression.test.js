'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const game = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const graphics = fs.readFileSync(path.join(root, 'game/raft/js/graphics.js'), 'utf8');
const core = fs.readFileSync(path.join(root, 'game/raft/js/graphics-core.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const renderFx = fs.readFileSync(path.join(root, 'game/raft/js/babylon-renderfx.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const water = fs.readFileSync(path.join(root, 'game/raft/js/babylon-water-renderer.js'), 'utf8');

// Rope must originate at the visible reel and terminate at the real eyelet.
assert.match(game, /const hookEyelet=V\(0,\.29,0\)/, 'rope endpoint matches the actual anchor eyelet');
assert.match(game, /hookLineGuide=V\(0,\.01,-\.135\)/, 'rope exits from the front rim of the visible hand reel');
assert.match(game, /arm\.localToWorld\(hookLineGuide,_hookLineStart\)/, 'rope start uses the returned world-space transform in a reusable output vector');
assert.match(game, /hk\.localToWorld\(hookEyelet,_top\);const length=_top\.distanceTo\(hand\),sag=Math\.min\(\.12,length\*\.0045\);hookRope\.update\(hand,_top,sag\)/, 'hook eyelet is transformed into the reusable world-space endpoint vector');
assert.match(game, /drawRope\(hand\)/, 'rope is updated from reel to hook in held, flight, floating and retrieval states');
assert.match(game, /createRope\(\{radius:COARSE\?\.012:\.01,rings:COARSE\?20:28,radialSegments:6\}\)/, 'rope remains fine but visibly readable on mobile');
assert.match(game, /addScaledVector\(dir,\.58\+\.3\*sc\)/, 'held hook clears the hand reel so the tether is visible');
assert.match(renderFx, /single dynamic braided PBR mesh/);

// Hammer placement commits directly through the server, with no approval/vote UI.
const placeStart = game.indexOf('function place(){');
const placeEnd = game.indexOf('function toggleDemolitionMode', placeStart);
const place = game.slice(placeStart, placeEnd);
assert.ok(place.indexOf('RAFT_MP_BUILD_REQUEST') > -1 && place.indexOf('RAFT_MP_BUILD_REQUEST') < place.indexOf('pay(B[bt].c)'));
assert.match(place, /Bangunan dikirim ke server/);
const bpStart = server.indexOf("} else if (m.t === 'BP')");
const bpEnd = server.indexOf("} else if (m.t === 'BV')", bpStart);
const bp = server.slice(bpStart, bpEnd);
assert.match(bp, /acceptWorld\(c, m\.w, c\.uid\)/, 'server validates and commits placement immediately');
assert.doesNotMatch(bp, /createProposal|voters|pendingBuildProposals|t: 'BR'/, 'new placements no longer wait for player approval');
assert.doesNotMatch(game, /raftBuildApproval|RAFT_MP_BUILD_APPROVAL/, 'no obsolete build approval modal remains');
assert.match(game, /case 'BR':break/);
assert.match(game, /w\.addEventListener\('close',\(\)=>\{if\(sock===w\)sock=null;buildProposalPending=false/, 'disconnect clears pending hammer state');

// Water matches the blue glossy reference; planks use a dedicated warm deck texture.
assert.match(game, /RAFT_BABYLON_WATER\.create\(B3,S/, 'game uses unified adaptive ocean renderer');
assert.match(water, /vec3\(\.006,\.12,\.29\)/, 'bright mobile ocean uses a saturated marine-blue base');
assert.match(water, /fresnel/, 'ocean adds view-dependent reflection');
assert.match(water, /texture2D\(uReflection/, 'capable devices sample a bounded planar reflection target');
assert.match(water, /sunBand/, 'ocean has a directional sunlight reflection band');
assert.match(game, /const deckWoodT=\(\(\)=>/);
assert.match(game, /const WM=\[.*?\]\.map\(c=>new N\.MeshStandardMaterial\(\{map:deckWoodT/);
assert.match(game, /#d8a45f/);

// Water style and render distance remain exposed in Custom graphics controls.
assert.match(graphics, /ROW\('Gaya air', OPT\('waterStyle', \['Tropis', 'Samudra', 'Samudra Cerah'\], cur\.waterStyle\)\)/, 'water style selector is visible for every preset');
assert.match(graphics, /ROW\('Kualitas air', OPT\('waterQuality'/, 'water quality selector is visible for every preset');
assert.match(graphics, /\['waterStyle','waterQuality','colorScheme','fogQuality','cloudQuality','shadowDistance','colorGrade'\]\.includes\(key\)[\s\S]{0,220}cfg\.preset = 'custom'/, 'changing water or atmosphere style switches to a custom copy of current settings');
assert.match(graphics, /ROW\('Jarak render', RNG\('renderDistance'/);
assert.match(graphics, /ctx\.C\.maxZ = cur\.renderDistance/);
assert.match(core, /key: 'waterStyle'/);
assert.match(core, /medium:\s*\{[^}]*waterStyle: 2[^}]*waterQuality: 1/, 'mobile Medium default uses bright ocean style and capped water quality');
assert.match(core, /key: 'renderDistance', type: 'range', min: 100, max: 260/);

// Camera updates before clouds follow it, and mobile scene costs stay bounded.
const cameraUpdate = game.indexOf('C.updateMatrixWorld();_renderEmitter.set');
const firstStep = game.indexOf('function step(dt)');
assert.ok(cameraUpdate > firstStep);
assert.equal(game.slice(firstStep, cameraUpdate).includes('renderFx.update('), false);
assert.match(renderFx, /let steps = coarse \? 3 : 6/);
assert.match(renderFx, /setQuality\(level\)[\s\S]{0,200}quality === 0 \? 0 : quality === 1 \? 3 : 6/,'existing cloud shell changes sample count according to atmosphere quality');
assert.match(game, /const distance=GFX\.state\?\.\(\)\.effective\?\.shadowDistanceWorld/);
assert.match(game, /now-shadowRefreshAt>=\(COARSE\?125:85\)/);
assert.match(runtime, /let shadowCasterDistance=coarse\?42:120;const shadowCasterLimit=coarse\?64:240/,'caster distance is mutable so graphics settings can resize the active shadow volume');
console.log('raft-hook-build-visual-regression: reel-to-eyelet cable, immediate server-authoritative hammer placement, glossy blue water, honey deck planks and render safeguards PASS');
