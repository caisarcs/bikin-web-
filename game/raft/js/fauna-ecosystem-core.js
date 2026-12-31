/* Deterministic wildlife ecology helpers shared by the authoritative server and tests. */
'use strict';

const HUNGRY_THRESHOLD = 0.62;
const STARVATION_SECONDS = 240;
const PROFILES = Object.freeze({
  crab: Object.freeze({ diet:'omnivore', forage:true, prey:[] }),
  boar: Object.freeze({ diet:'omnivore', forage:true, prey:['rabbit'] }),
  scorp: Object.freeze({ diet:'carnivore', forage:false, prey:['rat','chicken','rabbit'] }),
  bear: Object.freeze({ diet:'omnivore', forage:true, prey:['deer','goat','rabbit','seal'] }),
  goat: Object.freeze({ diet:'herbivore', forage:true, prey:[] }),
  deer: Object.freeze({ diet:'herbivore', forage:true, prey:[] }),
  turtle: Object.freeze({ diet:'herbivore', forage:true, prey:[] }),
  parrot: Object.freeze({ diet:'frugivore', forage:true, prey:[] }),
  snake: Object.freeze({ diet:'carnivore', forage:false, prey:['rat','chicken','rabbit'] }),
  rabbit: Object.freeze({ diet:'herbivore', forage:true, prey:[] }),
  monkey: Object.freeze({ diet:'omnivore', forage:true, prey:[] }),
  iguana: Object.freeze({ diet:'insectivore', forage:true, prey:[] }),
  chicken: Object.freeze({ diet:'omnivore', forage:true, prey:[] }),
  rat: Object.freeze({ diet:'omnivore', forage:true, prey:[] }),
  seagull: Object.freeze({ diet:'piscivore', forage:false, prey:['reef_fish','clownfish'] }),
  frigatebird: Object.freeze({ diet:'piscivore', forage:false, prey:['reef_fish','clownfish'] }),
  fruitbat: Object.freeze({ diet:'frugivore', forage:true, prey:[] }),
  dolphin: Object.freeze({ diet:'piscivore', forage:false, prey:['reef_fish','clownfish'] }),
  seal: Object.freeze({ diet:'piscivore', forage:false, prey:['reef_fish','clownfish'] }),
  reef_fish: Object.freeze({ diet:'planktivore', forage:true, prey:[] }),
  clownfish: Object.freeze({ diet:'planktivore', forage:true, prey:[] }),
  stingray: Object.freeze({ diet:'benthivore', forage:false, prey:['crab','lobster'] }),
  octopus: Object.freeze({ diet:'carnivore', forage:false, prey:['crab','lobster','reef_fish','clownfish'] }),
  moray: Object.freeze({ diet:'carnivore', forage:false, prey:['reef_fish','clownfish','octopus','lobster'] }),
  lobster: Object.freeze({ diet:'omnivore', forage:true, prey:[] }),
  crystal_crab: Object.freeze({ diet:'scavenger', forage:true, prey:[] }),
  penguin: Object.freeze({ diet:'piscivore', forage:false, prey:['reef_fish','clownfish'] }),
  shark: Object.freeze({ diet:'predator', forage:false, prey:[] })
});

const PREY_HUNTERS = Object.create(null);
for (const [hunter, profile] of Object.entries(PROFILES)) {
  for (const prey of profile.prey) (PREY_HUNTERS[prey] ||= []).push(hunter);
}
for (const key of Object.keys(PREY_HUNTERS)) Object.freeze(PREY_HUNTERS[key]);
Object.freeze(PREY_HUNTERS);

