(function (root) {
  'use strict';
  const WALK_SPEED = 4.2;
  const FLIGHT_MULTIPLIER = 3;
  function isAdmin(subject) { return !!subject && (subject.role === 'admin' || subject.isAdmin === true); }
  function canBeAttackedByMob(subject) { return !!subject && !isAdmin(subject); }
  function flightSpeed(walkSpeed = WALK_SPEED) {
    const speed = Number(walkSpeed);
    return Number.isFinite(speed) && speed > 0 && speed <= 20 ? speed * FLIGHT_MULTIPLIER : WALK_SPEED * FLIGHT_MULTIPLIER;
  }
  function parseChatCommand(value) {
    if (typeof value !== 'string' || value.length > 32) return null;
    const command = value.trim().toLowerCase();
    if (command === '/tes') return Object.freeze({ type: 'island-showcase' });
    if (command === '/tes stop') return Object.freeze({ type: 'island-showcase-stop' });
    const match = /^\/pulau([1-5])$/i.exec(command);
    return match ? Object.freeze({ type: 'island-teleport', index: Number(match[1]) - 1, number: Number(match[1]) }) : null;
  }
  function allowDefaultAdmin(env = {}) {
    return !!env && env.NODE_ENV !== 'production' && env.RAFT_ALLOW_DEFAULT_ADMIN !== '0' && env.RAFT_ALLOW_DEFAULT_ADMIN !== 'false';
  }
  const api = Object.freeze({ WALK_SPEED, FLIGHT_MULTIPLIER, isAdmin, canBeAttackedByMob, flightSpeed, parseChatCommand, allowDefaultAdmin });
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RAFT_ADMIN_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
