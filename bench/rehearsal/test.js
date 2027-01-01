'use strict';

const assert = require('assert');
const M = require('./model.js');
const Quiet = require('../quiet/model.js');
const Surety = require('../surety/model.js');

const ROBUST = process.env.REHEARSAL_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r) {
  assert.strictEqual(r.won + r.late + r.unanswered, r.need, r.mode + ': observed partition');
  assert.strictEqual(r.won + r.late + r.suppressed + r.unopened, r.potentialReplies, r.mode + ': potential reply partition');
  assert.strictEqual(r.unanswered, r.suppressed + r.neverRoad + r.unopened, r.mode + ': unanswered causes');
  assert.strictEqual(r.potentialReplies + r.neverRoad, r.need, r.mode + ': road partition');
  assert.strictEqual(r.won, r.wonWithinCap + r.wonBeyondCap, r.mode + ': win cap partition');
  assert.ok(r.wonBeyondDesired <= r.won, r.mode + ': desired win bound');
  assert.strictEqual(r.staked, r.authorizedStaked + r.unwanted, r.mode + ': staked cap partition');
  assert.ok(r.beyondDesired >= 0 && r.beyondDesired <= r.staked, r.mode + ': desired day bound');
  assert.strictEqual(r.overDesired, r.beyondDesired > 0 ? 1 : 0, r.mode + ': desired overrun flag');
  assert.ok(r.staked <= r.limit, r.mode + ': staked within limit');
  assert.ok(r.limit <= M.MAX_STAKE * r.need, r.mode + ': limit bound');
  assert.ok(r.unwanted >= 0 && r.unwanted <= r.staked, r.mode + ': unwanted bound');
  assert.strictEqual(r.overruled, r.unwanted > 0 ? 1 : 0, r.mode + ': overruled flag');
  assert.ok(r.suppressed <= r.unanswered, r.mode + ': suppressed subset');
  assert.ok(r.authorizedChanges <= r.grantChanges, r.mode + ': authorized grant changes');
  assert.ok(r.revocations <= r.authorizedChanges, r.mode + ': revocations');
  assert.ok(r.newGrants <= r.authorizedChanges, r.mode + ': new grants');
  assert.ok(r.estimatedAvailability >= 0 && r.estimatedAvailability <= r.need, r.mode + ': estimate bound');
  assert.ok(r.availabilityError >= 0 && r.availabilityError <= r.need, r.mode + ': error bound');
  assert.ok(Number.isFinite(r.estimatedAvailability) && Number.isFinite(r.availabilityError), r.mode + ': finite estimate');

  if (r.need === 0) {
    M.FIELDS.forEach(field => assert.strictEqual(r[field], 0, r.mode + ': no-need zero ' + field));
  }
  if (r.mode === 'guard') {
    assert.strictEqual(r.limit, 0);
    assert.strictEqual(r.staked, 0);
    assert.strictEqual(r.won, 0);
  }
  if (r.mode === 'printed' || r.mode === 'late_blind' || r.mode === 'learned') {
    assert.strictEqual(r.unwanted, 0, r.mode +': renewed cap is built in');
    assert.strictEqual(r.wonBeyondCap, 0, r.mode + ': no beyond-cap win is built in');
    assert.strictEqual(r.renewals, r.notices, r.mode + ': renewal on notice');
  } else {
    assert.strictEqual(r.renewals, 0, r.mode + ': no renewal');
  }
  if (r.mode === 'printed') {
    assert.strictEqual(r.limit, r.currentGrant, 'printed uses the true current grant');
    assert.strictEqual(r.forgone, 0, 'printed has no authorized forgone reply');
  }
  if (r.mode === 'unasked') assert.strictEqual(r.unaskedDays, r.staked);
  else assert.strictEqual(r.unaskedDays, 0);
  if (r.mode === 'stale') assert.ok(r.staleDays <= r.staked);
  else assert.strictEqual(r.staleDays, 0);
}

function assertMatched(res) {
  M.MODES.forEach(mode => assertConservation(res[mode]));
  const printed = res.printed;
  M.MODES.forEach(mode => {
    const r = res[mode];
    ['need', 'changed', 'notices', 'unnoticed', 'grantChanges', 'authorizedChanges',
      'revocations', 'newGrants', 'initialGrant', 'currentGrant', 'desiredGrant',
      'potentialReplies', 'neverRoad'].forEach(field => {
      assert.strictEqual(r[field], printed[field], mode + ': matched ' + field);
    });
    assert.strictEqual(r.wonWithinCap + r.forgone, printed.wonWithinCap, mode + ': authorized reply identity');
  });
  assert.ok(res.late_blind.limit <= res.learned.limit, 'late-blind no higher than learned');
  assert.ok(res.learned.limit <= printed.limit, 'learned capped by printed grant');
  assert.strictEqual(res.unasked.wonWithinCap, res.learned.wonWithinCap, 'no-cap preserves inside-cap wins');
  assert.strictEqual(res.unasked.forgone, res.learned.forgone, 'no-cap preserves inside-cap forgone replies');
  if (res.learned.notices === 0) {
    assert.strictEqual(res.learned.limit, res.stale.limit, 'no notice leaves learned and stale together');
  }
}

