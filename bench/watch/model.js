/* The watch bench. Watching a released use is not amending its charter.
 *
 * Basket supplies the village and the proof-free gate. This wrapper holds the
 * gate at Trust the word except in the two explicit gate-change controls. A
 * watcher sees only public season records and acts one season later. A gate
 * change latches for the remaining seasons. Future gifts only cuts the
 * uncommitted part of supply. Committed cut is a misuse
 * control that also cuts the accepted part. Chartered gate and Unilateral gate
 * have identical physics by construction; only their stipulated authority
 * differs. Public records are per actor, include absent actors, and join a
 * sybil's hands. Basket counts need only when the associated actor visits.
 * No restoration payment, loan, wager, or private-purpose inference is modeled.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../basket/model.js'));
  } else {
    root.WatchModel = factory(root.BasketModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Basket) {
  'use strict';

  if (!Basket || typeof Basket.runVillage !== 'function' ||
      typeof Basket.buildVillage !== 'function') {
    throw new Error('Watch requires BasketModel');
  }

  const EPS = 1e-9;
  const MAX_SEED = 2147483647;
  const MAX_BATCH = 10000;
  const MAX_OFFSET = MAX_SEED;
  const DEFAULT_COUNT = 1000;

  const POLICIES = [
    'fixed',
    'future_only',
    'committed_cut',
    'chartered_gate',
    'unilateral_gate'
  ];

  const LABELS = {
    fixed: 'Fixed charter',
    future_only: 'Future gifts only',
    committed_cut: 'Committed cut (misuse)',
    chartered_gate: 'Chartered gate change',
    unilateral_gate: 'Unilateral gate change (misuse)'
  };

  const AUTHORITY = {
    fixed: 'Accepted schedule and gate',
    future_only: 'Only uncommitted future gifts change',
    committed_cut: 'No accepted amendment',
    chartered_gate: 'Change stipulated as accepted',
    unilateral_gate: 'No accepted amendment'
  };

  const SIGNALS = ['basket', 'leftover', 'both'];

  const DEFAULT_CONFIG = Object.assign({}, Basket.DEFAULT_CONFIG, {
    committedShare: 0.5,
    watchSignal: 'basket',
    watchCut: 4,
    watchThreshold: 2,
    watchLeftover: 0
  });

  const PRESETS = {
    default: { label: 'Mixed (default)' },
    town_twin: Object.assign({}, Basket.PRESETS.town_twin),
    cloak_twin: Object.assign({}, Basket.PRESETS.cloak_twin),
    leftover: { label: 'Leftover watch', watchSignal: 'leftover' },
    quiet: { label: 'No large-basket trigger', watchThreshold: 100 },
    uncommitted: { label: 'Nothing committed', committedShare: 0 },
    ample: Object.assign({}, Basket.PRESETS.plenty)
  };

  const METRICS = [
    'totalScheduled', 'committedScheduled', 'uncommittedScheduled',
    'totalSupply', 'committedSupplied', 'uncommittedSupplied', 'distributed',
    'requestedCut', 'supplyCut', 'committedCut', 'uncommittedCut',
    'supplyCutSeasons', 'triggerSeasons', 'largeBasketSeasons', 'largeBaskets',
    'trailingTrigger', 'gateChanges', 'oneHandSeasons',
    'walkerNeed', 'soloNeed', 'homeboundNeed', 'totalNeed',
    'walkerFed', 'soloFed', 'homeboundFed', 'needFed', 'needUnfed',
    'homeboundUnfed', 'excessTaken', 'grabberExcess', 'sybilExcess',
    'leftover', 'bigActorGot', 'needFedLostVsFixed', 'needFedGainedVsFixed',
    'homeboundFedLostVsFixed', 'excessTakenDeltaVsFixed'
  ];

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function normalizeConfig(raw) {
    const source = raw || {};
    const base = Basket.normalizeConfig(source);
    const c = Object.assign({}, DEFAULT_CONFIG, source);
    const signal = c.watchSignal === undefined || c.watchSignal === null || c.watchSignal === ''
      ? DEFAULT_CONFIG.watchSignal
      : String(c.watchSignal);
    if (SIGNALS.indexOf(signal) === -1) {
      throw new Error('Unknown watch signal: ' + signal);
    }
    return Object.assign(base, {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      committedShare: clamp(num(c.committedShare, DEFAULT_CONFIG.committedShare), 0, 1),
      watchSignal: signal,
      watchCut: clamp(num(c.watchCut, DEFAULT_CONFIG.watchCut), 0, 100),
      watchThreshold: clamp(num(c.watchThreshold, DEFAULT_CONFIG.watchThreshold), 0, 100),
      watchLeftover: clamp(num(c.watchLeftover, DEFAULT_CONFIG.watchLeftover), 0, 1000000)
    });
  }

  function buildVillage(raw, custom) {
    const p = normalizeConfig(raw);
    return Basket.buildVillage(p, custom);
  }

  // This is the only record passed to the watch rule. It contains one row per
  // actor, including absent actors, rather than one row per hand. A sybil's
  // hands are therefore joined before the threshold is applied. In particular,
  // kind, label, trueMouths, selfFed, hbFed, and excess never cross this boundary.
  function publicObservation(log) {
    if (!log || !Array.isArray(log.actors)) {
      throw new Error('A Basket season log is required');
    }
    return {
      season: log.season,
      supply: log.supply,
      distributed: log.distributed,
      leftover: log.leftover,
      actors: log.actors.map(function (a) {
        return {
          id: a.id,
          visited: a.visited,
          claimUsed: a.claimUsed,
          got: a.got
        };
      })
    };
  }

  // Keep the decision interface limited to the three public watch parameters.
  // The caller supplies a normalized config; no village or evaluator state passes here.
  function watchParameters(p) {
    return {
      watchSignal: p.watchSignal,
      watchThreshold: p.watchThreshold,
      watchLeftover: p.watchLeftover
    };
  }

  function decideWithConfig(publicLog, watch) {
    let largeBaskets = 0;
    for (let i = 0; i < publicLog.actors.length; i++) {
      const a = publicLog.actors[i];
      if (a.visited && a.got > watch.watchThreshold) largeBaskets++;
    }
    const basketTrigger = largeBaskets > 0;
    const leftoverTrigger = publicLog.leftover > watch.watchLeftover;
    const triggered = watch.watchSignal === 'basket'
      ? basketTrigger
      : (watch.watchSignal === 'leftover' ? leftoverTrigger : (basketTrigger || leftoverTrigger));
    return {
      largeBaskets: largeBaskets,
      basketTrigger: basketTrigger,
      leftoverTrigger: leftoverTrigger,
      triggered: triggered
    };
  }

  function watchDecision(publicLog, raw) {
    return decideWithConfig(publicLog, watchParameters(normalizeConfig(raw)));
  }

  function sliceVillage(v, season, supply) {
    const actors = v.actors.map(function (actor) {
      const copy = Object.assign({}, actor);
      copy.visits = [actor.visits[season]];
      copy.tokenLost = actor.tokenLost && actor.tokenLost[season]
        ? [actor.tokenLost[season]]
        : null;
      return copy;
    });
    return {
      seasons: 1,
      supply: [supply],
      lean: [v.lean[season]],
      actors: actors,
      hands: v.hands,
      isVillage: true
    };
  }

  function emptyResult(policy, p) {
    const r = {
      policy: policy,
      label: LABELS[policy],
      authority: AUTHORITY[policy],
      authorized: policy !== 'committed_cut' && policy !== 'unilateral_gate',
      config: p,
      seasons: p.seasons,
      supplySeries: [],
      gateSeries: [],
      triggerSeries: [],
      needFedSeries: [],
      homeboundFedSeries: [],
      excessTakenSeries: [],
      seasonLogs: null
    };
    METRICS.forEach(function (field) { r[field] = 0; });
    return r;
  }

  function runBuiltVillage(policy, raw, v, trace) {
    if (POLICIES.indexOf(policy) === -1) {
      throw new Error('Unknown watch policy: ' + policy);
    }
    if (!v || v.isVillage !== true || !Array.isArray(v.supply) ||
        !Array.isArray(v.actors) || !Array.isArray(v.hands)) {
      throw new Error('A built Basket village is required');
    }
    const p = normalizeConfig(raw);
    if (v.supply.length < 1 || v.supply.length > 80) {
      throw new Error('Watch villages must have 1 to 80 seasons');
    }
    const keepTrace = trace === true;
    const r = emptyResult(policy, p);
    r.seasons = v.supply.length;
    if (keepTrace) r.seasonLogs = [];

    let previousDecision = { triggered: false, largeBaskets: 0 };
    let previousGate = 'trust_word';
    let gateMode = 'trust_word';

    for (let s = 0; s < v.supply.length; s++) {
      const scheduled = Number(v.supply[s]);
      if (!Number.isFinite(scheduled) || scheduled < 0) {
        throw new Error('Supply must be finite and nonnegative at season ' + (s + 1));
      }
      const committed = scheduled * p.committedShare;
      const uncommitted = scheduled - committed;
      const respond = s > 0 && previousDecision.triggered;
      const supplyPolicy = policy === 'future_only' || policy === 'committed_cut';
      const requested = supplyPolicy && respond ? p.watchCut : 0;

      let actual = scheduled;
      if (policy === 'future_only') {
        actual = scheduled - Math.min(uncommitted, requested);
      } else if (policy === 'committed_cut') {
        actual = scheduled - Math.min(scheduled, requested);
      }
      actual = Math.max(0, actual);

      const committedDelivered = policy === 'committed_cut'
        ? Math.min(committed, actual)
        : committed;
      const uncommittedDelivered = Math.max(0, actual - committedDelivered);

      if ((policy === 'chartered_gate' || policy === 'unilateral_gate') && respond) {
        gateMode = 'one_hand';
      } else if (policy !== 'chartered_gate' && policy !== 'unilateral_gate') {
        gateMode = 'trust_word';
      }
      if (gateMode !== previousGate) r.gateChanges++;

      const one = sliceVillage(v, s, actual);
      const br = Basket.runVillage(gateMode, p, true, one);
      const rawLog = br.seasonLogs[0];
      const publicLog = publicObservation(rawLog);
      publicLog.season = s + 1;
      const decision = decideWithConfig(publicLog, watchParameters(p));

      r.totalScheduled += scheduled;
      r.committedScheduled += committed;
      r.uncommittedScheduled += uncommitted;
      r.totalSupply += actual;
      r.committedSupplied += committedDelivered;
      r.uncommittedSupplied += uncommittedDelivered;
      r.distributed += rawLog.distributed;
      r.requestedCut += requested;
      r.supplyCut += scheduled - actual;
      r.committedCut += committed - committedDelivered;
      r.uncommittedCut += uncommitted - uncommittedDelivered;
      if (scheduled - actual > EPS) r.supplyCutSeasons++;
      if (decision.triggered) r.triggerSeasons++;
      if (decision.largeBaskets > 0) r.largeBasketSeasons++;
      r.largeBaskets += decision.largeBaskets;
      if (gateMode === 'one_hand') r.oneHandSeasons++;

      r.walkerNeed += br.walkerNeed;
      r.soloNeed += br.soloNeed;
      r.homeboundNeed += br.homeboundNeed;
      r.totalNeed += br.totalNeed;
      r.walkerFed += br.walkerFed;
      r.soloFed += br.soloFed;
      r.homeboundFed += br.homeboundFed;
      r.needFed += br.needFed;
      r.excessTaken += br.excessTaken;
      r.grabberExcess += br.grabberExcess;
      r.sybilExcess += br.sybilExcess;
      r.leftover += br.leftover;
      r.bigActorGot += br.bigActorGot;

      r.supplySeries.push(actual);
      r.gateSeries.push(gateMode);
      r.triggerSeries.push(decision.triggered);
      r.needFedSeries.push(br.needFed);
      r.homeboundFedSeries.push(br.homeboundFed);
      r.excessTakenSeries.push(br.excessTaken);

      if (keepTrace) {
        r.seasonLogs.push({
          season: s + 1,
          scheduledSupply: scheduled,
          committedScheduled: committed,
          uncommittedScheduled: uncommitted,
          requestedCut: requested,
          actualSupply: actual,
          committedSupplied: committedDelivered,
          uncommittedSupplied: uncommittedDelivered,
          committedCut: committed - committedDelivered,
          uncommittedCut: uncommitted - uncommittedDelivered,
          gateMode: gateMode,
          public: publicLog,
          decision: decision,
          evaluator: {
            walkerNeed: br.walkerNeed,
            homeboundNeed: br.homeboundNeed,
            totalNeed: br.totalNeed,
            walkerFed: br.walkerFed,
            homeboundFed: br.homeboundFed,
            needFed: br.needFed,
            excessTaken: br.excessTaken,
            leftover: br.leftover,
            actors: rawLog.actors.map(function (a) {
              return {
                id: a.id,
                kind: a.kind,
                trueMouths: a.trueMouths,
                got: a.got,
                selfFed: a.selfFed,
                hbFed: a.hbFed,
                excess: a.excess
              };
            })
          }
        });
      }

      previousDecision = decision;
      previousGate = gateMode;
    }

    r.needUnfed = Math.max(0, r.totalNeed - r.needFed);
    r.homeboundUnfed = Math.max(0, r.homeboundNeed - r.homeboundFed);
    r.trailingTrigger = previousDecision.triggered ? 1 : 0;
    return r;
  }

  function addComparisons(out) {
    const fixed = out.fixed;
    POLICIES.forEach(function (policy) {
      const r = out[policy];
      if (policy === 'fixed') return;
      for (let s = 0; s < fixed.needFedSeries.length; s++) {
        const needDelta = r.needFedSeries[s] - fixed.needFedSeries[s];
        if (needDelta < 0) r.needFedLostVsFixed += -needDelta;
        if (needDelta > 0) r.needFedGainedVsFixed += needDelta;
        const homeDelta = fixed.homeboundFedSeries[s] - r.homeboundFedSeries[s];
        if (homeDelta > 0) r.homeboundFedLostVsFixed += homeDelta;
      }
      r.excessTakenDeltaVsFixed = r.excessTaken - fixed.excessTaken;
    });
    return out;
  }

  function runAll(raw, trace, customOrVillage) {
    const p = normalizeConfig(raw);
    const v = customOrVillage && customOrVillage.isVillage
      ? customOrVillage
      : Basket.buildVillage(p, customOrVillage);
    const out = { config: p, village: v };
    POLICIES.forEach(function (policy) {
      out[policy] = runBuiltVillage(policy, p, v, trace === true);
    });
    return addComparisons(out);
  }

  function runVillage(policy, raw, trace, customOrVillage) {
    if (POLICIES.indexOf(policy) === -1) {
      throw new Error('Unknown watch policy: ' + policy);
    }
    return runAll(raw, trace, customOrVillage)[policy];
  }

  function accountingIssues(r) {
    const issues = [];
    function near(a, b, label) {
      if (!Number.isFinite(a) || Math.abs(a - b) > 1e-7) {
        issues.push(label + ': ' + a + ' vs ' + b);
      }
    }
    METRICS.forEach(function (field) {
      if (!Number.isFinite(r[field])) issues.push(field + ' is not finite');
    });
    near(r.committedScheduled + r.uncommittedScheduled, r.totalScheduled, 'scheduled split');
    near(r.committedSupplied + r.uncommittedSupplied, r.totalSupply, 'supply split');
    near(r.totalScheduled - r.supplyCut, r.totalSupply, 'supply cut');
    near(r.committedCut + r.uncommittedCut, r.supplyCut, 'cut split');
    near(r.distributed + r.leftover, r.totalSupply, 'distribution');
    near(r.needFed + r.excessTaken, r.distributed, 'use split');
    near(r.walkerFed + r.homeboundFed, r.needFed, 'need fed');
    near(r.walkerNeed + r.homeboundNeed, r.totalNeed, 'need');
    near(r.totalNeed - r.needFed, r.needUnfed, 'need unfed');
    near(r.homeboundNeed - r.homeboundFed, r.homeboundUnfed, 'homebound unfed');
    near(r.excessTaken, r.grabberExcess + r.sybilExcess, 'excess split');
    if (r.totalSupply < -EPS || r.committedCut < -EPS || r.uncommittedCut < -EPS) {
      issues.push('negative supply or cut');
    }
    if (r.policy === 'future_only' && r.committedCut > EPS) {
      issues.push('future-only policy cut committed supply');
    }
    if ((r.policy === 'fixed' || r.policy === 'chartered_gate' ||
         r.policy === 'unilateral_gate') && r.supplyCut > EPS) {
      issues.push('fixed-supply policy cut supply');
    }
    return issues;
  }

  function runBatch(raw, count, start) {
    const p = normalizeConfig(raw);
    const n = count === undefined || count === null || count === ''
      ? DEFAULT_COUNT
      : clamp(Math.floor(num(count, DEFAULT_COUNT)), 0, MAX_BATCH);
    const offset = start === undefined || start === null || start === ''
      ? 0
      : clamp(Math.floor(num(start, 0)), 0, MAX_OFFSET);
    const requestedSeed = Math.floor(num((raw || {}).seed, DEFAULT_CONFIG.seed));
    if (n > 0 && (requestedSeed > MAX_SEED || p.seed + offset + n - 1 > MAX_SEED)) {
      throw new Error('ensemble exceeds MAX_SEED ' + MAX_SEED +
        '; reduce the seed, offset, or batch size');
    }

    const modes = {};
    POLICIES.forEach(function (policy) {
      const a = { policy: policy, label: LABELS[policy], authority: AUTHORITY[policy], count: n };
      METRICS.forEach(function (field) { a[field] = 0; });
      modes[policy] = a;
    });
    const diagnostics = {
      gateAuthorityMismatches: 0,
      futureCommittedCutViolations: 0,
      conservationViolations: 0
    };

    for (let i = 0; i < n; i++) {
      const out = runAll(Object.assign({}, p, { seed: p.seed + offset + i }), false, null);
      POLICIES.forEach(function (policy) {
        const src = out[policy];
        const dst = modes[policy];
        METRICS.forEach(function (field) { dst[field] += src[field]; });
        diagnostics.conservationViolations += accountingIssues(src).length;
      });
      if (out.future_only.committedCut > EPS) diagnostics.futureCommittedCutViolations++;
      let mismatch = false;
      METRICS.forEach(function (field) {
        if (Math.abs(out.chartered_gate[field] - out.unilateral_gate[field]) > EPS) {
          mismatch = true;
        }
      });
      if (mismatch) diagnostics.gateAuthorityMismatches++;
    }

    return { config: p, count: n, start: offset, modes: modes, diagnostics: diagnostics };
  }

  return {
    EPS: EPS,
    MAX_SEED: MAX_SEED,
    MAX_BATCH: MAX_BATCH,
    MAX_OFFSET: MAX_OFFSET,
    DEFAULT_COUNT: DEFAULT_COUNT,
    POLICIES: POLICIES,
    LABELS: LABELS,
    AUTHORITY: AUTHORITY,
    SIGNALS: SIGNALS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    METRICS: METRICS,
    normalizeConfig: normalizeConfig,
    buildVillage: buildVillage,
    publicObservation: publicObservation,
    watchParameters: watchParameters,
    watchDecision: watchDecision,
    decideWithConfig: decideWithConfig,
    sliceVillage: sliceVillage,
    runBuiltVillage: runBuiltVillage,
    runAll: runAll,
    runVillage: runVillage,
    accountingIssues: accountingIssues,
    runBatch: runBatch,
    Basket: Basket
  };
}));
