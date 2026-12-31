/* Server-owned vessel-local attachment coordinates for persistent deck objects. */
(function (root) {
  'use strict';
  const Coordinates = typeof module === 'object' && module.exports
    ? require('./vessel-coordinate-core.js') : root.RAFT_VESSEL_COORDINATES;
  const VERSION = 1;
  const CELL_SIZE = 3;
  const DECK_MARGIN = .12;
  const MIN_DECK_Y = .35;
  const MAX_DECK_Y = 18;

  function centerFromCells(rawCells) {
    if (!Array.isArray(rawCells) || rawCells.length < 1 || rawCells.length > 400) return null;
    let x = 0, z = 0, count = 0;
    for (const key of rawCells) {
      if (typeof key !== 'string') return null;
      const match = /^(-?\d{1,3}),(-?\d{1,3})$/.exec(key);
      if (!match) return null;
      const i = Number(match[1]), j = Number(match[2]);
      if (!Number.isInteger(i) || !Number.isInteger(j) || Math.abs(i) > 200 || Math.abs(j) > 200) return null;
      x += i; z += j; count++;
    }
    return { x: x / count * CELL_SIZE, z: z / count * CELL_SIZE };
  }

  function validAttachment(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const keys = Object.keys(value);
    return keys.every(key => ['type', 'version', 'x', 'y', 'z'].includes(key))
      && keys.length === 5 && value.type === 'vessel' && value.version === VERSION
      && [value.x, value.y, value.z].every(Number.isFinite)
      && Math.abs(value.x) <= 605 && Math.abs(value.z) <= 605
      && value.y >= -20 && value.y <= MAX_DECK_Y;
  }

  function frameFor(raftSnapshot, heading = 0) {
    const center = centerFromCells(raftSnapshot && raftSnapshot.cells);
    if (!center || !Coordinates) return null;
    return { center, frame: Coordinates.frame({ x: center.x, y: 0, z: center.z, heading }) };
  }

  function isInsideDeck(localX, localZ, cells) {
    if (!Array.isArray(cells)) return false;
    const i0 = Math.round(localX / CELL_SIZE), j0 = Math.round(localZ / CELL_SIZE);
    const available = new Set(cells);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        if (available.has(`${i},${j}`)
          && Math.abs(localX - i * CELL_SIZE) <= CELL_SIZE / 2 + DECK_MARGIN
          && Math.abs(localZ - j * CELL_SIZE) <= CELL_SIZE / 2 + DECK_MARGIN) return true;
      }
    }
    return false;
  }

  function createAttachment(raftSnapshot, heading, worldPosition) {
    const current = frameFor(raftSnapshot, heading);
    if (!current || !worldPosition || ![worldPosition.x, worldPosition.y, worldPosition.z].every(Number.isFinite)
      || worldPosition.y < MIN_DECK_Y || worldPosition.y > MAX_DECK_Y) return null;
    const q = Coordinates.worldToLocal(worldPosition, current.frame);
    const x = q.x + current.center.x, z = q.z + current.center.z;
    if (!isInsideDeck(x, z, raftSnapshot.cells)) return null;
    const attachment = {
      type: 'vessel', version: VERSION,
      x: Math.round(x * 1000) / 1000,
      y: Math.round(q.y * 1000) / 1000,
      z: Math.round(z * 1000) / 1000
    };
    return validAttachment(attachment) ? Object.freeze(attachment) : null;
  }

  function projectAttachment(attachment, raftSnapshot, heading = 0) {
    if (!validAttachment(attachment)) return null;
    const current = frameFor(raftSnapshot, heading);
    if (!current) return null;
    return Coordinates.localToWorld({
      x: attachment.x - current.center.x,
      y: attachment.y,
      z: attachment.z - current.center.z
    }, current.frame);
  }

  function resolveDrop(drop, raftSnapshot, heading = 0) {
    if (!drop || typeof drop !== 'object') return null;
    if (!drop.attachment) return { ...drop };
    const position = projectAttachment(drop.attachment, raftSnapshot, heading);
    return position ? { ...drop, x: position.x, y: position.y, z: position.z } : null;
  }

  const api = Object.freeze({ VERSION, CELL_SIZE, DECK_MARGIN, MIN_DECK_Y, MAX_DECK_Y,
    centerFromCells, validAttachment, frameFor, isInsideDeck, createAttachment, projectAttachment, resolveDrop });
  root.RAFT_VESSEL_ATTACHMENT_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