function assertBatchConservation(b) {
  assert.strictEqual(b.learning.cases, b.count);
  assert.strictEqual(b.learning.historyRecords, b.learning.resolved + b.learning.unopened + b.learning.missing);
  assert.strictEqual(b.learning.replies, b.learning.onTimeReplies + b.learning.lateReplies);
  assert.strictEqual(b.learning.currentNeed, b.modes.guard.need);
  const d = b.diagnostics;
  const changeClasses = ['unchanged', 'narrow', 'widen'];
  assert.strictEqual(changeClasses.reduce((sum, key) => sum + d.unnoticedChanges[key], 0), b.modes.guard.unnoticed);
  assert.strictEqual(changeClasses.reduce((sum, key) => sum + d.learnedBeyondDesiredByChange[key], 0), b.modes.learned.beyondDesired);
  assert.strictEqual(d.unaskedAdditionalDays.total, b.modes.unasked.staked - b.modes.learned.staked);
  assert.strictEqual(d.unaskedAdditionalDays.gainReplyDays + d.unaskedAdditionalDays.noGainReplyDays + d.unaskedAdditionalDays.otherDays, d.unaskedAdditionalDays.total);
  assert.strictEqual(d.correctedOnTime.need, b.learning.currentNeed);
  assert.ok(d.correctedOnTime.winsWithinCap <= d.correctedOnTime.need);
  assert.ok(d.correctedOnTime.winsWithinCap <= b.modes.printed.wonWithinCap);
  assert.ok(d.correctedOnTime.limitDays >= 0);
  assert.ok(Number.isFinite(d.correctedOnTime.meanEstimatedAvailability));
  M.MODES.forEach(mode => {
    const r = b.modes[mode];
    M.FIELDS.forEach(field => assert.ok(Number.isFinite(r[field]), mode + ': finite batch ' + field));
    assert.strictEqual(r.won + r.late + r.unanswered, r.need, mode + ': batch observed partition');
    assert.strictEqual(r.won + r.late + r.suppressed + r.unopened, r.potentialReplies, mode + ': batch potential partition');
    assert.strictEqual(r.unanswered, r.suppressed + r.neverRoad + r.unopened, mode + ': batch unanswered causes');
    assert.strictEqual(r.potentialReplies + r.neverRoad, r.need, mode + ': batch road partition');
    assert.strictEqual(r.won, r.wonWithinCap + r.wonBeyondCap, mode + ': batch win cap partition');
    assert.ok(r.wonBeyondDesired <= r.won, mode + ': batch desired win bound');
    assert.strictEqual(r.staked, r.authorizedStaked + r.unwanted, mode + ': batch staked cap partition');
    assert.ok(r.beyondDesired >= 0 && r.beyondDesired <= r.staked, mode + ': batch desired day bound');
    assert.ok(r.overDesired <= r.need && (r.beyondDesired > 0) === (r.overDesired > 0), mode + ': batch desired overrun flag');
    assert.strictEqual(r.wonWithinCap + r.forgone, b.modes.printed.wonWithinCap, mode + ': batch authorized reply identity');
    assert.ok(r.staked <= r.limit && r.limit <= M.MAX_STAKE * r.need, mode + ': batch limit bound');
    if (mode === 'printed' || mode === 'late_blind' || mode === 'learned') {
      assert.strictEqual(r.unwanted, 0);
      assert.strictEqual(r.wonBeyondCap, 0);
      assert.strictEqual(r.renewals, r.notices);
    }
  });
  assert.strictEqual(b.modes.printed.limit, b.modes.printed.currentGrant);
  assert.ok(b.modes.late_blind.limit <= b.modes.learned.limit);
  assert.ok(b.modes.learned.limit <= b.modes.printed.limit);
  assert.strictEqual(b.modes.unasked.wonWithinCap, b.modes.learned.wonWithinCap, 'batch no-cap preserves inside-cap wins');
  assert.strictEqual(b.modes.unasked.forgone, b.modes.learned.forgone, 'batch no-cap preserves inside-cap forgone replies');
}

const allReplies = () => Array.from({ length: 4 }, () => ({ potential: 1, limit: 1, afterU: 0, missing: false }));
const noReplies = () => Array.from({ length: 4 }, () => ({ potential: 0, limit: 3, afterU: 0, missing: false }));

// 1. The engine uses the shared hash, not a local copy.
check('shared keyed hash is exact, deterministic, and unbiased over 10,000 draws', () => {
  let sum = 0;
  for (let i = 0; i < 10000; i++) {
    const seed = 41 + (i % 100);
    const tick = Math.floor(i / 100);
    const a = M.keyed(seed, tick, 12);
    assert.strictEqual(a, Quiet.keyed(seed, tick, 12));
    assert.strictEqual(a, M.keyed(seed, tick, 12));
    assert.ok(a >= 0 && a < 1);
    sum += a;
  }
  near(sum / 10000, 0.5, 0.02);
});

