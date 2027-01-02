/* The stranger bench. Ask about the stranger, or let them stay and be seen; neither way is free.
 *
 * Standalone deterministic model on the repository's shared keyed hash.
 * Follows a town of 40 found things across 12 seasons under a keeper with a
 * finite per-season time budget. True owners include known residents (some with
 * papers, some with a voucher, some with neither) and strangers whom nobody in
 * town knows (no papers, no voucher). False claimants also arrive.
 * Compares six rules: refuse anyone unknown, private mark alone (Mark baseline),
 * require a voucher (Vouch baseline), keeper inquiry (at a cost in keeper time),
 * conduct over time (hold in custody while observed), and provisional use plus
 * conduct (Use baseline combined with conduct over time).
 * No wagers, loans, or risk trades.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../quiet/model.js'));
  } else {
    root.StrangerModel = factory(root.QuietModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  const MAX_SEED = 2147483647;
  const MAX_BATCH = 10000;
  const DEFAULT_COUNT = 1000;
  const keyed = Quiet.keyed;

  const MODES = [
    'refuse_unknown',
    'mark_only',
    'voucher',
    'inquiry',
    'conduct',
    'provisional_conduct'
  ];

  const LABELS = {
    refuse_unknown: 'Refuse anyone unknown',
    mark_only: 'Private mark alone (Mark)',
    voucher: 'Require a voucher (Vouch)',
    inquiry: 'Keeper inquiry',
    conduct: 'Conduct over time (custody)',
    provisional_conduct: 'Provisional use + conduct (Use)'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    things: 40,
    seasons: 12,
    strangerShare: 0.30,
    knownPapersProb: 0.55,
    knownVoucherProb: 0.75,
    ownerArriveProb: 0.85,
    falseClaimProb: 0.45,
    ownerMarkProb: 0.75,
    falseMarkProb: 0.20,
    falseVoucherProb: 0.08,
    inquiryTrueProb: 0.80,
    inquiryFalseProb: 0.12,
    conductSeasons: 4,
    strangerLeaveProb: 0.18,
    strangerUseLeaveProb: 0.05,
    falseLeaveProb: 0.35,
    falseSpotProb: 0.25,
    baseCheckCost: 1,
    inquiryCost: 3,
    budgetPerSeason: 6
  };

  const PRESETS = {
    default: { label: 'Mixed town (default)' },
    ample_keeper: { label: 'Ample keeper time (20/season)', budgetPerSeason: 20 },
    tight_keeper: { label: 'Tight keeper time (4/season)', budgetPerSeason: 4 },
    leaked_mark: { label: 'Leaked mark (rivals know mark)', falseMarkProb: 1.00 },
    noisy_inquiry: { label: 'Noisy inquiry (65% / 30%)', inquiryTrueProb: 0.65, inquiryFalseProb: 0.30 },
    patient_false: { label: 'Patient false claimants', falseLeaveProb: 0.10, falseSpotProb: 0.05 },
    long_conduct: { label: 'Longer wait (7 seasons)', conductSeasons: 7 }
  };

  const FIELDS = [
    'strangersArrived', 'knownArrived',
    'strangersRestored', 'knownRestored', 'wrongReturns', 'heldAtEnd',
    'keeperTime', 'inquiryTime', 'strangersLeft',
    'knownDispossessed', 'knownUnserved', 'knownOwnersHarmed',
    'provisionalSeasons', 'provisionalReclaimed', 'contestedConduct'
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
    const baseCheckCost = clamp(Math.floor(num(c.baseCheckCost, DEFAULT_CONFIG.baseCheckCost)), 1, 10);
    const inquiryCost = clamp(Math.floor(num(c.inquiryCost, DEFAULT_CONFIG.inquiryCost)), baseCheckCost, 20);
    const seasons = clamp(Math.floor(num(c.seasons, DEFAULT_CONFIG.seasons)), 2, 48);
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      things: clamp(Math.floor(num(c.things, DEFAULT_CONFIG.things)), 4, 200),
      seasons: seasons,
      strangerShare: clamp(num(c.strangerShare, DEFAULT_CONFIG.strangerShare), 0, 1),
      knownPapersProb: clamp(num(c.knownPapersProb, DEFAULT_CONFIG.knownPapersProb), 0, 1),
      knownVoucherProb: clamp(num(c.knownVoucherProb, DEFAULT_CONFIG.knownVoucherProb), 0, 1),
      ownerArriveProb: clamp(num(c.ownerArriveProb, DEFAULT_CONFIG.ownerArriveProb), 0, 1),
      falseClaimProb: clamp(num(c.falseClaimProb, DEFAULT_CONFIG.falseClaimProb), 0, 1),
      ownerMarkProb: clamp(num(c.ownerMarkProb, DEFAULT_CONFIG.ownerMarkProb), 0, 1),
      falseMarkProb: clamp(num(c.falseMarkProb, DEFAULT_CONFIG.falseMarkProb), 0, 1),
      falseVoucherProb: clamp(num(c.falseVoucherProb, DEFAULT_CONFIG.falseVoucherProb), 0, 1),
      inquiryTrueProb: clamp(num(c.inquiryTrueProb, DEFAULT_CONFIG.inquiryTrueProb), 0, 1),
      inquiryFalseProb: clamp(num(c.inquiryFalseProb, DEFAULT_CONFIG.inquiryFalseProb), 0, 1),
      conductSeasons: clamp(Math.floor(num(c.conductSeasons, DEFAULT_CONFIG.conductSeasons)), 1, seasons),
      strangerLeaveProb: clamp(num(c.strangerLeaveProb, DEFAULT_CONFIG.strangerLeaveProb), 0, 1),
      strangerUseLeaveProb: clamp(num(c.strangerUseLeaveProb, DEFAULT_CONFIG.strangerUseLeaveProb), 0, 1),
      falseLeaveProb: clamp(num(c.falseLeaveProb, DEFAULT_CONFIG.falseLeaveProb), 0, 1),
      falseSpotProb: clamp(num(c.falseSpotProb, DEFAULT_CONFIG.falseSpotProb), 0, 1),
      baseCheckCost: baseCheckCost,
      inquiryCost: inquiryCost,
      budgetPerSeason: clamp(Math.floor(num(c.budgetPerSeason, DEFAULT_CONFIG.budgetPerSeason)), 1, 200)
    };
  }

  function buildTown(raw, custom) {
    const p = normalizeConfig(raw);
    const N = custom && Array.isArray(custom.items) ? custom.items.length : p.things;
    const T = custom && Number.isInteger(custom.seasons) ? custom.seasons : p.seasons;
    const k = function (idx, ev) { return keyed(p.seed, idx, 9700 + ev); };

    const items = [];
    for (let i = 0; i < N; i++) {
      const ci = custom && Array.isArray(custom.items) ? custom.items[i] : null;
      const isStranger = (ci && ci.isStranger !== undefined) ? Boolean(ci.isStranger) : (k(i, 1) < p.strangerShare);
      const ownerArrives = (ci && ci.ownerArrives !== undefined) ? Boolean(ci.ownerArrives) : (k(i, 2) < p.ownerArriveProb);
      const ownerSeason = (ci && ci.ownerSeason !== undefined) ? Number(ci.ownerSeason) : (ownerArrives ? Math.floor(k(i, 3) * T) : -1);
      const ownerPapers = (ci && ci.ownerPapers !== undefined) ? Boolean(ci.ownerPapers) : (!isStranger && (k(i, 4) < p.knownPapersProb));
      const ownerVoucher = (ci && ci.ownerVoucher !== undefined) ? Boolean(ci.ownerVoucher) : (!isStranger && !ownerPapers && (k(i, 5) < p.knownVoucherProb));
      const ownerMark = (ci && ci.ownerMark !== undefined) ? Boolean(ci.ownerMark) : (k(i, 6) < p.ownerMarkProb);
      const ownerInquiryPass = (ci && ci.ownerInquiryPass !== undefined) ? Boolean(ci.ownerInquiryPass) : (k(i, 7) < p.inquiryTrueProb);

      const falseArrives = (ci && ci.falseArrives !== undefined) ? Boolean(ci.falseArrives) : (k(i, 8) < p.falseClaimProb);
      const falseSeason = (ci && ci.falseSeason !== undefined) ? Number(ci.falseSeason) : (falseArrives ? Math.floor(k(i, 9) * T) : -1);
      const falseVoucher = (ci && ci.falseVoucher !== undefined) ? Boolean(ci.falseVoucher) : (k(i, 10) < p.falseVoucherProb);
      const falseMark = (ci && ci.falseMark !== undefined) ? Boolean(ci.falseMark) : (k(i, 11) < p.falseMarkProb);
      const falseInquiryPass = (ci && ci.falseInquiryPass !== undefined) ? Boolean(ci.falseInquiryPass) : (k(i, 12) < p.inquiryFalseProb);
      const falseOrderFirst = (ci && ci.falseOrderFirst !== undefined) ? Boolean(ci.falseOrderFirst) : (k(i, 13) < 0.5);

      const ownerLeaveRoll = [];
      const falseLeaveRoll = [];
      const falseSpotRoll = [];
      for (let t = 0; t < T; t++) {
        ownerLeaveRoll.push((ci && ci.ownerLeaveRoll && ci.ownerLeaveRoll[t] !== undefined)
          ? Number(ci.ownerLeaveRoll[t]) : keyed(p.seed, i * 100 + t, 9801));
        falseLeaveRoll.push((ci && ci.falseLeaveRoll && ci.falseLeaveRoll[t] !== undefined)
          ? Number(ci.falseLeaveRoll[t]) : keyed(p.seed, i * 100 + t, 9802));
        falseSpotRoll.push((ci && ci.falseSpotRoll && ci.falseSpotRoll[t] !== undefined)
          ? Number(ci.falseSpotRoll[t]) : keyed(p.seed, i * 100 + t, 9803));
      }

      items.push({
        id: i,
        isStranger: isStranger,
        ownerArrives: ownerArrives,
        ownerSeason: ownerSeason,
        ownerPapers: ownerPapers,
        ownerVoucher: ownerVoucher,
        ownerMark: ownerMark,
        ownerInquiryPass: ownerInquiryPass,
        falseArrives: falseArrives,
        falseSeason: falseSeason,
        falseVoucher: falseVoucher,
        falseMark: falseMark,
        falseInquiryPass: falseInquiryPass,
        falseOrderFirst: falseOrderFirst,
        ownerLeaveRoll: ownerLeaveRoll,
        falseLeaveRoll: falseLeaveRoll,
        falseSpotRoll: falseSpotRoll
      });
    }

    return { N: N, T: T, items: items, isTown: true };
  }

  function runMode(mode, raw, customOrTown) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown stranger mode: ' + mode);
    const p = normalizeConfig(raw);
    const town = (customOrTown && customOrTown.isTown)
      ? customOrTown
      : buildTown(p, customOrTown);

    const N = town.N;
    const T = town.T;
    const r = { mode: mode, label: LABELS[mode] };
    FIELDS.forEach(function (f) { r[f] = 0; });

    const state = town.items.map(function (it) {
      if (it.ownerArrives) {
        if (it.isStranger) r.strangersArrived++;
        else r.knownArrived++;
      }
      return {
        resolved: false,
        holder: null,
        contested: false
      };
    });

    const queue = [];

    for (let t = 0; t < T; t++) {
      // 1. Arrivals in season t
      for (let i = 0; i < N; i++) {
        const it = town.items[i];
        const oHere = it.ownerArrives && it.ownerSeason === t;
        const fHere = it.falseArrives && it.falseSeason === t;
        if (oHere && fHere) {
          if (it.falseOrderFirst) {
            queue.push({ itemId: i, who: 'false' });
            queue.push({ itemId: i, who: 'owner' });
          } else {
            queue.push({ itemId: i, who: 'owner' });
            queue.push({ itemId: i, who: 'false' });
          }
        } else if (oHere) {
          queue.push({ itemId: i, who: 'owner' });
        } else if (fHere) {
          queue.push({ itemId: i, who: 'false' });
        }
      }

      // 2. Strict FIFO processing within season budget (keeper never sees hidden owner/stranger flag)
      let budget = p.budgetPerSeason;
      const nextQueue = [];
      for (let q = 0; q < queue.length; q++) {
        const req = queue[q];
        const it = town.items[req.itemId];
        const st = state[req.itemId];
        if (st.resolved) continue;

        const isOwner = req.who === 'owner';
        const hasPapers = isOwner && it.ownerPapers;
        const hasVoucher = isOwner ? it.ownerVoucher : it.falseVoucher;
        const hasMark = isOwner ? it.ownerMark : it.falseMark;
        const inqPass = isOwner ? it.ownerInquiryPass : it.falseInquiryPass;

        let cost = p.baseCheckCost;
        let needsInquiry = false;
        if (mode === 'inquiry' && !hasPapers && !hasVoucher) {
          cost = p.inquiryCost;
          needsInquiry = true;
        }

        if (budget < cost) {
          for (let j = q; j < queue.length; j++) nextQueue.push(queue[j]);
          break;
        }

        budget -= cost;
        r.keeperTime += cost;
        if (needsInquiry) r.inquiryTime += (cost - p.baseCheckCost);

        let grantNow = false;
        let startConduct = false;

        if (mode === 'refuse_unknown') {
          grantNow = hasPapers;
        } else if (mode === 'mark_only') {
          grantNow = hasPapers || hasMark;
        } else if (mode === 'voucher') {
          grantNow = hasPapers || hasVoucher;
        } else if (mode === 'inquiry') {
          grantNow = hasPapers || hasVoucher || inqPass;
        } else if (mode === 'conduct' || mode === 'provisional_conduct') {
          if (hasPapers || hasVoucher) {
            grantNow = true;
          } else if (st.holder) {
            st.holder = null;
            st.contested = true;
            r.contestedConduct++;
          } else if (!st.contested) {
            startConduct = true;
          }
        }

        if (grantNow) {
          if (st.holder && st.holder.provisional && isOwner) {
            r.provisionalReclaimed++;
          }
          st.holder = null;
          st.resolved = req.who;
          if (isOwner) {
            if (it.isStranger) r.strangersRestored++;
            else r.knownRestored++;
          } else {
            r.wrongReturns++;
          }
        } else if (startConduct) {
          st.holder = {
            who: req.who,
            seasonsSeen: 0,
            provisional: mode === 'provisional_conduct'
          };
        }
      }
      queue.length = 0;
      for (let q = 0; q < nextQueue.length; q++) queue.push(nextQueue[q]);

      // 3. Advance conduct / provisional holders
      for (let i = 0; i < N; i++) {
        const it = town.items[i];
        const st = state[i];
        if (st.resolved || !st.holder) continue;

        const h = st.holder;
        if (h.provisional) r.provisionalSeasons++;

        if (h.who === 'owner') {
          const lp = h.provisional ? p.strangerUseLeaveProb : p.strangerLeaveProb;
          if (it.ownerLeaveRoll[t] < lp) {
            st.holder = null;
            if (it.isStranger) r.strangersLeft++;
            continue;
          }
        } else {
          if (it.falseSpotRoll[t] < p.falseSpotProb || it.falseLeaveRoll[t] < p.falseLeaveProb) {
            st.holder = null;
            continue;
          }
        }

        h.seasonsSeen++;
        if (h.seasonsSeen >= p.conductSeasons) {
          st.resolved = h.who;
          st.holder = null;
          if (h.who === 'owner') {
            if (it.isStranger) r.strangersRestored++;
            else r.knownRestored++;
          } else {
            r.wrongReturns++;
          }
        }
      }
    }

    // 4. End-of-horizon accounting
    const inQueueOwner = new Array(N).fill(false);
    for (let q = 0; q < queue.length; q++) {
      if (queue[q].who === 'owner') inQueueOwner[queue[q].itemId] = true;
    }

    for (let i = 0; i < N; i++) {
      const it = town.items[i];
      const st = state[i];
      if (!st.resolved) r.heldAtEnd++;
      if (!it.isStranger) {
        if (st.resolved === 'false') {
          r.knownDispossessed++;
        } else if (!st.resolved && inQueueOwner[i]) {
          r.knownUnserved++;
        }
      }
    }
    r.knownOwnersHarmed = r.knownDispossessed + r.knownUnserved;
    return r;
  }

  function runAll(raw, customOrTown) {
    const p = normalizeConfig(raw);
    const town = (customOrTown && customOrTown.isTown)
      ? customOrTown
      : buildTown(p, customOrTown);
    const out = { config: p, town: town };
    MODES.forEach(function (m) { out[m] = runMode(m, p, town); });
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
    normalizeConfig: normalizeConfig,
    buildTown: buildTown,
    runMode: runMode,
    runAll: runAll,
    runBatch: runBatch
  };
}));
