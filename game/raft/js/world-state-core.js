/* Deterministic snapshots and compatibility merging for shared raft state. */
(function (root) {
  'use strict';

  const DYNAMIC_PROP_FIELDS = Object.freeze(['storage', 'crop', 'job', 'dryJob', 'res', 'cook', 'tank', 'fuel']);

  function stableValue(value) {
    if (Array.isArray(value)) return value.map(stableValue);
    if (value && typeof value === 'object') {
      const out = {};
      for (const key of Object.keys(value).sort()) out[key] = stableValue(value[key]);
      return out;
    }
    return value;
  }

  function signature(snapshot) {
    const value = snapshot && typeof snapshot === 'object' ? snapshot : {};
    return JSON.stringify(stableValue({
      cells: Array.isArray(value.cells) ? value.cells : [],
      floors: Array.isArray(value.floors) ? value.floors : [],
      decks: Array.isArray(value.decks) ? value.decks : [],
      fences: Array.isArray(value.fences) ? value.fences : [],
      props: Array.isArray(value.props) ? value.props : [],
      rg: value.rg && typeof value.rg === 'object' ? value.rg : {}
    }));
  }

  function propKey(prop) {
    if (!prop || typeof prop !== 'object') return null;
    if (!Number.isFinite(Number(prop.t)) || !Number.isFinite(Number(prop.x)) || !Number.isFinite(Number(prop.z))) return null;
    return `${Number(prop.t)}|${Number(prop.level) || 0}|${Number(prop.x)}|${Number(prop.z)}`;
  }

  function mergeMissingProps(incomingProps, existingProps) {
    const incoming = Array.isArray(incomingProps) ? incomingProps : [];
    const existing = Array.isArray(existingProps) ? existingProps : [];
    const localByKey = new Map();
    for (const prop of existing) {
      const key = propKey(prop);
      if (key !== null && !localByKey.has(key)) localByKey.set(key, prop);
    }
    return incoming.map((source) => {
      const prop = source && typeof source === 'object' ? JSON.parse(JSON.stringify(source)) : source;
      const local = localByKey.get(propKey(prop));
      if (!local || !prop || typeof prop !== 'object') return prop;
      for (const field of DYNAMIC_PROP_FIELDS) {
        if (prop[field] === undefined && local[field] !== undefined) {
          prop[field] = JSON.parse(JSON.stringify(local[field]));
        }
      }
      return prop;
    });
  }

  const api = Object.freeze({ signature, mergeMissingProps, dynamicPropFields: DYNAMIC_PROP_FIELDS });
  root.RAFT_WORLD_STATE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
