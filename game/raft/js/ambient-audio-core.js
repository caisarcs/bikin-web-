/* F12.02: biome acoustic signatures, propagation and F12.00 gameplay audio cues. */
(function (root) {
  'use strict';
  const STORAGE_KEY = 'raft.ambientAudio.v1';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
  const FOREST_BIOMES = new Set(['tropical', 'lush', 'mangrove', 'coral', 'oasis', 'mysterious', 'rare']);
  const BIOME_SIGNATURES = Object.freeze({
    tropical: Object.freeze({ cutoff: 17800, rolloff: 1.08, reflection: .025, layers: Object.freeze({ ocean: 610, wind: 480, rain: 1900, forest: 1540, insects: 3250, cave: 300, volcanic: 145, underwater: 230 }), gains: Object.freeze({ ocean: 1, wind: 1, rain: 1, forest: 1, insects: 1, cave: 1, volcanic: .8, underwater: 1 }) }),
    lush: Object.freeze({ cutoff: 15600, rolloff: 1.12, reflection: .035, layers: Object.freeze({ ocean: 560, wind: 390, rain: 1650, forest: 1280, insects: 2950, cave: 280, volcanic: 130, underwater: 220 }), gains: Object.freeze({ ocean: .92, wind: .82, rain: 1.12, forest: 1.18, insects: 1.1, cave: 1, volcanic: .7, underwater: 1 }) }),
    mangrove: Object.freeze({ cutoff: 12600, rolloff: 1.2, reflection: .045, layers: Object.freeze({ ocean: 470, wind: 330, rain: 1420, forest: 980, insects: 2520, cave: 250, volcanic: 120, underwater: 195 }), gains: Object.freeze({ ocean: .9, wind: .72, rain: 1.08, forest: 1.12, insects: 1.24, cave: 1, volcanic: .65, underwater: 1.1 }) }),
    coral: Object.freeze({ cutoff: 16600, rolloff: 1.05, reflection: .055, layers: Object.freeze({ ocean: 720, wind: 520, rain: 2050, forest: 1680, insects: 3000, cave: 320, volcanic: 150, underwater: 270 }), gains: Object.freeze({ ocean: 1.18, wind: .9, rain: .94, forest: .72, insects: .8, cave: .9, volcanic: .65, underwater: 1.28 }) }),
    rocky: Object.freeze({ cutoff: 14200, rolloff: 1.26, reflection: .065, layers: Object.freeze({ ocean: 510, wind: 680, rain: 1750, forest: 820, insects: 2200, cave: 230, volcanic: 180, underwater: 205 }), gains: Object.freeze({ ocean: .92, wind: 1.22, rain: .9, forest: .42, insects: .55, cave: 1.08, volcanic: .9, underwater: .92 }) }),
    cold: Object.freeze({ cutoff: 11200, rolloff: 1.3, reflection: .035, layers: Object.freeze({ ocean: 420, wind: 760, rain: 1380, forest: 760, insects: 1750, cave: 210, volcanic: 110, underwater: 185 }), gains: Object.freeze({ ocean: .82, wind: 1.34, rain: .72, forest: .36, insects: .3, cave: 1.05, volcanic: .55, underwater: .8 }) }),
    wreck: Object.freeze({ cutoff: 9400, rolloff: 1.34, reflection: .075, layers: Object.freeze({ ocean: 390, wind: 300, rain: 1160, forest: 640, insects: 1520, cave: 180, volcanic: 100, underwater: 170 }), gains: Object.freeze({ ocean: .86, wind: .6, rain: .78, forest: .28, insects: .22, cave: 1.18, volcanic: .5, underwater: 1.22 }) }),
    urban: Object.freeze({ cutoff: 8200, rolloff: 1.38, reflection: .09, layers: Object.freeze({ ocean: 360, wind: 250, rain: 1040, forest: 540, insects: 1420, cave: 170, volcanic: 95, underwater: 165 }), gains: Object.freeze({ ocean: .6, wind: .5, rain: .78, forest: .18, insects: .16, cave: 1.22, volcanic: .45, underwater: .82 }) }),
    oasis: Object.freeze({ cutoff: 15400, rolloff: 1.1, reflection: .03, layers: Object.freeze({ ocean: 520, wind: 410, rain: 1480, forest: 1320, insects: 2840, cave: 270, volcanic: 120, underwater: 245 }), gains: Object.freeze({ ocean: .72, wind: .86, rain: .82, forest: 1.04, insects: 1.02, cave: .94, volcanic: .55, underwater: 1.12 }) }),
    volcanic: Object.freeze({ cutoff: 9800, rolloff: 1.32, reflection: .06, layers: Object.freeze({ ocean: 440, wind: 590, rain: 1260, forest: 560, insects: 1460, cave: 200, volcanic: 92, underwater: 180 }), gains: Object.freeze({ ocean: .82, wind: 1.08, rain: .7, forest: .22, insects: .16, cave: 1.08, volcanic: 1.55, underwater: .72 }) }),
    mysterious: Object.freeze({ cutoff: 7600, rolloff: 1.42, reflection: .1, layers: Object.freeze({ ocean: 330, wind: 270, rain: 1020, forest: 890, insects: 2120, cave: 190, volcanic: 105, underwater: 195 }), gains: Object.freeze({ ocean: .66, wind: .62, rain: .72, forest: .88, insects: .72, cave: 1.3, volcanic: .7, underwater: 1.18 }) })
  });
  const ACOUSTIC_ZONE_PROFILES = Object.freeze({
    open_water: Object.freeze({ cutoffScale: 1, rolloffAdd: 0, reflectionScale: 1, windGain: 1, rainGain: 1, voiceGain: 1, voiceRange: 1, maxDistance: 180 }),
    open_land: Object.freeze({ cutoffScale: 1, rolloffAdd: 0, reflectionScale: 1, windGain: 1, rainGain: 1, voiceGain: 1, voiceRange: 1, maxDistance: 180 }),
    light_canopy: Object.freeze({ cutoffScale: .91, rolloffAdd: .12, reflectionScale: .86, windGain: .78, rainGain: .91, voiceGain: .91, voiceRange: .92, maxDistance: 154 }),
    dense_canopy: Object.freeze({ cutoffScale: .78, rolloffAdd: .24, reflectionScale: .72, windGain: .58, rainGain: .82, voiceGain: .84, voiceRange: .84, maxDistance: 132 }),
    cave: Object.freeze({ cutoffScale: .43, rolloffAdd: .36, reflectionScale: 1.18, windGain: 1, rainGain: 1, voiceGain: .72, voiceRange: .74, maxDistance: 112 }),
    underwater: Object.freeze({ cutoffScale: .16, rolloffAdd: .18, reflectionScale: 0, windGain: 1, rainGain: 1, voiceGain: .72, voiceRange: .72, maxDistance: 90 })
  });

  const CUE_SPECS = Object.freeze({
    footstep_wood: Object.freeze({ from: 118, to: 76, duration: .105, level: .115, cooldown: 250, wave: 'triangle', filter: 'lowpass', cutoff: 720, maxDistance: 22, noise: .030 }),
    footstep_wet_wood: Object.freeze({ from: 104, to: 62, duration: .13, level: .105, cooldown: 285, wave: 'triangle', filter: 'lowpass', cutoff: 540, maxDistance: 20, noise: .036 }),
    footstep_sand: Object.freeze({ from: 168, to: 112, duration: .085, level: .085, cooldown: 250, wave: 'sine', filter: 'bandpass', cutoff: 980, maxDistance: 20, noise: .022 }),
    footstep_wet_sand: Object.freeze({ from: 142, to: 88, duration: .12, level: .09, cooldown: 280, wave: 'sine', filter: 'lowpass', cutoff: 690, maxDistance: 18, noise: .042 }),
    footstep_mud: Object.freeze({ from: 92, to: 48, duration: .15, level: .105, cooldown: 310, wave: 'sine', filter: 'lowpass', cutoff: 440, maxDistance: 17, noise: .05 }),
    footstep_gravel: Object.freeze({ from: 232, to: 126, duration: .095, level: .092, cooldown: 265, wave: 'triangle', filter: 'bandpass', cutoff: 1450, maxDistance: 20, noise: .04 }),
    footstep_snow: Object.freeze({ from: 132, to: 96, duration: .16, level: .072, cooldown: 320, wave: 'sine', filter: 'lowpass', cutoff: 610, maxDistance: 16, noise: .032 }),
    footstep_grass: Object.freeze({ from: 205, to: 138, duration: .075, level: .07, cooldown: 280, wave: 'triangle', filter: 'highpass', cutoff: 520, maxDistance: 18, noise: .018 }),
    footstep_stone: Object.freeze({ from: 188, to: 92, duration: .09, level: .105, cooldown: 250, wave: 'triangle', filter: 'lowpass', cutoff: 1100, maxDistance: 22, noise: .026 }),
    swim: Object.freeze({ from: 250, to: 175, duration: .22, level: .075, cooldown: 720, wave: 'sine', filter: 'lowpass', cutoff: 1050, maxDistance: 24, noise: .034 }),
    water_entry: Object.freeze({ from: 210, to: 72, duration: .42, level: .14, cooldown: 900, wave: 'sine', filter: 'lowpass', cutoff: 820, maxDistance: 28, noise: .058 }),
    hook_cast: Object.freeze({ from: 620, to: 188, duration: .23, level: .09, cooldown: 300, wave: 'sawtooth', filter: 'lowpass', cutoff: 1750, maxDistance: 36, noise: .020 }),
    hook_splash: Object.freeze({ from: 260, to: 88, duration: .34, level: .13, cooldown: 330, wave: 'sine', filter: 'lowpass', cutoff: 1250, maxDistance: 30, noise: .052 }),
    hook_reel: Object.freeze({ from: 290, to: 610, duration: .27, level: .075, cooldown: 300, wave: 'triangle', filter: 'bandpass', cutoff: 1500, maxDistance: 28, noise: .016 }),
    hook_pickup: Object.freeze({ from: 580, to: 940, duration: .16, level: .072, cooldown: 350, wave: 'sine', filter: 'highpass', cutoff: 920, maxDistance: 24, noise: .01 }),
    fauna_call: Object.freeze({ from: 720, to: 980, duration: .31, level: .042, cooldown: 7200, wave: 'sine', filter: 'bandpass', cutoff: 2300, maxDistance: 34 }),
    ecosystem_event: Object.freeze({ from: 320, to: 520, duration: .2, level: .026, cooldown: 14000, wave: 'sine', filter: 'bandpass', cutoff: 1450, maxDistance: 28, noise: .006 }),
    boat_creak: Object.freeze({ from: 132, to: 72, duration: .28, level: .055, cooldown: 1100, wave: 'triangle', filter: 'lowpass', cutoff: 480, maxDistance: 25, noise: .024 })
  });
  // Species-specific procedural voice envelopes. These remain lightweight oscillator cues,
  // not continuous emitters; the caller schedules calls from authoritative fauna snapshots.
  const FAUNA_CALL_PROFILES = Object.freeze({
    crab: Object.freeze({ from: 1120, to: 760, duration: .075, level: .018, wave: 'square', filter: 'bandpass', cutoff: 1540, noise: .012, maxDistance: 14, intervalMs: 21000, staggerMs: 4200 }),
    boar: Object.freeze({ from: 168, to: 238, duration: .34, level: .035, wave: 'sawtooth', filter: 'lowpass', cutoff: 620, noise: .026, maxDistance: 32, intervalMs: 15500, staggerMs: 4600 }),
    scorp: Object.freeze({ from: 1380, to: 880, duration: .12, level: .019, wave: 'triangle', filter: 'bandpass', cutoff: 1900, noise: .014, maxDistance: 13, intervalMs: 23500, staggerMs: 3900 }),
    bear: Object.freeze({ from: 92, to: 146, duration: .52, level: .042, wave: 'sawtooth', filter: 'lowpass', cutoff: 430, noise: .025, maxDistance: 39, intervalMs: 24000, staggerMs: 5200 }),
    goat: Object.freeze({ from: 510, to: 760, duration: .29, level: .029, wave: 'triangle', filter: 'bandpass', cutoff: 1280, noise: .008, maxDistance: 26, intervalMs: 17500, staggerMs: 4400 }),
    deer: Object.freeze({ from: 410, to: 690, duration: .42, level: .031, wave: 'sine', filter: 'bandpass', cutoff: 1480, noise: .006, maxDistance: 34, intervalMs: 19000, staggerMs: 5000 }),
    turtle: Object.freeze({ from: 280, to: 360, duration: .19, level: .015, wave: 'sine', filter: 'lowpass', cutoff: 520, noise: .012, maxDistance: 12, intervalMs: 26000, staggerMs: 3600 }),
    parrot: Object.freeze({ from: 980, to: 1680, duration: .25, level: .036, wave: 'sine', filter: 'bandpass', cutoff: 3100, noise: .005, maxDistance: 42, intervalMs: 13200, staggerMs: 5000 }),
    snake: Object.freeze({ from: 860, to: 510, duration: .23, level: .024, wave: 'sawtooth', filter: 'highpass', cutoff: 1250, noise: .03, maxDistance: 16, intervalMs: 22500, staggerMs: 4300 }),
    rabbit: Object.freeze({ from: 620, to: 820, duration: .12, level: .014, wave: 'sine', filter: 'bandpass', cutoff: 1750, noise: .006, maxDistance: 15, intervalMs: 23000, staggerMs: 4100 }),
    monkey: Object.freeze({ from: 470, to: 1040, duration: .3, level: .033, wave: 'triangle', filter: 'bandpass', cutoff: 2150, noise: .009, maxDistance: 36, intervalMs: 14500, staggerMs: 4700 }),
    iguana: Object.freeze({ from: 720, to: 560, duration: .11, level: .014, wave: 'triangle', filter: 'highpass', cutoff: 1650, noise: .012, maxDistance: 13, intervalMs: 25000, staggerMs: 3700 }),
    chicken: Object.freeze({ from: 420, to: 650, duration: .21, level: .026, wave: 'triangle', filter: 'bandpass', cutoff: 1320, noise: .006, maxDistance: 23, intervalMs: 16200, staggerMs: 4500 }),
    rat: Object.freeze({ from: 920, to: 640, duration: .095, level: .015, wave: 'sine', filter: 'highpass', cutoff: 2050, noise: .01, maxDistance: 14, intervalMs: 22500, staggerMs: 3900 }),
    seagull: Object.freeze({ from: 880, to: 1480, duration: .48, level: .032, wave: 'sine', filter: 'bandpass', cutoff: 2850, noise: .016, maxDistance: 44, intervalMs: 15000, staggerMs: 5200 }),
    frigatebird: Object.freeze({ from: 620, to: 1120, duration: .4, level: .03, wave: 'sine', filter: 'bandpass', cutoff: 2380, noise: .01, maxDistance: 42, intervalMs: 16800, staggerMs: 5100 }),
    fruitbat: Object.freeze({ from: 1480, to: 920, duration: .17, level: .022, wave: 'sine', filter: 'bandpass', cutoff: 2600, noise: .008, maxDistance: 25, intervalMs: 17000, staggerMs: 4500 }),
    dolphin: Object.freeze({ from: 1420, to: 2280, duration: .22, level: .031, wave: 'sine', filter: 'bandpass', cutoff: 3400, noise: .004, maxDistance: 40, intervalMs: 13200, staggerMs: 5100 }),
    seal: Object.freeze({ from: 320, to: 590, duration: .38, level: .03, wave: 'triangle', filter: 'bandpass', cutoff: 1180, noise: .012, maxDistance: 31, intervalMs: 18400, staggerMs: 4500 }),
    reef_fish: Object.freeze({ from: 1220, to: 1780, duration: .09, level: .012, wave: 'sine', filter: 'bandpass', cutoff: 2450, noise: .005, maxDistance: 17, intervalMs: 18500, staggerMs: 4200 }),
    clownfish: Object.freeze({ from: 1880, to: 1420, duration: .07, level: .011, wave: 'sine', filter: 'bandpass', cutoff: 2900, noise: .004, maxDistance: 13, intervalMs: 20500, staggerMs: 3900 }),
    stingray: Object.freeze({ from: 610, to: 390, duration: .21, level: .016, wave: 'sine', filter: 'lowpass', cutoff: 820, noise: .01, maxDistance: 18, intervalMs: 22000, staggerMs: 4300 }),
    octopus: Object.freeze({ from: 430, to: 260, duration: .18, level: .014, wave: 'sine', filter: 'lowpass', cutoff: 680, noise: .008, maxDistance: 14, intervalMs: 25500, staggerMs: 4200 }),
    moray: Object.freeze({ from: 310, to: 190, duration: .23, level: .019, wave: 'sawtooth', filter: 'lowpass', cutoff: 540, noise: .022, maxDistance: 17, intervalMs: 23000, staggerMs: 4300 }),
    lobster: Object.freeze({ from: 980, to: 680, duration: .085, level: .014, wave: 'square', filter: 'bandpass', cutoff: 1460, noise: .01, maxDistance: 15, intervalMs: 22000, staggerMs: 4100 }),
    crystal_crab: Object.freeze({ from: 1740, to: 1220, duration: .1, level: .017, wave: 'sine', filter: 'bandpass', cutoff: 2850, noise: .008, maxDistance: 16, intervalMs: 27000, staggerMs: 3900 }),
    penguin: Object.freeze({ from: 380, to: 740, duration: .34, level: .028, wave: 'triangle', filter: 'bandpass', cutoff: 1280, noise: .01, maxDistance: 29, intervalMs: 18800, staggerMs: 4700 }),
    shark: Object.freeze({ from: 76, to: 108, duration: .31, level: .021, wave: 'sine', filter: 'lowpass', cutoff: 260, noise: .018, maxDistance: 36, intervalMs: 20500, staggerMs: 4900 })
  });
  const FAUNA_FAMILY_FALLBACK = Object.freeze({
    bird: FAUNA_CALL_PROFILES.parrot, mammal: FAUNA_CALL_PROFILES.goat,
    reptile: FAUNA_CALL_PROFILES.iguana, bat: FAUNA_CALL_PROFILES.fruitbat,
    fish: FAUNA_CALL_PROFILES.reef_fish, ray: FAUNA_CALL_PROFILES.stingray,
    octopus: FAUNA_CALL_PROFILES.octopus, crustacean: FAUNA_CALL_PROFILES.crab,
    'marine-mammal': FAUNA_CALL_PROFILES.dolphin
  });
  function isFaunaActivityActive(activity, dayPhase) {
    const phase = Number.isFinite(dayPhase) ? ((dayPhase % 1) + 1) % 1 : .5;
    if (activity === 'night') return phase < .25 || phase >= .75;
    if (activity === 'dawn-dusk') return (phase >= .17 && phase < .32) || (phase >= .67 && phase < .82);
    if (activity === 'day') return phase >= .25 && phase < .75;
    return true;
  }
  const ECOSYSTEM_EVENT_PROFILES = Object.freeze({
    group_growth: Object.freeze({ from: 420, to: 710, duration: .24, level: .025, wave: 'sine', filter: 'bandpass', cutoff: 1900, noise: .004, maxDistance: 30, cooldownMs: 18000 }),
    group_decline: Object.freeze({ from: 210, to: 138, duration: .19, level: .022, wave: 'triangle', filter: 'lowpass', cutoff: 780, noise: .009, maxDistance: 26, cooldownMs: 20000 }),
    dawn_chorus: Object.freeze({ from: 560, to: 980, duration: .34, level: .024, wave: 'sine', filter: 'bandpass', cutoff: 2500, noise: .003, maxDistance: 32, cooldownMs: 45000 }),
    dusk_chorus: Object.freeze({ from: 480, to: 270, duration: .36, level: .021, wave: 'sine', filter: 'lowpass', cutoff: 1250, noise: .005, maxDistance: 30, cooldownMs: 45000 })
  });
  const ECOSYSTEM_HABITAT_TUNING = Object.freeze({
    land: Object.freeze({ pitch: .78, cutoff: .72, gain: 1, distance: 1 }),
    shore: Object.freeze({ pitch: .92, cutoff: .88, gain: .92, distance: .94 }),
    surface: Object.freeze({ pitch: 1.04, cutoff: 1.04, gain: .9, distance: .92 }),
    underwater: Object.freeze({ pitch: .66, cutoff: .58, gain: .72, distance: .72 }),
    air: Object.freeze({ pitch: 1.34, cutoff: 1.2, gain: .9, distance: 1.08 })
  });

  function ecosystemEventProfile(event, context = {}) {
    const id = String(event || '').toLowerCase();
    const base = ECOSYSTEM_EVENT_PROFILES[id];
    if (!base) return null;
    const habitat = String(context.habitat || 'land').toLowerCase();
    const tuning = ECOSYSTEM_HABITAT_TUNING[habitat] || ECOSYSTEM_HABITAT_TUNING.land;
    const coarse = !!context.coarse;
    return Object.freeze({
      event: id, habitat,
      from: clamp(base.from * tuning.pitch, 70, 4200),
      to: clamp(base.to * tuning.pitch, 70, 4200),
      duration: clamp(base.duration, .07, .48),
      level: base.level * tuning.gain * (coarse ? .76 : 1),
      wave: base.wave, filter: base.filter,
      cutoff: clamp(base.cutoff * tuning.cutoff, 180, 5200),
      noise: base.noise * (habitat === 'underwater' ? .55 : 1),
      maxDistance: base.maxDistance * tuning.distance * (coarse ? .84 : 1),
      cooldownMs: base.cooldownMs
    });
  }

  // Observe only coarse population snapshots. It emits one neutral acoustic event for a
  // count transition or a day/night boundary; no gameplay state is inferred or mutated.
  function createFaunaEventObserver() {
    const snapshots = new Map();
    function observe(input = {}) {
      const island = Number(input.island);
      if (!Number.isSafeInteger(island) || island < 0 || island > 4095) return null;
      const now = Number.isFinite(input.now) ? input.now : 0;
      const counts = input.counts && typeof input.counts === 'object' ? input.counts : {};
      const nearest = input.nearest && typeof input.nearest === 'object' ? input.nearest : {};
      const period = input.period === 'day' ? 'day' : 'night';
      const previous = snapshots.get(island);
      const next = { counts: Object.assign(Object.create(null), counts), nearest: Object.assign(Object.create(null), nearest), period, at: now };
      snapshots.set(island, next);
      while (snapshots.size > 8) snapshots.delete(snapshots.keys().next().value);
      if (!previous || now - previous.at > 5000 || now < previous.at) return null;

      let candidate = null;
      const ids = new Set([...Object.keys(previous.counts), ...Object.keys(next.counts)]);
      for (const species of ids) {
        const before = Math.max(0, Number(previous.counts[species]) || 0);
        const after = Math.max(0, Number(next.counts[species]) || 0);
        const delta = after - before;
        if (!delta) continue;
        const sample = next.nearest[species] || previous.nearest[species];
        const distance = Number(sample && sample.distance);
        if (!sample || !Number.isFinite(distance) || distance > 34 || !sample.position) continue;
        if (!candidate || distance < candidate.distance || (distance === candidate.distance && Math.abs(delta) > Math.abs(candidate.magnitude))) {
          candidate = { type: delta > 0 ? 'group_growth' : 'group_decline', species, sample, distance, magnitude: Math.min(4, Math.abs(delta)) };
        }
      }
      if (candidate) return Object.freeze({
        type: candidate.type, sourceId: 'island:' + island + ':species:' + candidate.species,
        species: candidate.species, position: candidate.sample.position,
        habitat: candidate.sample.habitat, biome: candidate.sample.biome,
        groupCount: Math.max(0, Number(next.counts[candidate.species]) || 0),
        magnitude: candidate.magnitude, now
      });

      if (previous.period !== period) {
        let sample = null, species = '';
        for (const [id, row] of Object.entries(next.nearest)) {
          const distance = Number(row && row.distance);
          const activity = String(row && row.activity || 'always');
          const suitable = period === 'day' ? ['day','dawn-dusk','always'].includes(activity) : ['night','dawn-dusk','always'].includes(activity);
          if (suitable && Number.isFinite(distance) && distance <= 34 && row.position && (!sample || distance < sample.distance)) {
            sample = { ...row, distance }; species = id;
          }
        }
        if (sample) return Object.freeze({
          type: period === 'day' ? 'dawn_chorus' : 'dusk_chorus',
          sourceId: 'island:' + island + ':period:' + period,
          species, position: sample.position, habitat: sample.habitat, biome: sample.biome,
          groupCount: Math.max(0, Number(next.counts[species]) || 0), magnitude: 1, now
        });
      }
      return null;
    }
    function reset(island) {
      if (island === undefined) snapshots.clear();
      else snapshots.delete(Number(island));
    }
    return Object.freeze({ observe, reset, size: () => snapshots.size });
  }

  function faunaCallProfile(species, context = {}) {
    const id = String(species || '').toLowerCase();
    const base = FAUNA_CALL_PROFILES[id] || FAUNA_FAMILY_FALLBACK[String(context.family || '').toLowerCase()];
    if (!base) return null;
    const groupCount = Math.round(clamp(context.groupCount === undefined ? 1 : context.groupCount, 1, 8));
    const activity = String(context.activity || 'always');
    const habitat = String(context.habitat || (id === 'shark' || id === 'dolphin' ? 'surface' : 'land'));
    const biomes = Array.isArray(context.biomes) ? context.biomes : null;
    const biomeMatch = !context.biome || !biomes || biomes.includes(String(context.biome).toLowerCase());
    return Object.freeze({
      species: id, from: base.from, to: base.to, duration: base.duration, level: base.level,
      wave: base.wave, filter: base.filter, cutoff: base.cutoff, noise: base.noise,
      maxDistance: base.maxDistance, intervalMs: Math.round(base.intervalMs * (groupCount >= 4 ? .88 : groupCount >= 2 ? .94 : 1)),
      staggerMs: base.staggerMs, groupCount, groupGain: Math.min(1.18, 1 + Math.max(0, groupCount - 1) * .045),
      activity, active: isFaunaActivityActive(activity, context.dayPhase), habitat, biomeMatch
    });
  }
  const safeStorage = {
    get(key) { try { return root.localStorage && root.localStorage.getItem(key); } catch (_) { return null; } },
    set(key, value) { try { if (root.localStorage) root.localStorage.setItem(key, value); } catch (_) {} }
  };

  function normalizeSettings(input) {
    const source = input && typeof input === 'object' ? input : {};
    return Object.freeze({
      enabled: source.enabled !== false,
      masterVolume: clamp(source.masterVolume === undefined ? 62 : source.masterVolume, 0, 100),
      ambienceVolume: clamp(source.ambienceVolume === undefined ? 72 : source.ambienceVolume, 0, 100),
      effectsVolume: clamp(source.effectsVolume === undefined ? 68 : source.effectsVolume, 0, 100),
      softMode: source.softMode !== false
    });
  }

  function resolveAcousticZone(state = {}, zoneOverride = null) {
    const underwater = !!state.underwater;
    const cave = !!state.inCave;
    const canopyCover = clamp(state.canopyCover, 0, 1);
    let zone = 'open_water';
    if (underwater) zone = 'underwater';
    else if (cave) zone = 'cave';
    else if (state.onLand && canopyCover >= .58) zone = 'dense_canopy';
    else if (state.onLand && canopyCover >= .22) zone = 'light_canopy';
    else if (state.onLand) zone = 'open_land';
    const forcedZone = ACOUSTIC_ZONE_PROFILES[zoneOverride || state.acousticZone] ? (zoneOverride || state.acousticZone) : null;
    if (forcedZone) zone = forcedZone;
    const profile = ACOUSTIC_ZONE_PROFILES[zone];
    const baseOcclusion = clamp(state.occlusion, 0, 1);
    let derivedOcclusion = baseOcclusion;
    if (zone === 'dense_canopy') derivedOcclusion = Math.max(baseOcclusion, .10 + canopyCover * .54);
    else if (zone === 'light_canopy') derivedOcclusion = Math.max(baseOcclusion, .045 + canopyCover * .31);
    else if (zone === 'cave') derivedOcclusion = Math.max(baseOcclusion, .76);
    else if (zone === 'underwater') derivedOcclusion = Math.max(baseOcclusion, .84);
    return Object.freeze({ zone, canopyCover, occlusion: clamp(derivedOcclusion, 0, .92), profile });
  }

  function acousticsFor(state = {}, zoneOverride = null) {
    const biome = String(state.biome || 'tropical').toLowerCase();
    const signature = BIOME_SIGNATURES[biome] || BIOME_SIGNATURES.tropical;
    const resolved = resolveAcousticZone(state, zoneOverride);
    const underwater = resolved.zone === 'underwater';
    const cave = resolved.zone === 'cave';
    const occlusion = resolved.occlusion;
    let cutoff = signature.cutoff * resolved.profile.cutoffScale;
    if (cave) cutoff = Math.min(cutoff, 2350);
    if (underwater) cutoff = Math.min(cutoff, 760);
    cutoff *= 1 - occlusion * 0.48;
    cutoff = clamp(cutoff, 420, 20000);
    const layers = Object.create(null);
    for (const [name, frequency] of Object.entries(signature.layers)) {
      let next = frequency;
      if (underwater) next = Math.min(next, name === 'underwater' ? 210 : 185 + frequency * 0.16);
      else if (cave && name !== 'cave') next *= 0.72;
      layers[name] = clamp(next * (1 - occlusion * 0.28), 80, 12000);
    }
    const reflection = underwater ? 0 : cave ? .105 : signature.reflection * resolved.profile.reflectionScale * (1 - occlusion * .28);
    return Object.freeze({ biome: BIOME_SIGNATURES[biome] ? biome : 'tropical', zone: resolved.zone, cutoff,
      rolloff: signature.rolloff + occlusion * .60 + resolved.profile.rolloffAdd, reflection,
      occlusion, canopyCover: resolved.canopyCover, voiceGainScale: resolved.profile.voiceGain,
      voiceRangeScale: resolved.profile.voiceRange, maxDistance: resolved.profile.maxDistance,
      windGainScale: resolved.profile.windGain, rainGainScale: resolved.profile.rainGain,
      underwater, cave, layers: Object.freeze(layers), gains: signature.gains });
  }

  function mixFor(state = {}) {
    const biome = String(state.biome || '').toLowerCase();
    const rain = clamp(state.rain, 0, 1);
    const wind = clamp(state.wind, 0, 2);
    const night = !!state.night;
    const zone = resolveAcousticZone(state, state.acousticZone);
    const cave = zone.zone === 'cave';
    const underwater = zone.zone === 'underwater';
    const forest = FOREST_BIOMES.has(biome) || biome === 'rare' || biome === 'mysterious';
    const cold = biome === 'cold' || biome === 'rocky';
    const volcanic = biome === 'volcanic';
    const active = state.active !== false && !state.paused && !state.hidden && state.enabled !== false;
    const signature = BIOME_SIGNATURES[biome] || BIOME_SIGNATURES.tropical;
    const scale = signature.gains;
    return Object.freeze({
      ocean: active ? (underwater ? 0.016 : cave ? 0.006 : state.onLand ? 0.075 : 0.14) * scale.ocean : 0,
      wind: active ? clamp(0.018 + wind * (cold ? 0.038 : 0.027), 0, 0.095) * (cave ? 0.22 : underwater ? 0.035 : 1) * zone.profile.windGain * scale.wind : 0,
      rain: active ? rain * 0.105 * (cave ? 0.08 : underwater ? 0.018 : 1) * zone.profile.rainGain * scale.rain : 0,
      forest: active && forest && !cave && !underwater ? (night ? 0.026 : 0.034) * scale.forest : 0,
      insects: active && forest && night && !cave && !underwater ? 0.012 * scale.insects : 0,
      cave: active && cave ? 0.018 * scale.cave : 0,
      volcanic: active && volcanic && !cave && !underwater ? 0.012 * scale.volcanic : 0,
      underwater: active && underwater && !cave ? 0.028 * scale.underwater : 0
    });
  }


  // Debounces zone-boundary changes and eases the acoustic parameters toward the
  // accepted zone. This is a tiny local state machine (no timers, DOM or per-frame work).
  function createAcousticZoneTransition(options = {}) {
    const coarse = !!options.coarse;
    const canopyHoldMs = clamp(options.canopyHoldMs === undefined ? (coarse ? 260 : 180) : options.canopyHoldMs, 60, 900);
    const specialHoldMs = clamp(options.specialHoldMs === undefined ? (coarse ? 190 : 125) : options.specialHoldMs, 60, 700);
    const blendMs = clamp(options.blendMs === undefined ? (coarse ? 760 : 520) : options.blendMs, 180, 1800);
    let activeZone = null, pendingZone = null, pendingSince = 0, lastNow = null;
    let currentAcoustics = null, currentMix = null, lastZoneChangeAt = 0, initialized = false;

    function candidateFor(state) {
      const raw = resolveAcousticZone(state).zone;
      if (!activeZone) return raw;
      // Water and cave remain higher-priority zones, but still pass through the
      // short temporal debounce to avoid toggling on noisy depth/entrance samples.
      if (raw === 'underwater' || raw === 'cave') return raw;
      if (activeZone === 'underwater' || activeZone === 'cave') return raw;
      if (!state.onLand) return 'open_water';
      const cover = clamp(state.canopyCover, 0, 1);
      if (activeZone === 'dense_canopy') {
        if (cover > .50) return 'dense_canopy';
        if (cover > .17) return 'light_canopy';
        return 'open_land';
      }
      if (activeZone === 'light_canopy') {
        if (cover >= .64) return 'dense_canopy';
        if (cover <= .16) return 'open_land';
        return 'light_canopy';
      }
      if (cover >= .64) return 'dense_canopy';
      if (cover >= .28) return 'light_canopy';
      return 'open_land';
    }

    function blendRecord(from, to, alpha, nestedKey) {
      if (!from) return to;
      const out = {};
      for (const key of Object.keys(to)) {
        const a = from[key], b = to[key];
        if (nestedKey && key === nestedKey && a && b) {
          const nested = {};
          for (const subKey of Object.keys(b)) {
            const av = a[subKey], bv = b[subKey];
            nested[subKey] = Number.isFinite(av) && Number.isFinite(bv) ? av + (bv - av) * alpha : bv;
          }
          out[key] = Object.freeze(nested);
        } else out[key] = Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * alpha : b;
      }
      return Object.freeze(out);
    }

    function update(state = {}, now = 0) {
      const stamp = Number.isFinite(now) ? now : 0;
      const monotonicNow = lastNow === null ? stamp : Math.max(lastNow, stamp);
      const dt = lastNow === null ? 0 : clamp(monotonicNow - lastNow, 0, 280);
      lastNow = monotonicNow;
      const candidate = candidateFor(state);
      let accepted = false;
      if (!activeZone) {
        activeZone = candidate;
        pendingZone = null;
        pendingSince = 0;
        lastZoneChangeAt = monotonicNow;
        accepted = true;
      } else if (candidate === activeZone) {
        pendingZone = null;
        pendingSince = 0;
      } else {
        if (pendingZone !== candidate) {
          pendingZone = candidate;
          pendingSince = monotonicNow;
        }
        const special = candidate === 'underwater' || candidate === 'cave' || activeZone === 'underwater' || activeZone === 'cave';
        const hold = special ? specialHoldMs : canopyHoldMs;
        if (monotonicNow - pendingSince >= hold) {
          activeZone = candidate;
          pendingZone = null;
          pendingSince = 0;
          lastZoneChangeAt = monotonicNow;
          accepted = true;
        }
      }

      const stableState = Object.assign({}, state, { acousticZone: activeZone });
      const targetAcoustics = acousticsFor(stableState, activeZone);
      const targetMix = mixFor(stableState);
      if (!initialized || !currentAcoustics || !currentMix) {
        currentAcoustics = targetAcoustics;
        currentMix = targetMix;
        initialized = true;
        lastZoneChangeAt = monotonicNow - blendMs * 5;
      } else if (dt > 0) {
        const alpha = 1 - Math.exp(-dt / blendMs);
        currentAcoustics = blendRecord(currentAcoustics, targetAcoustics, alpha, 'layers');
        currentMix = blendRecord(currentMix, targetMix, alpha);
      }
      const progress = currentAcoustics ? clamp(1 - Math.exp(-Math.max(0, monotonicNow - lastZoneChangeAt) / blendMs), 0, 1) : 0;
      return Object.freeze({ zone: activeZone, pendingZone, pendingForMs: pendingZone ? Math.max(0, monotonicNow - pendingSince) : 0,
        transitioning: !!pendingZone || progress < .985, progress, accepted, acoustics: currentAcoustics, mix: currentMix });
    }

    function reset() {
      activeZone = pendingZone = null;
      pendingSince = 0;
      lastNow = null;
      lastZoneChangeAt = 0;
      currentAcoustics = currentMix = null;
      initialized = false;
    }
    function snapshot() {
      return Object.freeze({ zone: activeZone, pendingZone, pendingForMs: pendingZone && lastNow !== null ? Math.max(0, lastNow - pendingSince) : 0,
        blending: !!currentAcoustics && !!currentMix });
    }
    return Object.freeze({ update, reset, state: snapshot });
  }


  // Estimates bounded radial motion from listener/source snapshots. This is a pitch
  // refinement for short procedural cues, not a continuous emitter or extra audio node.
  function createAcousticMotionTracker(options = {}) {
    const soundSpeed = clamp(options.soundSpeed === undefined ? 180 : options.soundSpeed, 80, 400);
    const maxSpeed = clamp(options.maxSpeed === undefined ? 22 : options.maxSpeed, 2, 40);
    const maxShift = clamp(options.maxShift === undefined ? .055 : options.maxShift, .01, .08);
    const smoothing = clamp(options.smoothing === undefined ? .42 : options.smoothing, .08, .9);
    const staleMs = clamp(options.staleMs === undefined ? 2400 : options.staleMs, 600, 8000);
    let listener = null;
    let listenerVelocity = { x: 0, y: 0, z: 0 };
    const sources = new Map();

    function vector(position) {
      if (!position || !Number.isFinite(Number(position.x)) || !Number.isFinite(Number(position.y)) || !Number.isFinite(Number(position.z))) return null;
      return { x: Number(position.x), y: Number(position.y), z: Number(position.z) };
    }
    function magnitude(v) { return Math.hypot(v.x, v.y, v.z); }
    function capVelocity(v) {
      const speed = magnitude(v);
      if (!Number.isFinite(speed) || speed <= maxSpeed) return v;
      const scale = maxSpeed / speed;
      return { x: v.x * scale, y: v.y * scale, z: v.z * scale };
    }
    function nextVelocity(previous, position, now) {
      if (!previous) return { x: 0, y: 0, z: 0 };
      const elapsed = now - previous.now;
      if (!Number.isFinite(elapsed) || elapsed < 35 || elapsed > staleMs) return { x: 0, y: 0, z: 0 };
      const seconds = elapsed / 1000;
      const raw = capVelocity({
        x: (position.x - previous.position.x) / seconds,
        y: (position.y - previous.position.y) / seconds,
        z: (position.z - previous.position.z) / seconds
      });
      return {
        x: previous.velocity.x * (1 - smoothing) + raw.x * smoothing,
        y: previous.velocity.y * (1 - smoothing) + raw.y * smoothing,
        z: previous.velocity.z * (1 - smoothing) + raw.z * smoothing
      };
    }
    function updateListener(position, now) {
      const point = vector(position);
      if (!point || !Number.isFinite(now)) return Object.freeze({ velocity: Object.freeze({ ...listenerVelocity }), valid: false });
      if (listener && now - listener.now >= 35) listenerVelocity = nextVelocity({ ...listener, velocity: listenerVelocity }, point, now);
      else if (listener && now - listener.now > staleMs) listenerVelocity = { x: 0, y: 0, z: 0 };
      listener = { position: point, now };
      return Object.freeze({ velocity: Object.freeze({ ...listenerVelocity }), valid: true });
    }
    function sampleSource(id, position, now) {
      const point = vector(position);
      const key = String(id || 'source').slice(0, 80);
      if (!point || !Number.isFinite(now)) return Object.freeze({ radialSpeed: 0, pitchScale: 1, valid: false });
      const previous = sources.get(key);
      let velocity = { x: 0, y: 0, z: 0 };
      if (previous) velocity = nextVelocity({ ...previous, velocity: previous.velocity }, point, now);
      const listenerPoint = listener && listener.position;
      let radialSpeed = 0;
      if (listenerPoint) {
        const dx = point.x - listenerPoint.x, dy = point.y - listenerPoint.y, dz = point.z - listenerPoint.z;
        const distance = Math.hypot(dx, dy, dz);
        if (distance > .25) {
          radialSpeed = ((velocity.x - listenerVelocity.x) * dx + (velocity.y - listenerVelocity.y) * dy + (velocity.z - listenerVelocity.z) * dz) / distance;
        }
      }
      radialSpeed = clamp(radialSpeed, -maxSpeed, maxSpeed);
      const rawScale = clamp(soundSpeed / (soundSpeed + radialSpeed), 1 - maxShift, 1 + maxShift);
      const pitchScale = previous ? previous.pitchScale * .38 + rawScale * .62 : rawScale;
      sources.set(key, { position: point, now, velocity, pitchScale });
      if (sources.size > 96) {
        for (const [sourceKey, row] of sources) if (now - row.now > staleMs * 3) sources.delete(sourceKey);
        while (sources.size > 96) sources.delete(sources.keys().next().value);
      }
      return Object.freeze({ radialSpeed, pitchScale: clamp(pitchScale, 1 - maxShift, 1 + maxShift),
        sourceVelocity: Object.freeze({ ...velocity }), listenerVelocity: Object.freeze({ ...listenerVelocity }), valid: true });
    }
    function reset() {
      listener = null;
      listenerVelocity = { x: 0, y: 0, z: 0 };
      sources.clear();
    }
    function snapshot() {
      return Object.freeze({ sourceCount: sources.size, listenerSpeed: magnitude(listenerVelocity), maxShift });
    }
    return Object.freeze({ updateListener, sampleSource, reset, state: snapshot });
  }

  // Converts world-space source/listener coordinates into a stable listener-relative
  // direction descriptor. PannerNode still performs the actual HRTF/equal-power spatialization.
  function resolveAcousticDirection(listener, source, forward = { x: 0, y: 0, z: -1 }) {
    const valid = point => point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y)) && Number.isFinite(Number(point.z));
    if (!valid(listener) || !valid(source)) return Object.freeze({ valid: false, distance: 0, direction: Object.freeze({ x: 0, y: 0, z: 0 }), azimuth: 0, elevation: 0, frontDot: 0, sideDot: 0 });
    const dx = Number(source.x) - Number(listener.x), dy = Number(source.y) - Number(listener.y), dz = Number(source.z) - Number(listener.z);
    const distance = Math.hypot(dx, dy, dz);
    if (!Number.isFinite(distance) || distance < .001) return Object.freeze({ valid: true, distance: 0, direction: Object.freeze({ x: 0, y: 0, z: 0 }), azimuth: 0, elevation: 0, frontDot: 1, sideDot: 0 });
    const direction = { x: dx / distance, y: dy / distance, z: dz / distance };
    let fx = valid(forward) ? Number(forward.x) : 0, fz = valid(forward) ? Number(forward.z) : -1;
    const fl = Math.hypot(fx, fz);
    if (fl < .001) { fx = 0; fz = -1; } else { fx /= fl; fz /= fl; }
    const frontDot = clamp(direction.x * fx + direction.z * fz, -1, 1);
    const sideDot = clamp(direction.x * -fz + direction.z * fx, -1, 1);
    return Object.freeze({ valid: true, distance: Number(distance.toFixed(3)), direction: Object.freeze(direction),
      azimuth: Number(Math.atan2(sideDot, frontDot).toFixed(5)), elevation: Number(Math.asin(clamp(direction.y, -1, 1)).toFixed(5)), frontDot, sideDot });
  }

  // A bounded geometric estimate along the listener-to-source path. A few cached
  // heightfield samples approximate ridge/terrain-edge diffraction; this is not ray tracing.
  function resolveTerrainEdgeDiffraction(profile = {}) {
    const distance = clamp(profile.distance, 0, 220);
    const listenerY = Number(profile.listenerY), sourceY = Number(profile.sourceY);
    const samples = Array.isArray(profile.samples) ? profile.samples.slice(0, 5) : [];
    if (distance < 6 || samples.length === 0 || !Number.isFinite(listenerY) || !Number.isFinite(sourceY)) {
      return Object.freeze({ available: false, edgeStrength: 0, ridgeClearance: 0, edgeT: .5,
        gainScale: 1, cutoffScale: 1, rangeScale: 1, rolloffAdd: 0 });
    }
    let ridgeClearance = 0, edgeT = .5, steepness = 0, previous = null, validSamples = 0;
    for (const row of samples) {
      if (!row || !Number.isFinite(Number(row.t)) || !Number.isFinite(Number(row.terrainY))) continue;
      const t = clamp(row.t, 0, 1);
      const lineY = listenerY + (sourceY - listenerY) * t;
      const clearance = Number(row.terrainY) - lineY;
      if (clearance > ridgeClearance) { ridgeClearance = clearance; edgeT = t; }
      if (previous) {
        const span = Math.max(.05, Math.abs(t - previous.t) * distance);
        steepness = Math.max(steepness, Math.abs(Number(row.terrainY) - previous.terrainY) / span);
      }
      previous = { t, terrainY: Number(row.terrainY) };
      validSamples++;
    }
    if (!validSamples) return Object.freeze({ available: false, edgeStrength: 0, ridgeClearance: 0, edgeT: .5,
      gainScale: 1, cutoffScale: 1, rangeScale: 1, rolloffAdd: 0 });
    // Low-frequency energy bends around a ridge: keep the loss moderate rather than hard-muting.
    const prominence = clamp((ridgeClearance - .42) / 4.8, 0, 1);
    const edgeSharpness = clamp(steepness / 1.15, 0, 1);
    const edgeStrength = clamp(prominence * (.72 + edgeSharpness * .28), 0, .92);
    return Object.freeze({ available: true, edgeStrength, ridgeClearance: Number(ridgeClearance.toFixed(3)), edgeT,
      steepness: Number(steepness.toFixed(4)), gainScale: clamp(1 - edgeStrength * .20, .80, 1),
      cutoffScale: clamp(1 - edgeStrength * .34, .66, 1), rangeScale: clamp(1 - edgeStrength * .12, .88, 1),
      rolloffAdd: edgeStrength * .12 });
  }

  // Combines listener/source canopy and medium context with directional terrain-edge diffraction.
  // All terrain influence is supplied as a small pre-sampled height profile; this function never raycasts.
  function resolveMovingSourceAttenuation(state = {}) {
    const listenerOcclusion = clamp(state.listenerOcclusion, 0, .92);
    const sourceCover = clamp(state.sourceCanopyCover, 0, .92);
    const explicitSourceOcclusion = clamp(state.sourceOcclusion, 0, .92);
    let canopyOcclusion = 0;
    if (state.sourceZone === 'dense_canopy' || sourceCover >= .58) canopyOcclusion = .10 + sourceCover * .54;
    else if (state.sourceZone === 'light_canopy' || sourceCover >= .22) canopyOcclusion = .045 + sourceCover * .31;
    const sourceOcclusion = clamp(Math.max(explicitSourceOcclusion, canopyOcclusion), 0, .92);
    const sourceUnderwater = state.sourceZone === 'underwater' || state.sourceHabitat === 'underwater';
    const listenerUnderwater = !!state.listenerUnderwater;
    const mediumMismatch = sourceUnderwater !== listenerUnderwater;
    const caveMismatch = (state.sourceZone === 'cave') !== !!state.listenerCave;
    const combinedOcclusion = clamp(1 - (1 - listenerOcclusion * .42) * (1 - sourceOcclusion * .48) + (caveMismatch ? .12 : 0), 0, .88);
    const diffraction = resolveTerrainEdgeDiffraction(state.terrainProfile || {});
    const direction = resolveAcousticDirection(state.listenerPosition, state.sourcePosition, state.listenerForward);
    const baseGain = mediumMismatch ? .26 : clamp(1 - combinedOcclusion * .36 - (caveMismatch ? .08 : 0), .48, 1);
    const baseCutoff = mediumMismatch ? .34 : clamp(1 - combinedOcclusion * .52 - (caveMismatch ? .18 : 0), .32, 1);
    const baseRange = mediumMismatch ? .58 : clamp(1 - combinedOcclusion * .19 - (caveMismatch ? .12 : 0), .70, 1);
    const gainScale = clamp(baseGain * diffraction.gainScale, 0, 1);
    const cutoffScale = clamp(baseCutoff * diffraction.cutoffScale, .2, 1);
    const rangeScale = clamp(baseRange * diffraction.rangeScale, .35, 1);
    return Object.freeze({ listenerOcclusion, sourceOcclusion, combinedOcclusion, mediumMismatch, caveMismatch, diffraction, direction,
      gainScale, cutoffScale, rangeScale, rolloffAdd: combinedOcclusion * .24 + (mediumMismatch ? .12 : 0) + (caveMismatch ? .08 : 0) + diffraction.rolloffAdd });
  }

  function wildlifeCrossfadeKey(sourceId, species) {
    const id = String(sourceId || '').slice(0, 80);
    const island = /^island:(\d+):/.exec(id);
    return island
      ? 'wildlife:island:' + island[1] + ':species:' + String(species || 'unknown').slice(0, 32)
      : 'wildlife:' + id;
  }

  function create(options = {}) {
    const storage = options.storage || safeStorage;
    let parsed = null;
    try { const raw = storage.get(STORAGE_KEY); parsed = raw ? JSON.parse(raw) : null; } catch (_) { parsed = null; }
    let settings = normalizeSettings(parsed);
    let audio = null, master = null, effectsBus = null, compressor = null, noiseBuffer = null, environmentFilter = null, reflectionDelay = null, reflectionFilter = null, reflectionGain = null;
    const scheduledValues = new WeakMap();
    let layers = Object.create(null), unlocked = false, disposed = false, lastUpdate = 0;
    const coarse = !!options.coarse;
    const zoneTransition = createAcousticZoneTransition({ coarse });
    let currentMix = mixFor({ active: false }), currentAcoustics = acousticsFor({}), nextChirpAt = 0, chirpIndex = 0, resumePending = false, sceneActive = false, cueSequence = 0;
    const activeVoices = new Set(), lastCues = new Map(), cueHistory = [], faunaNextAt = new Map(), ecosystemNextAt = new Map();
    const crossfadeVoices = new Map(), sourceVoices = new Map();
    const motionTracker = createAcousticMotionTracker({ maxShift: coarse ? .042 : .055, smoothing: coarse ? .34 : .42 });
    let listenerPosition = { x: 0, y: 0, z: 0 }, listenerForward = { x: 0, y: 0, z: -1 }, lastFaunaAt = -Infinity, lastEcosystemAt = -Infinity;
    const Ctor = options.AudioContextCtor || root.AudioContext || root.webkitAudioContext;

    function persist() {
      try { storage.set(STORAGE_KEY, JSON.stringify(settings)); } catch (_) {}
    }
    function target(param, value, timeConstant) {
      if (!param) return;
      const previous = scheduledValues.get(param);
      if (Number.isFinite(previous) && Math.abs(previous - value) < 0.00025) return;
      scheduledValues.set(param, value);
      const now = audio ? audio.currentTime : 0;
      try {
        if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(now);
        if (typeof param.setTargetAtTime === 'function') param.setTargetAtTime(value, now, timeConstant || (settings.softMode ? 0.9 : 0.45));
        else param.value = value;
      } catch (_) { try { param.value = value; } catch (_) {} }
    }
    function setPosition(panner, position, timeConstant = 0.18) {
      if (!panner || !position) return;
      const p = position;
      const values = [Number(p.x) || 0, Number(p.y) || 0, Number(p.z) || 0];
      const params = [panner.positionX, panner.positionY, panner.positionZ];
      if (params.every(Boolean)) params.forEach((param, i) => target(param, values[i], timeConstant));
      else if (typeof panner.setPosition === 'function') panner.setPosition(values[0], values[1], values[2]);
    }
    function fadeVoiceOut(voice, durationMs) {
      if (!voice || !activeVoices.has(voice) || voice.fadingOut || !audio) return false;
      voice.fadingOut = true;
      const start = audio.currentTime;
      const end = start + clamp(durationMs, 24, 120) / 1000;
      for (const param of [voice.gain && voice.gain.gain, voice.noiseGain && voice.noiseGain.gain]) {
        if (!param) continue;
        try {
          if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(start);
          if (typeof param.setValueAtTime === 'function') param.setValueAtTime(Math.max(.0001, Number(param.value) || .0001), start);
          if (typeof param.linearRampToValueAtTime === 'function') param.linearRampToValueAtTime(.0001, end);
          else param.value = .0001;
        } catch (_) { try { param.value = .0001; } catch (_) {} }
      }
      try { voice.osc.stop(end + .012); } catch (_) {}
      try { if (voice.noiseSource) voice.noiseSource.stop(end + .008); } catch (_) {}
      return true;
    }
    function moveSourceVoice(sourceId, position, motion, metadata = {}) {
      const voice = sourceVoices.get(String(sourceId || '').slice(0, 80));
      if (!voice || !activeVoices.has(voice)) return;
      if (position && Number.isFinite(Number(position.x)) && Number.isFinite(Number(position.y)) && Number.isFinite(Number(position.z))) {
        voice.position = { x: Number(position.x), y: Number(position.y), z: Number(position.z) };
        if (voice.panner) setPosition(voice.panner, voice.position, coarse ? .24 : .16);
      }
      if (motion && motion.valid) {
        voice.sourceVelocity = motion.sourceVelocity || voice.sourceVelocity;
        voice.motionAt = Number.isFinite(metadata.now) ? metadata.now : voice.motionAt;
      }
      if (Number.isFinite(metadata.sourceCanopyCover)) voice.sourceCanopyCover = clamp(metadata.sourceCanopyCover, 0, .92);
      if (Number.isFinite(metadata.sourceOcclusion)) voice.sourceOcclusion = clamp(metadata.sourceOcclusion, 0, .92);
      if (metadata.sourceZone) voice.sourceZone = String(metadata.sourceZone).slice(0, 24);
      if (metadata.sourceHabitat) voice.sourceHabitat = String(metadata.sourceHabitat).slice(0, 24);
      if (metadata.terrainProfile && typeof metadata.terrainProfile === 'object') voice.terrainProfile = metadata.terrainProfile;
    }

    function updateActivePropagation(now) {
      if (!audio || !activeVoices.size) return;
      for (const voice of activeVoices) {
        if (!voice.propagationCue || !voice.panner || !voice.position) continue;
        const age = Number.isFinite(voice.motionAt) ? clamp((now - voice.motionAt) / 1000, 0, coarse ? .09 : .13) : 0;
        const velocity = voice.sourceVelocity || { x: 0, y: 0, z: 0 };
        const predicted = {
          x: voice.position.x + (Number(velocity.x) || 0) * age,
          y: voice.position.y + (Number(velocity.y) || 0) * age,
          z: voice.position.z + (Number(velocity.z) || 0) * age
        };
        setPosition(voice.panner, predicted, coarse ? .25 : .17);
        const transmission = resolveMovingSourceAttenuation({
          listenerOcclusion: currentAcoustics.occlusion, sourceCanopyCover: voice.sourceCanopyCover,
          sourceOcclusion: voice.sourceOcclusion, sourceZone: voice.sourceZone, sourceHabitat: voice.sourceHabitat,
          listenerUnderwater: currentAcoustics.underwater, listenerCave: currentAcoustics.cave,
          terrainProfile: voice.terrainProfile, listenerPosition, sourcePosition: predicted, listenerForward
        });
        voice.direction = transmission.direction;
        voice.diffraction = transmission.diffraction;
        const effectiveRange = Math.max(8, voice.baseMaxDistance * currentAcoustics.voiceRangeScale * transmission.rangeScale);
        const dx = predicted.x - listenerPosition.x, dy = predicted.y - listenerPosition.y, dz = predicted.z - listenerPosition.z;
        const distance = Math.hypot(dx, dy, dz);
        // A short terminal fade prevents a source crossing maxDistance from popping.
        const edgeFade = clamp((1 - distance / effectiveRange) / .12, 0, 1);
        if (voice.propagationGain) target(voice.propagationGain.gain, transmission.gainScale * edgeFade, coarse ? .28 : .19);
        if (voice.filter && Number.isFinite(voice.baseCutoff)) target(voice.filter.frequency, Math.max(180, voice.baseCutoff * transmission.cutoffScale), coarse ? .30 : .20);
        voice.panner.maxDistance = effectiveRange;
        const nextRolloff = clamp(currentAcoustics.rolloff + transmission.rolloffAdd, .5, 3);
        if (Math.abs((voice.panner.rolloffFactor || 0) - nextRolloff) > .06) voice.panner.rolloffFactor = nextRolloff;
      }
    }
    function connectSpatial(gain, destination) {
      if (typeof audio.createPanner !== 'function') { gain.connect(destination); return null; }
      const panner = audio.createPanner();
      panner.panningModel = coarse ? 'equalpower' : 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 4;
      panner.maxDistance = 180;
      panner.rolloffFactor = 1.15;
      gain.connect(panner); panner.connect(destination);
      if (reflectionDelay && !coarse) panner.connect(reflectionDelay);
      return panner;
    }
    function createNoiseBuffer() {
      const length = Math.max(22050, Math.floor(audio.sampleRate * 1.7));
      const buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      let seed = 0x1199a11;
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = (seed / 4294967295) * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
        data[i] = Math.max(-0.85, Math.min(0.85, pink));
      }
      return buffer;
    }
    function addNoiseLayer(name, filterType, frequency, spatial, q = 0.55) {
      const source = audio.createBufferSource(); source.buffer = noiseBuffer; source.loop = true;
      const filter = audio.createBiquadFilter(); filter.type = filterType; filter.frequency.value = frequency; filter.Q.value = q;
      const gain = audio.createGain(); gain.gain.value = 0;
      source.connect(filter); filter.connect(gain);
      const panner = spatial ? connectSpatial(gain, master) : (gain.connect(master), null);
      source.start(0);
      layers[name] = { source, filter, gain, panner };
    }
    function createGraph() {
      if (audio || disposed) return !!audio;
      if (typeof Ctor !== 'function') return false;
      try {
        audio = new Ctor();
        master = audio.createGain(); master.gain.value = 0;
        effectsBus = audio.createGain(); effectsBus.gain.value = 0; effectsBus.connect(master);
        environmentFilter = audio.createBiquadFilter(); environmentFilter.type = 'lowpass'; environmentFilter.frequency.value = 20000; environmentFilter.Q.value = .22;
        compressor = audio.createDynamicsCompressor();
        compressor.threshold.value = -24; compressor.knee.value = 18;
        compressor.ratio.value = 3; compressor.attack.value = 0.025; compressor.release.value = 0.3;
        master.connect(environmentFilter); environmentFilter.connect(compressor); compressor.connect(audio.destination);
        if (!coarse && typeof audio.createDelay === 'function') {
          reflectionDelay = audio.createDelay(.24); reflectionFilter = audio.createBiquadFilter(); reflectionGain = audio.createGain();
          reflectionDelay.delayTime.value = .082; reflectionFilter.type = 'lowpass'; reflectionFilter.frequency.value = 1350; reflectionFilter.Q.value = .5; reflectionGain.gain.value = 0;
          reflectionDelay.connect(reflectionFilter); reflectionFilter.connect(reflectionGain); reflectionGain.connect(master);
        }
        noiseBuffer = createNoiseBuffer();
        addNoiseLayer('ocean', 'lowpass', 540, true, 0.35);
        addNoiseLayer('wind', 'lowpass', 420, false, 0.45);
        addNoiseLayer('rain', 'highpass', 1750, false, 0.45);
        addNoiseLayer('forest', 'bandpass', 1450, true, 0.7);
        addNoiseLayer('insects', 'highpass', 3100, true, 0.8);
        addNoiseLayer('cave', 'lowpass', 260, true, 0.8);
        addNoiseLayer('volcanic', 'lowpass', 120, true, 0.6);
        addNoiseLayer('underwater', 'lowpass', 210, true, 0.75);
        unlocked = true;
        applyAcoustics(currentAcoustics);
        applyMix(currentMix);
        return true;
      } catch (_) {
        try { if (audio && typeof audio.close === 'function') audio.close(); } catch (_) {}
        audio = master = effectsBus = compressor = noiseBuffer = environmentFilter = reflectionDelay = reflectionFilter = reflectionGain = null; layers = Object.create(null); unlocked = false;
        return false;
      }
    }
    function applyAcoustics(acoustics) {
      if (!audio || !environmentFilter || !acoustics) return;
      target(environmentFilter.frequency, acoustics.cutoff, settings.softMode ? 1.05 : .52);
      target(environmentFilter.Q, acoustics.underwater ? .46 : acoustics.cave ? .34 : .22, .5);
      target(reflectionGain && reflectionGain.gain, acoustics.reflection, 1.1);
      if (reflectionFilter) target(reflectionFilter.frequency, acoustics.cave ? 920 : 1500, .8);
      for (const [name, layer] of Object.entries(layers)) {
        const frequency = acoustics.layers[name];
        if (Number.isFinite(frequency)) target(layer.filter.frequency, frequency, .85);
        if (layer.panner) {
          layer.panner.rolloffFactor = acoustics.rolloff;
          layer.panner.refDistance = acoustics.underwater ? 1.6 : acoustics.cave ? 2.2 : acoustics.zone === 'dense_canopy' ? 4.8 : 4;
          layer.panner.maxDistance = acoustics.maxDistance || (acoustics.underwater ? 90 : 180);
        }
      }
    }

    function applyMix(mix) {
      if (!audio || !master) return;
      const output = settings.enabled ? (settings.masterVolume / 100) * (settings.softMode ? 0.54 : 0.72) : 0;
      target(master.gain, output, settings.softMode ? 1.0 : 0.5);
      const scale = settings.ambienceVolume / 100;
      target(effectsBus && effectsBus.gain, settings.effectsVolume / 100, settings.softMode ? 0.8 : 0.4);
      for (const name of Object.keys(layers)) target(layers[name].gain.gain, (mix[name] || 0) * scale, settings.softMode ? 1.15 : 0.55);
    }
    function chirp(position, gameTime) {
      if (!audio || !master || settings.ambienceVolume < 12 || currentMix.forest <= 0.001 || gameTime < nextChirpAt) return;
      nextChirpAt = gameTime + 8 + ((chirpIndex * 7) % 9);
      const osc = audio.createOscillator(), gain = audio.createGain();
      const panner = typeof audio.createPanner === 'function' ? audio.createPanner() : null;
      osc.type = 'sine';
      const start = audio.currentTime, base = 1850 + ((chirpIndex * 173) % 1150);
      osc.frequency.setValueAtTime(base, start);
      osc.frequency.exponentialRampToValueAtTime(base * 1.42, start + 0.12);
      osc.frequency.exponentialRampToValueAtTime(base * 0.88, start + 0.38);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(settings.softMode ? 0.0022 : 0.004, start + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
      osc.connect(gain);
      if (panner) { panner.panningModel = coarse ? 'equalpower' : 'HRTF'; panner.distanceModel = 'inverse'; panner.refDistance = 3; panner.maxDistance = 100; panner.rolloffFactor = currentAcoustics.rolloff; setPosition(panner, position); gain.connect(panner); panner.connect(master); if (reflectionDelay && !coarse) panner.connect(reflectionDelay); }
      else gain.connect(master);
      osc.start(start); osc.stop(start + 0.5);
      osc.onended = () => { try { osc.disconnect(); gain.disconnect(); panner && panner.disconnect(); } catch (_) {} };
      chirpIndex++;
    }
    function playCue(name, options = {}) {
      const baseSpec = CUE_SPECS[name];
      const spec = baseSpec && name === 'fauna_call' && options.faunaProfile ? Object.assign({}, baseSpec, options.faunaProfile) : baseSpec && name === 'ecosystem_event' && options.ecosystemProfile ? Object.assign({}, baseSpec, options.ecosystemProfile) : baseSpec;
      if (!spec || disposed || !audio || !unlocked || !settings.enabled || settings.effectsVolume <= 0 || !sceneActive || !effectsBus) return false;
      const now = Number.isFinite(options.now) ? options.now : (typeof performance !== 'undefined' ? performance.now() : audio.currentTime * 1000);
      const sourceId = String(options.sourceId || 'local').slice(0, 72);
      const key = name + ':' + sourceId;
      const cooldown = Number.isFinite(options.cooldownMs) ? Math.max(0, options.cooldownMs) : spec.cooldown;
      const previous = lastCues.get(key);
      if (Number.isFinite(previous) && now - previous < cooldown) return false;
      while (cueHistory.length && now - cueHistory[0] > 1000) cueHistory.shift();
      if (cueHistory.length >= 5 || activeVoices.size >= 6) return false;

      const propagationCue = name === 'fauna_call' || name === 'ecosystem_event';
      const crossfadeKey = propagationCue && options.crossfadeKey ? String(options.crossfadeKey).slice(0, 112) : null;
      const crossfadeMs = crossfadeKey ? clamp(options.crossfadeMs === undefined ? (coarse ? 72 : 48) : options.crossfadeMs, 24, 120) : 0;
      const previousVoice = crossfadeKey ? crossfadeVoices.get(crossfadeKey) : null;
      const sourceTransmission = propagationCue ? resolveMovingSourceAttenuation({
        listenerOcclusion: currentAcoustics.occlusion, sourceCanopyCover: options.sourceCanopyCover,
        sourceOcclusion: options.sourceOcclusion, sourceZone: options.sourceZone, sourceHabitat: options.sourceHabitat || (options.faunaProfile && options.faunaProfile.habitat),
        listenerUnderwater: currentAcoustics.underwater, listenerCave: currentAcoustics.cave,
        terrainProfile: options.terrainProfile, listenerPosition, sourcePosition: options.position, listenerForward
      }) : null;
      const osc = audio.createOscillator();
      const filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      const propagationGainNode = propagationCue ? audio.createGain() : null;
      const start = audio.currentTime;
      const duration = spec.duration;
      const variation = 1 + (((cueSequence * 7) % 9) - 4) * 0.012;
      const dopplerScale = propagationCue ? clamp(options.dopplerScale === undefined ? 1 : options.dopplerScale, .92, 1.08) : 1;
      const from = Math.max(35, spec.from * variation * dopplerScale), to = Math.max(35, spec.to * variation * dopplerScale);
      const propagationCutoff = propagationCue ? sourceTransmission.cutoffScale : 1;
      const propagationGain = propagationCue ? currentAcoustics.voiceGainScale : 1;
      if (propagationGainNode) propagationGainNode.gain.setValueAtTime(sourceTransmission.gainScale, start);
      osc.type = spec.wave; filter.type = spec.filter; filter.frequency.value = Math.max(180, spec.cutoff * propagationCutoff);
      filter.Q.value = name === 'fauna_call' ? 1.2 : 0.72;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      const peak = spec.level * (settings.softMode ? 0.66 : 1) * propagationGain * clamp(options.levelScale === undefined ? 1 : options.levelScale, 0, 1.35);
      const attack = crossfadeKey ? Math.min(crossfadeMs / 1000, duration * .42) : Math.min(0.025, duration * 0.22);
      gain.gain.linearRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration + 0.025);
      osc.connect(filter);
      if (propagationGainNode) { filter.connect(propagationGainNode); propagationGainNode.connect(gain); }
      else filter.connect(gain);
      const panner = typeof audio.createPanner === 'function' ? connectSpatial(gain, effectsBus) : null;
      if (!panner && typeof audio.createPanner !== 'function') gain.connect(effectsBus);
      else if (panner) {
        panner.refDistance = currentAcoustics.underwater ? 1.6 : currentAcoustics.zone === 'dense_canopy' ? 3.2 : 2.6;
        const zoneRange = propagationCue ? currentAcoustics.voiceRangeScale * sourceTransmission.rangeScale : 1;
        panner.maxDistance = spec.maxDistance * zoneRange; panner.rolloffFactor = currentAcoustics.rolloff + (sourceTransmission ? sourceTransmission.rolloffAdd : 0);
        setPosition(panner, options.position || { x: 0, y: 0, z: 0 });
      }
      let noiseSource = null, noiseFilter = null, noiseGain = null;
      if (spec.noise > 0 && noiseBuffer) {
        noiseSource = audio.createBufferSource(); noiseSource.buffer = noiseBuffer;
        noiseFilter = audio.createBiquadFilter();
        const underwaterEvent = name === 'ecosystem_event' && options.ecosystemProfile && options.ecosystemProfile.habitat === 'underwater';
        noiseFilter.type = underwaterEvent ? 'bandpass' : name.includes('water') || name === 'hook_splash' ? 'highpass' : 'lowpass';
        noiseFilter.frequency.value = underwaterEvent ? Math.min(1100, spec.cutoff) : name.includes('water') || name === 'hook_splash' ? 1850 : Math.max(380, spec.cutoff * 0.72);
        noiseGain = audio.createGain(); noiseGain.gain.setValueAtTime(0.0001, start);
        noiseGain.gain.linearRampToValueAtTime(spec.noise * (settings.softMode ? 0.68 : 1) * propagationGain, start + (crossfadeKey ? Math.min(crossfadeMs / 1000, duration * .36) : Math.min(0.018, duration * 0.2)));
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.72);
        noiseSource.connect(noiseFilter); noiseFilter.connect(noiseGain);
        if (propagationGainNode) noiseGain.connect(propagationGainNode);
        else noiseGain.connect(panner || effectsBus);
      }
      const initialPosition = options.position && Number.isFinite(Number(options.position.x)) && Number.isFinite(Number(options.position.y)) && Number.isFinite(Number(options.position.z))
        ? { x: Number(options.position.x), y: Number(options.position.y), z: Number(options.position.z) } : { x: 0, y: 0, z: 0 };
      const voice = { osc, filter, gain, panner, noiseSource, noiseFilter, noiseGain, propagationGain: propagationGainNode,
        propagationCue, baseCutoff: spec.cutoff, baseMaxDistance: spec.maxDistance, position: initialPosition,
        sourceVelocity: options.sourceVelocity || { x: 0, y: 0, z: 0 }, motionAt: Number.isFinite(options.now) ? options.now : 0,
        sourceCanopyCover: clamp(options.sourceCanopyCover, 0, .92), sourceOcclusion: clamp(options.sourceOcclusion, 0, .92),
        sourceZone: options.sourceZone || '', sourceHabitat: options.sourceHabitat || (options.faunaProfile && options.faunaProfile.habitat) || '',
        terrainProfile: options.terrainProfile || null, direction: sourceTransmission ? sourceTransmission.direction : null,
        diffraction: sourceTransmission ? sourceTransmission.diffraction : null,
        crossfadeKey, sourceId: options.liveSourceId || null, dopplerScale, fadingOut: false };
      activeVoices.add(voice);
      if (crossfadeKey) {
        if (previousVoice && previousVoice !== voice) fadeVoiceOut(previousVoice, crossfadeMs);
        crossfadeVoices.set(crossfadeKey, voice);
      }
      if (voice.sourceId) sourceVoices.set(String(voice.sourceId).slice(0, 80), voice);
      const cleanup = () => {
        if (!activeVoices.has(voice)) return;
        activeVoices.delete(voice);
        if (voice.crossfadeKey && crossfadeVoices.get(voice.crossfadeKey) === voice) crossfadeVoices.delete(voice.crossfadeKey);
        if (voice.sourceId && sourceVoices.get(voice.sourceId) === voice) sourceVoices.delete(voice.sourceId);
        try { osc.disconnect(); filter.disconnect(); gain.disconnect(); propagationGainNode && propagationGainNode.disconnect(); panner && panner.disconnect(); noiseSource && noiseSource.disconnect(); noiseFilter && noiseFilter.disconnect(); noiseGain && noiseGain.disconnect(); } catch (_) {}
      };
      osc.onended = cleanup;
      try { osc.start(start); osc.stop(start + duration + 0.04); if (noiseSource) { noiseSource.start(start); noiseSource.stop(start + duration * 0.78); } }
      catch (_) { cleanup(); return false; }
      lastCues.set(key, now); cueHistory.push(now); cueSequence++;
      if (lastCues.size > 96) {
        const cutoff = now - 30000;
        for (const [cueKey, stamp] of lastCues) if (stamp < cutoff) lastCues.delete(cueKey);
      }
      return true;
    }
    function playFaunaCall(options = {}) {
      if (disposed || !audio || !unlocked || !settings.enabled || !sceneActive || settings.effectsVolume <= 0) return false;
      const now = Number.isFinite(options.now) ? options.now : (typeof performance !== 'undefined' ? performance.now() : audio.currentTime * 1000);
      const voice = faunaCallProfile(options.species, options);
      if (!voice || !voice.active) return false;
      const sourceId = String(options.sourceId || options.species || 'fauna').slice(0, 72);
      const position = options.position || { x: 0, y: 0, z: 0 };
      const motion = motionTracker.sampleSource(sourceId, position, now);
      moveSourceVoice('fauna_call:' + sourceId, position, motion, options);
      const crossfadeKey = wildlifeCrossfadeKey(sourceId, voice.species);
      const dx = (Number(position.x) || 0) - listenerPosition.x;
      const dy = (Number(position.y) || 0) - listenerPosition.y;
      const dz = (Number(position.z) || 0) - listenerPosition.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const sourceTransmission = resolveMovingSourceAttenuation({ listenerOcclusion: currentAcoustics.occlusion,
        sourceCanopyCover: options.sourceCanopyCover, sourceOcclusion: options.sourceOcclusion, sourceZone: options.sourceZone,
        sourceHabitat: voice.habitat, listenerUnderwater: currentAcoustics.underwater, listenerCave: currentAcoustics.cave,
        terrainProfile: options.terrainProfile, listenerPosition, sourcePosition: position, listenerForward });
      const acousticRange = clamp((currentAcoustics.voiceRangeScale === undefined ? 1 : currentAcoustics.voiceRangeScale) * sourceTransmission.rangeScale, .35, 1);
      if (!Number.isFinite(distance) || distance > voice.maxDistance * acousticRange) return false;
      if (now - lastFaunaAt < 920) return false;
      let dueAt = faunaNextAt.get(sourceId);
      if (!Number.isFinite(dueAt)) {
        let hash = 2166136261;
        for (let i = 0; i < sourceId.length; i++) hash = Math.imul(hash ^ sourceId.charCodeAt(i), 16777619) >>> 0;
        dueAt = now + (hash % Math.max(1, voice.staggerMs));
        faunaNextAt.set(sourceId, dueAt);
      }
      if (now < dueAt) return false;
      const mismatchGain = voice.biomeMatch ? 1 : .78;
      const style = String(options.style || 'passive');
      const closeGain = distance < 8 && (style === 'shy' || style === 'skittish') ? .62 : distance < 8 && ['predator', 'charge', 'heavy', 'venom'].includes(style) ? 1.08 : 1;
      const groupGain = voice.groupGain;
      const levelScale = clamp(mismatchGain * closeGain * groupGain, .08, 1.28);
      const profile = {
        from: voice.from, to: voice.to, duration: voice.duration, level: voice.level,
        wave: voice.wave, filter: voice.filter, cutoff: voice.cutoff, noise: voice.noise,
        maxDistance: voice.maxDistance, habitat: voice.habitat
      };
      const played = playCue('fauna_call', {
        sourceId, position, now, cooldownMs: voice.intervalMs,
        faunaProfile: profile, levelScale, dopplerScale: motion.pitchScale,
        crossfadeKey, liveSourceId: 'fauna_call:' + sourceId, sourceCanopyCover: options.sourceCanopyCover,
        sourceOcclusion: options.sourceOcclusion, sourceZone: options.sourceZone, sourceHabitat: voice.habitat, sourceVelocity: motion.sourceVelocity,
        terrainProfile: options.terrainProfile
      });
      if (played) {
        const jitter = ((sourceId.length * 73 + voice.groupCount * 41) % Math.max(1, Math.round(voice.intervalMs * .22)));
        faunaNextAt.set(sourceId, now + voice.intervalMs + jitter);
        lastFaunaAt = now;
        if (faunaNextAt.size > 64) {
          for (const [key, stamp] of faunaNextAt) if (stamp < now - 60000) faunaNextAt.delete(key);
          while (faunaNextAt.size > 64) faunaNextAt.delete(faunaNextAt.keys().next().value);
        }
      } else faunaNextAt.set(sourceId, now + 1100);
      return played;
    }
    function playEcosystemEvent(options = {}) {
      if (disposed || !audio || !unlocked || !settings.enabled || !sceneActive || settings.effectsVolume <= 0) return false;
      const now = Number.isFinite(options.now) ? options.now : (typeof performance !== 'undefined' ? performance.now() : audio.currentTime * 1000);
      const profile = ecosystemEventProfile(options.type, { habitat: options.habitat, coarse });
      if (!profile) return false;
      const position = options.position || { x: 0, y: 0, z: 0 };
      const dx = (Number(position.x) || 0) - listenerPosition.x;
      const dy = (Number(position.y) || 0) - listenerPosition.y;
      const dz = (Number(position.z) || 0) - listenerPosition.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const sourceTransmission = resolveMovingSourceAttenuation({ listenerOcclusion: currentAcoustics.occlusion,
        sourceCanopyCover: options.sourceCanopyCover, sourceOcclusion: options.sourceOcclusion, sourceZone: options.sourceZone,
        sourceHabitat: profile.habitat, listenerUnderwater: currentAcoustics.underwater, listenerCave: currentAcoustics.cave,
        terrainProfile: options.terrainProfile, listenerPosition, sourcePosition: position, listenerForward });
      const acousticRange = clamp((currentAcoustics.voiceRangeScale === undefined ? 1 : currentAcoustics.voiceRangeScale) * sourceTransmission.rangeScale, .35, 1);
      if (!Number.isFinite(distance) || distance > profile.maxDistance * acousticRange || now - lastEcosystemAt < 2600) return false;
      const sourceId = String(options.sourceId || options.species || 'nearby').slice(0, 64);
      const motion = motionTracker.sampleSource(sourceId, position, now);
      moveSourceVoice('ecosystem_event:' + sourceId, position, motion, options);
      const key = profile.event + ':' + sourceId;
      const crossfadeKey = wildlifeCrossfadeKey(sourceId, options.species || sourceId.split(':').at(-1));
      const dueAt = ecosystemNextAt.get(key);
      if (Number.isFinite(dueAt) && now < dueAt) return false;
      const magnitude = clamp(options.magnitude === undefined ? 1 : options.magnitude, 1, 4);
      const played = playCue('ecosystem_event', {
        sourceId: 'eco:' + key, position, now, cooldownMs: profile.cooldownMs,
        ecosystemProfile: profile, levelScale: clamp(.82 + magnitude * .08, .82, 1.14),
        dopplerScale: motion.pitchScale, crossfadeKey, liveSourceId: 'ecosystem_event:' + sourceId,
        sourceCanopyCover: options.sourceCanopyCover, sourceOcclusion: options.sourceOcclusion, sourceZone: options.sourceZone,
        sourceHabitat: profile.habitat, sourceVelocity: motion.sourceVelocity, terrainProfile: options.terrainProfile
      });
      if (played) {
        ecosystemNextAt.set(key, now + profile.cooldownMs);
        lastEcosystemAt = now;
        if (ecosystemNextAt.size > 32) {
          for (const [eventKey, stamp] of ecosystemNextAt) if (stamp < now - 90000) ecosystemNextAt.delete(eventKey);
          while (ecosystemNextAt.size > 32) ecosystemNextAt.delete(ecosystemNextAt.keys().next().value);
        }
      }
      return played;
    }
    function onVisibilityChange() {
      if (root.document && root.document.hidden) {
        sceneActive = false;
        if (master) target(master.gain, 0, 0.12);
      }
    }
    if (root.document && typeof root.document.addEventListener === 'function') root.document.addEventListener('visibilitychange', onVisibilityChange);
    function unlock() {
      if (disposed || !settings.enabled) return false;
      if (!createGraph()) return false;
      if (audio && audio.state === 'suspended' && !resumePending && typeof audio.resume === 'function') {
        resumePending = true;
        try { const result = audio.resume(); if (result && typeof result.finally === 'function') result.finally(() => { resumePending = false; }); else resumePending = false; } catch (_) { resumePending = false; }
      }
      return true;
    }
    function update(state = {}) {
      if (disposed || !settings.enabled || !unlocked || !audio) return null;
      const now = Number.isFinite(state.now) ? state.now : (typeof performance !== 'undefined' ? performance.now() : 0);
      sceneActive = state.active === true && !state.paused && !state.hidden && state.enabled !== false;
      if (now - lastUpdate < 95) return currentMix;
      lastUpdate = now;
      const acousticTransition = zoneTransition.update(state, now);
      currentMix = acousticTransition.mix;
      currentAcoustics = acousticTransition.acoustics;
      applyAcoustics(currentAcoustics);
      const listener = audio.listener;
      const pos = state.position || { x: 0, y: 0, z: 0 };
      listenerPosition = { x: Number(pos.x) || 0, y: Number(pos.y) || 0, z: Number(pos.z) || 0 };
      const forward = state.forward || { x: 0, y: 0, z: -1 };
      const up = state.up || { x: 0, y: 1, z: 0 };
      listenerForward = { x: Number(forward.x) || 0, y: Number(forward.y) || 0, z: Number.isFinite(Number(forward.z)) ? Number(forward.z) : -1 };
      motionTracker.updateListener(listenerPosition, now);
      updateActivePropagation(now);
      const lpos = [listener.positionX, listener.positionY, listener.positionZ];
      if (lpos.every(Boolean)) lpos.forEach((param, i) => target(param, Number([pos.x, pos.y, pos.z][i]) || 0, 0.18));
      else if (listener.setPosition) listener.setPosition(pos.x || 0, pos.y || 0, pos.z || 0);
      const orient = [listener.forwardX, listener.forwardY, listener.forwardZ, listener.upX, listener.upY, listener.upZ];
      const orientValues = [forward.x || 0, forward.y || 0, forward.z === undefined ? -1 : forward.z, up.x || 0, up.y === undefined ? 1 : up.y, up.z || 0];
      if (orient.every(Boolean)) orient.forEach((param, i) => target(param, orientValues[i], 0.18));
      else if (listener.setOrientation) listener.setOrientation(...orientValues);
      const shore = state.shorePosition || { x: (pos.x || 0) + 24, y: 0.5, z: (pos.z || 0) + 10 };
      const forestPoint = state.forestPosition || { x: (pos.x || 0) - 8, y: 3, z: (pos.z || 0) + 15 };
      setPosition(layers.ocean && layers.ocean.panner, shore);
      setPosition(layers.forest && layers.forest.panner, forestPoint);
      setPosition(layers.insects && layers.insects.panner, forestPoint);
      setPosition(layers.cave && layers.cave.panner, { x: (pos.x || 0) + 3, y: (pos.y || 0) - 2, z: (pos.z || 0) - 4 });
      setPosition(layers.volcanic && layers.volcanic.panner, { x: (pos.x || 0) + 12, y: 1, z: (pos.z || 0) + 8 });
      setPosition(layers.underwater && layers.underwater.panner, { x: pos.x || 0, y: (pos.y || 0) - 1.4, z: pos.z || 0 });
      applyMix(currentMix);
      chirp(forestPoint, Number(state.gameTime) || now / 1000);
      return currentMix;
    }
    function updateSettings(patch = {}) {
      settings = normalizeSettings(Object.assign({}, settings, patch)); persist();
      if (settings.enabled && options.unlockOnEnable !== false) unlock();
      applyMix(currentMix); return stateSnapshot();
    }
    function stateSnapshot() {
      return Object.freeze(Object.assign({}, settings, { unlocked, contextState: audio ? audio.state : 'closed', activeCueCount: activeVoices.size, activeCrossfadeCount: crossfadeVoices.size, motion: motionTracker.state(), mix: currentMix, acoustics: currentAcoustics, acousticTransition: zoneTransition.state() }));
    }
    function dispose() {
      if (disposed) return; disposed = true; sceneActive = false;
      if (root.document && typeof root.document.removeEventListener === 'function') root.document.removeEventListener('visibilitychange', onVisibilityChange);
      for (const layer of Object.values(layers)) { try { layer.source.stop(); layer.source.disconnect(); layer.filter.disconnect(); layer.gain.disconnect(); layer.panner && layer.panner.disconnect(); } catch (_) {} }
      layers = Object.create(null);
      for (const voice of Array.from(activeVoices)) { try { voice.osc.stop(); } catch (_) {} try { voice.osc.disconnect(); voice.filter.disconnect(); voice.gain.disconnect(); voice.propagationGain && voice.propagationGain.disconnect(); voice.panner && voice.panner.disconnect(); voice.noiseSource && voice.noiseSource.stop(); voice.noiseSource && voice.noiseSource.disconnect(); voice.noiseFilter && voice.noiseFilter.disconnect(); voice.noiseGain && voice.noiseGain.disconnect(); } catch (_) {} }
      activeVoices.clear(); crossfadeVoices.clear(); sourceVoices.clear(); lastCues.clear(); cueHistory.length = 0; faunaNextAt.clear(); ecosystemNextAt.clear(); motionTracker.reset(); zoneTransition.reset();
      try { master && master.disconnect(); effectsBus && effectsBus.disconnect(); environmentFilter && environmentFilter.disconnect(); reflectionDelay && reflectionDelay.disconnect(); reflectionFilter && reflectionFilter.disconnect(); reflectionGain && reflectionGain.disconnect(); compressor && compressor.disconnect(); } catch (_) {}
      if (audio && typeof audio.close === 'function') { try { audio.close(); } catch (_) {} }
      audio = master = effectsBus = compressor = noiseBuffer = environmentFilter = reflectionDelay = reflectionFilter = reflectionGain = null; unlocked = false;
    }
    return Object.freeze({ unlock, update, playCue, playFaunaCall, playEcosystemEvent, updateSettings, setEnabled: value => updateSettings({ enabled: !!value }), setMasterVolume: value => updateSettings({ masterVolume: clamp(value, 0, 100) }), setAmbienceVolume: value => updateSettings({ ambienceVolume: clamp(value, 0, 100) }), setEffectsVolume: value => updateSettings({ effectsVolume: clamp(value, 0, 100) }), setSoftMode: value => updateSettings({ softMode: !!value }), state: stateSnapshot, dispose });
  }

  const api = Object.freeze({ create, normalizeSettings, mixFor, acousticsFor, resolveAcousticZone, createAcousticZoneTransition, createAcousticMotionTracker, resolveAcousticDirection, resolveTerrainEdgeDiffraction, resolveMovingSourceAttenuation, wildlifeCrossfadeKey, ACOUSTIC_ZONE_PROFILES, faunaCallProfile, ecosystemEventProfile, createFaunaEventObserver, isFaunaActivityActive, FAUNA_CALL_PROFILES, ECOSYSTEM_EVENT_PROFILES, BIOME_SIGNATURES, CUE_SPECS, STORAGE_KEY });
  root.RAFT_AMBIENT_AUDIO_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