// 2. Explicit zeros survive normalization.
check('normalizeConfig preserves explicit zeros and clamps boundaries', () => {
  const c = M.normalizeConfig({
    seed: 0, history: 0, needProb: 0, changeProb: 0, noticeProb: 0,
    missingProb: 0, afterCloseProb: 0, worthMax: 2, roadShape: 'not-a-road'
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.history, 0);
  assert.strictEqual(c.needProb, 0);
  assert.strictEqual(c.changeProb, 0);
  assert.strictEqual(c.noticeProb, 0);
  assert.strictEqual(c.missingProb, 0);
  assert.strictEqual(c.afterCloseProb, 0);
  assert.strictEqual(c.worthMax, 2);
  assert.strictEqual(c.roadShape, 'uniform');
  assert.strictEqual(M.normalizeConfig({ history: -4 }).history, 0);
  assert.strictEqual(M.normalizeConfig({ history: 999 }).history, 200);
  assert.strictEqual(M.normalizeConfig({ afterCloseProb: 2 }).afterCloseProb, 1);
});

// 3. Uniform disaggregates Surety's failure exactly, and grant choices parity.
check('road shapes sum to one and match every Surety grant through worth 30', () => {
  M.SHAPE_KEYS.forEach(key => {
    const shape = M.ROAD_SHAPES[key];
    near(shape.probs.reduce((a, b) => a + b, 0) + (1 - shape.availability), 1, 1e-12, key + ' total');
    near(shape.availability, shape.probs.reduce((a, b) => a + b, 0), 1e-12, key + ' availability');
    for (let w = 1; w <= 30; w++) {
      assert.strictEqual(M.chooseGrant(w, key), Surety.chooseGrant(w, key), key + ' worth ' + w);
    }
  });
  const u = M.ROAD_SHAPES.uniform;
  near(u.probs[0] + u.probs[1] + u.probs[2], 39 / 108, 1e-12);
  near(u.probs[3] + (1 - u.availability), 69 / 108, 1e-12);
  near(u.probs[3], 13 / 108, 1e-12);
  near(1 - u.availability, 56 / 108, 1e-12);
});

// 4. Grant arithmetic and tie handling are explicit.
check('grant terms reproduce the Surety expected-value calculation and ties stay small', () => {
  const terms = M.grantTerms(8, 'uniform');
  near(terms[0].cumWin, 13 / 108, 1e-12);
  near(terms[0].cumCost, 1, 1e-12);
  near(terms[0].value, 8 * (13 / 108) - 1, 1e-12);
  near(terms[1].cumCost, 1 + (1 - 13 / 108), 1e-12);
  assert.strictEqual(M.chooseGrant(7, 'uniform'), 0);
  assert.strictEqual(M.chooseGrant(8, 'uniform'), 3);
  assert.strictEqual(M.chooseGrant(100, 'dead'), 0);
  assert.strictEqual(M.chooseGrant(0, 'early'), 0);
});

// 5. Resolution distinguishes on-time, late, suppressed, and never.
check('resolveRecord handles closure, unopened wagers, and exact probability boundaries', () => {
  assert.deepStrictEqual(M.resolveRecord(2, 0, 0, 1), { observed: 0, onTime: false, late: false, suppressed: false });
  assert.deepStrictEqual(M.resolveRecord(2, 2, 0.99, 0), { observed: 2, onTime: true, late: false, suppressed: false });
  assert.deepStrictEqual(M.resolveRecord(2, 1, 0.20, 0.35), { observed: 2, onTime: false, late: true, suppressed: false });
  assert.deepStrictEqual(M.resolveRecord(2, 1, 0.90, 0.35), { observed: 0, onTime: false, late: false, suppressed: true });
  assert.deepStrictEqual(M.resolveRecord(4, 3, 1, 1), { observed: 4, onTime: false, late: true, suppressed: false });
  assert.deepStrictEqual(M.resolveRecord(4, 3, 0, 0), { observed: 0, onTime: false, late: false, suppressed: true });
  assert.deepStrictEqual(M.resolveRecord(0, 3, 0, 1), { observed: 0, onTime: false, late: false, suppressed: false });
});

// 6. Hand-computed availability estimates include or exclude late replies.
check('estimator hand trace separates resolved, missing, on-time, and late records', () => {
  const custom = {
    history: [
      { potential: 1, limit: 1, afterU: 0, missing: false },
      { potential: 2, limit: 1, afterU: 0, missing: false },
      { potential: 4, limit: 3, afterU: 0, missing: false },
      { potential: 0, limit: 3, afterU: 0, missing: false },
      { potential: 3, limit: 3, afterU: 0, missing: true },
      { potential: 1, limit: 0, afterU: 0, missing: false }
    ],
    current: { need: false }
  };
  const c = M.buildCase({ afterCloseProb: 1 }, custom);
  const learned = M.estimate(c, 'learned');
  const blind = M.estimate(c, 'late_blind');
  assert.strictEqual(learned.resolved, 4);
  assert.strictEqual(learned.unopened, 1);
  assert.strictEqual(learned.missing, 1);
  assert.strictEqual(learned.replies, 3);
  assert.strictEqual(learned.lateReplies, 2);
  assert.strictEqual(learned.onTimeReplies, 1);
  near(learned.availability, 3 / 4, 1e-12);
  near(blind.availability, 1 / 4, 1e-12);
  const corrected = M.correctedOnTimeEstimate(c);
  assert.strictEqual(corrected.resolved, 4);
  assert.strictEqual(corrected.onTimeReplies, 1);
  near(corrected.exposure, 2, 1e-12);
  near(corrected.availability, 1 / 2, 1e-12);
  near(M.estimate(c, 'guard').availability, 3 / 4, 1e-12);
  near(M.estimate(c, 'printed').availability, 52 / 108, 1e-12);
  learned.predictedProbs.forEach((p, i) => near(p, (3 / 4) * c.shape.weights[i], 1e-12));
});

// 7. No resolved evidence means no estimated availability, not a hidden prior.
check('zero, unopened, and fully missing histories produce zero estimates without NaN', () => {
  for (const history of [
    [],
    Array.from({ length: 5 }, () => ({ potential: 1, limit: 1, missing: true })),
    Array.from({ length: 5 }, () => ({ potential: 1, limit: 0, missing: false }))
  ]) {
    const c = M.buildCase({ afterCloseProb: 1 }, { history, current: { need: true, potential: 1, worth0: 18, worth1: 18 } });
    ['guard', 'late_blind', 'learned', 'stale', 'unasked'].forEach(mode => {
      assert.strictEqual(M.estimate(c, mode).availability, 0, mode);
    });
    near(M.estimate(c, 'printed').availability, 52 / 108, 1e-12);
    assert.strictEqual(M.correctedOnTimeEstimate(c).availability, 0, 'no exposure means no corrected estimate');
    const res = M.runAll({ afterCloseProb: 1 }, false, { history, current: { need: true, potential: 1, worth0: 18, worth1: 18 } });
    assertMatched(res);
    ['late_blind', 'learned', 'stale', 'unasked'].forEach(mode => assert.strictEqual(res[mode].limit, 0, mode));
    assert.strictEqual(res.printed.limit, res.printed.currentGrant);
  }
});

// 8. Hand trace A: notice narrows 3 to 1; old-grant and no-cap modes exceed it.
check('hand trace A separates renewed authority from stale and unasked wins', () => {
  const custom = {
    history: allReplies(),
    current: { need: true, potential: 3, afterU: 1, worth0: 11, worth1: 5, notice: true }
  };
  const res = M.runAll({ roadShape: 'early', afterCloseProb: 1 }, true, custom);
  assertMatched(res);
  assert.strictEqual(res.printed.initialGrant, 3);
  assert.strictEqual(res.printed.currentGrant, 1);
  assert.strictEqual(res.printed.limit, 1);
  assert.strictEqual(res.printed.late, 1);
  assert.strictEqual(res.learned.limit, 1);
  assert.strictEqual(res.learned.unwanted, 0);
  assert.strictEqual(res.learned.renewals, 1);
  ['stale', 'unasked'].forEach(mode => {
    assert.strictEqual(res[mode].limit, 3);
    assert.strictEqual(res[mode].staked, 3);
    assert.strictEqual(res[mode].won, 1);
    assert.strictEqual(res[mode].wonWithinCap, 0);
    assert.strictEqual(res[mode].wonBeyondCap, 1);
    assert.strictEqual(res[mode].unwanted, 2);
    assert.strictEqual(res[mode].authorizedStaked, 1);
    assert.strictEqual(res[mode].overruled, 1);
    assert.strictEqual(res[mode].beyondDesired, 2);
    assert.strictEqual(res[mode].overDesired, 1);
    assert.strictEqual(res[mode].wonBeyondDesired, 1);
  });
  assert.strictEqual(res.guard.late, 0);
  assert.strictEqual(res.guard.unopened, 1);
  assert.strictEqual(res.guard.staked, 0);
});

// 9. Hand trace B: a zero estimate forgoes an authorized reply.
check('hand trace B counts an authorized reply forgone by a zero estimate', () => {
  const custom = {
    history: noReplies(),
    current: { need: true, potential: 2, afterU: 1, worth0: 11, worth1: 11, notice: false }
  };
  const res = M.runAll({ roadShape: 'early', afterCloseProb: 1 }, false, custom);
  assertMatched(res);
  assert.strictEqual(res.printed.limit, 3);
  assert.strictEqual(res.printed.wonWithinCap, 1);
  assert.strictEqual(res.printed.staked, 2);
  ['guard', 'late_blind', 'learned', 'stale', 'unasked'].forEach(mode => {
    assert.strictEqual(res[mode].limit, 0, mode);
    assert.strictEqual(res[mode].forgone, 1, mode);
    assert.strictEqual(res[mode].late, 0, mode);
    assert.strictEqual(res[mode].unopened, 1, mode);
  });
});

// 10. Hand trace C: the notice-based authorization rule is explicit.
check('hand trace C keeps the old cap until notice and reports desired grant separately', () => {
  const custom = {
    history: allReplies(),
    current: { need: true, potential: 3, afterU: 1, worth0: 11, worth1: 5, notice: false }
  };
  const res = M.runAll({ roadShape: 'early', afterCloseProb: 1 }, false, custom);
  assertMatched(res);
  assert.strictEqual(res.learned.changed, 1);
  assert.strictEqual(res.learned.unnoticed, 1);
  assert.strictEqual(res.learned.notices, 0);
  assert.strictEqual(res.learned.renewals, 0);
  assert.strictEqual(res.learned.initialGrant, 3);
  assert.strictEqual(res.learned.currentGrant, 3);
  assert.strictEqual(res.learned.desiredGrant, 1);
  assert.strictEqual(res.learned.limit, 3);
  assert.strictEqual(res.learned.unwanted, 0);
  assert.strictEqual(res.learned.wonWithinCap, 1);
  assert.strictEqual(res.learned.beyondDesired, 2);
  assert.strictEqual(res.learned.overDesired, 1);
  assert.strictEqual(res.learned.wonBeyondDesired, 1);
  assert.strictEqual(res.guard.forgone, 1);
  assert.strictEqual(res.guard.desiredForgone, 0);
});

// 11. Hand trace D: a potential reply can be suppressed after closure.
check('hand trace D separates suppression from a road that never replies', () => {
  const custom = {
    history: allReplies(),
    current: { need: true, potential: 2, afterU: 0.9, worth0: 11, worth1: 11, notice: false }
  };
  const res = M.runAll({ roadShape: 'early', afterCloseProb: 0.35 }, false, custom);
  assertMatched(res);
  assert.strictEqual(res.guard.potentialReplies, 1);
  assert.strictEqual(res.guard.neverRoad, 0);
  assert.strictEqual(res.guard.late, 0);
  assert.strictEqual(res.guard.unanswered, 1);
  assert.strictEqual(res.guard.suppressed, 0);
  assert.strictEqual(res.guard.unopened, 1);
  assert.strictEqual(res.printed.won, 1);
  assert.strictEqual(res.printed.suppressed, 0);
});

// 12. No-cap misuse still uses a noticed valuation; it is not an old-worth control.
check('hand trace E separates no-cap spending from stale valuation', () => {
  const history = Array.from({ length: 25 }, (_, i) => i < 12
    ? { potential: 1, limit: 1, afterU: 0, missing: false }
    : { potential: 0, limit: 3, afterU: 0, missing: false });
  const custom = {
    history,
    current: { need: true, potential: 3, afterU: 1, worth0: 11, worth1: 5, notice: true }
  };
  const res = M.runAll({ roadShape: 'early', afterCloseProb: 1 }, true, custom);
  assertMatched(res);
  near(res.learned.trace.estimate.availability, 12 / 25, 1e-12);
  assert.strictEqual(res.printed.initialGrant, 3);
  assert.strictEqual(res.printed.currentGrant, 1);
  assert.strictEqual(res.stale.limit, 3);
  assert.strictEqual(res.learned.limit, 1);
  assert.strictEqual(res.unasked.limit, 1);
  assert.strictEqual(res.unasked.renewals, 0);
  assert.strictEqual(res.stale.beyondDesired, 2);
});

// 13. Determinism includes traces.
check('runAll and traces are strictly deterministic', () => {
  const a = M.runAll(M.DEFAULT_CONFIG, true);
  const b = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(a, b);
  assert.ok(a.learned.trace.history.length === M.DEFAULT_CONFIG.history);
  assert.ok(a.learned.trace.current);
  assert.ok(a.learned.trace.estimate);
});

// 13. Batch parity, explicit zero count, and nonzero start offsets.
check('batch matches summed cases, supports zero count, and honors start offset', () => {
  const b = M.runBatch({ seed: 7 }, 12);
  const sums = {};
  M.MODES.forEach(mode => {
    sums[mode] = { mode, count: 12 };
    M.FIELDS.forEach(field => { sums[mode][field] = 0; });
  });
  for (let seed = 7; seed < 19; seed++) {
    M.MODES.forEach(mode => {
      const r = M.runCase(mode, { seed }, false);
      M.FIELDS.forEach(field => { sums[mode][field] += r[field]; });
    });
  }
  M.MODES.forEach(mode => assert.deepStrictEqual(b.modes[mode], sums[mode], mode + ': batch parity'));
  assertBatchConservation(b);

  const zero = M.runBatch({}, 0);
  assert.strictEqual(zero.count, 0);
  assert.strictEqual(zero.learning.cases, 0);
  M.MODES.forEach(mode => M.FIELDS.forEach(field => assert.strictEqual(zero.modes[mode][field], 0)));

  const offset = M.runBatch({ seed: 1 }, 5, 100);
  const direct = M.runBatch({ seed: 101 }, 5);
  assert.strictEqual(offset.start, 100);
  M.MODES.forEach(mode => assert.deepStrictEqual(offset.modes[mode], direct.modes[mode], mode + ': offset'));
  assert.deepStrictEqual(offset.learning, direct.learning);
  assert.deepStrictEqual(offset.diagnostics, direct.diagnostics);
  const clampedOffset = M.runBatch({ seed: 1 }, 0, M.MAX_OFFSET + 1);
  assert.strictEqual(clampedOffset.start, M.MAX_OFFSET);
  assert.strictEqual(clampedOffset.diagnostics.correctedOnTime.meanEstimatedAvailability, 0);
});

// 13b. A nonempty ensemble may not cross the seed boundary.
check('batch rejects seed overflow at the ensemble boundary', () => {
  assert.strictEqual(M.MAX_SEED, 0x7fffffff);
  assert.strictEqual(M.MAX_BATCH, 10000);
  assert.strictEqual(M.MAX_OFFSET, 10000);
  const edge = M.runBatch({ seed: M.MAX_SEED - 1 }, 2);
  assert.strictEqual(edge.count, 2);
  assert.strictEqual(edge.config.seed, M.MAX_SEED - 1);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED }, 2), /MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED }, 1, 1), /MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED + 1 }, 1), /MAX_SEED/);
  assert.strictEqual(M.runBatch({ seed: M.MAX_SEED + 1 }, 0).count, 0);
});

