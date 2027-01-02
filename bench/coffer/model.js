/* The coffer bench. A promise is only as wide as the coffer behind it.
 *
 * Standalone model on the repository's shared keyed hash. Compares an unpromised
 * pool, upfront lump sums, full per-learner escrow, and an over-promised shared
 * coffer (with and without adaptive trust after a broken promise).
 * No wagers, loans, or risk trades.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CofferModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EPS = 1e-9;
  const MAX_SEED = 2147483647;
  const MAX_BATCH = 10000;
  const DEFAULT_COUNT = 1000;

  const MODES = [
    'none',
    'unpromised',
    'lump',
    'escrow',
    'shared',
    'shared_trust'
  ];

  const LABELS = {
    none: 'Nothing given',
    unpromised: 'Unpromised pool',
    lump: 'Lump sum at start',
    escrow: 'Full escrow',
    shared: 'Shared coffer',
    shared_trust: 'Shared (trust breaks)'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    learners: 8,
    years: 16,
    promiseCap: 3,
    startPool: 12,
    barnCap: 6,
    spoilRate: 0.08,
    wantProb: 0.60,
    minLearn: 2,
    maxLearn: 5,
    fieldGood: 1.2,
    fieldLean: 0.4,
    learnGood: 0.3,
    learnLean: 0.1,
    craftGood: 1.4,
    craftLean: 0.5,
    leanProb: 0.20,
    sharedWeather: true
  };

  const PRESETS = {
    default: { label: 'Mixed (default)' },
    indep_weather: { label: 'Independent weather', sharedWeather: false },
    tight_coffer: { label: 'Tight coffer (6)', startPool: 6 },
    full_coffer: { label: 'Fully funded (24)', startPool: 24 },
    harsh_weather: { label: 'Harsh weather (40%)', leanProb: 0.40 },
    all_want: { label: 'All want craft', wantProb: 1.00 },
    no_spoil: { label: 'No spoilage (0%)', spoilRate: 0.00 }
  };

  const FIELDS = [
    'wanted', 'promisedCount', 'started', 'learned', 'dropouts',
    'chosenYears', 'given', 'short', 'hungrier',
    'brokenEvents', 'brokenAmount', 'trustLostRuns',
    'poolStart', 'poolSpoiled', 'poolEnd',
    'openBarn', 'grown', 'received', 'eaten', 'barnOverflow', 'barnSpoiled', 'endBarn'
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
    const minLearn = clamp(Math.floor(num(c.minLearn, DEFAULT_CONFIG.minLearn)), 1, 10);
    const maxLearn = clamp(Math.floor(num(c.maxLearn, DEFAULT_CONFIG.maxLearn)), minLearn, 10);
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      learners: clamp(Math.floor(num(c.learners, DEFAULT_CONFIG.learners)), 1, 30),
      years: clamp(Math.floor(num(c.years, DEFAULT_CONFIG.years)), 1, 60),
      promiseCap: clamp(num(c.promiseCap, DEFAULT_CONFIG.promiseCap), 0, 20),
      startPool: clamp(num(c.startPool, DEFAULT_CONFIG.startPool), 0, 200),
      barnCap: clamp(num(c.barnCap, DEFAULT_CONFIG.barnCap), 1, 30),
      spoilRate: clamp(num(c.spoilRate, DEFAULT_CONFIG.spoilRate), 0, 1),
      wantProb: clamp(num(c.wantProb, DEFAULT_CONFIG.wantProb), 0, 1),
      minLearn: minLearn,
      maxLearn: maxLearn,
      fieldGood: clamp(num(c.fieldGood, DEFAULT_CONFIG.fieldGood), 0, 5),
      fieldLean: clamp(num(c.fieldLean, DEFAULT_CONFIG.fieldLean), 0, 5),
      learnGood: clamp(num(c.learnGood, DEFAULT_CONFIG.learnGood), 0, 2),
      learnLean: clamp(num(c.learnLean, DEFAULT_CONFIG.learnLean), 0, 2),
      craftGood: clamp(num(c.craftGood, DEFAULT_CONFIG.craftGood), 0, 5),
      craftLean: clamp(num(c.craftLean, DEFAULT_CONFIG.craftLean), 0, 5),
      leanProb: clamp(num(c.leanProb, DEFAULT_CONFIG.leanProb), 0, 1),
      sharedWeather: c.sharedWeather === undefined ? DEFAULT_CONFIG.sharedWeather : Boolean(c.sharedWeather)
    };
  }

  function buildVillage(raw, custom) {
    const p = normalizeConfig(raw);
    const N = custom && custom.learners !== undefined ? custom.learners.length : p.learners;
    const Y = custom && Array.isArray(custom.lean) ? custom.lean.length : p.years;
    const k = function (t, e) { return keyed(p.seed, t, 8600 + e); };

    const lean = [];
    for (let i = 0; i < N; i++) lean.push(new Array(Y).fill(false));
    for (let t = 0; t < Y; t++) {
      const villageLean = (custom && Array.isArray(custom.lean))
        ? Boolean(custom.lean[t])
        : (k(t, 1) < p.leanProb);
      for (let i = 0; i < N; i++) {
        lean[i][t] = p.sharedWeather || (custom && Array.isArray(custom.lean))
          ? villageLean
          : (k(t * 100 + i, 2) < p.leanProb);
      }
    }

    const people = [];
    for (let i = 0; i < N; i++) {
      const cl = custom && Array.isArray(custom.learners) ? custom.learners[i] : null;
      const wantsCraft = cl && cl.wantsCraft !== undefined ? Boolean(cl.wantsCraft) : (k(i, 10) < p.wantProb);
      const learnYears = cl && cl.learnYears !== undefined
        ? Math.max(1, Math.floor(Number(cl.learnYears)))
        : (p.minLearn + Math.floor(k(i, 11) * (p.maxLearn - p.minLearn + 1)));
      const openBarn = cl && cl.openBarn !== undefined
        ? Math.min(p.barnCap, Math.max(0, Number(cl.openBarn)))
        : (k(i, 12) * Math.min(1.0, p.barnCap));
      people.push({ id: i, wantsCraft: wantsCraft, learnYears: learnYears, openBarn: openBarn });
    }

    return { N: N, Y: Y, people: people, lean: lean, isVillage: true };
  }

  function runMode(mode, raw, customOrVillage) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown coffer mode: ' + mode);
    const p = normalizeConfig(raw);
    const v = (customOrVillage && customOrVillage.isVillage)
      ? customOrVillage
      : buildVillage(p, customOrVillage);

    const N = v.N;
    const Y = v.Y;
    const r = { mode: mode, label: LABELS[mode] };
    FIELDS.forEach(function (f) { r[f] = 0; });

    const st = v.people.map(function (person) {
      if (person.wantsCraft) r.wanted++;
      r.openBarn += person.openBarn;
      return {
        barn: person.openBarn,
        status: 'field',
        yearsLearned: 0,
        everLearned: false,
        promised: false,
        remPromise: 0,
        held: 0,
        short: 0
      };
    });

    let pool = mode === 'none' ? 0 : p.startPool;
    r.poolStart = pool;
    let villageBroken = false;

    // Initial allocation at t = 0.
    if (mode === 'lump' && p.promiseCap > EPS) {
      for (let i = 0; i < N; i++) {
        if (pool >= p.promiseCap - EPS) {
          const pay = Math.min(pool, p.promiseCap);
          pool -= pay;
          st[i].barn += pay;
          r.given += pay;
          r.received += pay;
          r.promisedCount++;
          const ov = Math.max(0, st[i].barn - p.barnCap);
          st[i].barn -= ov;
          r.barnOverflow += ov;
        }
      }
    } else if (mode === 'escrow' && p.promiseCap > EPS) {
      for (let i = 0; i < N; i++) {
        if (pool >= p.promiseCap - EPS) {
          const lock = Math.min(pool, p.promiseCap);
          pool -= lock;
          st[i].held = lock;
          st[i].promised = true;
          st[i].remPromise = lock;
          r.promisedCount++;
        }
      }
    } else if ((mode === 'shared' || mode === 'shared_trust') && p.promiseCap > EPS) {
      for (let i = 0; i < N; i++) {
        st[i].promised = true;
        st[i].remPromise = p.promiseCap;
        r.promisedCount++;
      }
    } else if (mode === 'unpromised' && p.promiseCap > EPS) {
      for (let i = 0; i < N; i++) {
        st[i].promised = false;
        st[i].remPromise = p.promiseCap;
      }
    }

    for (let t = 0; t < Y; t++) {
      // 1. Decide whether to begin learning (before weather is known).
      for (let i = 0; i < N; i++) {
        const s = st[i];
        const person = v.people[i];
        if (s.status === 'field' && person.wantsCraft) {
          let view = s.barn;
          if (s.promised && !(mode === 'shared_trust' && villageBroken)) {
            view += s.remPromise;
          }
          const cost = person.learnYears * Math.max(0, 1 - p.learnGood);
          if (view >= cost - EPS) {
            s.status = 'learning';
            s.yearsLearned = 0;
            r.started++;
          }
        }
      }

      // 2. Harvest, draw from coffer if short, eat, and update learning.
      for (let i = 0; i < N; i++) {
        const s = st[i];
        const person = v.people[i];
        const isLean = v.lean[i][t];
        let grow = 0;
        if (s.status === 'field') grow = isLean ? p.fieldLean : p.fieldGood;
        else if (s.status === 'learning') grow = isLean ? p.learnLean : p.learnGood;
        else grow = isLean ? p.craftLean : p.craftGood;
        r.grown += grow;

        let avail = s.barn + grow;
        if (avail < 1 - EPS && s.remPromise > EPS) {
          const gap = 1 - avail;
          const want = Math.min(gap, s.remPromise);
          let pay = 0;
          if (mode === 'escrow') {
            pay = Math.min(want, s.held);
            s.held -= pay;
          } else if (mode === 'unpromised' || mode === 'shared' || mode === 'shared_trust') {
            pay = Math.min(want, pool);
            pool -= pay;
          }
          if (s.promised && want - pay > EPS) {
            r.brokenEvents++;
            r.brokenAmount += (want - pay);
            villageBroken = true;
          }
          avail += pay;
          s.remPromise -= pay;
          r.received += pay;
          r.given += pay;
        }

        const eat = Math.min(avail, 1);
        avail -= eat;
        r.eaten += eat;
        const shortNow = 1 - eat > EPS ? (1 - eat) : 0;
        s.short += shortNow;
        r.short += shortNow;

        const ov = Math.max(0, avail - p.barnCap);
        s.barn = avail - ov;
        r.barnOverflow += ov;

        if ((person.wantsCraft && (s.status === 'learning' || s.status === 'crafted')) ||
            (!person.wantsCraft && s.status === 'field')) {
          r.chosenYears++;
        }

        if (s.status === 'learning') {
          if (shortNow > 0.25 + EPS) {
            s.status = 'field';
            s.yearsLearned = 0;
            r.dropouts++;
          } else {
            s.yearsLearned++;
            if (s.yearsLearned >= person.learnYears) {
              s.status = 'crafted';
              if (!s.everLearned) {
                s.everLearned = true;
                r.learned++;
              }
            }
          }
        }
      }

      // 3. End-of-year spoilage in barns and coffer.
      if (p.spoilRate > 0) {
        if (pool > EPS) {
          const rot = pool * p.spoilRate;
          pool -= rot;
          r.poolSpoiled += rot;
        }
        for (let i = 0; i < N; i++) {
          const s = st[i];
          if (s.held > EPS) {
            const rot = s.held * p.spoilRate;
            s.held -= rot;
            r.poolSpoiled += rot;
            if (mode === 'escrow') s.remPromise = Math.min(s.remPromise, s.held);
          }
          if (s.barn > EPS) {
            const rot = s.barn * p.spoilRate;
            s.barn -= rot;
            r.barnSpoiled += rot;
          }
        }
      }
    }

    let heldSum = 0;
    for (let i = 0; i < N; i++) {
      heldSum += st[i].held;
      r.endBarn += st[i].barn;
    }
    r.poolEnd = pool + heldSum;
    if (villageBroken) r.trustLostRuns = 1;
    r._shorts = st.map(function (s) { return s.short; });
    return r;
  }

  function runAll(raw, customOrVillage) {
    const p = normalizeConfig(raw);
    const v = (customOrVillage && customOrVillage.isVillage)
      ? customOrVillage
      : buildVillage(p, customOrVillage);
    const out = { config: p, village: v };
    MODES.forEach(function (m) { out[m] = runMode(m, p, v); });
    const baseShorts = out.none._shorts;
    MODES.forEach(function (m) {
      let h = 0;
      for (let i = 0; i < v.N; i++) {
        if (out[m]._shorts[i] > baseShorts[i] + EPS) h++;
      }
      out[m].hungrier = h;
      delete out[m]._shorts;
    });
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
    buildVillage: buildVillage,
    runMode: runMode,
    runAll: runAll,
    runBatch: runBatch
  };
}));

