/* Deterministic village day schedule shared by the server and client. */
'use strict';
const IslandWorld = require('./island-world-core.js');
const ROLE_LABELS = Object.freeze({ scout:'Penjelajah', gatherer:'Pengumpul', builder:'Pembangun' });
function clamp01(value) { return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)); }
function validGround(index, x, z, seed) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !IslandWorld.isLand(index, x, z, seed)) return false;
  if (IslandWorld.isLake?.(index, x, z, seed)) return false;
  const height = IslandWorld.terrainHeight(index, x, z, seed);
  return Number.isFinite(height) && height >= -40 && height <= 320;
}
function ringPoint(index, slot, count, layout, seed, phase = 0) {
  const radius = Math.max(12, layout.settlementRadius * .78);
  for (let attempt = 0; attempt < 48; attempt++) {
    const angle = ((slot + phase) / Math.max(1, count)) * Math.PI * 2 + attempt * .11;
    const r = radius * (1 + (attempt % 5 - 2) * .018);
    const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
    if (validGround(index, x, z, seed)) return { x, z };
  }
  return layout.village.plaza || layout.people[slot] || { x:0, z:0 };
}
function jobPoint(index, slot, person, layout, seed) {
  if (person.role === 'builder' && layout.buildings.length) {
    const building = layout.buildings[slot % layout.buildings.length];
    const angle = building.yaw || person.yaw || 0;
    const x = building.x + Math.cos(angle) * (Math.max(building.width, building.depth) * .58 + 2.4);
    const z = building.z + Math.sin(angle) * (Math.max(building.width, building.depth) * .58 + 2.4);
    if (validGround(index, x, z, seed)) return { x, z };
  }
  return ringPoint(index, slot, layout.people.length, layout, seed, person.role === 'scout' ? 1.7 : .55);
}
function routine(index, slot, tod, seed = IslandWorld.DEFAULT_SEED) {
  const island = IslandWorld.getIsland(index, seed);
  if (!island || !IslandWorld.isVillageEligible(index, seed)) return null;
  const layout = IslandWorld.landscapeLayout(index, seed), person = layout.people[slot];
  if (!person || !layout.village?.plaza) return null;
  const time = clamp01(((tod % 1) + 1) % 1), home = { x:person.x, z:person.z }, plaza = layout.village.plaza;
  let destination = home, action = 'rest';
  if (time >= .18 && time < .27) { destination = plaza; action = 'social'; }
  else if (time >= .27 && time < .70) { destination = jobPoint(index, slot, person, layout, seed); action = 'work'; }
  else if (time >= .70 && time < .82) { destination = plaza; action = 'market'; }
  else if (time >= .82 && time < .92) { destination = jobPoint(index, slot, person, layout, seed); action = 'return'; }
  if (!validGround(index, destination.x, destination.z, seed)) destination = home;
  const dx = destination.x - person.x, dz = destination.z - person.z;
  const yaw = Math.hypot(dx, dz) > .05 ? Math.atan2(dx, dz) : person.yaw;
  return Object.freeze({ slot, role:person.role || 'gatherer', roleLabel:ROLE_LABELS[person.role] || ROLE_LABELS.gatherer,
    action, x:Number(destination.x.toFixed(3)), z:Number(destination.z.toFixed(3)), yaw:Number(yaw.toFixed(4)),
    speed:action === 'rest' ? 0 : action === 'work' ? .72 : .92 });
}
function snapshot(index, tod, seed = IslandWorld.DEFAULT_SEED) {
  const island = IslandWorld.getIsland(index, seed);
  if (!island || !IslandWorld.isVillageEligible(index, seed)) return null;
  const people = IslandWorld.landscapeLayout(index, seed).people;
  return Object.freeze({ island:index, phase:Math.floor(clamp01(((tod % 1) + 1) % 1) * 24), people:Object.freeze(
    people.map((_, slot) => routine(index, slot, tod, seed)).filter(Boolean)) });
}
module.exports = Object.freeze({ ROLE_LABELS, validGround, routine, snapshot });
