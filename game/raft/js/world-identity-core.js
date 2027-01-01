'use strict';

const LEGACY_DEFAULT_SEED = 0x5a17f8;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{7,63}$/;
const IDENTITY_KEYS_V1 = Object.freeze(['createdAt', 'id', 'seed', 'source', 'version']);
const IDENTITY_KEYS_V2 = Object.freeze(['createdAt', 'id', 'seed', 'shapeVersion', 'source', 'version']);
const IDENTITY_KEYS_V3 = Object.freeze(['createdAt', 'id', 'seed', 'shapeVersion', 'source', 'terrainVersion', 'version']);
const IDENTITY_KEYS_V4 = Object.freeze(['coastVersion', 'createdAt', 'id', 'seed', 'shapeVersion', 'source', 'terrainVersion', 'version']);
const IDENTITY_KEYS_V5 = Object.freeze(['coastVersion', 'createdAt', 'geologyVersion', 'id', 'seed', 'shapeVersion', 'source', 'terrainVersion', 'version']);
const IDENTITY_KEYS_V6 = Object.freeze(['biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'seed', 'shapeVersion', 'source', 'terrainVersion', 'version']);
const IDENTITY_KEYS_V7 = Object.freeze(['biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'seed', 'shapeVersion', 'source', 'terrainVersion', 'tropicalVersion', 'version']);
const IDENTITY_KEYS_V8 = Object.freeze(['biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'seed', 'shapeVersion', 'source', 'terrainVersion', 'tropicalVersion', 'version']);
const IDENTITY_KEYS_V9 = Object.freeze(['biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'seed', 'shapeVersion', 'source', 'terrainVersion', 'tropicalVersion', 'version']);
const IDENTITY_KEYS_V10 = Object.freeze(['biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'seed', 'shapeVersion', 'source', 'swampVersion', 'terrainVersion', 'tropicalVersion', 'version']);
const IDENTITY_KEYS_V11 = Object.freeze(['biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'seed', 'shapeVersion', 'source', 'swampVersion', 'terrainVersion', 'tropicalVersion', 'version', 'volcanoVersion']);
const IDENTITY_KEYS_V12 = Object.freeze(['biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'rareVersion', 'seed', 'shapeVersion', 'source', 'swampVersion', 'terrainVersion', 'tropicalVersion', 'version', 'volcanoVersion']);
const IDENTITY_KEYS_V13 = Object.freeze(['biomeBlendVersion', 'biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'rareVersion', 'seed', 'shapeVersion', 'source', 'swampVersion', 'terrainVersion', 'tropicalVersion', 'version', 'volcanoVersion']);
const IDENTITY_KEYS_V14 = Object.freeze(['biomeBlendVersion', 'biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'rareVersion', 'seed', 'shapeVersion', 'source', 'swampVersion', 'terrainVersion', 'treeVersion', 'tropicalVersion', 'version', 'volcanoVersion']);
const IDENTITY_KEYS_V15 = Object.freeze(['biomeBlendVersion', 'biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'plantVersion', 'rareVersion', 'seed', 'shapeVersion', 'source', 'swampVersion', 'terrainVersion', 'treeVersion', 'tropicalVersion', 'version', 'volcanoVersion']);
const IDENTITY_KEYS_V16 = Object.freeze(['biomeBlendVersion', 'biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'plantVersion', 'rareVersion', 'seed', 'shapeVersion', 'source', 'swampVersion', 'terrainVersion', 'treeInteractionVersion', 'treeVersion', 'tropicalVersion', 'version', 'volcanoVersion']);
const IDENTITY_KEYS_V17 = Object.freeze(['biomeBlendVersion', 'biomeVersion', 'coastVersion', 'createdAt', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'plantVersion', 'rareVersion', 'resourceDistributionVersion', 'seed', 'shapeVersion', 'source', 'swampVersion', 'terrainVersion', 'treeInteractionVersion', 'treeVersion', 'tropicalVersion', 'version', 'volcanoVersion']);
const IDENTITY_KEYS_V18 = Object.freeze(['biomeBlendVersion', 'biomeVersion', 'coastVersion', 'createdAt', 'environmentalPropsVersion', 'geologyVersion', 'id', 'jungleVersion', 'mountainVersion', 'plantVersion', 'rareVersion', 'resourceDistributionVersion', 'seed', 'shapeVersion', 'source', 'swampVersion', 'terrainVersion', 'treeInteractionVersion', 'treeVersion', 'tropicalVersion', 'version', 'volcanoVersion']);

function isValidIdentity(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const keys = Object.keys(value).sort();
  const v1 = keys.length === IDENTITY_KEYS_V1.length && keys.every((key, index) => key === IDENTITY_KEYS_V1[index]);
  const v2 = keys.length === IDENTITY_KEYS_V2.length && keys.every((key, index) => key === IDENTITY_KEYS_V2[index]);
  const v3 = keys.length === IDENTITY_KEYS_V3.length && keys.every((key, index) => key === IDENTITY_KEYS_V3[index]);
  const v4 = keys.length === IDENTITY_KEYS_V4.length && keys.every((key, index) => key === IDENTITY_KEYS_V4[index]);
  const v5 = keys.length === IDENTITY_KEYS_V5.length && keys.every((key, index) => key === IDENTITY_KEYS_V5[index]);
  const v6 = keys.length === IDENTITY_KEYS_V6.length && keys.every((key, index) => key === IDENTITY_KEYS_V6[index]);
  const v7 = keys.length === IDENTITY_KEYS_V7.length && keys.every((key, index) => key === IDENTITY_KEYS_V7[index]);
  const v8 = keys.length === IDENTITY_KEYS_V8.length && keys.every((key, index) => key === IDENTITY_KEYS_V8[index]);
  const v9 = keys.length === IDENTITY_KEYS_V9.length && keys.every((key, index) => key === IDENTITY_KEYS_V9[index]);
  const v10 = keys.length === IDENTITY_KEYS_V10.length && keys.every((key, index) => key === IDENTITY_KEYS_V10[index]);
  const v11 = keys.length === IDENTITY_KEYS_V11.length && keys.every((key, index) => key === IDENTITY_KEYS_V11[index]);
  const v12 = keys.length === IDENTITY_KEYS_V12.length && keys.every((key, index) => key === IDENTITY_KEYS_V12[index]);
  const v13 = keys.length === IDENTITY_KEYS_V13.length && keys.every((key, index) => key === IDENTITY_KEYS_V13[index]);
  const v14 = keys.length === IDENTITY_KEYS_V14.length && keys.every((key, index) => key === IDENTITY_KEYS_V14[index]);
  const v15 = keys.length === IDENTITY_KEYS_V15.length && keys.every((key, index) => key === IDENTITY_KEYS_V15[index]);
  const v16 = keys.length === IDENTITY_KEYS_V16.length && keys.every((key, index) => key === IDENTITY_KEYS_V16[index]);
  const v17 = keys.length === IDENTITY_KEYS_V17.length && keys.every((key, index) => key === IDENTITY_KEYS_V17[index]);
  const v18 = keys.length === IDENTITY_KEYS_V18.length && keys.every((key, index) => key === IDENTITY_KEYS_V18[index]);
  if (!v1 && !v2 && !v3 && !v4 && !v5 && !v6 && !v7 && !v8 && !v9 && !v10 && !v11 && !v12 && !v13 && !v14 && !v15 && !v16 && !v17 && !v18) return false;
  if (value.version !== (v18 ? 18 : v17 ? 17 : v16 ? 16 : v15 ? 15 : v14 ? 14 : v13 ? 13 : v12 ? 12 : v11 ? 11 : v10 ? 10 : v9 ? 9 : v8 ? 8 : v7 ? 7 : v6 ? 6 : v5 ? 5 : v4 ? 4 : v3 ? 3 : v2 ? 2 : 1)) return false;
  if ((v2 || v3 || v4 || v5 || v6 || v7 || v8 || v9 || v10 || v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.shapeVersion !== 2) return false;
  if ((v3 || v4 || v5 || v6 || v7 || v8 || v9 || v10 || v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.terrainVersion !== 2) return false;
  if ((v4 || v5 || v6 || v7 || v8 || v9 || v10 || v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.coastVersion !== 2) return false;
  if ((v5 || v6 || v7 || v8 || v9 || v10 || v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.geologyVersion !== 2) return false;
  if ((v6 || v7 || v8 || v9 || v10 || v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.biomeVersion !== 2) return false;
  if ((v7 || v8 || v9 || v10 || v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.tropicalVersion !== 2) return false;
  if ((v8 || v9 || v10 || v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.jungleVersion !== 2) return false;
  if ((v9 || v10 || v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.mountainVersion !== 2) return false;
  if ((v10 || v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.swampVersion !== 2) return false;
  if ((v11 || v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.volcanoVersion !== 2) return false;
  if ((v12 || v13 || v14 || v15 || v16 || v17 || v18) && value.rareVersion !== 2) return false;
  if ((v13 || v14 || v15 || v16 || v17 || v18) && value.biomeBlendVersion !== 2) return false;
  if ((v14 || v15 || v16 || v17 || v18) && value.treeVersion !== 2) return false;
  if ((v15 || v16 || v17 || v18) && value.plantVersion !== 2) return false;
  if ((v16 || v17 || v18) && value.treeInteractionVersion !== 2) return false;
  if ((v17 || v18) && value.resourceDistributionVersion !== 2) return false;
  if (v18 && value.environmentalPropsVersion !== 2) return false;
  return typeof value.id === 'string' && ID_PATTERN.test(value.id)
    && Number.isInteger(value.seed) && value.seed >= 0 && value.seed <= 0xffffffff
    && Number.isSafeInteger(value.createdAt) && value.createdAt >= 0
    && (value.source === 'generated' || value.source === 'legacy-default');
}

function normalizeIdentity(value) {
  if (!isValidIdentity(value)) throw new TypeError('Identitas dunia tersimpan tidak valid; save dipertahankan.');
  const version = value.version;
  return Object.freeze({ version, id: value.id, seed: value.seed >>> 0,
    ...(version >= 2 ? { shapeVersion: 2 } : {}),
    ...(version >= 3 ? { terrainVersion: 2 } : {}),
    ...(version >= 4 ? { coastVersion: 2 } : {}),
    ...(version >= 5 ? { geologyVersion: 2 } : {}),
    ...(version >= 6 ? { biomeVersion: 2 } : {}),
    ...(version >= 7 ? { tropicalVersion: 2 } : {}),
    ...(version >= 8 ? { jungleVersion: 2 } : {}),
    ...(version >= 9 ? { mountainVersion: 2 } : {}),
    ...(version >= 10 ? { swampVersion: 2 } : {}),
    ...(version >= 11 ? { volcanoVersion: 2 } : {}),
    ...(version >= 12 ? { rareVersion: 2 } : {}),
    ...(version >= 13 ? { biomeBlendVersion: 2 } : {}),
    ...(version >= 14 ? { treeVersion: 2 } : {}),
    ...(version >= 15 ? { plantVersion: 2 } : {}),
    ...(version >= 16 ? { treeInteractionVersion: 2 } : {}),
    ...(version >= 17 ? { resourceDistributionVersion: 2 } : {}),
    ...(version >= 18 ? { environmentalPropsVersion: 2 } : {}),
    createdAt: value.createdAt, source: value.source });
}

function isEmptyWorldTemplate(rawWorld) {
  if (!rawWorld || typeof rawWorld !== 'object' || Array.isArray(rawWorld)) return false;
  if (rawWorld.w != null || rawWorld.s != null || (rawWorld.rev ?? 0) !== 0) return false;
  if (rawWorld.e !== undefined && (!Array.isArray(rawWorld.e) || rawWorld.e.some(value => value !== 0 && value !== false))) return false;
  if (Array.isArray(rawWorld.deaths) && rawWorld.deaths.length) return false;
  if (rawWorld.deaths !== undefined && !Array.isArray(rawWorld.deaths)) return false;
  const emptyKeys = new Set(['v', 'rev', 'w', 's', 'e', 'deaths', 'worldIdentity']);
  for (const [key, value] of Object.entries(rawWorld)) {
    if (emptyKeys.has(key) || value == null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) continue;
    return false;
  }
  return true;
}

function legacyIdentity() {
  return Object.freeze({ version: 1, id: 'legacy-default-5a17f8', seed: LEGACY_DEFAULT_SEED,
    createdAt: 0, source: 'legacy-default' });
}

function generatedIdentity(cryptoImpl, now = Date.now()) {
  if (!cryptoImpl || typeof cryptoImpl.randomBytes !== 'function') throw new TypeError('Sumber random yang aman tidak tersedia untuk identitas dunia.');
  const id = cryptoImpl.randomBytes(16).toString('hex');
  const seed = cryptoImpl.randomBytes(4).readUInt32BE(0);
  // F11.97 creates schema v18 with additive, render-only environmental props.
  // Existing v1-v17 identities are deliberately not migrated; harvest/save slots remain stable.
  const identity = { version: 18, id, seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2, resourceDistributionVersion: 2, environmentalPropsVersion: 2,
    createdAt: Number.isSafeInteger(now) && now >= 0 ? now : Date.now(), source: 'generated' };
  return normalizeIdentity(identity);
}

function resolveWorldIdentity({ stored, rawWorld, hasSaveFile = false, cryptoImpl, now } = {}) {
  if (stored !== undefined && stored !== null) return normalizeIdentity(stored);
  // A real legacy save must keep using the fixed F8 seed or its island shapes,
  // biome slots, harvest keys and cave layouts would no longer line up.
  if (hasSaveFile && !isEmptyWorldTemplate(rawWorld)) return legacyIdentity();
  return generatedIdentity(cryptoImpl, now);
}

module.exports = Object.freeze({ LEGACY_DEFAULT_SEED, isValidIdentity, normalizeIdentity,
  isEmptyWorldTemplate, legacyIdentity, generatedIdentity, resolveWorldIdentity });
