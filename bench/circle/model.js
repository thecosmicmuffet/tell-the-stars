/* The circle bench. Pool the payments, not the claims.
 *
 * Standalone model on the repository's shared keyed hash with exact integer
 * accounting. Waiting owners pool partial payments from their own payers to
 * buy whole tools sooner, without transferring the underlying claim to the
 * pool. No wagers, loans, or risk trades.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CircleModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_SEED = 2147483647;
  const MAX_BATCH = 10000;
  const DEFAULT_COUNT = 1000;

  const MODES = [
    'alone',
    'fifo_all',
    'fifo_vol',
    'most_paid',
    'deposit_safe'
  ];

  const LABELS = {
    alone: 'Alone (no pool)',
    fifo_all: 'All in, FIFO (ctrl)',
    fifo_vol: 'Voluntary circle, FIFO',
    most_paid: 'Voluntary, most-paid first',
    deposit_safe: 'Voluntary, min-share first'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    owners: 8,
    weeks: 24,
    toolCost: 10,
    minShare: 5,
    poorProb: 0.30,
    optInProb: 0.80,
    stopAfterProb: 0.20
  };

  const PRESETS = {
    default: { label: 'Mixed (default)' },
    no_exits: { label: 'No early exits (0%)', stopAfterProb: 0.00 },
    all_join: { label: 'All join (100%)', optInProb: 1.00 },
    heavy_exits: { label: 'Heavy exits (50%)', stopAfterProb: 0.50 },
    low_share: { label: 'Low min-share (2)', minShare: 2 },
    high_share: { label: 'High min-share (8)', minShare: 8 },
    poor_group: { label: 'Many poor payers (70%)', poorProb: 0.70 }
  };

  const FIELDS = [
    'members', 'weeksWithout', 'equipped', 'unequipped',
    'toolsOwn', 'toolsPot',
    'payerPaid', 'keptOwn', 'paidToPot', 'potEnd', 'ownPocketEnd',
    'exits', 'keptAfterExit', 'unpaidExit'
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
    const toolCost = clamp(Math.floor(num(c.toolCost, DEFAULT_CONFIG.toolCost)), 1, 100);
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      owners: clamp(Math.floor(num(c.owners, DEFAULT_CONFIG.owners)), 1, 30),
      weeks: clamp(Math.floor(num(c.weeks, DEFAULT_CONFIG.weeks)), 1, 104),
      toolCost: toolCost,
      minShare: clamp(Math.floor(num(c.minShare, DEFAULT_CONFIG.minShare)), 0, toolCost),
      poorProb: clamp(num(c.poorProb, DEFAULT_CONFIG.poorProb), 0, 1),
      optInProb: clamp(num(c.optInProb, DEFAULT_CONFIG.optInProb), 0, 1),
      stopAfterProb: clamp(num(c.stopAfterProb, DEFAULT_CONFIG.stopAfterProb), 0, 1)
    };
  }

  function buildScenario(raw, custom) {
    const p = normalizeConfig(raw);
    const N = custom && Array.isArray(custom.owners) ? custom.owners.length : p.owners;
    const T = custom && Array.isArray(custom.payments) && custom.payments[0]
      ? custom.payments[0].length
      : p.weeks;
    const k = function (t, e) { return keyed(p.seed, t, 9600 + e); };

    const optIn = [];
    const stopAfter = [];
    const payments = [];

    for (let i = 0; i < N; i++) {
      const co = custom && Array.isArray(custom.owners) ? custom.owners[i] : null;
      const poor = k(i, 1) < p.poorProb;
      optIn.push(co && co.optIn !== undefined ? Boolean(co.optIn) : (k(i, 2) < p.optInProb));
      stopAfter.push(co && co.stopAfter !== undefined ? Boolean(co.stopAfter) : (k(i, 3) < p.stopAfterProb));

      const row = new Array(T).fill(0);
      let rem = p.toolCost;
      for (let t = 0; t < T; t++) {
        let amt = 0;
        if (custom && Array.isArray(custom.payments) && custom.payments[i] && custom.payments[i][t] !== undefined) {
          amt = Math.max(0, Math.floor(Number(custom.payments[i][t])));
        } else if (rem > 0) {
          const u = k(i * 200 + t, 10);
          if (poor) amt = u < 0.40 ? 1 : 0;
          else amt = u < 0.25 ? 2 : (u < 0.65 ? 1 : 0);
        }
        amt = Math.min(amt, rem);
        row[t] = amt;
        rem -= amt;
      }
      payments.push(row);
    }

    return { N: N, T: T, optIn: optIn, stopAfter: stopAfter, payments: payments, isScenario: true };
  }

  function runMode(mode, raw, customOrScenario) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown circle mode: ' + mode);
    const p = normalizeConfig(raw);
    const sc = (customOrScenario && customOrScenario.isScenario)
      ? customOrScenario
      : buildScenario(p, customOrScenario);

    const N = sc.N;
    const T = sc.T;
    const cost = p.toolCost;

    const r = { mode: mode, label: LABELS[mode] };
    FIELDS.forEach(function (f) { r[f] = 0; });

    const isMember = new Array(N).fill(false);
    const hasTool = new Array(N).fill(false);
    const exited = new Array(N).fill(false);
    const paidToPot = new Array(N).fill(0);
    const pocket = new Array(N).fill(0);
    let pot = 0;

    for (let i = 0; i < N; i++) {
      if (mode === 'fifo_all') isMember[i] = true;
      else if (mode !== 'alone') isMember[i] = sc.optIn[i];
      if (isMember[i]) r.members++;
    }

    for (let t = 0; t < T; t++) {
      // 1. Collect weekly payments from each owner's own payer.
      for (let i = 0; i < N; i++) {
        const pay = sc.payments[i][t];
        r.payerPaid += pay;
        if (isMember[i] && !exited[i]) {
          pot += pay;
          paidToPot[i] += pay;
          r.paidToPot += pay;
        } else {
          pocket[i] += pay;
          r.keptOwn += pay;
          if (exited[i]) r.keptAfterExit += pay;
        }
      }

      // 2. Non-members buy a tool from their own pocket once they reach cost.
      for (let i = 0; i < N; i++) {
        if (!isMember[i] && !hasTool[i] && pocket[i] >= cost) {
          pocket[i] -= cost;
          hasTool[i] = true;
          r.toolsOwn++;
        }
      }

      // 3. Circle buys tools whenever the pot holds at least cost.
      while (pot >= cost) {
        let target = -1;
        if (mode === 'fifo_all' || mode === 'fifo_vol') {
          for (let i = 0; i < N; i++) {
            if (isMember[i] && !hasTool[i]) { target = i; break; }
          }
        } else if (mode === 'most_paid') {
          let best = -1;
          for (let i = 0; i < N; i++) {
            if (isMember[i] && !hasTool[i] && paidToPot[i] > best) {
              best = paidToPot[i];
              target = i;
            }
          }
        } else if (mode === 'deposit_safe') {
          for (let i = 0; i < N; i++) {
            if (isMember[i] && !hasTool[i] && paidToPot[i] >= p.minShare) { target = i; break; }
          }
        }
        if (target === -1) break;
        pot -= cost;
        hasTool[target] = true;
        r.toolsPot++;
        if (mode !== 'fifo_all' && sc.stopAfter[target] && paidToPot[target] < cost) {
          exited[target] = true;
          r.exits++;
          r.unpaidExit += (cost - paidToPot[target]);
        }
      }

      // 4. Count weeks without a tool.
      for (let i = 0; i < N; i++) {
        if (!hasTool[i]) r.weeksWithout++;
      }
    }

    r.equipped = r.toolsOwn + r.toolsPot;
    r.unequipped = N - r.equipped;
    r.potEnd = pot;
    let pSum = 0;
    for (let i = 0; i < N; i++) pSum += pocket[i];
    r.ownPocketEnd = pSum;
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

