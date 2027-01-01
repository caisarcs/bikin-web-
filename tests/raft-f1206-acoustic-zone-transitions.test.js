'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const audio = require('../game/raft/js/ambient-audio-core.js');
const root = path.join(__dirname, '../game/raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'js/raft.js'), 'utf8');
const pkg = require('../package.json');

assert.equal(typeof audio.createAcousticZoneTransition, 'function');
assert.equal(audio.resolveAcousticZone({ onLand: true, canopyCover: .9, acousticZone: 'open_land' }).zone, 'open_land', 'explicit stable zone override wins for mix/acoustic composition');
assert.equal(audio.acousticsFor({ biome: 'lush', onLand: true, canopyCover: .9 }, 'light_canopy').zone, 'light_canopy');
assert.equal(audio.mixFor({ biome: 'lush', active: true, inCave: true, acousticZone: 'open_land' }).cave, 0, 'pending cave entry does not bypass the stable zone');
assert.equal(audio.mixFor({ biome: 'lush', active: true, underwater: true, acousticZone: 'open_land' }).underwater, 0, 'pending underwater entry does not bypass the stable zone');
assert.ok(audio.mixFor({ biome: 'lush', active: true, onLand: true, wind: 1, acousticZone: 'dense_canopy' }).wind < audio.mixFor({ biome: 'lush', active: true, onLand: true, wind: 1, acousticZone: 'open_land' }).wind, 'ambience layers use the hysteresis-selected zone');

// Hysteresis uses different enter/exit thresholds so canopy sampling jitter does not
// alternate between adjacent profiles at a single threshold.
const tx = audio.createAcousticZoneTransition({ canopyHoldMs: 100, specialHoldMs: 80, blendMs: 300 });
let state = tx.update({ biome: 'lush', onLand: true, canopyCover: .70 }, 0);
assert.equal(state.zone, 'dense_canopy');
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .54 }, 20);
assert.equal(state.zone, 'dense_canopy', 'dense canopy does not exit at its entry threshold');
assert.equal(state.pendingZone, null, 'cover jitter above dense exit threshold is ignored');
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .49 }, 40);
assert.equal(state.zone, 'dense_canopy');
assert.equal(state.pendingZone, 'light_canopy');
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .51 }, 90);
assert.equal(state.zone, 'dense_canopy');
assert.equal(state.pendingZone, null, 'returning across the hysteresis band cancels a pending transition');
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .49 }, 110);
assert.equal(state.pendingZone, 'light_canopy');
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .49 }, 211);
assert.equal(state.zone, 'light_canopy', 'transition commits only after stable hold duration');
assert.equal(state.accepted, true);

state = tx.update({ biome: 'lush', onLand: true, canopyCover: .60 }, 230);
assert.equal(state.zone, 'light_canopy', 'light canopy does not enter dense canopy at the dense exit threshold');
assert.equal(state.pendingZone, null);
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .65 }, 250);
assert.equal(state.pendingZone, 'dense_canopy', 'dense canopy has a higher entry threshold');
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .65 }, 351);
assert.equal(state.zone, 'dense_canopy');

// Cave/underwater still outrank canopy but are temporally debounced to avoid edge flicker.
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .8, inCave: true }, 400);
assert.equal(state.zone, 'dense_canopy');
assert.equal(state.pendingZone, 'cave');
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .8, inCave: true }, 481);
assert.equal(state.zone, 'cave');
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .8, inCave: true, underwater: true }, 500);
assert.equal(state.pendingZone, 'underwater');
state = tx.update({ biome: 'lush', onLand: true, canopyCover: .8, underwater: true }, 581);
assert.equal(state.zone, 'underwater', 'underwater has highest priority after the short debounce');

// Acoustic parameters blend over time after an accepted transition, rather than snapping.
const blend = audio.createAcousticZoneTransition({ canopyHoldMs: 60, specialHoldMs: 60, blendMs: 400 });
let b = blend.update({ biome: 'tropical', onLand: true, canopyCover: .8 }, 1000);
const denseCutoff = b.acoustics.cutoff;
b = blend.update({ biome: 'tropical', onLand: true, inCave: true, canopyCover: .8 }, 1100);
assert.equal(b.zone, 'dense_canopy');
b = blend.update({ biome: 'tropical', onLand: true, inCave: true, canopyCover: .8 }, 1161);
assert.equal(b.zone, 'cave');
const caveTarget = audio.acousticsFor({ biome: 'tropical', inCave: true }).cutoff;
assert.ok(b.acoustics.cutoff < denseCutoff && b.acoustics.cutoff > caveTarget, 'first accepted cave sample is interpolated');
const firstDelta = Math.abs(caveTarget - b.acoustics.cutoff);
b = blend.update({ biome: 'tropical', onLand: true, inCave: true, canopyCover: .8 }, 1261);
assert.ok(Math.abs(caveTarget - b.acoustics.cutoff) < firstDelta, 'filter cutoff continues smoothly toward its target');
assert.equal(b.acoustics.zone, 'cave');
assert.ok(b.progress > 0 && b.progress < 1);

// Coarse/mobile configuration uses a longer blend, reducing abrupt parameter movement.
const desktop = audio.createAcousticZoneTransition({ canopyHoldMs: 60, specialHoldMs: 60, blendMs: 300 });
const coarse = audio.createAcousticZoneTransition({ coarse: true, canopyHoldMs: 60, specialHoldMs: 60, blendMs: 700 });
for (const engine of [desktop, coarse]) {
  engine.update({ biome: 'tropical', onLand: true, canopyCover: 0 }, 2000);
  engine.update({ biome: 'tropical', onLand: true, canopyCover: .8 }, 2010);
  engine.update({ biome: 'tropical', onLand: true, canopyCover: .8 }, 2080);
}
const desktopOpen = audio.acousticsFor({ biome: 'tropical', onLand: true, canopyCover: 0 }).cutoff;
const desktopDense = audio.acousticsFor({ biome: 'tropical', onLand: true, canopyCover: .8 }).cutoff;
const desktopStep = Math.abs(desktop.update({ biome: 'tropical', onLand: true, canopyCover: .8 }, 2180).acoustics.cutoff - desktopDense);
const coarseStep = Math.abs(coarse.update({ biome: 'tropical', onLand: true, canopyCover: .8 }, 2180).acoustics.cutoff - desktopDense);
assert.ok(coarseStep > desktopStep, 'coarse transition eases more conservatively');
assert.notEqual(desktopOpen, desktopDense);

// Reset clears pending transition and reinitializes from the next valid sample.
tx.reset();
assert.equal(tx.state().zone, null);
state = tx.update({ onLand: false }, 900);
assert.equal(state.zone, 'open_water');
assert.equal(state.pendingZone, null);

assert.ok(startup.includes('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.ok(startup.includes('&f1205=wildlife-habitat-acoustic-zones&f1206=acoustic-zone-transitions&f1207=acoustic-event-crossfades-doppler&f1208=acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.ok(startup.indexOf('ambient-audio-core.js') < startup.indexOf("'./js/raft.js?v="));
assert.ok(html.includes('&f1205=wildlife-habitat-acoustic-zones&f1206=acoustic-zone-transitions&f1207=acoustic-event-crossfades-doppler&f1208=acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.ok(raft.includes('AMBIENT_AUDIO.update({now,gameTime:tm'));
assert.ok(pkg.scripts.test.includes('node tests/raft-f1206-acoustic-zone-transitions.test.js && node tests/raft-f1207-acoustic-event-crossfades-doppler.test.js'));

console.log('RAFT F12.06 acoustic zone transition tests passed');
