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

// Rope must originate at the visible reel and terminate at the real eyelet.
assert.match(game, /const hookEyelet=V\(0,\.29,0\)/, 'rope endpoint matches the actual anchor eyelet');
assert.match(game, /arm\.localToWorld\(V\(0,-\.018,-\.1\)\)/, 'rope starts at the reel center on the hand');
assert.match(game, /hk\.computeWorldMatrix\(true\);_top\.copy\(hookEyelet\);hk\.localToWorld\(_top\);const sag=Math\.min\(\.2,_top\.distanceTo\(hand\)\*\.007\);hookRope\.update\(hand,_top,sag\)/);
assert.match(game, /drawRope\(hand\)/, 'rope is updated from reel to hook in held, flight, floating and retrieval states');
assert.match(game, /createRope\(\{radius:COARSE\?\.009:\.0075,rings:COARSE\?20:28,radialSegments:6\}\)/, 'rope is a fine fishing cord rather than an oversized cable');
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
assert.match(game, /vec3\(\.012,\.12,\.31\)/, 'mobile ocean base is saturated marine blue');
assert.match(game, /sunGlint|reflectionBand/);
assert.match(game, /waterCtx\.fillStyle='#0b4f90'/);
assert.match(game, /waterMat\.specularPower=128/);
assert.match(game, /const deckWoodT=\(\(\)=>/);
assert.match(game, /const WM=\[.*?\]\.map\(c=>new N\.MeshStandardMaterial\(\{map:deckWoodT/);
assert.match(game, /#c18e55/);

// Water style and render distance remain exposed in Custom graphics controls.
assert.match(graphics, /ROW\('Gaya air', OPT\('waterStyle'/);
assert.match(graphics, /ROW\('Jarak render', RNG\('renderDistance'/);
assert.match(graphics, /ctx\.C\.maxZ = cur\.renderDistance/);
assert.match(core, /key: 'waterStyle'/);
assert.match(core, /key: 'renderDistance', type: 'range', min: 100, max: 260/);

// Camera updates before clouds follow it, and mobile scene costs stay bounded.
const cameraUpdate = game.indexOf('C.updateMatrixWorld();_renderEmitter.set');
const firstStep = game.indexOf('function step(dt)');
assert.ok(cameraUpdate > firstStep);
assert.equal(game.slice(firstStep, cameraUpdate).includes('renderFx.update('), false);
assert.match(renderFx, /const steps = coarse \? 3 : 6/);
assert.match(game, /const half=COARSE\?20:26/);
assert.match(game, /now-shadowRefreshAt>=\(COARSE\?125:85\)/);
assert.match(runtime, /const shadowCasterDistance=coarse\?42:120,shadowCasterLimit=coarse\?64:240/);
console.log('raft-hook-build-visual-regression: reel-to-eyelet cable, immediate server-authoritative hammer placement, glossy blue water, honey deck planks and render safeguards PASS');