// 14. No current need means no stake, while external history still exists.
check('needProb zero preserves history but gives every current policy zero', () => {
  const b = M.runBatch({ needProb: 0 }, 24);
  assert.strictEqual(b.learning.currentNeed, 0);
  assert.ok(b.learning.historyRecords > 0);
  M.MODES.forEach(mode => M.FIELDS.forEach(field => assert.strictEqual(b.modes[mode][field], 0, mode + ':' + field)));
});

// 15. Dead roads produce no replies and no estimated availability.
check('dead road gives zero replies, stakes, wins, and estimates', () => {
  const b = M.runBatch({ roadShape: 'dead' }, 100);
  assert.strictEqual(b.learning.replies, 0);
  assert.strictEqual(b.learning.lateReplies, 0);
  M.MODES.forEach(mode => {
    const r = b.modes[mode];
    assert.strictEqual(r.staked, 0, mode);
    assert.strictEqual(r.won, 0, mode);
    assert.strictEqual(r.late, 0, mode);
    assert.strictEqual(r.potentialReplies, 0, mode);
    assert.strictEqual(r.unanswered, r.need, mode);
    assert.strictEqual(r.estimatedAvailability, 0, mode);
    assert.strictEqual(r.availabilityError, 0, mode);
  });
  assertBatchConservation(b);
});

