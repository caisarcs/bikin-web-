/* Shared pure validators for client snapshots accepted by the Raft server. */
(function (root) {
  'use strict';

  const Items = typeof module === 'object' && module.exports ? require('./item-system-core.js') : root.RAFT_ITEM_SYSTEM;
  const DIFFICULTIES = new Set(['Mudah', 'Normal', 'Sulit', 'Bertahan Hidup', 'Raja Hiu']);
  const PROP_TYPES = new Set([1, 6, 7, 8, ...Array.from({ length: 23 }, (_, i) => i + 9)]);
  const FENCE_TYPES = new Set([2, 3, 4, 5]);
  const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
  const WORLD_KEYS = new Set(['cells', 'floors', 'decks', 'fences', 'props', 'rg']);
  const PROP_KEYS = new Set(['k', 'key', 'x', 'z', 'r', 't', 'cell', 'dx', 'dz', 'hx', 'hz', 'rot', 'storage', 'crop', 'job', 'dryJob', 'res', 'cook', 'level', 'tank', 'fuel', 'boatLevel', 'boatFuel']);
  const FENCE_KEYS = new Set(['k', 'ax', 'p', 'c', 't', 'open', 'x', 'z', 'cell', 'level']);
  const ITEM_KEY = /^[A-Za-z][A-Za-z0-9]{0,39}$/;
  const CELL_KEY = /^(-?\d{1,3}),(-?\d{1,3})$/;
  const MAX_BYTES = 1e6;

  function plainObject(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }
  function finite(value, min = -5000, max = 5000) {
    return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
  }
  function safeKey(key) { return typeof key === 'string' && ITEM_KEY.test(key) && !FORBIDDEN_KEYS.has(key); }
  function cellKey(value) {
    if (typeof value !== 'string') return false;
    const match = CELL_KEY.exec(value);
    return !!match && Math.abs(Number(match[1])) <= 200 && Math.abs(Number(match[2])) <= 200;
  }
  function validItemMap(value, maxKeys = 80) {
    if (!plainObject(value)) return false;
    const entries = Object.entries(value);
    return entries.length <= maxKeys && Items.validItemMap(value, maxKeys);
  }
  function validProgress(value, allowedFields) {
    if (value == null) return true;
    if (!plainObject(value)) return false;
    for (const key of Object.keys(value)) if (!allowedFields.has(key)) return false;
    if ('remaining' in value && !finite(value.remaining, 0, 1e7)) return false;
    if ('total' in value && !finite(value.total, 0, 1e7)) return false;
    for (const key of ['out', 'id', 'seed', 'produce']) {
      if (key in value && !Items.isItemId(value[key])) return false;
    }
    if ('name' in value && (typeof value.name !== 'string' || value.name.length > 80 || /[\u0000-\u001f]/.test(value.name))) return false;
    if ('ready' in value && typeof value.ready !== 'boolean') return false;
    if ('ownerUid' in value && value.ownerUid !== '' && (typeof value.ownerUid !== 'string' || !/^[a-f0-9]{24}$/.test(value.ownerUid))) return false;
    return true;
  }
  function validProp(prop, cells) {
    if (!plainObject(prop) || Object.keys(prop).some(key => !PROP_KEYS.has(key)) || !PROP_TYPES.has(prop.t) || !cellKey(prop.k) || !cells.has(prop.k)) return false;
    if (!finite(prop.x) || !finite(prop.z)) return false;
    if ('key' in prop && (typeof prop.key !== 'string' || prop.key.length > 40)) return false;
    if ('cell' in prop && prop.cell !== null && !(prop.cell === 0 || prop.cell === 1 || prop.cell === false || prop.cell === true)) return false;
    const numeric = ['r', 'dx', 'dz', 'hx', 'hz', 'rot'];
    for (const key of numeric) if (key in prop && !finite(prop[key], -100, 100)) return false;
    if ('level' in prop && (!Number.isInteger(prop.level) || prop.level < 0 || prop.level > 2)) return false;
    if ('storage' in prop && (!validItemMap(prop.storage, 80) || Object.values(prop.storage).filter(count => count > 0).length > 20)) return false;
    if ('tank' in prop && !finite(prop.tank, 0, 100)) return false;
    if ('fuel' in prop && !finite(prop.fuel, 0, 1e7)) return false;
    if ('boatLevel' in prop && (!Number.isInteger(prop.boatLevel) || prop.boatLevel < 1 || prop.boatLevel > 3)) return false;
    if ('boatFuel' in prop && !finite(prop.boatFuel, 0, 1e6)) return false;
    if ('crop' in prop && prop.crop != null) {
      if (!validProgress(prop.crop, new Set(['seed', 'produce', 'remaining', 'total', 'ready', 'ownerUid']))) return false;
      if (!('seed' in prop.crop) || !('produce' in prop.crop) || !('remaining' in prop.crop)) return false;
    }
    if ('job' in prop && !validProgress(prop.job, new Set(['out', 'remaining', 'name', 'ownerUid']))) return false;
    if ('dryJob' in prop && !validProgress(prop.dryJob, new Set(['remaining', 'ownerUid']))) return false;
    if ('res' in prop && !validProgress(prop.res, new Set(['id', 'remaining', 'total']))) return false;
    if ('cook' in prop && !validProgress(prop.cook, new Set(['out', 'name', 'remaining', 'total', 'ownerUid']))) return false;
    return true;
  }

  function isRaft(value) {
    try {
      if (!plainObject(value) || Object.keys(value).some(key => !WORLD_KEYS.has(key)) || !Array.isArray(value.cells) || value.cells.length < 1 || value.cells.length > 400) return false;
      if (!value.cells.every(cellKey) || new Set(value.cells).size !== value.cells.length) return false;
      const cells = new Set(value.cells);
      if (!Array.isArray(value.props) || value.props.length > 1500) return false;
      const propIds = new Set();
      for (const prop of value.props) {
        if (!validProp(prop, cells)) return false;
        const id = `${prop.t}:${Number(prop.level) || 0}:${Number(prop.x).toFixed(3)}:${Number(prop.z).toFixed(3)}`;
        if (propIds.has(id)) return false;
        propIds.add(id);
      }
      if (value.floors !== undefined && (!Array.isArray(value.floors) || value.floors.length > 800 || !value.floors.every(k => cellKey(k) && cells.has(k)) || new Set(value.floors).size !== value.floors.length)) return false;
      if (value.decks !== undefined) {
        if (!Array.isArray(value.decks) || value.decks.length > 800) return false;
        const deckKeys = new Set();
        for (const deck of value.decks) {
          if (!plainObject(deck) || Object.keys(deck).some(key => !['k', 'level'].includes(key)) || !cellKey(deck.k) || !cells.has(deck.k) || deck.level !== 2 || deckKeys.has(deck.k) || !(value.floors || []).includes(deck.k)) return false;
          deckKeys.add(deck.k);
        }
      }
      if (value.fences !== undefined) {
        if (!Array.isArray(value.fences) || value.fences.length > 1600) return false;
        const fenceIds = new Set();
        for (const fence of value.fences) {
          if (!plainObject(fence) || Object.keys(fence).some(key => !FENCE_KEYS.has(key)) || !FENCE_TYPES.has(fence.t) || typeof fence.k !== 'string' || fence.k.length > 40) return false;
          if (!(fence.ax === 0 || fence.ax === 1 || fence.ax === false || fence.ax === true)) return false;
          if (!finite(fence.x) || !finite(fence.z)) return false;
          if ('cell' in fence && fence.cell !== null && (!cellKey(fence.cell) || !cells.has(fence.cell))) return false;
          if ('open' in fence && !(fence.open === 0 || fence.open === 1 || fence.open === false || fence.open === true)) return false;
          if ('p' in fence && !finite(fence.p)) return false;
          if ('c' in fence && !finite(fence.c)) return false;
          if ('level' in fence && (!Number.isInteger(fence.level) || fence.level < 0 || fence.level > 2)) return false;
          const id = `${fence.t}:${Number(fence.level) || 0}:${fence.k}:${Number(fence.x).toFixed(3)}:${Number(fence.z).toFixed(3)}`;
          if (fenceIds.has(id)) return false;
          fenceIds.add(id);
        }
      }
      if (value.rg !== undefined) {
        if (!plainObject(value.rg) || Object.keys(value.rg).length > 8) return false;
        for (const [key, flag] of Object.entries(value.rg)) if (!safeKey(key) || !(flag === true || flag === 1)) return false;
      }
      return JSON.stringify(value).length < MAX_BYTES;
    } catch (_) { return false; }
  }

  function isPlayerState(value) {
    if (!plainObject(value)) return false;
    const required = new Set(['inventory', 'gear', 'researched', 'status', 'hotbar', 'selected', 'difficulty']);
    const allowed = new Set([...required, 'durability']);
    for (const key of Object.keys(value)) if (!allowed.has(key)) return false;
    if (![...required].every(key => Object.hasOwn(value, key))) return false;
    if (!validItemMap(value.inventory, 80)) return false;
    const validFlags = map => plainObject(map) && Object.keys(map).length <= 80 && Object.entries(map).every(([key, flag]) => Items.isItemId(key) && (flag === true || flag === false || flag === 0 || flag === 1));
    if (!validFlags(value.gear) || !validFlags(value.researched)) return false;
    if ('durability' in value && !Items.validDurabilityMap(value.durability)) return false;
    if (!plainObject(value.status) || Object.keys(value.status).some(k => !['hp', 'f', 'w', 's', 'venom'].includes(k))) return false;
    if (!['hp', 'f', 'w'].every(k => finite(value.status[k], 0, 100))) return false;
    if ('s' in value.status && !finite(value.status.s, 0, 100)) return false;
    if ('venom' in value.status && !finite(value.status.venom, 0, 60)) return false;
    if (!Array.isArray(value.hotbar) || value.hotbar.length > 5 || !value.hotbar.every(item => item === null || (typeof item === 'string' && item.length <= 40 && (item === 'hook' || Items.isItemId(item))))) return false;
    if (!Number.isInteger(value.selected) || value.selected < 0 || value.selected > 4) return false;
    if (!DIFFICULTIES.has(value.difficulty)) return false;
    return JSON.stringify(value).length < 2e5;
  }

  const api = Object.freeze({ isRaft, isPlayerState, cellKey, validItemMap, isItemId: Items.isItemId });
  root.RAFT_SERVER_VALIDATION = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
