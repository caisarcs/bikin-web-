/* F11.72 — deterministic server-authoritative vessel simulation. */
'use strict';
const Navigation = require('./vessel-navigation-core.js');
const Engine = require('./vessel-engine-authority-core.js');

const MAX_STEP_SECONDS = 0.25;
const INPUT_STALE_MS = 1500;
const clamp = Navigation.clamp;

function cleanInput(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const allowed = new Set(['rd', 'tr', 'th', 'course']);
  if (Object.keys(value).some(key => !allowed.has(key))) return null;
  if (![value.rd, value.tr, value.th].every(Number.isFinite)
    || value.rd < -1 || value.rd > 1 || value.tr < 0 || value.tr > 1 || value.th < 0 || value.th > 1) return null;
  if (value.course !== undefined && value.course !== null && (!Number.isFinite(value.course) || Math.abs(value.course) > Math.PI * 4)) return null;
  return Object.freeze({ rudder: clamp(value.rd, -1, 1), trim: clamp(value.tr, 0, 1), throttle: clamp(value.th, 0, 1),
    course: Number.isFinite(value.course) ? Navigation.heading(value.course) : null });
}

function step(previous, rawInput, elapsedMs, raft, options = {}) {
  const input = rawInput && Number.isFinite(rawInput.rudder) && Number.isFinite(rawInput.trim) && Number.isFinite(rawInput.throttle)
    ? rawInput : cleanInput(rawInput);
  if (!previous || !input || !Number.isFinite(previous.X) || !Number.isFinite(previous.D)
    || !Number.isFinite(previous.H) || !Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return Object.freeze({ ok: false, reason: 'invalid-state-or-input' });
  }
  const dt = clamp(elapsedMs / 1000, 0.01, MAX_STEP_SECONDS);
  const props = Array.isArray(raft?.props) ? raft.props : [];
  const sails = Math.floor(clamp(props.filter(prop => prop && prop.t === 17).length, 0, 8));
  const anchored = props.some(prop => prop && prop.t === 18) || options.anchored === true;
  const engineProp = Engine.engineProp(raft);
  const fuelBefore = engineProp ? Engine.engineFuel(raft) : 0;
  const wind = Navigation.sampleWind(previous.X, -previous.D);
  const base = { heading: Navigation.heading(previous.H), rudder: input.rudder, trim: input.trim, throttle: input.throttle };
  const advanceOptions = { sails, engineAvailable: !!engineProp && fuelBefore > 0, engineFuel: fuelBefore, anchored,
    worldX: previous.X, worldD: previous.D };
  let effectiveRudder = input.rudder;
  if (!anchored && Number.isFinite(input.course)) {
    const preview = Navigation.advance({ ...base, rudder: 0 }, dt, wind, advanceOptions);
    const turnRate = preview.speed <= 0.01 ? 0 : 0.14 + Math.min(preview.speed, 14) / 14 * 0.42;
    const delta = Navigation.angleDelta(base.heading, input.course);
    effectiveRudder = turnRate > 0 ? clamp(delta / (turnRate * dt), -1, 1) : 0;
  }
  const advanced = Navigation.advance({ ...base, rudder: effectiveRudder }, dt, wind, advanceOptions);
  let nextX = previous.X + advanced.dx;
  let nextD = previous.D + advanced.dd;
  const maxCourse = Number.isFinite(options.maxCourse) ? Math.max(1, options.maxCourse) : 1450000260;
  const maxDistance = Number.isFinite(options.maxDistance) ? Math.max(1, options.maxDistance) : 1450000260;
  nextX = clamp(nextX, -maxCourse, maxCourse);
  nextD = clamp(nextD, -maxDistance, maxDistance);
  if (Number.isFinite(options.maxProgress) && nextD > options.maxProgress) nextD = Math.min(nextD, options.maxProgress);
  if (Number.isFinite(input.course) && Math.abs(Navigation.angleDelta(advanced.state.heading, input.course)) < 0.015) {
    // The caller drops the target once the server reaches it.
  }
  const fuelUsed = engineProp && !anchored ? Math.min(fuelBefore, Math.max(0, advanced.fuelUsed)) : 0;
  const story = Object.freeze({ ...previous, X: nextX, D: nextD, H: advanced.state.heading,
    rd: effectiveRudder, tr: input.trim, th: input.throttle, rv: 2 });
  const engineId = engineProp ? `${engineProp.t}:${Number(engineProp.level) || 0}:${Number(engineProp.x).toFixed(3)}:${Number(engineProp.z).toFixed(3)}` : null;
  return Object.freeze({ ok: true, story, wind, speed: advanced.speed, dx: nextX - previous.X, dd: nextD - previous.D,
    distance: Math.hypot(nextX - previous.X, nextD - previous.D), fuelBefore, fuelUsed,
    fuelAfter: Math.max(0, fuelBefore - fuelUsed), engineId, anchored, targetReached: Number.isFinite(input.course)
      && Math.abs(Navigation.angleDelta(advanced.state.heading, input.course)) < 0.015 });
}

module.exports = Object.freeze({ MAX_STEP_SECONDS, INPUT_STALE_MS, cleanInput, step });
