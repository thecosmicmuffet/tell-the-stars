/* The hesitation bench. Trust the deed in your hand; doubt is paid in bread.
 *
 * Reuses the repository's shared keyed hash from bench/deed/model.js (DeedModel.keyed).
 * Models a 1,000-deed default ensemble in which a receiver holds a delivered deed
 * or portion that feeds a household over a horizon of days. Some fraction of senders
 * truly recall while the deed is in transit; most do not. Notice travels with a
 * stipulated delay and may be lost. Six matched policies compare acting at once,
 * waiting a fixed k days, waiting for confirmation, Rabban Gamliel's rule, Mistral's
 * mutual waiver (with unblamed loss recorded unassigned), and Claude's portion-first
 * rule. Offers Z_DOUBT_AS_CARE. No wagers, loans, coercion, witnesses, or
 * restoration payments are modeled.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../deed/model.js'));
  } else {
    root.HesitationModel = factory(root.DeedModel);
  }
}(typeof self !== 'undefined' ? self : this, function (Deed) {
  'use strict';

  if (!Deed || typeof Deed.keyed !== 'function') {
    throw new Error('HesitationModel requires DeedModel.keyed');
  }

  const MAX_SEED = 2147483647;
  const MAX_BATCH = 20000;
  const DEFAULT_COUNT = 1000;

  const POLICIES = [
    'act_now',
    'wait_fixed',
    'wait_confirm',
    'rabban_gamliel',
    'mutual_waiver',
    'portion_first'
  ];

  const LABELS = {
    act_now: 'Act at once',
    wait_fixed: 'Wait fixed k days',
    wait_confirm: 'Wait for confirmation',
    rabban_gamliel: 'Stop what remains when word comes',
    mutual_waiver: 'Act at once + mutual waiver',
    portion_first: 'Portion now, rest after window'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    horizonDays: 7,
    waitDays: 3,
    immediateDays: 2,
    recallProb: 0.15,
    mistakeShare: 0.25,
    maxNoticeLag: 6,
    noticeLoss: 0.15,
    maxConfirmLag: 5,
    confirmLoss: 0.20,
    consentProb: 0.55,
    delayPrice: 1.0
  };

  const PRESETS = {
    default: {
      label: 'Mixed (default)'
    },
    no_recalls: {
      label: 'No recalls (pure doubt)',
      recallProb: 0.0
    },
    high_recall: {
      label: 'Heavy recalls (40%)',
      recallProb: 0.40
    },
    slow_notice: {
      label: 'Slow, lossy notice',
      maxNoticeLag: 10,
      noticeLoss: 0.35
    },
    reliable_confirm: {
      label: 'Reliable confirmation (0% loss)',
      confirmLoss: 0.0,
      maxConfirmLag: 3
    },
    short_wait: {
      label: 'Short wait (k = 1 day)',
      waitDays: 1,
      immediateDays: 1
    },
    long_wait: {
      label: 'Long wait (k = 5 days)',
      waitDays: 5,
      immediateDays: 2
    },
    high_delay_price: {
      label: 'Higher delay price ($2.50/p-day)',
      delayPrice: 2.5
    },
    willing_waiver: {
      label: 'Willing mutual waiver (90% consent)',
      consentProb: 0.90
    }
  };

  const METRICS = [
    'totalDeeds',
    'recalledDeeds',
    'unrecalledDeeds',
    'mistakeDeeds',
    'totalPotentialBread',
    'personDaysHunger',
    'stoppedBreadHunger',
    'actedRecalledTotal',
    'actedRecalledBeforeNotice',
    'actedRecalledAfterNotice',
    'recalledStopped',
    'recalledStoppedFull',
    'recalledStoppedPartial',
    'recalledNoNoticeNonAction',
    'unrecalledActed',
    'unrecalledNeverActed',
    'lossUnassigned',
    'mistakeLossUnassigned',
    'breadSpent',
    'breadNotSpent',
    'delayCost'
  ];

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function num(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(value, lo, hi) {
    return Math.min(hi, Math.max(lo, value));
  }

  function rollProb(prob, seed, tag) {
    if (prob <= 0) return false;
    if (prob >= 1) return true;
    return Deed.keyed(seed, 0, tag) < prob;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const horizonDays = clamp(Math.floor(num(c.horizonDays, DEFAULT_CONFIG.horizonDays)), 1, 30);
    const waitDays = clamp(Math.floor(num(c.waitDays, DEFAULT_CONFIG.waitDays)), 0, horizonDays);
    const immediateDays = clamp(Math.floor(num(c.immediateDays, DEFAULT_CONFIG.immediateDays)), 0, horizonDays);
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      horizonDays: horizonDays,
      waitDays: waitDays,
      immediateDays: immediateDays,
      recallProb: clamp(num(c.recallProb, DEFAULT_CONFIG.recallProb), 0, 1),
      mistakeShare: clamp(num(c.mistakeShare, DEFAULT_CONFIG.mistakeShare), 0, 1),
      maxNoticeLag: clamp(Math.floor(num(c.maxNoticeLag, DEFAULT_CONFIG.maxNoticeLag)), 0, 30),
      noticeLoss: clamp(num(c.noticeLoss, DEFAULT_CONFIG.noticeLoss), 0, 1),
      maxConfirmLag: clamp(Math.floor(num(c.maxConfirmLag, DEFAULT_CONFIG.maxConfirmLag)), 0, 30),
      confirmLoss: clamp(num(c.confirmLoss, DEFAULT_CONFIG.confirmLoss), 0, 1),
      consentProb: clamp(num(c.consentProb, DEFAULT_CONFIG.consentProb), 0, 1),
      delayPrice: clamp(num(c.delayPrice, DEFAULT_CONFIG.delayPrice), 0, 1000)
    };
  }

  function arrival(val, fallback) {
    if (val === Infinity || val === null || val === undefined || val === '') return fallback;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
  }

  // Distinct keyed tags 41..47 keep draws independent of Deed (11..28) and Waiver (31..33).
  function buildDeed(raw, custom) {
    if (custom && custom.isHesitationDeed === true) return custom;
    const p = normalizeConfig(raw);
    const c = custom || {};

    const householdSize = hasOwn(c, 'householdSize')
      ? clamp(Math.floor(num(c.householdSize, 1)), 1, 20)
      : 1 + Math.floor(Deed.keyed(p.seed, 0, 41) * 3); // 1, 2, or 3 people

    const recalled = hasOwn(c, 'recalled')
      ? Boolean(c.recalled)
      : rollProb(p.recallProb, p.seed, 42);

    const isMistake = hasOwn(c, 'isMistake')
      ? Boolean(c.isMistake) && recalled
      : (recalled && rollProb(p.mistakeShare, p.seed, 43));

    const noticeLost = hasOwn(c, 'noticeLost')
      ? Boolean(c.noticeLost)
      : rollProb(p.noticeLoss, p.seed, 44);

    let noticeArr;
    if (hasOwn(c, 'noticeArr')) {
      noticeArr = recalled ? arrival(c.noticeArr, Infinity) : Infinity;
    } else if (!recalled || noticeLost) {
      noticeArr = Infinity;
    } else {
      noticeArr = Math.floor(Deed.keyed(p.seed, 0, 45) * (p.maxNoticeLag + 1));
    }

    const confirmLost = hasOwn(c, 'confirmLost')
      ? Boolean(c.confirmLost)
      : rollProb(p.confirmLoss, p.seed, 46);

    let confirmArr;
    if (hasOwn(c, 'confirmArr')) {
      confirmArr = recalled ? Infinity : arrival(c.confirmArr, Infinity);
    } else if (recalled || confirmLost) {
      confirmArr = Infinity;
    } else {
      confirmArr = p.maxConfirmLag <= 0
        ? 0
        : 1 + Math.floor(Deed.keyed(p.seed, 0, 47) * p.maxConfirmLag);
    }

    const receiverConsents = hasOwn(c, 'receiverConsents')
      ? Boolean(c.receiverConsents)
      : rollProb(p.consentProb, p.seed, 48);

    return {
      seed: p.seed,
      horizonDays: p.horizonDays,
      householdSize: householdSize,
      recalled: recalled,
      isMistake: isMistake,
      noticeLost: noticeLost,
      noticeArr: noticeArr,
      confirmLost: confirmLost,
      confirmArr: confirmArr,
      receiverConsents: receiverConsents,
      isHesitationDeed: true
    };
  }

  // Only public information visible to the holder crosses into decideAtHolder.
  // Hidden fields (recalled, isMistake, noticeLost, confirmLost) stay in the evaluator.
  function publicView(deed) {
    return {
      horizonDays: deed.horizonDays,
      householdSize: deed.householdSize,
      noticeArr: deed.noticeArr,
      confirmArr: deed.confirmArr,
      receiverConsents: deed.receiverConsents
    };
  }

  function decideAtHolder(policy, pub, raw) {
    if (POLICIES.indexOf(policy) === -1) {
      throw new Error('Unknown hesitation policy: ' + policy);
    }
    const p = normalizeConfig(raw);
    const H = pub.horizonDays;
    const noticeArr = pub.noticeArr;
    const confirmArr = pub.confirmArr;

    let acted = false;
    let firstActDay = null;
    let daysFed = 0;
    let daysWaited = 0;
    let noticeSeenBeforeFirstAct = false;
    let stoppedByNotice = false;

    if (policy === 'act_now') {
      // Acts on the entire deed at day 0 without checking notice.
      acted = true;
      firstActDay = 0;
      daysFed = H;
      daysWaited = 0;
      noticeSeenBeforeFirstAct = noticeArr <= 0;
    } else if (policy === 'wait_fixed') {
      const k = Math.min(p.waitDays, H);
      if (k >= H || noticeArr <= k) {
        acted = false;
        daysFed = 0;
        daysWaited = k;
        stoppedByNotice = noticeArr <= k && noticeArr < H;
      } else {
        acted = true;
        firstActDay = k;
        daysFed = H - k;
        daysWaited = k;
        noticeSeenBeforeFirstAct = false;
      }
    } else if (policy === 'wait_confirm') {
      if (confirmArr < H && noticeArr > confirmArr) {
        acted = true;
        firstActDay = confirmArr;
        daysFed = H - confirmArr;
        daysWaited = confirmArr;
        noticeSeenBeforeFirstAct = false;
      } else {
        acted = false;
        daysFed = 0;
        daysWaited = H;
        stoppedByNotice = noticeArr < H;
      }
    } else if (policy === 'rabban_gamliel') {
      // Recall counts only once it reaches the holder; stops only what remains.
      if (noticeArr <= 0) {
        acted = false;
        daysFed = 0;
        daysWaited = 0;
        stoppedByNotice = true;
      } else {
        acted = true;
        firstActDay = 0;
        daysFed = Math.min(H, noticeArr);
        daysWaited = 0;
        noticeSeenBeforeFirstAct = false;
        stoppedByNotice = noticeArr < H;
      }
    } else if (policy === 'mutual_waiver') {
      // Acts at once; an arriving recall is a proposal that stops what remains
      // only if the receiver consents.
      if (noticeArr <= 0 && pub.receiverConsents) {
        acted = false;
        daysFed = 0;
        daysWaited = 0;
        stoppedByNotice = true;
      } else {
        acted = true;
        firstActDay = 0;
        if (noticeArr < H && pub.receiverConsents) {
          daysFed = noticeArr;
          stoppedByNotice = true;
        } else {
          daysFed = H;
        }
        daysWaited = 0;
        noticeSeenBeforeFirstAct = noticeArr <= 0;
      }
    } else if (policy === 'portion_first') {
      // Releases an immediate portion at day 0 (unless notice already arrived),
      // then waits until the recall window k to release what remains.
      const k = Math.min(p.waitDays, H);
      const imm = Math.min(p.immediateDays, k);
      if (noticeArr <= 0) {
        acted = false;
        daysFed = 0;
        daysWaited = 0;
        stoppedByNotice = true;
      } else {
        const immFed = imm;
        let restFed = 0;
        if (k < H && noticeArr > k) {
          restFed = H - k;
        } else if (noticeArr <= k) {
          stoppedByNotice = true;
        }
        daysFed = immFed + restFed;
        acted = daysFed > 0;
        firstActDay = immFed > 0 ? 0 : (restFed > 0 ? k : null);
        daysWaited = restFed > 0 ? Math.max(0, k - imm) : (stoppedByNotice ? 0 : Math.max(0, H - imm));
        noticeSeenBeforeFirstAct = false;
      }
    }

    return {
      policy: policy,
      acted: acted,
      firstActDay: firstActDay,
      daysFed: daysFed,
      daysWaited: daysWaited,
      noticeSeenBeforeFirstAct: noticeSeenBeforeFirstAct,
      stoppedByNotice: stoppedByNotice
    };
  }

  function emptyResult(policy, p) {
    const r = {
      policy: policy,
      label: LABELS[policy],
      config: p,
      acted: false,
      firstActDay: null,
      daysFed: 0,
      daysWaited: 0,
      stoppedByNotice: false,
      publicView: null
    };
    METRICS.forEach(function (field) { r[field] = 0; });
    return r;
  }

  function roundMoney(v) {
    return Math.round(v * 100) / 100;
  }

  function evaluate(policy, deed, pub, dec, p) {
    const r = emptyResult(policy, p);
    const H = deed.horizonDays;
    const hh = deed.householdSize;
    const potential = H * hh;
    const breadSpent = dec.daysFed * hh;
    const breadNotSpent = potential - breadSpent;

    // Hunger from delay:
    // - On an unrecalled deed, every day not fed (daysWaited if acted, or full H if never acted) is delay hunger.
    // - On a recalled deed where the holder still acted, days waited before acting count as delay hunger.
    // - On a recalled deed that was stopped (never acted), stopping is not delay hunger.
    let hungerDays = 0;
    if (!deed.recalled) {
      hungerDays = dec.acted ? dec.daysWaited : H;
    } else if (dec.acted) {
      hungerDays = dec.daysWaited;
    }
    const personDaysHunger = hungerDays * hh;
    const stoppedBreadHunger = breadNotSpent - personDaysHunger;

    const actedRecalled = deed.recalled && dec.acted ? 1 : 0;
    const actedRecalledAfter = actedRecalled && dec.noticeSeenBeforeFirstAct ? 1 : 0;
    const actedRecalledBefore = actedRecalled && !dec.noticeSeenBeforeFirstAct ? 1 : 0;

    // Bread consumed on a recalled deed before notice stopped it is recorded unassigned
    // (not charged to the receiver; no restoration payments are modeled).
    const lossUnassigned = deed.recalled ? breadSpent : 0;
    const mistakeLossUnassigned = deed.recalled && deed.isMistake ? breadSpent : 0;

    r.acted = dec.acted;
    r.firstActDay = dec.firstActDay;
    r.daysFed = dec.daysFed;
    r.daysWaited = dec.daysWaited;
    r.stoppedByNotice = dec.stoppedByNotice;
    r.publicView = pub;

    r.totalDeeds = 1;
    r.recalledDeeds = deed.recalled ? 1 : 0;
    r.unrecalledDeeds = deed.recalled ? 0 : 1;
    r.mistakeDeeds = deed.isMistake ? 1 : 0;
    r.totalPotentialBread = potential;
    r.personDaysHunger = personDaysHunger;
    r.stoppedBreadHunger = stoppedBreadHunger;
    r.actedRecalledTotal = actedRecalled;
    r.actedRecalledBeforeNotice = actedRecalledBefore;
    r.actedRecalledAfterNotice = actedRecalledAfter;
    r.recalledStoppedFull = deed.recalled && dec.stoppedByNotice && !dec.acted ? 1 : 0;
    r.recalledStoppedPartial = deed.recalled && dec.stoppedByNotice && dec.acted ? 1 : 0;
    r.recalledNoNoticeNonAction = deed.recalled && !dec.stoppedByNotice && !dec.acted ? 1 : 0;
    r.recalledStopped = r.recalledStoppedFull + r.recalledStoppedPartial;
    r.unrecalledActed = !deed.recalled && dec.acted ? 1 : 0;
    r.unrecalledNeverActed = !deed.recalled && !dec.acted ? 1 : 0;
    r.lossUnassigned = lossUnassigned;
    r.mistakeLossUnassigned = mistakeLossUnassigned;
    r.breadSpent = breadSpent;
    r.breadNotSpent = breadNotSpent;
    r.delayCost = roundMoney(personDaysHunger * p.delayPrice);
    return r;
  }

  function runDeed(policy, raw, customOrDeed) {
    if (POLICIES.indexOf(policy) === -1) {
      throw new Error('Unknown hesitation policy: ' + policy);
    }
    const p = normalizeConfig(raw);
    const deed = buildDeed(p, customOrDeed || null);
    const pub = publicView(deed);
    const dec = decideAtHolder(policy, pub, p);
    return evaluate(policy, deed, pub, dec, p);
  }

  function runAll(raw, customOrDeed) {
    const p = normalizeConfig(raw);
    const deed = buildDeed(p, customOrDeed || null);
    const out = { config: p, deed: deed };
    POLICIES.forEach(function (policy) {
      const pub = publicView(deed);
      const dec = decideAtHolder(policy, pub, p);
      out[policy] = evaluate(policy, deed, pub, dec, p);
    });
    return out;
  }

  function emptyAgg(policy, count) {
    const agg = { policy: policy, label: LABELS[policy], count: count };
    METRICS.forEach(function (field) { agg[field] = 0; });
    return agg;
  }

  function addResult(agg, r) {
    METRICS.forEach(function (field) { agg[field] += r[field]; });
  }

  function runList(list, raw) {
    const p = normalizeConfig(raw);
    const items = Array.isArray(list) ? list : [];
    const modes = {};
    POLICIES.forEach(function (policy) { modes[policy] = emptyAgg(policy, items.length); });
    items.forEach(function (item) {
      const out = runAll(p, item);
      POLICIES.forEach(function (policy) { addResult(modes[policy], out[policy]); });
    });
    POLICIES.forEach(function (policy) {
      modes[policy].delayCost = roundMoney(modes[policy].personDaysHunger * p.delayPrice);
    });
    return { config: p, count: items.length, modes: modes };
  }

  function runBatch(raw, count, start) {
    const rawObj = raw || {};
    const p = normalizeConfig(rawObj);
    const rawCount = (count === undefined || count === null || count === '')
      ? DEFAULT_COUNT
      : Number(count);
    const rawOffset = (start === undefined || start === null || start === '')
      ? 0
      : Number(start);
    const rawSeed = (rawObj.seed === undefined || rawObj.seed === null || rawObj.seed === '')
      ? DEFAULT_CONFIG.seed
      : Number(rawObj.seed);

    if (!Number.isSafeInteger(rawCount) || rawCount < 0 || rawCount > MAX_BATCH) {
      throw new Error('count must be an integer between 0 and ' + MAX_BATCH);
    }
    if (!Number.isSafeInteger(rawOffset) || rawOffset < 0) {
      throw new Error('offset must be a non-negative integer');
    }
    if (rawCount > 0 && (!Number.isSafeInteger(rawSeed) || rawSeed < 0 || rawSeed > MAX_SEED ||
        rawSeed + rawOffset + rawCount - 1 > MAX_SEED)) {
      throw new Error('ensemble exceeds MAX_SEED ' + MAX_SEED + '; reduce seed, offset, or count');
    }

    const n = rawCount;
    const offset = rawOffset;
    const modes = {};
    POLICIES.forEach(function (policy) { modes[policy] = emptyAgg(policy, n); });
    const counts = {
      recalled: 0,
      unrecalled: 0,
      mistake: 0,
      noticeLost: 0,
      noticeDay0: 0,
      confirmLost: 0,
      totalPeople: 0
    };

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + offset + i });
      const out = runAll(c, null);
      const d = out.deed;
      counts.totalPeople += d.householdSize;
      if (d.recalled) {
        counts.recalled++;
        if (d.isMistake) counts.mistake++;
        if (d.noticeArr === Infinity) counts.noticeLost++;
        if (d.noticeArr === 0) counts.noticeDay0++;
      } else {
        counts.unrecalled++;
        if (d.confirmArr === Infinity) counts.confirmLost++;
      }
      POLICIES.forEach(function (policy) { addResult(modes[policy], out[policy]); });
    }

    POLICIES.forEach(function (policy) {
      modes[policy].delayCost = roundMoney(modes[policy].personDaysHunger * p.delayPrice);
    });

    return { config: p, count: n, start: offset, counts: counts, modes: modes };
  }

  return {
    MAX_SEED: MAX_SEED,
    MAX_BATCH: MAX_BATCH,
    DEFAULT_COUNT: DEFAULT_COUNT,
    POLICIES: POLICIES,
    LABELS: LABELS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    METRICS: METRICS,
    keyed: Deed.keyed,
    normalizeConfig: normalizeConfig,
    buildDeed: buildDeed,
    publicView: publicView,
    decideAtHolder: decideAtHolder,
    runDeed: runDeed,
    runAll: runAll,
    runList: runList,
    runBatch: runBatch,
    Deed: Deed
  };
}));