// 16. Stable valuation removes grant aging by construction.
check('stable valuation makes current, initial, and desired grants agree', () => {
  const b = M.runBatch({ changeProb: 0 }, 200);
  M.MODES.forEach(mode => {
    const r = b.modes[mode];
    assert.strictEqual(r.changed, 0, mode);
    assert.strictEqual(r.notices, 0, mode);
    assert.strictEqual(r.renewals, 0, mode);
    assert.strictEqual(r.grantChanges, 0, mode);
    assert.strictEqual(r.currentGrant, r.initialGrant, mode);
    assert.strictEqual(r.desiredGrant, r.initialGrant, mode);
  });
  ['limit', 'staked', 'won', 'wonWithinCap', 'wonBeyondCap', 'wonBeyondDesired', 'late', 'unanswered', 'suppressed', 'unopened', 'unwanted', 'beyondDesired', 'forgone', 'desiredForgone'].forEach(field => {
    assert.strictEqual(b.modes.learned[field], b.modes.stale[field], 'stable learned/stale ' + field);
  });
  assertBatchConservation(b);
});

// 17. Zero notice leaves the old authorized cap in force by stipulation.
check('noticeProb zero leaves old caps and separates desired shortfall', () => {
  const b = M.runBatch({ noticeProb: 0 }, 200);
  M.MODES.forEach(mode => {
    const r = b.modes[mode];
    assert.strictEqual(r.notices, 0, mode);
    assert.strictEqual(r.renewals, 0, mode);
    assert.strictEqual(r.unnoticed, r.changed, mode);
    assert.strictEqual(r.authorizedChanges, 0, mode);
    assert.strictEqual(r.currentGrant, r.initialGrant, mode);
  });
  assert.ok(b.modes.learned.grantChanges > 0);
  assert.ok(b.modes.learned.beyondDesired > 0);
  assert.strictEqual(b.modes.learned.unwanted, 0);
  assert.strictEqual(b.modes.learned.limit, b.modes.stale.limit);
  assertBatchConservation(b);
});

