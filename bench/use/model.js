/* The use bench. Let the thing be used; keep the title open.
 *
 * Standalone model on the repository's shared keyed hash with exact integer
 * accounting. Follows a held thing over T seasons where an unproven claimant U
 * holds it without papers. Compares holding idle, granting title at once,
 * hardening into title after k seasons, and keeping use visibly provisional
 * (with and without cautious hesitation). No wagers, loans, or risk trades.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UseModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_SEED = 2147483647;
  const MAX_BATCH = 20000;
  const DEFAULT_COUNT = 1000;

  const MODES = [
    'locked',
    'grant_now',
    'harden',
    'provisional',
    'provisional_all'
  ];

  const LABELS = {
    locked: 'Hold idle in custody',
    grant_now: 'Grant title at once (misuse)',
    harden: 'Harden after k seasons',
    provisional: 'Provisional (cautious idle)',
    provisional_all: 'Provisional (all tend, ctrl)'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    seasons: 20,
    hardenAfter: 8,
    isOwnerProb: 0.70,
    returnProb: 0.60,
    cautiousProb: 0.30
  };

  const PRESETS = {
    default: { label: 'Mixed (default)' },
    half_owner: { label: 'Half true owners (50%)', isOwnerProb: 0.50 },
    rare_return: { label: 'Rare return (20%)', returnProb: 0.20 },
    always_return: { label: 'Always return (100%)', returnProb: 1.00 },
    short_harden: { label: 'Short harden (k = 4)', hardenAfter: 4 },
    long_harden: { label: 'Long harden (k = 14)', hardenAfter: 14 },
    high_caution: { label: 'High caution (60%)', cautiousProb: 0.60 },
    no_caution: { label: 'No caution (0%)', cautiousProb: 0.00 }
  };

  const FIELDS = [
    'ownerReturns',
    'ownerUse', 'nonOwnerUse', 'idleSeasons',
    'upkeepPaid', 'grossYield', 'netYield',
    'ownerReclaimed', 'ownerDispossessed', 'ownerSeasonsLost',
    'hardenedRight', 'hardenedWrong', 'stillOpen',
    'nonOwnerUpkeepAtReclaim'
  ];

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(val, fallback) {
    if (val === undefined || val === null || val === '') return fallback;
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  // Shared keyed hash, uniform on [0, 1).
  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const seasons = clamp(Math.floor(num(c.seasons, DEFAULT_CONFIG.seasons)), 1, 100);
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      seasons: seasons,
      hardenAfter: clamp(Math.floor(num(c.hardenAfter, DEFAULT_CONFIG.hardenAfter)), 0, seasons),
      isOwnerProb: clamp(num(c.isOwnerProb, DEFAULT_CONFIG.isOwnerProb), 0, 1),
      returnProb: clamp(num(c.returnProb, DEFAULT_CONFIG.returnProb), 0, 1),
      cautiousProb: clamp(num(c.cautiousProb, DEFAULT_CONFIG.cautiousProb), 0, 1)
    };
  }

  function buildStory(raw, custom) {
    const p = normalizeConfig(raw);
    const c = custom || null;
    const k = function (e) { return keyed(p.seed, 0, 9400 + e); };

    const isOwner = (c && c.isOwner !== undefined) ? Boolean(c.isOwner) : (k(1) < p.isOwnerProb);
    const cautious = (c && c.cautious !== undefined) ? Boolean(c.cautious) : (k(2) < p.cautiousProb);

    let proofArr = Infinity;
    if (!isOwner) {
      if (c && c.proofArr !== undefined) {
        proofArr = Number(c.proofArr);
      } else if (k(3) < p.returnProb) {
        proofArr = 1 + Math.floor(k(4) * p.seasons);
      }
    }

    return {
      seed: p.seed,
      seasons: p.seasons,
      isOwner: isOwner,
      cautious: cautious,
      proofArr: proofArr,
      isStory: true
    };
  }

  function runMode(mode, raw, customOrStory) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown use mode: ' + mode);
    const p = normalizeConfig(raw);
    const s = (customOrStory && customOrStory.isStory)
      ? customOrStory
      : buildStory(p, customOrStory);

    const T = s.seasons;
    const k = mode === 'grant_now' ? 0 : (mode === 'harden' ? p.hardenAfter : Infinity);

    const r = { mode: mode, label: LABELS[mode] };
    FIELDS.forEach(function (f) { r[f] = 0; });
    if (!s.isOwner && s.proofArr <= T) r.ownerReturns = 1;

    let title = 'open'; // 'open' | 'reclaimed' | 'hardened_right' | 'hardened_wrong'
    let uTended = 0;

    for (let t = 1; t <= T; t++) {
      // 1. Check hardening once k full seasons have elapsed without reclaim.
      if (title === 'open' && t > k) {
        title = s.isOwner ? 'hardened_right' : 'hardened_wrong';
      }

      // 2. Check if the true absent owner R arrives with proof this season.
      if (!s.isOwner && s.proofArr === t) {
        if (title === 'open') {
          title = 'reclaimed';
          r.ownerReclaimed = 1;
          r.nonOwnerUpkeepAtReclaim = uTended;
        } else {
          r.ownerDispossessed = 1;
          r.ownerSeasonsLost = T - t + 1;
        }
      }

      // 3. Tending decision for season t (1 upkeep -> 2 gross yield, net +1).
      if (title === 'reclaimed') {
        r.ownerUse++;
      } else if (mode === 'locked') {
        r.idleSeasons++;
      } else {
        const tends = (mode === 'grant_now') || (mode === 'provisional_all') || (title !== 'open') || !s.cautious;
        if (tends) {
          uTended++;
          if (s.isOwner) r.ownerUse++;
          else r.nonOwnerUse++;
        } else {
          r.idleSeasons++;
        }
      }
    }

    const totalTended = r.ownerUse + r.nonOwnerUse;
    r.upkeepPaid = totalTended;
    r.grossYield = 2 * totalTended;
    r.netYield = totalTended;

    if (title === 'hardened_right') r.hardenedRight = 1;
    else if (title === 'hardened_wrong') r.hardenedWrong = 1;
    else if (title === 'open') r.stillOpen = 1;

    return r;
  }

  function runAll(raw, customOrStory) {
    const p = normalizeConfig(raw);
    const s = (customOrStory && customOrStory.isStory)
      ? customOrStory
      : buildStory(p, customOrStory);
    const out = { config: p, story: s };
    MODES.forEach(function (m) { out[m] = runMode(m, p, s); });
    return out;
  }

  function runBatch(raw, count, start) {
    const r = raw || {};
    const p = normalizeConfig(r);
    const n = count === undefined ? DEFAULT_COUNT : count;
    const reqSeed = (r.seed === undefined || r.seed === null || r.seed === '') ? DEFAULT_CONFIG.seed : Number(r.seed);
    const first = start === undefined ? reqSeed : start;
    if (!Number.isInteger(n) || n < 0 || n > MAX_BATCH ||
        !Number.isInteger(first) || first < 0 || first > MAX_SEED ||
        (n > 0 && first + n - 1 > MAX_SEED)) {
      throw new Error('ensemble exceeds MAX_SEED ' + MAX_SEED + '; reduce seed, offset, or count');
    }
    const modes = {};
    MODES.forEach(function (m) {
      modes[m] = { mode: m, label: LABELS[m], count: n };
      FIELDS.forEach(function (f) { modes[m][f] = 0; });
    });
    for (let i = 0; i < n; i++) {
      const q = Object.assign({}, p, { seed: first + i });
      const out = runAll(q, null);
      MODES.forEach(function (m) {
        FIELDS.forEach(function (f) { modes[m][f] += out[m][f]; });
      });
    }
    return { count: n, first: first, config: p, modes: modes };
  }

  return {
    MAX_SEED: MAX_SEED,
    MAX_BATCH: MAX_BATCH,
    DEFAULT_COUNT: DEFAULT_COUNT,
    MODES: MODES,
    LABELS: LABELS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    FIELDS: FIELDS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    buildStory: buildStory,
    runMode: runMode,
    runAll: runAll,
    runBatch: runBatch
  };
}));

