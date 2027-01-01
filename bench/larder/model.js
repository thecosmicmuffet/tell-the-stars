/* The larder bench. Count the giver's table too.
 *
 * Standalone model on the repository's shared keyed hash. Compares no reserve,
 * guest repayment (misuse), a pooled prospective restoration reserve funded by
 * named givers (with and without an own-table buffer), direct pantry aid, and
 * unpooled private host funds. No wagers, loans, or risk trades.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LarderModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EPS = 1e-9;
  const MAX_SEED = 2147483647;
  const MAX_BATCH = 10000;
  const DEFAULT_COUNT = 1000;

  const MODES = [
    'none',
    'guest_pays',
    'giver_pool',
    'giver_pool_safe',
    'direct_aid',
    'private_funds'
  ];

  const LABELS = {
    none: 'No reserve (unassigned)',
    guest_pays: 'Guest repays (misuse)',
    giver_pool: 'Pooled reserve',
    giver_pool_safe: 'Pooled, own buffer first',
    direct_aid: 'Direct pantry aid',
    private_funds: 'Private host funds'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    hosts: 8,
    givers: 4,
    occasions: 24,
    hostStart: 1,
    hostCap: 3,
    hostIncome: 0.75,
    dropProb: 0.20,
    cannotProb: 0.50,
    weatherProb: 0.00,
    giverStart: 2,
    giverCap: 4,
    giverIncome: 1.25,
    giverLeanIncome: 0.50,
    giverLeanProb: 0.20,
    pledge: 0.25,
    giverReserve: 1,
    poolCap: 12,
    spoilRate: 0.10,
    reviewEvery: 6
  };

  const PRESETS = {
    default: { label: 'Mixed (default)' },
    bad_weather: { label: 'Bad weather (15%)', weatherProb: 0.15 },
    high_spoil: { label: 'Heavy spoilage (40%)', spoilRate: 0.40 },
    lean_givers: { label: 'Lean givers (50%)', giverLeanProb: 0.50 },
    generous: { label: 'Larger pledge (0.50)', pledge: 0.50 },
    tight_hosts: { label: 'Lean hosts (0.50/occ)', hostIncome: 0.50 },
    no_spoil: { label: 'No spoilage (0%)', spoilRate: 0.00 }
  };

  const FIELDS = [
    'invited', 'shared', 'spoiled', 'tooLittle',
    'restored', 'aidGiven', 'unassigned',
    'guestPaid', 'guestCannotPaid',
    'giverGave', 'giverShort', 'poolSpoiled', 'poolEnd',
    'reviewEvents'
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
    const hostCap = clamp(num(c.hostCap, DEFAULT_CONFIG.hostCap), 1, 20);
    const giverCap = clamp(num(c.giverCap, DEFAULT_CONFIG.giverCap), 1, 20);
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      hosts: clamp(Math.floor(num(c.hosts, DEFAULT_CONFIG.hosts)), 1, 30),
      givers: clamp(Math.floor(num(c.givers, DEFAULT_CONFIG.givers)), 0, 30),
      occasions: clamp(Math.floor(num(c.occasions, DEFAULT_CONFIG.occasions)), 1, 100),
      hostStart: clamp(num(c.hostStart, DEFAULT_CONFIG.hostStart), 0, hostCap),
      hostCap: hostCap,
      hostIncome: clamp(num(c.hostIncome, DEFAULT_CONFIG.hostIncome), 0, 10),
      dropProb: clamp(num(c.dropProb, DEFAULT_CONFIG.dropProb), 0, 1),
      cannotProb: clamp(num(c.cannotProb, DEFAULT_CONFIG.cannotProb), 0, 1),
      weatherProb: clamp(num(c.weatherProb, DEFAULT_CONFIG.weatherProb), 0, 1),
      giverStart: clamp(num(c.giverStart, DEFAULT_CONFIG.giverStart), 0, giverCap),
      giverCap: giverCap,
      giverIncome: clamp(num(c.giverIncome, DEFAULT_CONFIG.giverIncome), 0, 10),
      giverLeanIncome: clamp(num(c.giverLeanIncome, DEFAULT_CONFIG.giverLeanIncome), 0, 10),
      giverLeanProb: clamp(num(c.giverLeanProb, DEFAULT_CONFIG.giverLeanProb), 0, 1),
      pledge: clamp(num(c.pledge, DEFAULT_CONFIG.pledge), 0, 5),
      giverReserve: clamp(num(c.giverReserve, DEFAULT_CONFIG.giverReserve), 0, 10),
      poolCap: clamp(num(c.poolCap, DEFAULT_CONFIG.poolCap), 0, 200),
      spoilRate: clamp(num(c.spoilRate, DEFAULT_CONFIG.spoilRate), 0, 1),
      reviewEvery: clamp(Math.floor(num(c.reviewEvery, DEFAULT_CONFIG.reviewEvery)), 1, 50)
    };
  }

  function buildScenario(raw, custom) {
    const p = normalizeConfig(raw);
    const H = custom && custom.hosts !== undefined ? custom.hosts : p.hosts;
    const G = custom && custom.givers !== undefined ? custom.givers : p.givers;
    const T = custom && custom.occasions !== undefined ? custom.occasions : p.occasions;
    const k = function (t, e) { return keyed(p.seed, t, 8200 + e); };

    const drops = [];
    const cannot = [];
    for (let h = 0; h < H; h++) {
      drops.push(new Array(T).fill(false));
      cannot.push(new Array(T).fill(false));
    }
    const giverInc = [];
    for (let g = 0; g < G; g++) {
      giverInc.push(new Array(T).fill(0));
    }

    for (let t = 0; t < T; t++) {
      const storm = k(t, 1) < p.weatherProb;
      for (let h = 0; h < H; h++) {
        if (custom && custom.drops && custom.drops[h] && custom.drops[h][t] !== undefined) {
          drops[h][t] = Boolean(custom.drops[h][t]);
        } else {
          drops[h][t] = storm || k(t * 100 + h, 2) < p.dropProb;
        }
        if (custom && custom.cannot && custom.cannot[h] && custom.cannot[h][t] !== undefined) {
          cannot[h][t] = Boolean(custom.cannot[h][t]);
        } else {
          cannot[h][t] = k(t * 100 + h, 3) < p.cannotProb;
        }
      }
      for (let g = 0; g < G; g++) {
        if (custom && custom.giverIncome && custom.giverIncome[g] && custom.giverIncome[g][t] !== undefined) {
          giverInc[g][t] = Math.max(0, Number(custom.giverIncome[g][t]));
        } else {
          const lean = k(t * 100 + g, 4) < p.giverLeanProb;
          giverInc[g][t] = lean ? p.giverLeanIncome : p.giverIncome;
        }
      }
    }

    return { hosts: H, givers: G, occasions: T, drops: drops, cannot: cannot, giverInc: giverInc, isScenario: true };
  }

  function runMode(mode, raw, customOrScenario) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown larder mode: ' + mode);
    const p = normalizeConfig(raw);
    const sc = (customOrScenario && customOrScenario.isScenario)
      ? customOrScenario
      : buildScenario(p, customOrScenario);

    const H = sc.hosts;
    const G = sc.givers;
    const T = sc.occasions;
    const hp = new Array(H).fill(p.hostStart);
    const gp = new Array(G).fill(p.giverStart);
    const priv = new Array(H).fill(0);
    let pool = 0;
    let aidPot = 0;

    const r = { mode: mode, label: LABELS[mode], owner: G > 0 ? 'G1' : 'none' };
    FIELDS.forEach(function (f) { r[f] = 0; });

    for (let t = 0; t < T; t++) {
      // 1. Income & giver's own table first.
      for (let h = 0; h < H; h++) {
        hp[h] = Math.min(p.hostCap, hp[h] + p.hostIncome);
      }
      for (let g = 0; g < G; g++) {
        gp[g] = Math.min(p.giverCap, gp[g] + sc.giverInc[g][t]);
        const eat = Math.min(gp[g], 1);
        gp[g] -= eat;
        if (1 - eat > EPS) r.giverShort += (1 - eat);
      }

      // 2. Giver pledges.
      if (mode === 'giver_pool' || mode === 'giver_pool_safe' || mode === 'direct_aid' || mode === 'private_funds') {
        const keep = mode === 'giver_pool_safe' ? p.giverReserve : 0;
        for (let g = 0; g < G; g++) {
          let give = Math.min(Math.max(0, gp[g] - keep), p.pledge);
          if (mode === 'giver_pool' || mode === 'giver_pool_safe') {
            give = Math.min(give, Math.max(0, p.poolCap - pool));
            pool += give;
          } else if (mode === 'direct_aid') {
            give = Math.min(give, Math.max(0, p.poolCap - aidPot));
            aidPot += give;
          } else if (mode === 'private_funds') {
            const perHostCap = p.poolCap / H;
            let room = 0;
            for (let h = 0; h < H; h++) room += Math.max(0, perHostCap - priv[h]);
            give = Math.min(give, room);
            let rem = give;
            for (let h = 0; h < H && rem > EPS; h++) {
              const add = Math.min(give / H, Math.max(0, perHostCap - priv[h]), rem);
              priv[h] += add;
              rem -= add;
            }
            for (let h = 0; h < H && rem > EPS; h++) {
              const add = Math.min(Math.max(0, perHostCap - priv[h]), rem);
              priv[h] += add;
              rem -= add;
            }
            give -= rem;
          }
          gp[g] -= give;
          r.giverGave += give;
        }
      }

      // 3. Direct pantry aid (lowest pantry < 1 first).
      if (mode === 'direct_aid' && aidPot > EPS) {
        const order = Array.from({ length: H }, function (_, i) { return i; })
          .sort(function (a, b) { return (hp[a] - hp[b]) || (a - b); });
        for (let k = 0; k < H && aidPot > EPS; k++) {
          const h = order[k];
          if (hp[h] < 1 - EPS) {
            const need = 1 - hp[h];
            const send = Math.min(aidPot, need);
            hp[h] += send;
            aidPot -= send;
            r.aidGiven += send;
          }
        }
      }

      // 4. Hosts invite & cook.
      const spoiledList = [];
      for (let h = 0; h < H; h++) {
        if (hp[h] >= 1 - EPS) {
          hp[h] = Math.max(0, hp[h] - 1);
          r.invited++;
          if (sc.drops[h][t]) {
            r.spoiled++;
            spoiledList.push(h);
          } else {
            r.shared++;
          }
        } else {
          r.tooLittle++;
        }
      }

      // 5. Restoration for spoiled suppers.
      for (let k = 0; k < spoiledList.length; k++) {
        const h = spoiledList[k];
        if (mode === 'none' || mode === 'direct_aid') {
          r.unassigned++;
        } else if (mode === 'guest_pays') {
          r.guestPaid++;
          if (sc.cannot[h][t]) r.guestCannotPaid++;
          hp[h] = Math.min(p.hostCap, hp[h] + 1);
        } else if (mode === 'giver_pool' || mode === 'giver_pool_safe') {
          if (pool >= 1 - EPS) {
            pool = Math.max(0, pool - 1);
            r.restored++;
            hp[h] = Math.min(p.hostCap, hp[h] + 1);
          } else {
            r.unassigned++;
          }
        } else if (mode === 'private_funds') {
          if (priv[h] >= 1 - EPS) {
            priv[h] = Math.max(0, priv[h] - 1);
            r.restored++;
            hp[h] = Math.min(p.hostCap, hp[h] + 1);
          } else {
            r.unassigned++;
          }
        }
      }

      // 6. End-of-occasion spoilage & review marker.
      if (p.spoilRate > 0) {
        if (pool > EPS) { const rot = pool * p.spoilRate; pool -= rot; r.poolSpoiled += rot; }
        if (aidPot > EPS) { const rot = aidPot * p.spoilRate; aidPot -= rot; r.poolSpoiled += rot; }
        if (mode === 'private_funds') {
          for (let h = 0; h < H; h++) {
            if (priv[h] > EPS) { const rot = priv[h] * p.spoilRate; priv[h] -= rot; r.poolSpoiled += rot; }
          }
        }
      }
      if ((t + 1) % p.reviewEvery === 0) r.reviewEvents++;
    }

    let privSum = 0;
    for (let h = 0; h < H; h++) privSum += priv[h];
    r.poolEnd = pool + aidPot + privSum;
    return r;
  }

  function runAll(raw, customOrScenario) {
    const p = normalizeConfig(raw);
    const sc = (customOrScenario && customOrScenario.isScenario)
      ? customOrScenario
      : buildScenario(p, customOrScenario);
    const out = { config: p, scenario: sc };
    MODES.forEach(function (m) { out[m] = runMode(m, p, sc); });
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
    EPS: EPS,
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
    buildScenario: buildScenario,
    runMode: runMode,
    runAll: runAll,
    runBatch: runBatch
  };
}));