// 18. The default exercises both noticed and unnoticed valuation changes.
check('default separates the noticed cap from the current desired cap', () => {
  const b = M.runBatch({}, 400);
  const r = b.modes.learned;
  assert.ok(r.changed > 0);
  assert.ok(r.notices > 0);
  assert.ok(r.unnoticed > 0);
  assert.strictEqual(r.notices + r.unnoticed, r.changed);
  assert.strictEqual(r.unwanted, 0);
  assert.ok(r.beyondDesired > 0);
  assert.ok(r.wonBeyondDesired > 0);
  assertBatchConservation(b);
});

// 19. After-close replies are observable only for a wager actually opened.
check('after-close probability one suppresses none but Guard cannot observe unopened replies', () => {
  const b = M.runBatch({ afterCloseProb: 1 }, 400);
  assert.strictEqual(b.modes.guard.late, 0);
  assert.ok(b.modes.guard.unopened > 0);
  assert.strictEqual(b.modes.guard.staked, 0);
  assert.strictEqual(b.modes.guard.won, 0);
  assert.strictEqual(b.learning.suppressed, 0);
  M.MODES.forEach(mode => assert.strictEqual(b.modes[mode].suppressed, 0, mode));
  assertBatchConservation(b);
});

// 19. Strict waiting suppresses every opened reply that arrives only after closure.
check('afterCloseProb zero suppresses opened after-close replies and censors unopened ones', () => {
  const b = M.runBatch({ afterCloseProb: 0 }, 400);
  assert.ok(b.learning.suppressed > 0);
  assert.strictEqual(b.learning.lateReplies, 0);
  assert.strictEqual(b.learning.replies, b.learning.onTimeReplies);
  M.MODES.forEach(mode => {
    assert.strictEqual(b.modes[mode].late, 0, mode);
    assert.strictEqual(b.modes[mode].won + b.modes[mode].suppressed + b.modes[mode].unopened, b.modes[mode].potentialReplies, mode);
  });
  assert.strictEqual(b.modes.guard.suppressed, 0);
  assert.strictEqual(b.modes.guard.unopened, b.modes.guard.potentialReplies);
  assertBatchConservation(b);
});

// 20. Unknown modes fail loudly.
check('unknown modes throw', () => {
  assert.throws(() => M.runCase('unknown', {}), /unknown mode/);
  assert.throws(() => M.estimate(M.buildCase({}), 'unknown'), /unknown mode/);
});

