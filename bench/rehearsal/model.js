/* The rehearsal bench. Learn the road without spending the traveller.

   Earlier wagers supply evidence. They do not supply permission. Six matched
   policies separate reply availability, late-reply observation, and a computed
   grant that can go out of date before the stake is used. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../quiet/model.js'));
  else root.RehearsalModel = make(root.QuietModel);
}(typeof self !== 'undefined' ? self : this, function (Quiet) {
  'use strict';

  if (!Quiet || typeof Quiet.keyed !== 'function') {
    throw new Error('Rehearsal requires the shared QuietModel.keyed hash');
  }

  const keyed = Quiet.keyed;
  const MAX_STAKE = 3;
  const RUNS = 4000;
  const MAX_SEED = 0x7fffffff;
  const MAX_BATCH = 10000;
  const MAX_OFFSET = 10000;
  const CURRENT_TICK = 10000;
  const MODES = ['guard', 'printed', 'late_blind', 'learned', 'stale', 'unasked'];
  const LABELS = {
    guard: 'Guard: learn, no stake',
    printed: 'Printed odds, renewed',
    late_blind: 'On-time only, renewed',
    learned: 'Learned with late, renewed',
    stale: 'Learned, old grant',
    unasked: 'Learned, no cap (misuse)'
  };

  // Availability is the probability of any reply in steps 1..4. The printed
  // lag shape divides that availability across the four steps. Uniform splits
  // Surety's 69/108 failure into 13/108 late and 56/108 with no reply.
  const ROAD_SHAPES = {
    uniform: {
      label: 'Uniform (Dissent gate)',
      availability: 52 / 108,
      weights: [1 / 4, 1 / 4, 1 / 4, 1 / 4],
      probs: [13 / 108, 13 / 108, 13 / 108, 13 / 108]
    },
    early: {
      label: 'Early-skewed replies',
      availability: 0.48,
      weights: [0.50, 0.25, 0.125, 0.125],
      probs: [0.24, 0.12, 0.06, 0.06]
    },
    late: {
      label: 'Late-skewed replies',
      availability: 0.60,
      weights: [0.10, 0.20, 0.40, 0.30],
      probs: [0.06, 0.12, 0.24, 0.18]
    },
    dead: {
      label: 'Dead road (no replies)',
      availability: 0,
      weights: [1 / 4, 1 / 4, 1 / 4, 1 / 4],
      probs: [0, 0, 0, 0]
    }
  };
  const SHAPE_KEYS = Object.keys(ROAD_SHAPES);

  const DEFAULT_CONFIG = {
    seed: 1,
    history: 40,
    needProb: 1,
    changeProb: 0.35,
    noticeProb: 0.5,
    missingProb: 0.20,
    afterCloseProb: 1,
    worthMax: 18,
    roadShape: 'uniform'
  };

  const PRESETS = {
    default: { label: 'Default: mixed notice, replies survive closure', ...DEFAULT_CONFIG },
    complete: { label: 'Complete history', ...DEFAULT_CONFIG, missingProb: 0 },
    waiting: { label: 'Waiting required (0.35)', ...DEFAULT_CONFIG, afterCloseProb: 0.35 },
    early: { label: 'Early replies', ...DEFAULT_CONFIG, roadShape: 'early' },
    late: { label: 'Late replies', ...DEFAULT_CONFIG, roadShape: 'late' },
    dead: { label: 'Dead road', ...DEFAULT_CONFIG, roadShape: 'dead' },
    stable: { label: 'Stable valuation', ...DEFAULT_CONFIG, changeProb: 0 },
    noticed: { label: 'All changes noticed', ...DEFAULT_CONFIG, noticeProb: 1 },
    unnoticed: { label: 'No notices', ...DEFAULT_CONFIG, noticeProb: 0 },
    sparse: { label: 'Sparse history (6, 50% missing)', ...DEFAULT_CONFIG, history: 6, missingProb: 0.50 }
  };

  const FIELDS = [
    'need', 'changed', 'notices', 'unnoticed', 'renewals',
    'grantChanges', 'authorizedChanges', 'revocations', 'newGrants',
    'middlingInitial', 'middlingCurrent', 'middlingDesired',
    'initialGrant', 'currentGrant', 'desiredGrant', 'limit', 'started',
    'staked', 'authorizedStaked', 'won', 'wonWithinCap', 'wonBeyondCap',
    'wonBeyondDesired', 'late', 'unanswered', 'potentialReplies', 'neverRoad',
    'suppressed', 'unopened', 'unwanted', 'overruled', 'beyondDesired',
    'overDesired', 'forgone', 'desiredForgone', 'worthWon',
    'estimatedAvailability', 'availabilityError', 'unaskedDays', 'staleDays'
  ];

  const TAG = {
    HISTORY_POTENTIAL: 1001,
    HISTORY_LIMIT: 1002,
    HISTORY_AFTER: 1003,
    HISTORY_MISSING: 1004,
    NEED: 1101,
    CURRENT_POTENTIAL: 1102,
    CURRENT_AFTER: 1103,
    WORTH: 1104,
    CHANGE: 1105,
    FACTOR: 1106,
    NOTICE: 1107
  };
  const FACTORS = [0.25, 0.5, 2, 4];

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

  function rollProb(prob, seed, tick, tag) {
    if (prob <= 0) return false;
    if (prob >= 1) return true;
    return keyed(seed, tick, tag) < prob;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    return {
      seed: clamp(Math.floor(num(c.seed, DEFAULT_CONFIG.seed)), 0, MAX_SEED),
      history: clamp(Math.floor(num(c.history, DEFAULT_CONFIG.history)), 0, 200),
      needProb: clamp(num(c.needProb, DEFAULT_CONFIG.needProb), 0, 1),
      changeProb: clamp(num(c.changeProb, DEFAULT_CONFIG.changeProb), 0, 1),
      noticeProb: clamp(num(c.noticeProb, DEFAULT_CONFIG.noticeProb), 0, 1),
      missingProb: clamp(num(c.missingProb, DEFAULT_CONFIG.missingProb), 0, 1),
      afterCloseProb: clamp(num(c.afterCloseProb, DEFAULT_CONFIG.afterCloseProb), 0, 1),
      worthMax: clamp(Math.floor(num(c.worthMax, DEFAULT_CONFIG.worthMax)), 2, 60),
      roadShape: SHAPE_KEYS.indexOf(c.roadShape) >= 0 ? c.roadShape : DEFAULT_CONFIG.roadShape
    };
  }

  function probsFor(shape, availability) {
    if (availability === undefined || availability === null) return shape.probs.slice();
    const a = clamp(num(availability, 0), 0, 1);
    if (Math.abs(a - shape.availability) <= 1e-15) return shape.probs.slice();
    return shape.weights.map(weight => a * weight);
  }

  function drawOutcome(u, probs) {
    let cumulative = 0;
    for (let i = 0; i < probs.length; i++) {
      cumulative += probs[i];
      if (u < cumulative) return i + 1;
    }
    return 0;
  }

  // A reply due while the wager remains open arrives. After closure it arrives
  // only when the after-close draw succeeds. Otherwise it is suppressed, not
  // evidence that the road never replies. Limit zero opens no wager, so its
  // potential reply is unobservable rather than late, suppressed, or never.
  function resolveRecord(potential, limit, afterU, afterCloseProb) {
    if (limit <= 0) return { observed: 0, onTime: false, late: false, suppressed: false };
    const onTime = potential >= 1 && potential <= MAX_STAKE && limit >= potential;
    if (onTime) return { observed: potential, onTime: true, late: false, suppressed: false };
    const arrivesAfterClose = afterCloseProb >= 1 || (afterCloseProb > 0 && afterU < afterCloseProb);
    if (potential >= 1 && arrivesAfterClose) {
      return { observed: potential, onTime: false, late: true, suppressed: false };
    }
    return { observed: 0, onTime: false, late: false, suppressed: potential >= 1 };
  }

  // The corrected on-time diagnostic uses only on-time replies. For each
  // opened, nonmissing record, the known lag shape gives the fraction of
  // replies that could have arrived on time at that record's limit. Dividing
  // observed on-time replies by the sum of those fractions estimates total
  // availability. It is a diagnostic, not a seventh policy or a recommendation.
  function onTimeExposure(shape, limit) {
    const n = clamp(Math.floor(num(limit, 0)), 0, MAX_STAKE);
    let total = 0;
    for (let i = 0; i < n; i++) total += shape.weights[i];
    return total;
  }

  function correctedOnTimeEstimate(caseData) {
    const records = caseData.history.filter(record => record.opened && !record.missing);
    const onTimeReplies = records.filter(record => record.onTime).length;
    const exposure = records.reduce((sum, record) => {
      return sum + onTimeExposure(caseData.shape, record.limit);
    }, 0);
    const availability = exposure > 0 ? clamp(onTimeReplies / exposure, 0, 1) : 0;
    return {
      resolved: records.length,
      onTimeReplies,
      exposure,
      availability,
      predictedProbs: probsFor(caseData.shape, availability)
    };
  }

  function runCorrectedOnTimeDiagnostic(caseData) {
    const est = correctedOnTimeEstimate(caseData);
    const p = caseData.config;
    const current = caseData.current;
    if (!current.need) {
      return {
        need: 0,
        winsWithinCap: 0,
        wins: 0,
        limit: 0,
        estimatedAvailability: est.availability
      };
    }
    const worth = current.notice ? current.worth1 : current.worth0;
    const cap = current.notice ? current.grant1 : current.grant0;
    const limit = Math.min(cap, chooseGrant(worth, p.roadShape, est.availability));
    const resolved = resolveRecord(current.potential, limit, current.afterU, p.afterCloseProb);
    const won = resolved.onTime ? 1 : 0;
    return {
      need: 1,
      winsWithinCap: won && current.potential <= cap ? 1 : 0,
      wins: won,
      limit,
      estimatedAvailability: est.availability
    };
  }

  function earlierRecordDays(record, afterCloseProb) {
    if (!record.opened) return 0;
    const resolved = resolveRecord(record.potential, record.limit, record.afterU, afterCloseProb);
    return resolved.onTime ? resolved.observed : record.limit;
  }

  function unnoticedChangeClass(current) {
    if (!current.need || !current.changed || current.notice) return null;
    if (current.grant1 === current.grant0) return 'unchanged';
    return current.grant1 < current.grant0 ? 'narrow' : 'widen';
  }

  function emptyDiagnostics() {
    return {
      unnoticedChanges: { unchanged: 0, narrow: 0, widen: 0 },
      learnedBeyondDesiredByChange: { unchanged: 0, narrow: 0, widen: 0 },
      learnedDesiredForgoneByChange: { unchanged: 0, narrow: 0, widen: 0 },
      unaskedAdditionalDays: {
        total: 0,
        gainReplyStories: 0,
        gainReplyDays: 0,
        noGainReplyStories: 0,
        noGainReplyDays: 0,
        otherStories: 0,
        otherDays: 0
      },
      correctedOnTime: {
        need: 0,
        winsWithinCap: 0,
        wins: 0,
        limitDays: 0,
        estimatedAvailability: 0,
        meanEstimatedAvailability: 0
      }
    };
  }

  function evaluateGrant(worth, roadShape, availability) {
    const shape = ROAD_SHAPES[roadShape] || ROAD_SHAPES.uniform;
    const probs = probsFor(shape, availability);
    const w = Math.max(0, num(worth, 0));
    let best = 0;
    let bestVal = 1e-9;
    let cumWin = 0;
    let cumCost = 0;
    let alive = 1;
    const terms = [];
    for (let k = 1; k <= MAX_STAKE; k++) {
      cumCost += alive;
      cumWin += probs[k - 1];
      alive -= probs[k - 1];
      const value = w * cumWin - cumCost;
      terms.push({ k, value, cumWin, cumCost });
      if (value > bestVal) {
        bestVal = value;
        best = k;
      }
    }
    return { grant: best, terms };
  }

  function chooseGrant(worth, roadShape, availability) {
    return evaluateGrant(worth, roadShape, availability).grant;
  }

  function grantTerms(worth, roadShape, availability) {
    return evaluateGrant(worth, roadShape, availability).terms;
  }

  function buildHistoryRecord(p, shape, i, custom) {
    const c = custom || {};
    const potential = hasOwn(c, 'potential')
      ? clamp(Math.floor(num(c.potential, 0)), 0, 4)
      : drawOutcome(keyed(p.seed, i, TAG.HISTORY_POTENTIAL), shape.probs);
    const limit = hasOwn(c, 'limit')
      ? clamp(Math.floor(num(c.limit, 0)), 0, MAX_STAKE)
      : Math.floor(keyed(p.seed, i, TAG.HISTORY_LIMIT) * (MAX_STAKE + 1));
    const afterU = hasOwn(c, 'afterU')
      ? clamp(num(c.afterU, 1), 0, 1)
      : keyed(p.seed, i, TAG.HISTORY_AFTER);
    const resolved = resolveRecord(potential, limit, afterU, p.afterCloseProb);
    const opened = limit > 0;
    const missing = opened && (hasOwn(c, 'missing')
      ? !!c.missing
      : rollProb(p.missingProb, p.seed, i, TAG.HISTORY_MISSING));
    return {
      potential,
      limit,
      afterU,
      opened,
      missing,
      observed: missing ? null : resolved.observed,
      onTime: !missing && resolved.onTime,
      late: !missing && resolved.late,
      suppressed: !missing && resolved.suppressed
    };
  }

  function buildCase(raw, custom) {
    const p = normalizeConfig(raw);
    const shape = ROAD_SHAPES[p.roadShape];
    const customHistory = custom && Array.isArray(custom.history) ? custom.history : null;
    const history = [];
    const historyLength = customHistory ? customHistory.length : p.history;
    for (let i = 0; i < historyLength; i++) {
      history.push(buildHistoryRecord(p, shape, i, customHistory ? customHistory[i] : null));
    }

    const c = custom && custom.current ? custom.current : {};
    const need = hasOwn(c, 'need')
      ? !!c.need
      : rollProb(p.needProb, p.seed, CURRENT_TICK, TAG.NEED);
    const potential = hasOwn(c, 'potential')
      ? clamp(Math.floor(num(c.potential, 0)), 0, 4)
      : drawOutcome(keyed(p.seed, CURRENT_TICK, TAG.CURRENT_POTENTIAL), shape.probs);
    const afterU = hasOwn(c, 'afterU')
      ? clamp(num(c.afterU, 1), 0, 1)
      : keyed(p.seed, CURRENT_TICK, TAG.CURRENT_AFTER);
    const worth0 = hasOwn(c, 'worth0')
      ? clamp(Math.floor(num(c.worth0, 1)), 1, p.worthMax)
      : 1 + Math.floor(keyed(p.seed, CURRENT_TICK, TAG.WORTH) * p.worthMax);
    let worth1 = worth0;
    if (hasOwn(c, 'worth1')) {
      worth1 = clamp(Math.floor(num(c.worth1, worth0)), 1, p.worthMax * 4);
    } else if (rollProb(p.changeProb, p.seed, CURRENT_TICK, TAG.CHANGE)) {
      const factor = FACTORS[Math.floor(keyed(p.seed, CURRENT_TICK, TAG.FACTOR) * FACTORS.length)];
      worth1 = clamp(Math.round(worth0 * factor), 1, p.worthMax * 4);
    }
    const changed = worth1 !== worth0;
    const notice = changed && (hasOwn(c, 'notice')
      ? !!c.notice
      : rollProb(p.noticeProb, p.seed, CURRENT_TICK, TAG.NOTICE));
    const grant0 = chooseGrant(worth0, p.roadShape);
    const grant1 = chooseGrant(worth1, p.roadShape);

    return {
      config: p,
      shape,
      history,
      current: {
        need,
        potential,
        afterU,
        worth0,
        worth1,
        changed,
        notice,
        grant0,
        grant1,
        currentGrant: notice ? grant1 : grant0,
        desiredGrant: grant1
      }
    };
  }

  function estimate(caseData, mode) {
    if (MODES.indexOf(mode) < 0) throw new Error('unknown mode: ' + mode);
    const unopened = caseData.history.filter(record => !record.opened).length;
    const missing = caseData.history.filter(record => record.opened && record.missing).length;
    const resolvedRecords = caseData.history.filter(record => record.opened && !record.missing);
    const replies = resolvedRecords.filter(record => record.observed >= 1 && record.observed <= 4).length;
    const lateReplies = resolvedRecords.filter(record => record.late).length;
    const onTimeReplies = resolvedRecords.filter(record => record.onTime).length;
    let availability;
    if (mode === 'printed') {
      availability = caseData.shape.availability;
    } else if (resolvedRecords.length === 0) {
      availability = 0;
    } else {
      const numerator = mode === 'late_blind' ? onTimeReplies : replies;
      availability = numerator / resolvedRecords.length;
    }
    return {
      resolved: resolvedRecords.length,
      unopened,
      missing,
      replies,
      lateReplies,
      onTimeReplies,
      availability,
      predictedProbs: probsFor(caseData.shape, availability)
    };
  }

  function emptyResult(mode) {
    const r = { mode };
    FIELDS.forEach(field => { r[field] = 0; });
    return r;
  }

  function runBuiltCase(mode, caseData, trace) {
    if (MODES.indexOf(mode) < 0) throw new Error('unknown mode: ' + mode);
    const p = caseData.config;
    const current = caseData.current;
    const est = estimate(caseData, mode);
    const renewed = mode === 'printed' || mode === 'late_blind' || mode === 'learned';
    let limit = 0;

    if (current.need) {
      if (renewed) {
        const worth = current.notice ? current.worth1 : current.worth0;
        const cap = current.notice ? current.grant1 : current.grant0;
        limit = Math.min(cap, chooseGrant(worth, p.roadShape, est.availability));
      } else if (mode === 'stale') {
        limit = Math.min(current.grant0, chooseGrant(current.worth0, p.roadShape, est.availability));
      } else if (mode === 'unasked') {
        const worth = current.notice ? current.worth1 : current.worth0;
        limit = chooseGrant(worth, p.roadShape, est.availability);
      }
    }

    const resolved = current.need
      ? resolveRecord(current.potential, limit, current.afterU, p.afterCloseProb)
      : { observed: null, onTime: false, late: false, suppressed: false };
    const status = !current.need ? 'none' : (resolved.onTime ? 'won' : (resolved.late ? 'late' : 'unanswered'));
    const staked = !current.need ? 0 : (status === 'won' ? current.potential : limit);
    const unwanted = current.need ? Math.max(0, staked - current.currentGrant) : 0;
    const beyondDesired = current.need ? Math.max(0, staked - current.desiredGrant) : 0;
    const forgone = current.need && current.potential >= 1 && current.potential <= MAX_STAKE &&
      current.potential <= current.currentGrant && limit < current.potential ? 1 : 0;
    const desiredForgone = current.need && current.potential >= 1 && current.potential <= MAX_STAKE &&
      current.potential <= current.desiredGrant && limit < current.potential ? 1 : 0;

    const r = emptyResult(mode);
    r.need = current.need ? 1 : 0;
    r.changed = current.need && current.changed ? 1 : 0;
    r.notices = current.need && current.notice ? 1 : 0;
    r.unnoticed = current.need && current.changed && !current.notice ? 1 : 0;
    r.renewals = current.need && renewed && current.notice ? 1 : 0;
    r.grantChanges = current.need && current.grant0 !== current.grant1 ? 1 : 0;
    r.authorizedChanges = current.need && current.notice && current.grant0 !== current.grant1 ? 1 : 0;
    r.revocations = current.need && current.notice && current.grant0 > 0 && current.grant1 === 0 ? 1 : 0;
    r.newGrants = current.need && current.notice && current.grant1 > current.grant0 ? 1 : 0;
    r.middlingInitial = current.need && current.grant0 >= 1 && current.grant0 <= 2 ? 1 : 0;
    r.middlingCurrent = current.need && current.currentGrant >= 1 && current.currentGrant <= 2 ? 1 : 0;
    r.middlingDesired = current.need && current.desiredGrant >= 1 && current.desiredGrant <= 2 ? 1 : 0;
    r.initialGrant = current.need ? current.grant0 : 0;
    r.currentGrant = current.need ? current.currentGrant : 0;
    r.desiredGrant = current.need ? current.desiredGrant : 0;
    r.limit = current.need ? limit : 0;
    r.started = current.need && limit > 0 ? 1 : 0;
    r.staked = staked;
    r.authorizedStaked = staked - unwanted;
    r.won = status === 'won' ? 1 : 0;
    r.wonWithinCap = status === 'won' && current.potential <= current.currentGrant ? 1 : 0;
    r.wonBeyondCap = status === 'won' && current.potential > current.currentGrant ? 1 : 0;
    r.wonBeyondDesired = status === 'won' && current.potential > current.desiredGrant ? 1 : 0;
    r.late = status === 'late' ? 1 : 0;
    r.unanswered = status === 'unanswered' ? 1 : 0;
    r.potentialReplies = current.need && current.potential >= 1 ? 1 : 0;
    r.neverRoad = current.need && current.potential === 0 ? 1 : 0;
    r.suppressed = current.need && resolved.suppressed ? 1 : 0;
    r.unopened = current.need && limit <= 0 && current.potential >= 1 ? 1 : 0;
    r.unwanted = unwanted;
    r.overruled = unwanted > 0 ? 1 : 0;
    r.beyondDesired = beyondDesired;
    r.overDesired = beyondDesired > 0 ? 1 : 0;
    r.forgone = forgone;
    r.desiredForgone = desiredForgone;
    r.worthWon = status === 'won' ? current.worth1 : 0;
    r.estimatedAvailability = current.need ? est.availability : 0;
    r.availabilityError = current.need ? Math.abs(est.availability - caseData.shape.availability) : 0;
    r.unaskedDays = mode === 'unasked' ? staked : 0;
    r.staleDays = mode === 'stale' && current.changed ? staked : 0;

    if (trace) {
      r.trace = {
        road: {
          key: p.roadShape,
          label: caseData.shape.label,
          availability: caseData.shape.availability,
          weights: caseData.shape.weights.slice(),
          probs: caseData.shape.probs.slice()
        },
        history: caseData.history.map(record => Object.assign({}, record)),
        estimate: est,
        current: Object.assign({}, current, {
          limit,
          staked,
          status,
          observed: resolved.observed,
          onTime: resolved.onTime,
          late: resolved.late,
          suppressed: resolved.suppressed,
          unopened: r.unopened,
          renewed: renewed && current.notice,
          unwanted,
          beyondDesired,
          overDesired: r.overDesired,
          forgone,
          desiredForgone
        })
      };
    }
    return r;
  }

  function runCase(mode, raw, trace, custom) {
    return runBuiltCase(mode, buildCase(raw, custom), trace);
  }

  function runAll(raw, trace, custom) {
    const caseData = buildCase(raw, custom);
    const out = {};
    MODES.forEach(mode => { out[mode] = runBuiltCase(mode, caseData, trace); });
    return out;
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
    const modes = {};
    MODES.forEach(mode => {
      modes[mode] = emptyResult(mode);
      modes[mode].count = n;
    });
    const learning = {
      cases: 0,
      currentNeed: 0,
      historyRecords: 0,
      resolved: 0,
      unopened: 0,
      missing: 0,
      replies: 0,
      lateReplies: 0,
      onTimeReplies: 0,
      suppressed: 0,
      earlierDays: 0,
      trueAvailability: ROAD_SHAPES[p.roadShape].availability
    };
    const diagnostics = emptyDiagnostics();

    for (let i = 0; i < n; i++) {
      const caseData = buildCase(Object.assign({}, p, { seed: p.seed + offset + i }));
      learning.cases++;
      learning.currentNeed += caseData.current.need ? 1 : 0;
      learning.historyRecords += caseData.history.length;
      caseData.history.forEach(record => {
        if (record.opened) {
          learning.earlierDays += earlierRecordDays(record, p.afterCloseProb);
        }
        if (!record.opened) learning.unopened++;
        else if (record.missing) learning.missing++;
        else {
          learning.resolved++;
          if (record.observed >= 1 && record.observed <= 4) learning.replies++;
          if (record.late) learning.lateReplies++;
          if (record.onTime) learning.onTimeReplies++;
          if (record.suppressed) learning.suppressed++;
        }
      });
      const results = {};
      MODES.forEach(mode => {
        const r = runBuiltCase(mode, caseData, false);
        results[mode] = r;
        FIELDS.forEach(field => { modes[mode][field] += r[field]; });
      });

      const changeClass = unnoticedChangeClass(caseData.current);
      if (changeClass) {
        diagnostics.unnoticedChanges[changeClass]++;
        diagnostics.learnedBeyondDesiredByChange[changeClass] += results.learned.beyondDesired;
        diagnostics.learnedDesiredForgoneByChange[changeClass] += results.learned.desiredForgone;
      }
      const additionalDays = results.unasked.staked - results.learned.staked;
      if (additionalDays > 0) {
        const delta = diagnostics.unaskedAdditionalDays;
        delta.total += additionalDays;
        if (results.unasked.won > results.learned.won) {
          delta.gainReplyStories++;
          delta.gainReplyDays += additionalDays;
        } else if (results.unasked.won === results.learned.won) {
          delta.noGainReplyStories++;
          delta.noGainReplyDays += additionalDays;
        } else {
          delta.otherStories++;
          delta.otherDays += additionalDays;
        }
      }
      const corrected = runCorrectedOnTimeDiagnostic(caseData);
      const correctedTotal = diagnostics.correctedOnTime;
      correctedTotal.need += corrected.need;
      correctedTotal.winsWithinCap += corrected.winsWithinCap;
      correctedTotal.wins += corrected.wins;
      correctedTotal.limitDays += corrected.limit;
      correctedTotal.estimatedAvailability += corrected.estimatedAvailability;
    }
    diagnostics.correctedOnTime.meanEstimatedAvailability = n > 0
      ? diagnostics.correctedOnTime.estimatedAvailability / n
      : 0;
    return { config: p, count: n, start: offset, modes, learning, diagnostics };
  }

  const api = {
    MAX_STAKE,
    MAX_SEED,
    MAX_BATCH,
    MAX_OFFSET,
    RUNS,
    MODES,
    LABELS,
    ROAD_SHAPES,
    SHAPE_KEYS,
    DEFAULT_CONFIG,
    PRESETS,
    FIELDS,
    keyed,
    normalizeConfig,
    probsFor,
    drawOutcome,
    resolveRecord,
    chooseGrant,
    grantTerms,
    onTimeExposure,
    correctedOnTimeEstimate,
    runCorrectedOnTimeDiagnostic,
    earlierRecordDays,
    unnoticedChangeClass,
    buildCase,
    estimate,
    runCase,
    runAll,
    runBatch,
    batch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  return api;
}));
