/* The willing bench. A generous friend is not a standing reserve.
 *
 * Standalone model on the repository's shared keyed hash. Follows a company of
 * people across sequential occasions to test what happens when absent members
 * repeatedly ask the same generous companion for an extra day. Policies read
 * only public state (absence, prior asks/gives, last given occasion), never
 * private baseline willingness or accumulated wear. No wagers or loans.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WillingModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EPS = 1e-9;
  const MAX_SEED = 2147483647;
  const MAX_BATCH = 10000;
  const DEFAULT_COUNT = 1000;

  const MODES = [
    'none',
    'pref_only',
    'willing_first',
    'rotate',
    'pref_then_rotate',
    'capped'
  ];

  const LABELS = {
    none: 'No asking',
    pref_only: 'Always ask favorite',
    willing_first: 'Ask who said yes before',
    rotate: 'Least-asked first',
    pref_then_rotate: 'Favorite if rested, else rotate',
    capped: 'Annual cap per companion'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    people: 8,
    occasions: 24,
    generousCount: 2,
    guardedCount: 2,
    awayProb: 0.20,
    wantProb: 0.80,
    wearPenalty: 0.15,
    recover: 0.25,
    maxWear: 3,
    cooldown: 2,
    annualCap: 4
  };

  const PRESETS = {
    default: { label: 'Mixed (default)' },
    fast_wear: { label: 'Fast wear (0.25/day)', wearPenalty: 0.25, maxWear: 2 },
    no_wear: { label: 'No wear (control)', wearPenalty: 0.00, maxWear: 99 },
    busy_year: { label: 'Many absences (35%)', awayProb: 0.35 },
    tight_cap: { label: 'Tight cap (2/yr)', annualCap: 2 },
    long_rest: { label: 'Long cooldown (4)', cooldown: 4 },
    all_equal: { label: 'Equal willingness', generousCount: 0, guardedCount: 0 }
  };

  const FIELDS = [
    'absent', 'wanting', 'asks', 'accepted', 'declined',
    'accompanied', 'alone', 'withPref', 'extraDays',
    'burnouts', 'burnoutDeclines', 'burnedOutOccasions',
    'maxGiven', 'minGiven'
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
    const people = clamp(Math.floor(num(c.people, DEFAULT_CONFIG.people)), 2, 24);
    const gen = clamp(Math.floor(num(c.generousCount, DEFAULT_CONFIG.generousCount)), 0, people);
    const guard = clamp(Math.floor(num(c.guardedCount, DEFAULT_CONFIG.guardedCount)), 0, people - gen);
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      people: people,
      occasions: clamp(Math.floor(num(c.occasions, DEFAULT_CONFIG.occasions)), 1, 100),
      generousCount: gen,
      guardedCount: guard,
      awayProb: clamp(num(c.awayProb, DEFAULT_CONFIG.awayProb), 0, 1),
      wantProb: clamp(num(c.wantProb, DEFAULT_CONFIG.wantProb), 0, 1),
      wearPenalty: clamp(num(c.wearPenalty, DEFAULT_CONFIG.wearPenalty), 0, 1),
      recover: clamp(num(c.recover, DEFAULT_CONFIG.recover), 0, 5),
      maxWear: clamp(num(c.maxWear, DEFAULT_CONFIG.maxWear), 1, 99),
      cooldown: clamp(Math.floor(num(c.cooldown, DEFAULT_CONFIG.cooldown)), 0, 20),
      annualCap: clamp(Math.floor(num(c.annualCap, DEFAULT_CONFIG.annualCap)), 0, 100)
    };
  }

  function buildCompany(raw, custom) {
    const p = normalizeConfig(raw);
    const N = custom && Array.isArray(custom.people) ? custom.people.length : p.people;
    const O = custom && Array.isArray(custom.away) ? custom.away.length : p.occasions;
    const k = function (t, e) { return keyed(p.seed, t, 9000 + e); };

    const people = [];
    for (let i = 0; i < N; i++) {
      const cp = custom && Array.isArray(custom.people) ? custom.people[i] : null;
      let baseYes = 0.50;
      if (cp && cp.baseYes !== undefined) baseYes = clamp(Number(cp.baseYes), 0, 1);
      else if (i < p.generousCount) baseYes = 0.90;
      else if (i >= N - p.guardedCount) baseYes = 0.15;

      let pref = (i + 1) % N;
      if (cp && cp.pref !== undefined) {
        pref = clamp(Math.floor(Number(cp.pref)), 0, N - 1);
      } else if (N > 1) {
        const pick = Math.floor(k(i, 1) * (N - 1));
        pref = pick >= i ? pick + 1 : pick;
      }
      people.push({ id: i, baseYes: baseYes, pref: pref });
    }

    const away = [];
    const wants = [];
    const rolls = [];
    for (let o = 0; o < O; o++) {
      const aRow = new Array(N).fill(false);
      const wRow = new Array(N).fill(false);
      const rMat = [];
      for (let i = 0; i < N; i++) {
        aRow[i] = (custom && custom.away && custom.away[o] !== undefined)
          ? Boolean(custom.away[o][i])
          : (k(o * 100 + i, 2) < p.awayProb);
        wRow[i] = (custom && custom.wants && custom.wants[o] !== undefined)
          ? Boolean(custom.wants[o][i])
          : (k(o * 100 + i, 3) < p.wantProb);
        const rRow = new Array(N).fill(0);
        for (let c = 0; c < N; c++) {
          rRow[c] = (custom && custom.rolls && custom.rolls[o] && custom.rolls[o][i] && custom.rolls[o][i][c] !== undefined)
            ? Number(custom.rolls[o][i][c])
            : keyed(p.seed, o * 1000 + i * 30 + c, 9200);
        }
        rMat.push(rRow);
      }
      away.push(aRow);
      wants.push(wRow);
      rolls.push(rMat);
    }

    return { N: N, O: O, people: people, away: away, wants: wants, rolls: rolls, isCompany: true };
  }

  function runMode(mode, raw, customOrCompany) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown willing mode: ' + mode);
    const p = normalizeConfig(raw);
    const co = (customOrCompany && customOrCompany.isCompany)
      ? customOrCompany
      : buildCompany(p, customOrCompany);

    const N = co.N;
    const O = co.O;
    const r = { mode: mode, label: LABELS[mode] };
    FIELDS.forEach(function (f) { r[f] = 0; });

    const st = co.people.map(function () {
      return { asked: 0, given: 0, wear: 0, lastGiven: -9999, everBurnedOut: false };
    });

    function leastAsked(list, prefId) {
      if (list.length === 0) return -1;
      return list.slice().sort(function (a, b) {
        if (st[a].asked !== st[b].asked) return st[a].asked - st[b].asked;
        if (a === prefId) return -1;
        if (b === prefId) return 1;
        return a - b;
      })[0];
    }

    for (let o = 0; o < O; o++) {
      const busy = new Array(N).fill(false);

      for (let a = 0; a < N; a++) {
        if (!co.away[o][a]) continue;
        r.absent++;
        if (!co.wants[o][a]) continue;
        r.wanting++;

        if (mode === 'none') {
          r.alone++;
          continue;
        }

        const prefId = co.people[a].pref;
        const elig = [];
        for (let c = 0; c < N; c++) {
          if (c !== a && !co.away[o][c] && !busy[c]) elig.push(c);
        }

        let target = -1;
        if (mode === 'pref_only') {
          if (elig.indexOf(prefId) !== -1) target = prefId;
        } else if (mode === 'willing_first') {
          if (elig.length > 0) {
            target = elig.slice().sort(function (x, y) {
              if (st[y].given !== st[x].given) return st[y].given - st[x].given;
              if (x === prefId) return -1;
              if (y === prefId) return 1;
              return x - y;
            })[0];
          }
        } else if (mode === 'rotate') {
          target = leastAsked(elig, prefId);
        } else if (mode === 'pref_then_rotate') {
          const rested = elig.filter(function (c) { return (o - st[c].lastGiven) > p.cooldown; });
          if (rested.indexOf(prefId) !== -1) target = prefId;
          else target = leastAsked(rested, prefId);
        } else if (mode === 'capped') {
          const under = elig.filter(function (c) { return st[c].given < p.annualCap; });
          if (under.indexOf(prefId) !== -1) target = prefId;
          else target = leastAsked(under, prefId);
        }

        if (target === -1) {
          r.alone++;
          continue;
        }

        r.asks++;
        st[target].asked++;
        const isBurned = st[target].wear >= p.maxWear - EPS;
        const effYes = isBurned ? 0 : Math.max(0, co.people[target].baseYes - st[target].wear * p.wearPenalty);

        if (co.rolls[o][a][target] < effYes) {
          r.accepted++;
          r.accompanied++;
          r.extraDays++;
          if (target === prefId) r.withPref++;
          st[target].given++;
          st[target].wear += 1;
          st[target].lastGiven = o;
          busy[target] = true;
          if (st[target].wear >= p.maxWear - EPS) st[target].everBurnedOut = true;
        } else {
          r.declined++;
          r.alone++;
          if (isBurned) r.burnoutDeclines++;
        }
      }

      for (let i = 0; i < N; i++) {
        if (!busy[i] && st[i].wear > 0) {
          st[i].wear = Math.max(0, st[i].wear - p.recover);
        }
        if (st[i].wear >= p.maxWear - EPS) r.burnedOutOccasions++;
      }
    }

    let maxG = 0;
    let minG = Infinity;
    for (let i = 0; i < N; i++) {
      if (st[i].given > maxG) maxG = st[i].given;
      if (st[i].given < minG) minG = st[i].given;
      if (st[i].everBurnedOut) r.burnouts++;
    }
    r.maxGiven = maxG;
    r.minGiven = minG === Infinity ? 0 : minG;
    return r;
  }

  function runAll(raw, customOrCompany) {
    const p = normalizeConfig(raw);
    const co = (customOrCompany && customOrCompany.isCompany)
      ? customOrCompany
      : buildCompany(p, customOrCompany);
    const out = { config: p, company: co };
    MODES.forEach(function (m) { out[m] = runMode(m, p, co); });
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
    buildCompany: buildCompany,
    runMode: runMode,
    runAll: runAll,
    runBatch: runBatch
  };
}));