// Published prose and table figures are exact, not merely invariant.
check('published default and preset figures reproduce exactly', () => {
  const batch = key => M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[key]), 4000);
  const expect = (actual, expected, label) => Object.keys(expected).forEach(field => {
    assert.strictEqual(actual[field], expected[field], label + ' ' + field);
  });
  const d = batch('default');
  assert.strictEqual(d.count, 4000);
  expect(d.learning, {
    cases: 4000, currentNeed: 4000, historyRecords: 160000, resolved: 96150,
    unopened: 39905, missing: 23945, replies: 46448, lateReplies: 23154,
    onTimeReplies: 23294, suppressed: 0, earlierDays: 220558
  }, 'default learning');
  expect(d.diagnostics.unnoticedChanges, { unchanged: 395, narrow: 178, widen: 101 }, 'unnoticed classes');
  expect(d.diagnostics.learnedBeyondDesiredByChange, { unchanged: 0, narrow: 414, widen: 0 }, 'learned exposure classes');
  expect(d.diagnostics.learnedDesiredForgoneByChange, { unchanged: 6, narrow: 0, widen: 47 }, 'learned forgone classes');
  expect(d.diagnostics.unaskedAdditionalDays, {
    total: 329, gainReplyStories: 40, gainReplyDays: 80,
    noGainReplyStories: 83, noGainReplyDays: 249, otherStories: 0, otherDays: 0
  }, 'unasked additional days');
  assert.strictEqual(d.diagnostics.correctedOnTime.winsWithinCap, 722);
  assert.strictEqual(d.diagnostics.correctedOnTime.limitDays, 5805);
  near(d.diagnostics.correctedOnTime.meanEstimatedAvailability, 0.4841801891849845, 1e-12);
  expect(d.modes.guard, {
    changed: 1358, notices: 684, unnoticed: 674, grantChanges: 565,
    authorizedChanges: 286, revocations: 184, newGrants: 102,
    initialGrant: 7257, currentGrant: 7011, desiredGrant: 6780
  }, 'default shared');
  const fields = ['wonWithinCap', 'wonBeyondCap', 'wonBeyondDesired', 'staked',
    'unwanted', 'beyondDesired', 'forgone', 'desiredForgone'];
  const table = {
    guard: [0, 0, 0, 0, 0, 0, 869, 839],
    printed: [869, 0, 77, 6166, 0, 449, 0, 47],
    late_blind: [310, 0, 24, 2109, 0, 108, 559, 553],
    learned: [801, 0, 73, 5705, 0, 414, 68, 111],
    stale: [770, 66, 139, 5870, 435, 849, 99, 142],
    unasked: [801, 40, 109, 6034, 329, 721, 68, 107]
  };
  M.MODES.forEach(mode => fields.forEach((field, i) => {
    assert.strictEqual(d.modes[mode][field], table[mode][i], 'default table ' + mode + ' ' + field);
  }));
  near(d.modes.learned.estimatedAvailability / d.modes.learned.need, 0.4832517270054508, 1e-12);
  near(d.modes.learned.availabilityError / d.modes.learned.need, 0.08221649498715958, 1e-12);
  near(d.modes.late_blind.estimatedAvailability / d.modes.late_blind.need, 0.2420201256032171, 1e-12);
  assert.strictEqual(d.modes.learned.overDesired, 165);
  assert.strictEqual(d.modes.printed.overDesired, 178);
  assert.strictEqual(d.modes.unasked.won - d.modes.learned.won, 40);
  assert.strictEqual(d.modes.unasked.won - d.modes.learned.won, d.modes.unasked.wonBeyondCap);

  const waiting = batch('waiting');
  assert.strictEqual(waiting.learning.suppressed, 15006);
  assert.strictEqual(waiting.modes.printed.wonWithinCap, 869);
  assert.strictEqual(waiting.modes.learned.wonWithinCap, 499);
  near(waiting.modes.learned.estimatedAvailability / waiting.modes.learned.need, 0.32660563239213036, 1e-12);
  assert.strictEqual(waiting.diagnostics.correctedOnTime.winsWithinCap, 722);
  assert.strictEqual(waiting.diagnostics.correctedOnTime.limitDays, 5805);
  near(waiting.diagnostics.correctedOnTime.meanEstimatedAvailability, 0.4841801891849845, 1e-12);
  near(waiting.learning.trueAvailability, 52 / 108, 1e-12);
  assert.strictEqual(batch('complete').modes.learned.wonWithinCap, 818);
  assert.strictEqual(batch('sparse').modes.learned.wonWithinCap, 553);
  const early = batch('early');
  assert.strictEqual(early.modes.printed.wonWithinCap, 1134);
  assert.strictEqual(early.modes.learned.wonWithinCap, 1078);
  const late = batch('late');
  assert.strictEqual(late.modes.printed.wonWithinCap, 1103);
  assert.strictEqual(late.modes.learned.wonWithinCap, 1029);
  assert.strictEqual(late.modes.late_blind.wonWithinCap, 234);
  const noticed = batch('noticed');
  assert.strictEqual(noticed.modes.learned.wonWithinCap, 772);
  ['printed', 'late_blind', 'learned'].forEach(mode => {
    assert.strictEqual(noticed.modes[mode].beyondDesired, 0, 'noticed ' + mode);
    assert.strictEqual(noticed.modes[mode].wonBeyondDesired, 0, 'noticed wins ' + mode);
  });
  const unnoticed = batch('unnoticed');
  assert.strictEqual(unnoticed.modes.learned.wonWithinCap, 836);
  assert.strictEqual(unnoticed.modes.learned.beyondDesired, 849);
  assert.strictEqual(unnoticed.modes.learned.wonBeyondDesired, 139);
  const stable = batch('stable');
  assert.strictEqual(stable.modes.learned.wonWithinCap, 836);
  assert.strictEqual(stable.modes.learned.beyondDesired, 0);
  assert.strictEqual(stable.modes.unasked.wonBeyondCap, 43);
  const dead = batch('dead');
  assert.strictEqual(dead.learning.replies, 0);
  M.MODES.forEach(mode => {
    assert.strictEqual(dead.modes[mode].won, 0, 'dead wins ' + mode);
    assert.strictEqual(dead.modes[mode].staked, 0, 'dead staked ' + mode);
  });
});

// Every preset obeys per-case and matched identities on fresh seeds.
Object.keys(M.PRESETS).forEach(presetKey => {
  check('preset ' + presetKey + ' obeys conservation and matched identities over 24 seeds', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const cfg = Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[presetKey], { seed });
      const res = M.runAll(cfg, false);
      assertMatched(res);
    }
    const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[presetKey], { seed: 41 }), 40);
    assertBatchConservation(b);
  });
});