function profileFor(speciesId) { return PROFILES[speciesId] || null; }
function distanceSquared(a, b) {
  const dx = Number(a?.x) - Number(b?.x), dz = Number(a?.z) - Number(b?.z);
  return dx * dx + dz * dz;
}
function nearestMatching(self, candidates, maxDistance, predicate) {
  if (!self || !Number.isFinite(self.x) || !Number.isFinite(self.z) || !Array.isArray(candidates) || !Number.isFinite(maxDistance) || maxDistance < 0) return null;
  const maxSquared = maxDistance * maxDistance;
  let best = null, bestSquared = maxSquared;
  for (const candidate of candidates) {
    if (!candidate || candidate === self || candidate.id === self.id || !Number.isFinite(candidate.x) || !Number.isFinite(candidate.z) || candidate.hp <= 0 || !predicate(candidate)) continue;
    const d2 = distanceSquared(self, candidate);
    if (d2 > bestSquared) continue;
    if (d2 < bestSquared || !best || candidate.id < best.id) { best = candidate; bestSquared = d2; }
  }
  return best;
}
function nearestPrey(hunter, candidates, maxDistance = 12) {
  const profile = profileFor(hunter?.ty);
  if (!profile?.prey.length) return null;
  const preyIds = new Set(profile.prey);
  return nearestMatching(hunter, candidates, maxDistance, candidate => preyIds.has(candidate.ty));
}
function nearestPredator(prey, candidates, maxDistance = 10, isActive = null) {
  const hunters = PREY_HUNTERS[prey?.ty];
  if (!hunters?.length) return null;
  const hunterIds = new Set(hunters);
  return nearestMatching(prey, candidates, maxDistance, candidate => hunterIds.has(candidate.ty) && (!isActive || isActive(candidate.ty, candidate)));
}
function groupSteering(mob, candidates, radius = 10, separationRadius = 2.6) {
  if (!mob || !Number.isFinite(mob.x) || !Number.isFinite(mob.z) || !Array.isArray(candidates) || !Number.isFinite(radius) || radius <= 0) return { x:0, z:0, count:0 };
  let cx = 0, cz = 0, sx = 0, sz = 0, count = 0;
  const radius2 = radius * radius, separation2 = separationRadius * separationRadius;
  for (const other of candidates) {
    if (!other || other === mob || other.id === mob.id || !Number.isFinite(other.x) || !Number.isFinite(other.z) || other.hp <= 0 || other.ty !== mob.ty || !mob.groupId || other.groupId !== mob.groupId) continue;
    const dx = other.x - mob.x, dz = other.z - mob.z, d2 = dx * dx + dz * dz;
    if (d2 > radius2) continue;
    cx += other.x; cz += other.z; count++;
    if (d2 > 1e-8 && d2 < separation2) {
      const weight = 1 / d2;
      sx -= dx * weight; sz -= dz * weight;
    }
  }
  if (!count) return { x:0, z:0, count:0 };
  const dx = cx / count - mob.x, dz = cz / count - mob.z;
  const cd = Math.hypot(dx, dz), sd = Math.hypot(sx, sz);
  const cohesionWeight = cd > 1e-6 ? .7 / cd : 0;
  const separationWeight = sd > 1e-6 ? 1.15 / sd : 0;
  return { x:dx * cohesionWeight + sx * separationWeight, z:dz * cohesionWeight + sz * separationWeight, count };
}
function advanceHunger(value, deltaSeconds) {
  const current = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : .15;
  const dt = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(86400, deltaSeconds)) : 0;
  return Math.min(1, current + dt / STARVATION_SECONDS);
}
function feed(mob, recovery = .12) {
  if (!mob || typeof mob !== 'object') return false;
  mob.hunger = Number.isFinite(recovery) ? Math.max(0, Math.min(1, recovery)) : .12;
  return true;
}
function isHungry(mob) { return !!mob && (Number.isFinite(mob.hunger) ? mob.hunger : .15) >= HUNGRY_THRESHOLD; }

function applyPredation(hunter, prey, now, options = {}) {
  const profile = profileFor(hunter?.ty);
  if (!profile?.prey.includes(prey?.ty) || !isHungry(hunter) || !hunter || !prey || hunter === prey
    || hunter.hp <= 0 || prey.hp <= 0 || !Number.isFinite(now)) return { hit:false, killed:false, damage:0 };
  const radius = Number.isFinite(options.radius) ? Math.max(0, Math.min(8, options.radius)) : 1.4;
  if (!Number.isFinite(hunter.x) || !Number.isFinite(hunter.z) || !Number.isFinite(prey.x) || !Number.isFinite(prey.z)
    || distanceSquared(hunter, prey) > radius * radius || now < (Number.isSafeInteger(hunter.ecoCd) ? hunter.ecoCd : 0)) return { hit:false, killed:false, damage:0 };
  const damage = Number.isFinite(options.damage) ? Math.max(1, Math.min(100, Math.round(options.damage))) : 4;
  const cooldownMs = Number.isSafeInteger(options.cooldownMs) ? Math.max(250, Math.min(30000, options.cooldownMs)) : 2200;
  const respawnMs = Number.isSafeInteger(options.respawnMs) ? Math.max(1000, Math.min(3600000, options.respawnMs)) : 120000;
  hunter.ecoCd = now + cooldownMs;
  prey.hp = Math.max(0, prey.hp - damage);
  const killed = prey.hp <= 0;
  if (killed) {
    prey.rt = now + respawnMs;
    prey.tg = 0;
    prey.ecoCd = 0;
    feed(hunter, .1);
    hunter.wt = now + 4500;
  }
  return { hit:true, killed, damage };
}

module.exports = Object.freeze({ HUNGRY_THRESHOLD, STARVATION_SECONDS, PROFILES, PREY_HUNTERS, profileFor, nearestPrey, nearestPredator, groupSteering, advanceHunger, feed, isHungry, applyPredation });
