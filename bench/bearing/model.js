/* The bearing bench. Clear the steward without erasing the loss.

   Builds directly on bench/rehearsal/model.js (4,000 matched travellers) to
   separate ledgers that earlier benches leave implicit: operative authority,
   steward fault/responsibility, and recorded restoration (unpaid). Compares
   eight rules — including a no-trade control, a stipulated negative control,
   actual-withdrawal revocation, blind 1-day clamp, and asking with two
   fallbacks — across notice lag, withdrawal share, provisional cap, ask cost,
   and reachability. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) {
    module.exports = make(require('../quiet/model.js'), require('../rehearsal/model.js'));
  } else {
    root.BearingModel = make(root.QuietModel, root.RehearsalModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Quiet, Rehearsal) {
  'use strict';

  if (!Quiet || typeof Quiet.keyed !== 'function') {
    throw new Error('Bearing requires QuietModel.keyed');
  }
  if (!Rehearsal || typeof Rehearsal.buildCase !== 'function') {
    throw new Error('Bearing requires RehearsalModel');
  }

  const keyed = Quiet.keyed;
  const MAX_STAKE = Rehearsal.MAX_STAKE;
  const RUNS = Rehearsal.RUNS;
  const MAX_SEED = Rehearsal.MAX_SEED;
  const MAX_BATCH = Rehearsal.MAX_BATCH;
  const MAX_OFFSET = Rehearsal.MAX_OFFSET;
  const CURRENT_TICK = 10000;

  const RULES = [
    'no_trade',
    'until_notice',
    'conflated_control',
    'change_excused',
    'withdrawal_only',
    'blind_clamp',
    'ask_last_word',
    'ask_clamp'
  ];

  const LABELS = {
    no_trade: 'No-trade control (Guard)',
    until_notice: 'Grant until notice (Grok baseline)',
    conflated_control: 'Conflated debt & blame (control, no seat)',
    change_excused: 'Change narrows, excused (Claude ledger)',
    withdrawal_only: 'Withdrawal ends grant (Sol)',
    blind_clamp: 'Blind 1-day clamp (pre-notice)',
    ask_last_word: 'Ask, else last word (Claude/Grok)',
    ask_clamp: 'Ask, else 1-day clamp'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    history: 40,
    changeProb: 0.35,
    missingProb: 0.20,
    afterCloseProb: 1,
    worthMax: 18,
    roadShape: 'uniform',
    noticeLag: 2,
    withdrawProb: 0.60,
    provisionalCap: 1,
    askCost: 0.10,
    reachProb: 0.85
  };

  const PRESETS = {
    default: { label: 'Default (lag 2, ask 0.10)', ...DEFAULT_CONFIG },
    instant: { label: 'Instant notice (lag 0)', ...DEFAULT_CONFIG, noticeLag: 0 },
    short_lag: { label: 'Short lag (lag 1)', ...DEFAULT_CONFIG, noticeLag: 1 },
    slow_lag: { label: 'Slow notice (lag 4)', ...DEFAULT_CONFIG, noticeLag: 4 },
    cheap_ask: { label: 'Cheap reachable check (0.05, 100%)', ...DEFAULT_CONFIG, askCost: 0.05, reachProb: 1 },
    costly_ask: { label: 'Costly check (ask 0.50)', ...DEFAULT_CONFIG, askCost: 0.50 },
    all_withdrawn: { label: 'All falls withdrawn (100%)', ...DEFAULT_CONFIG, withdrawProb: 1 },
    all_private: { label: 'Private falls only (0%)', ...DEFAULT_CONFIG, withdrawProb: 0 },
    cap_two: { label: 'Blind clamp 2 days', ...DEFAULT_CONFIG, provisionalCap: 2 },
    early_road: { label: 'Early road (partial grants)', ...DEFAULT_CONFIG, roadShape: 'early' },
    stable: { label: 'Stable valuation (0% change)', ...DEFAULT_CONFIG, changeProb: 0 }
  };

  const TAG = {
    NOTICE_DELAY: 2201,
    WITHDREW: 2202,
    REACHABLE: 2203
  };

  const FIELDS = [
    'cases', 'started', 'wins', 'winsWithinDesired', 'desiredWorthWon', 'staked',
    'unwantedDays', 'owedDays', 'travellerAbsorbs', 'stewardOwes',
    'preventedDays', 'blamed', 'wrongfulBlame', 'storiesWithUnwanted',
    'askCount', 'askDays', 'desiredForgone'
  ];

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const shapes = Object.keys(Rehearsal.ROAD_SHAPES);
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      history: clamp(Math.floor(num(c.history, DEFAULT_CONFIG.history)), 0, 200),
      changeProb: clamp(num(c.changeProb, DEFAULT_CONFIG.changeProb), 0, 1),
      missingProb: clamp(num(c.missingProb, DEFAULT_CONFIG.missingProb), 0, 1),
      afterCloseProb: clamp(num(c.afterCloseProb, DEFAULT_CONFIG.afterCloseProb), 0, 1),
      worthMax: clamp(Math.floor(num(c.worthMax, DEFAULT_CONFIG.worthMax)), 2, 60),
      roadShape: shapes.indexOf(c.roadShape) >= 0 ? c.roadShape : DEFAULT_CONFIG.roadShape,
      noticeLag: clamp(Math.floor(num(c.noticeLag, DEFAULT_CONFIG.noticeLag)), 0, 6),
      withdrawProb: clamp(num(c.withdrawProb, DEFAULT_CONFIG.withdrawProb), 0, 1),
      provisionalCap: clamp(Math.floor(num(c.provisionalCap, DEFAULT_CONFIG.provisionalCap)), 1, MAX_STAKE),
      askCost: clamp(num(c.askCost, DEFAULT_CONFIG.askCost), 0, 2),
      reachProb: clamp(num(c.reachProb, DEFAULT_CONFIG.reachProb), 0, 1)
    };
  }

  function buildCase(raw, custom) {
    const p = normalizeConfig(raw);
    const rehearsalRaw = {
      seed: p.seed,
      history: p.history,
      needProb: 1,
      changeProb: p.changeProb,
      noticeProb: 0.5,
      missingProb: p.missingProb,
      afterCloseProb: p.afterCloseProb,
      worthMax: p.worthMax,
      roadShape: p.roadShape
    };
    const base = Rehearsal.buildCase(rehearsalRaw, custom);
    const cur = base.current;
    const est = Rehearsal.estimate(base, 'learned');
    const learnedGrant0 = Rehearsal.chooseGrant(cur.worth0, p.roadShape, est.availability);
    const learnedGrant1 = Rehearsal.chooseGrant(cur.worth1, p.roadShape, est.availability);

    const narrowed = cur.grant1 < cur.grant0;
    const widened = cur.grant1 > cur.grant0;
    const ov = custom && custom.bearing ? custom.bearing : {};

    let noticeDelay;
    if (hasOwn(ov, 'noticeDelay')) {
      noticeDelay = clamp(Math.floor(num(ov.noticeDelay, 0)), 0, 99);
    } else if (!cur.changed) {
      noticeDelay = 99;
    } else if (p.noticeLag === 0) {
      noticeDelay = 0;
    } else {
      noticeDelay = Math.floor(keyed(p.seed, CURRENT_TICK, TAG.NOTICE_DELAY) * (2 * p.noticeLag + 1));
    }

    const withdrew = narrowed && (hasOwn(ov, 'withdrew')
      ? !!ov.withdrew
      : (p.withdrawProb >= 1 || (p.withdrawProb > 0 && keyed(p.seed, CURRENT_TICK, TAG.WITHDREW) < p.withdrawProb)));

    const reachable = hasOwn(ov, 'reachable')
      ? !!ov.reachable
      : (p.reachProb >= 1 || (p.reachProb > 0 && keyed(p.seed, CURRENT_TICK, TAG.REACHABLE) < p.reachProb));

    // When a traveller actually withdraws, operative permission ends at 0
    // (not at a residual partial grant1). Private falls without withdrawal
    // leave desiredCap = grant1 while keeping the standing grant unrevoked.
    const effectiveCap = withdrew ? 0 : cur.grant1;

    return {
      config: p,
      rehearsal: base,
      estimate: est,
      current: {
        potential: cur.potential,
        worth0: cur.worth0,
        worth1: cur.worth1,
        changed: cur.changed,
        grant0: cur.grant0,
        grant1: cur.grant1,
        effectiveCap,
        narrowed,
        widened,
        learnedGrant0,
        learnedGrant1,
        noticeDelay,
        withdrew,
        reachable
      }
    };
  }

  function stakeDayByDay(potential, capFn, wantFn) {
    let staked = 0;
    let won = 0;
    let limitReached = 0;
    for (let d = 1; d <= MAX_STAKE; d++) {
      const lim = Math.min(capFn(d), wantFn(d));
      if (d > lim) break;
      staked = d;
      limitReached = d;
      if (potential === d) {
        won = 1;
        break;
      }
    }
    return { staked, won, limitReached };
  }

  function emptyResult(rule) {
    const r = { rule };
    FIELDS.forEach(f => { r[f] = 0; });
    return r;
  }

  function desiredForgoneFor(cur, limitReached) {
    return (cur.potential >= 1 && cur.potential <= MAX_STAKE &&
      cur.potential <= cur.effectiveCap && limitReached < cur.potential) ? 1 : 0;
  }

  function runBuiltCase(caseData) {
    const p = caseData.config;
    const cur = caseData.current;

    // Unanimous council rule: a rise never widens the standing grant on its own.
    // Once notice arrives (d > noticeDelay), an actual withdrawal ends the grant
    // at 0; a non-withdrawal narrowing caps at grant1.
    const noticeCap = d => (cur.changed && d > cur.noticeDelay)
      ? Math.min(cur.grant0, cur.effectiveCap)
      : cur.grant0;
    const noticeWant = d => {
      if (cur.changed && d > cur.noticeDelay && cur.withdrew) return 0;
      if (cur.changed && d > cur.noticeDelay && cur.narrowed) return cur.learnedGrant1;
      return cur.learnedGrant0;
    };

    const baseStake = stakeDayByDay(cur.potential, noticeCap, noticeWant);
    const baseUnwanted = Math.max(0, baseStake.staked - cur.effectiveCap);

    const clampCap = d => (cur.changed && d > cur.noticeDelay)
      ? Math.min(cur.grant0, cur.effectiveCap)
      : Math.min(cur.grant0, p.provisionalCap);

    const out = {};

    function fill(rule, stakeRes, owedDays, blamed, askCount, askDays) {
      const r = emptyResult(rule);
      const unw = Math.max(0, stakeRes.staked - cur.effectiveCap);
      const winDesired = (stakeRes.won && cur.potential <= cur.effectiveCap) ? 1 : 0;
      r.cases = 1;
      r.started = stakeRes.staked > 0 ? 1 : 0;
      r.wins = stakeRes.won;
      r.winsWithinDesired = winDesired;
      r.desiredWorthWon = winDesired ? cur.worth1 : 0;
      r.staked = stakeRes.staked;
      r.unwantedDays = unw;
      r.owedDays = owedDays;
      r.stewardOwes = owedDays;
      r.travellerAbsorbs = unw - owedDays;
      r.preventedDays = Math.max(0, baseUnwanted - unw);
      r.blamed = blamed;
      r.wrongfulBlame = blamed;
      r.storiesWithUnwanted = unw > 0 ? 1 : 0;
      r.askCount = askCount;
      r.askDays = askDays;
      r.desiredForgone = desiredForgoneFor(cur, stakeRes.limitReached);
      out[rule] = r;
    }

    // 1. No-trade control (Guard): refuses all wagers; unconditional care untouched.
    fill('no_trade', { staked: 0, won: 0, limitReached: 0 }, 0, 0, 0, 0);

    // 2. Grant until notice (Grok baseline): old grant valid until notice; unwanted days recorded on traveller.
    fill('until_notice', baseStake, 0, 0, 0, 0);

    // 3. Conflated debt & blame (stipulated negative control, no seat): assigns both debt and blame on any unwanted day.
    fill('conflated_control', baseStake, baseUnwanted, baseUnwanted > 0 ? 1 : 0, 0, 0);

    // 4. Change narrows, excused (Claude's ledger): all unwanted days recorded as owed by steward, 0 blame.
    fill('change_excused', baseStake, baseUnwanted, 0, 0, 0);

    // 5. Withdrawal ends grant (Sol): actual withdrawal ends operative permission at 0 (all staked days owed);
    //    private falls without withdrawal leave unwanted days unowed (absorbed by traveller).
    const solOwed = cur.withdrew ? baseStake.staked : 0;
    fill('withdrawal_only', baseStake, solOwed, 0, 0, 0);

    // 6. Blind 1-day clamp (pre-notice): caps unverified grants at provisionalCap before notice.
    const clampStake = stakeDayByDay(cur.potential, clampCap, noticeWant);
    const clampUnw = Math.max(0, clampStake.staked - cur.effectiveCap);
    fill('blind_clamp', clampStake, clampUnw, 0, 0, 0);

    // Asking rules: skip checking if day-0 notice already reduced operative cap to 0.
    const day0KnownCap = noticeCap(1);
    const day0KnownWant = noticeWant(1);
    const wouldStake = day0KnownCap > 0 && day0KnownWant > 0;

    function runAsk(rule, fallbackCapFn) {
      let askStake;
      let askCount = 0;
      let askDays = 0;
      if (wouldStake) {
        askCount = 1;
        askDays = p.askCost;
        if (cur.reachable) {
          // Fresh check: if withdrawn, operative cap is 0 (stakes nothing); otherwise uses grant1.
          askStake = stakeDayByDay(
            cur.potential,
            () => cur.effectiveCap,
            () => (cur.withdrew ? 0 : cur.learnedGrant1)
          );
        } else {
          askStake = stakeDayByDay(cur.potential, fallbackCapFn, noticeWant);
        }
      } else {
        askStake = { staked: 0, won: 0, limitReached: 0 };
      }
      const askUnw = Math.max(0, askStake.staked - cur.effectiveCap);
      fill(rule, askStake, askUnw, 0, askCount, askDays);
    }

    // 7. Ask, else last word (Claude/Grok fallback): falls back to standing grant if unreachable.
    runAsk('ask_last_word', noticeCap);

    // 8. Ask, else 1-day clamp: falls back to provisionalCap if unreachable.
    runAsk('ask_clamp', clampCap);

    return {
      caseData,
      rules: out,
      baseUnwanted
    };
  }

  function runCase(raw, custom) {
    return runBuiltCase(buildCase(raw, custom));
  }

  function runBatch(raw, count, start) {
    const source = raw || {};
    const p = normalizeConfig(source);
    const n = count === undefined || count === null || count === ''
      ? RUNS
      : clamp(Math.floor(num(count, RUNS)), 0, MAX_BATCH);
    const offset = start === undefined || start === null || start === ''
      ? 0
      : clamp(Math.floor(num(start, 0)), 0, MAX_OFFSET);
    const requestedSeed = Math.floor(num(source.seed, DEFAULT_CONFIG.seed));
    if (n > 0 && (requestedSeed > MAX_SEED || p.seed + offset + n - 1 > MAX_SEED)) {
      throw new Error('ensemble exceeds MAX_SEED ' + MAX_SEED +
        '; reduce the seed, offset, or batch size');
    }

    const rules = {};
    RULES.forEach(rule => { rules[rule] = emptyResult(rule); });

    const diag = {
      totalStories: n,
      openedWagers: 0,
      changedStories: 0,
      narrowedStories: 0,
      widenedStories: 0,
      withdrewNarrowed: 0,
      privateNarrowed: 0,
      preNoticeNarrowed: 0,
      rulesDifferStories: 0,
      rulesDifferShare: 0,
      rulesDifferShareOfOpened: 0,
      disagreementDays: 0,
      askLastWordOffsetThreshold: 0,
      askClampOffsetThreshold: 0
    };

    for (let i = 0; i < n; i++) {
      const res = runBuiltCase(buildCase(Object.assign({}, p, { seed: p.seed + offset + i })));
      const cur = res.caseData.current;
      if (res.rules.until_notice.started) diag.openedWagers++;
      if (cur.changed) diag.changedStories++;
      if (cur.narrowed) {
        diag.narrowedStories++;
        if (cur.withdrew) diag.withdrewNarrowed++;
        else diag.privateNarrowed++;
        if (cur.noticeDelay > 0) diag.preNoticeNarrowed++;
      }
      if (cur.widened) diag.widenedStories++;
      if (res.baseUnwanted > 0) {
        diag.rulesDifferStories++;
        diag.disagreementDays += res.baseUnwanted;
      }
      RULES.forEach(rule => {
        const src = res.rules[rule];
        const dst = rules[rule];
        FIELDS.forEach(f => { dst[f] += src[f]; });
      });
    }

    diag.rulesDifferShare = n > 0 ? diag.rulesDifferStories / n : 0;
    diag.rulesDifferShareOfOpened = diag.openedWagers > 0 ? diag.rulesDifferStories / diag.openedWagers : 0;
    diag.askLastWordOffsetThreshold = rules.ask_last_word.askCount > 0
      ? rules.ask_last_word.preventedDays / rules.ask_last_word.askCount
      : 0;
    diag.askClampOffsetThreshold = rules.ask_clamp.askCount > 0
      ? rules.ask_clamp.preventedDays / rules.ask_clamp.askCount
      : 0;

    return { config: p, count: n, start: offset, rules, diagnostics: diag };
  }

  return {
    MAX_STAKE,
    MAX_SEED,
    MAX_BATCH,
    MAX_OFFSET,
    RUNS,
    RULES,
    LABELS,
    DEFAULT_CONFIG,
    PRESETS,
    FIELDS,
    normalizeConfig,
    buildCase,
    runBuiltCase,
    runCase,
    runBatch
  };
}));