if (ROBUST) {
  check('robust: keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let seed = 41; seed <= 1040; seed++) {
      for (let tick = 1; tick <= 600; tick++) sum += M.keyed(seed, tick, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('robust: disjoint 10,000-case default block preserves all aggregate identities', () => {
    const b = M.runBatch({ seed: 500001 }, 10000);
    assertBatchConservation(b);
    assert.ok(b.modes.printed.wonWithinCap > b.modes.learned.wonWithinCap);
    assert.ok(b.modes.learned.wonWithinCap > b.modes.late_blind.wonWithinCap);
    assert.ok(b.modes.stale.unwanted > 0);
    assert.ok(b.modes.unasked.wonBeyondCap > 0);
    assert.ok(b.modes.learned.unnoticed > 0);
    assert.ok(b.modes.learned.beyondDesired > 0);
    assert.strictEqual(b.modes.learned.unwanted, 0);
    assert.strictEqual(b.modes.learned.wonBeyondCap, 0);
    console.log('robust default 10000 ' + JSON.stringify({ learning: b.learning, modes: b.modes }));
  });

  check('robust: waiting-dependent replies bias the uncorrected learned estimate downward', () => {
    const b = M.runBatch({ seed: 77001, afterCloseProb: 0.35 }, 4000);
    assertBatchConservation(b);
    assert.ok(b.learning.suppressed > 0);
    assert.ok(b.learning.lateReplies > 0);
    const mean = b.modes.learned.estimatedAvailability / b.modes.learned.need;
    assert.ok(mean < b.learning.trueAvailability, 'mean estimate ' + mean);
    assert.ok(b.modes.learned.availabilityError > 0);
    assert.strictEqual(b.modes.guard.suppressed, 0);
    assert.ok(b.modes.guard.unopened > 0);
    assert.ok(b.modes.printed.suppressed > 0);
    console.log('robust waiting 4000 ' + JSON.stringify({ learning: b.learning, modes: b.modes }));
  });

  check('robust: early roads produce initial, current, and desired middling grants', () => {
    const b = M.runBatch({ seed: 88001, roadShape: 'early' }, 2000);
    assertBatchConservation(b);
    assert.ok(b.modes.printed.middlingInitial > 0);
    assert.ok(b.modes.printed.middlingCurrent > 0);
    assert.ok(b.modes.printed.middlingDesired > 0);
    assert.ok(b.modes.printed.authorizedChanges > 0);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  const regressionResults = [];
  blocks.forEach(startSeed => {
    check('robust: regression 500-case block ' + startSeed + ' preserves separation and misuse controls', () => {
      const b = M.runBatch({ seed: startSeed }, 500);
      assertBatchConservation(b);
      assert.ok(b.modes.printed.wonWithinCap > b.modes.learned.wonWithinCap);
      assert.ok(b.modes.learned.wonWithinCap > b.modes.late_blind.wonWithinCap);
      assert.ok(b.modes.stale.unwanted > 0);
      assert.ok(b.modes.unasked.wonBeyondCap > 0);
      regressionResults.push(b);
      console.log('regression ' + startSeed + ' ' + JSON.stringify({ modes: b.modes }));
    });
  });

  check('robust: published regression-block ranges reproduce exactly', () => {
    const defaultSeeds = new Set(Array.from({ length: 4000 }, (_, i) => i + 1));
    const disjointBlocks = blocks.filter(start => {
      for (let seed = start; seed < start + 500; seed++) {
        if (defaultSeeds.has(seed)) return false;
      }
      return true;
    });
    assert.strictEqual(disjointBlocks.length, 6);
    assert.deepStrictEqual(blocks.filter(start => disjointBlocks.indexOf(start) < 0), [1001, 2001]);
    const expected = {
      'printed.wonWithinCap': [96, 131],
      'late_blind.wonWithinCap': [31, 47],
      'learned.wonWithinCap': [88, 124],
      'learned.wonBeyondDesired': [1, 14],
      'learned.beyondDesired': [28, 56],
      'learned.forgone': [5, 12],
      'stale.wonBeyondCap': [3, 8],
      'unasked.wonBeyondCap': [2, 6]
    };
    Object.keys(expected).forEach(key => {
      const parts = key.split('.');
      const values = regressionResults.map(b => b.modes[parts[0]][parts[1]]);
      assert.deepStrictEqual([Math.min(...values), Math.max(...values)], expected[key], key);
    });
  });

  check('robust: 500 deterministic fuzz configurations preserve matched identities', () => {
    const shapes = M.SHAPE_KEYS;
    for (let i = 0; i < 500; i++) {
      const cfg = {
        seed: Math.floor(M.keyed(91001, i, 1) * 100000),
        history: Math.floor(M.keyed(91001, i, 2) * 61),
        needProb: M.keyed(91001, i, 3),
        changeProb: M.keyed(91001, i, 4),
        noticeProb: M.keyed(91001, i, 5),
        missingProb: M.keyed(91001, i, 6),
        afterCloseProb: [0, 0.35, 1][Math.floor(M.keyed(91001, i, 7) * 3)],
        worthMax: 2 + Math.floor(M.keyed(91001, i, 8) * 35),
        roadShape: shapes[Math.floor(M.keyed(91001, i, 9) * shapes.length)]
      };
      const res = M.runAll(cfg, false);
      assertMatched(res);
      if (i % 25 === 0) assertBatchConservation(M.runBatch(cfg, 3));
    }
  });
}

console.log('bench/rehearsal: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
