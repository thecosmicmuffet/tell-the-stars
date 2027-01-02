/* The second bench. Grant the second day by rule; keep the first day fixed; record what could not be restored.
 *
 * Standalone deterministic model on the repository's shared keyed hash.
 * Follows an 8-person company (6 native, 2 sojourners) across 12 fixed
 * appointed occasions. Members kept back for reasons outside their choice
 * may ask for a second day; members who forbear though able (Numbers 9:13)
 * are counted separately and, by the bench's own rule, receive no second day. Compares five rules:
 * no second day, moving the whole day, a second day only if a companion
 * volunteers, a standing second-day ordinance carrying unrestorable losses
 * as open claims, and the same ordinance recording them as no remedy.
 * No wagers, loans, or risk trades.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../quiet/model.js'));
  } else {
    root.SecondModel = factory(root.QuietModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  const EPS = 1e-9;
  const MAX_SEED = 2147483647;
  const MAX_BATCH = 10000;
  const DEFAULT_COUNT = 1000;
  const keyed = Quiet.keyed;

  const MODES = [
    'none',
    'move',
    'volunteer',
    'ordinance',
    'ordinance_record'
  ];

  const LABELS = {
    none: 'No second day',
    move: 'Move the whole day',
    volunteer: 'Second day if companion volunteers',
    ordinance: 'Standing ordinance (open claim)',
    ordinance_record: 'Standing ordinance (no-remedy record)'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    size: 8,
    sojourners: 2,
    occasions: 12,
    generousCount: 2,
    guardedCount: 2,
    keptBackProb: 0.20,
    shared: 0.50,
    askProb: 0.85,
    forbearProb: 0.05,
    moveThreshold: 3,
    moveDisplaceProb: 0.30,
    secondBlockedProb: 0.12,
    wearPenalty: 0.15,
    recover: 0.25,
    maxWear: 3
  };

  const PRESETS = {
    default: { label: 'Mixed (default)' },
    solo_heavy: { label: 'Rare, unclustered (10%)', keptBackProb: 0.10, shared: 0.00 },
    clustered: { label: 'Clustered trouble (0.8)', shared: 0.80 },
    strict_move: { label: 'High move threshold (4)', moveThreshold: 4 },
    hard_second: { label: 'Hard second day (25%)', secondBlockedProb: 0.25 },
    no_wear: { label: 'No companion wear (control)', wearPenalty: 0.00, maxWear: 99 }
  };

  const FIELDS = [
    'keptBack', 'forbore', 'asked', 'restored', 'leftOut', 'stillBlocked',
    'soloAsked', 'soloRestored', 'sojournersAsked', 'sojournersRestored',
    'daysMoved', 'displaced', 'companionAsks', 'companionDaysGiven',
    'companionDeclines', 'companionBurnouts', 'openClaims', 'noRemedy'
  ];

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(val, fallback) {
    if (val === undefined || val === null || val === '') return fallback;
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const size = clamp(Math.floor(num(c.size, DEFAULT_CONFIG.size)), 2, 24);
    const sojourners = clamp(Math.floor(num(c.sojourners, DEFAULT_CONFIG.sojourners)), 0, size);
    const gen = clamp(Math.floor(num(c.generousCount, DEFAULT_CONFIG.generousCount)), 0, size);
    const guard = clamp(Math.floor(num(c.guardedCount, DEFAULT_CONFIG.guardedCount)), 0, size - gen);
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      size: size,
      sojourners: sojourners,
      occasions: clamp(Math.floor(num(c.occasions, DEFAULT_CONFIG.occasions)), 1, 60),
      generousCount: gen,
      guardedCount: guard,
      keptBackProb: clamp(num(c.keptBackProb, DEFAULT_CONFIG.keptBackProb), 0, 1),
      shared: clamp(num(c.shared, DEFAULT_CONFIG.shared), 0, 1),
      askProb: clamp(num(c.askProb, DEFAULT_CONFIG.askProb), 0, 1),
      forbearProb: clamp(num(c.forbearProb, DEFAULT_CONFIG.forbearProb), 0, 1),
      moveThreshold: clamp(Math.floor(num(c.moveThreshold, DEFAULT_CONFIG.moveThreshold)), 1, size),
      moveDisplaceProb: clamp(num(c.moveDisplaceProb, DEFAULT_CONFIG.moveDisplaceProb), 0, 1),
      secondBlockedProb: clamp(num(c.secondBlockedProb, DEFAULT_CONFIG.secondBlockedProb), 0, 1),
      wearPenalty: clamp(num(c.wearPenalty, DEFAULT_CONFIG.wearPenalty), 0, 1),
      recover: clamp(num(c.recover, DEFAULT_CONFIG.recover), 0, 5),
      maxWear: clamp(num(c.maxWear, DEFAULT_CONFIG.maxWear), 1, 99)
    };
  }

  function rates(p) {
    const lift = p.shared * Math.min(1 - p.keptBackProb, 3 * p.keptBackProb);
    return { heavy: p.keptBackProb + lift, light: p.keptBackProb - lift / 3 };
  }

  function buildCompany(raw, custom) {
    const p = normalizeConfig(raw);
    const N = custom && Array.isArray(custom.people) ? custom.people.length : p.size;
    const O = custom && Array.isArray(custom.keptBack) ? custom.keptBack.length : p.occasions;
    const q = rates(p);
    const k = function (t, e) { return keyed(p.seed, t, 9400 + e); };

    const people = [];
    for (let i = 0; i < N; i++) {
      const cp = custom && Array.isArray(custom.people) ? custom.people[i] : null;
      let baseYes = 0.50;
      if (cp && cp.baseYes !== undefined) baseYes = clamp(Number(cp.baseYes), 0, 1);
      else if (i < p.generousCount) baseYes = 0.90;
      else if (i >= N - p.guardedCount) baseYes = 0.15;
      const isSojourner = (cp && cp.isSojourner !== undefined)
        ? Boolean(cp.isSojourner)
        : (i >= N - p.sojourners);
      people.push({ id: i, baseYes: baseYes, isSojourner: isSojourner });
    }

    const keptBack = [];
    const forbore = [];
    const asks = [];
    const secondBlocked = [];
    const moveDisplaced = [];
    const volRolls = [];

    for (let o = 0; o < O; o++) {
      const rate = k(o, 1) < 0.25 ? q.heavy : q.light;
      const kbRow = new Array(N).fill(false);
      const fbRow = new Array(N).fill(false);
      const aRow = new Array(N).fill(false);
      const sbRow = new Array(N).fill(false);
      const mdRow = new Array(N).fill(false);
      const rMat = [];

      for (let i = 0; i < N; i++) {
        kbRow[i] = (custom && custom.keptBack && custom.keptBack[o] !== undefined)
          ? Boolean(custom.keptBack[o][i])
          : (k(o * 100 + i, 2) < rate);
        fbRow[i] = (custom && custom.forbore && custom.forbore[o] !== undefined)
          ? Boolean(custom.forbore[o][i])
          : (!kbRow[i] && k(o * 100 + i, 3) < p.forbearProb);
        aRow[i] = (custom && custom.asks && custom.asks[o] !== undefined)
          ? Boolean(custom.asks[o][i])
          : (kbRow[i] && k(o * 100 + i, 4) < p.askProb);
        sbRow[i] = (custom && custom.secondBlocked && custom.secondBlocked[o] !== undefined)
          ? Boolean(custom.secondBlocked[o][i])
          : (k(o * 100 + i, 5) < p.secondBlockedProb);
        mdRow[i] = (custom && custom.moveDisplaced && custom.moveDisplaced[o] !== undefined)
          ? Boolean(custom.moveDisplaced[o][i])
          : (k(o * 100 + i, 6) < p.moveDisplaceProb);

        const rRow = new Array(N).fill(0);
        for (let c = 0; c < N; c++) {
          rRow[c] = (custom && custom.volRolls && custom.volRolls[o] && custom.volRolls[o][i] && custom.volRolls[o][i][c] !== undefined)
            ? Number(custom.volRolls[o][i][c])
            : keyed(p.seed, o * 1000 + i * 30 + c, 9600);
        }
        rMat.push(rRow);
      }

      keptBack.push(kbRow);
      forbore.push(fbRow);
      asks.push(aRow);
      secondBlocked.push(sbRow);
      moveDisplaced.push(mdRow);
      volRolls.push(rMat);
    }

    return {
      N: N, O: O, people: people, keptBack: keptBack, forbore: forbore,
      asks: asks, secondBlocked: secondBlocked, moveDisplaced: moveDisplaced,
      volRolls: volRolls, isCompany: true
    };
  }

  function runMode(mode, raw, customOrCompany) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown second mode: ' + mode);
    const p = normalizeConfig(raw);
    const co = (customOrCompany && customOrCompany.isCompany)
      ? customOrCompany
      : buildCompany(p, customOrCompany);

    const N = co.N;
    const O = co.O;
    const r = { mode: mode, label: LABELS[mode] };
    FIELDS.forEach(function (f) { r[f] = 0; });

    const st = co.people.map(function () {
      return { given: 0, wear: 0, everBurnedOut: false };
    });

    for (let o = 0; o < O; o++) {
      const kbIds = [];
      const askIds = [];
      const presentIds = [];

      for (let i = 0; i < N; i++) {
        if (co.keptBack[o][i]) {
          r.keptBack++;
          kbIds.push(i);
          if (co.asks[o][i]) {
            r.asked++;
            askIds.push(i);
            if (co.people[i].isSojourner) r.sojournersAsked++;
          }
        } else if (co.forbore[o][i]) {
          r.forbore++;
        } else {
          presentIds.push(i);
        }
      }

      const isSolo = kbIds.length === 1 && askIds.length === 1;
      if (isSolo) r.soloAsked++;

      if (mode === 'none') {
        r.leftOut += askIds.length;
      } else if (mode === 'move') {
        if (kbIds.length >= p.moveThreshold) {
          r.daysMoved++;
          for (let j = 0; j < presentIds.length; j++) {
            if (co.moveDisplaced[o][presentIds[j]]) r.displaced++;
          }
          for (let j = 0; j < askIds.length; j++) {
            const a = askIds[j];
            if (!co.secondBlocked[o][a]) {
              r.restored++;
              if (isSolo) r.soloRestored++;
              if (co.people[a].isSojourner) r.sojournersRestored++;
            } else {
              r.stillBlocked++;
            }
          }
        } else {
          r.leftOut += askIds.length;
        }
      } else if (mode === 'volunteer') {
        const busy = new Array(N).fill(false);
        for (let j = 0; j < askIds.length; j++) {
          const a = askIds[j];
          const elig = presentIds.filter(function (c) { return !busy[c]; });
          if (elig.length === 0) {
            r.leftOut++;
            continue;
          }
          const target = elig.slice().sort(function (x, y) {
            if (st[y].given !== st[x].given) return st[y].given - st[x].given;
            return x - y;
          })[0];

          r.companionAsks++;
          const isBurned = st[target].wear >= p.maxWear - EPS;
          const effYes = isBurned ? 0 : Math.max(0, co.people[target].baseYes - st[target].wear * p.wearPenalty);

          if (co.volRolls[o][a][target] < effYes) {
            r.companionDaysGiven++;
            st[target].given++;
            st[target].wear += 1;
            busy[target] = true;
            if (st[target].wear >= p.maxWear - EPS) st[target].everBurnedOut = true;

            if (!co.secondBlocked[o][a]) {
              r.restored++;
              if (isSolo) r.soloRestored++;
              if (co.people[a].isSojourner) r.sojournersRestored++;
            } else {
              r.stillBlocked++;
            }
          } else {
            r.companionDeclines++;
            r.leftOut++;
          }
        }
        for (let i = 0; i < N; i++) {
          if (!busy[i] && st[i].wear > 0) {
            st[i].wear = Math.max(0, st[i].wear - p.recover);
          }
        }
      } else if (mode === 'ordinance' || mode === 'ordinance_record') {
        for (let j = 0; j < askIds.length; j++) {
          const a = askIds[j];
          if (!co.secondBlocked[o][a]) {
            r.restored++;
            if (isSolo) r.soloRestored++;
            if (co.people[a].isSojourner) r.sojournersRestored++;
          } else {
            r.stillBlocked++;
            if (mode === 'ordinance') r.openClaims++;
            else r.noRemedy++;
          }
        }
      }
    }

    for (let i = 0; i < N; i++) {
      if (st[i].everBurnedOut) r.companionBurnouts++;
    }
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
    rates: rates,
    normalizeConfig: normalizeConfig,
    buildCompany: buildCompany,
    runMode: runMode,
    runAll: runAll,
    runBatch: runBatch
  };
}));
