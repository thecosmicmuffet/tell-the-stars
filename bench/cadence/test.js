'use strict';

const assert = require('assert');
const M = require('./model.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

// Physical and request dynamics, excluding the intentional notice-label and
// cost-decomposition differences between ordinary closure and paid absence.
function dynamics(w) {
  return {
    A: {
      finalStore: w.A.finalStore,
      final50: w.A.final50,
      cargoSown: w.A.cargoSown,
      cargoRooted: w.A.cargoRooted,
      cargoRotted: w.A.cargoRotted,
      reqsSent: w.A.reqsSent,
      reqsAnswered: w.A.reqsAnswered,
      reqsCrossed: w.A.reqsCrossed,
      reqsHitSilent: w.A.reqsHitSilent,
      reqCostPaid: w.A.reqCostPaid
    },
    B: {
      finalStore: w.B.finalStore,
      final50: w.B.final50,
      answersGiven: w.B.answersGiven,
      noticeCostPaid: w.B.noticeCostPaid,
      upkeepPaid: w.B.upkeepPaid
    }
  };
}

// 1. Receiver break-even and mass independence.
check('receiver floor is 11/26', () => {
  near(M.FLOOR, 11 / 26, 1e-12);
});

[1, 3, 6, 14].forEach((mass) => {
  check('expected receiver delta has the right sign at mass ' + mass, () => {
    near(M.expectedReceiverDelta(M.FLOOR, mass), 0, 1e-12);
    assert.ok(M.expectedReceiverDelta(M.FLOOR - 0.01, mass) < 0);
    assert.ok(M.expectedReceiverDelta(M.FLOOR + 0.01, mass) > 0);
  });
});

// 2. Forecast analytics.
check('ticksToFloor handles floor, unreachable targets, and exact rates', () => {
  assert.strictEqual(M.ticksToFloor(M.FLOOR, 0.62, 0.012), 0);
  assert.strictEqual(M.ticksToFloor(0.75, 0.62, 0.012), 0);
  assert.strictEqual(M.ticksToFloor(0.30, 0.42, 0.012), Infinity);
  assert.strictEqual(M.ticksToFloor(0.30, M.FLOOR, 0.012), Infinity);
  assert.strictEqual(M.ticksToFloor(0.30, 0.62, 0), Infinity);
  assert.strictEqual(M.ticksToFloor(0.20, 0.60, 0.5), 2);
});

check('ticksToFloor satisfies the exact bracket property', () => {
  [0.10, 0.25, 0.35, 0.42].forEach((est) => {
    const k = M.ticksToFloor(est, 0.62, 0.012);
    const atK = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k);
    const atKm1 = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k - 1);
    assert.ok(atK >= M.FLOOR - 1e-12);
    assert.ok(atKm1 < M.FLOOR + 1e-12);
  });
});

// 3. Configuration and policy factorial.
check('normalizeConfig preserves explicit zeros and false booleans', () => {
  const c = M.normalizeConfig({
    seed: 0,
    startA: 0,
    startB: 0,
    fallowRate: 0,
    biasA: 0,
    biasB: 0,
    offerEveryA: 0,
    canPetitionA: false,
    petitionEvery: 0,
    maxCadence: 0,
    revisableB: 0,
    withdrawRate: 0,
    announceWithdraw: false,
    reqCost: 0,
    ansCost: 0,
    withdrawCost: 0,
    absenceCost: 0,
    upkeepCost: 0,
    errBound: 0,
    carrierLag: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.startA, 0);
  assert.strictEqual(c.fallowRate, 0);
  assert.strictEqual(c.offerEveryA, 0);
  assert.strictEqual(c.canPetitionA, false);
  assert.strictEqual(c.petitionEvery, 0);
  assert.strictEqual(c.maxCadence, 1);
  assert.strictEqual(c.announceWithdraw, false);
  assert.strictEqual(c.absenceCost, 0);
  assert.strictEqual(c.carrierLag, 0);
});

check('policy flags form the intended two-by-two factorial', () => {
  const cfg = M.normalizeConfig({});
  assert.deepStrictEqual(M.policyFlags('fixed', cfg), { lag: 5, adaptive: false, publishAbsence: false });
  assert.deepStrictEqual(M.policyFlags('backoff', cfg), { lag: 5, adaptive: true, publishAbsence: false });
  assert.deepStrictEqual(M.policyFlags('absent', cfg), { lag: 5, adaptive: false, publishAbsence: true });
  assert.deepStrictEqual(M.policyFlags('declared', cfg), { lag: 5, adaptive: true, publishAbsence: true });
  assert.throws(() => M.policyFlags('unknown', cfg), /Unknown mode/);
});

// 4. Zero-offer analytical fallow curve.
check('zero-offer ground follows exact fallow relaxation', () => {
  const ticks = 100;
  const res = M.runWorld('fixed', {
    ticks: ticks,
    startA: 0.20,
    startB: 0.80,
    fallowA: 0.62,
    fallowB: 0.30,
    fallowRate: 0.012,
    offerEveryA: 0,
    canPetitionA: false
  });
  near(res.A.finalStore, 0.62 - 0.42 * Math.pow(1 - 0.012, ticks), 1e-12);
  near(res.B.finalStore, 0.30 + 0.50 * Math.pow(1 - 0.012, ticks), 1e-12);
  assert.strictEqual(res.A.reqsSent, 0);
  assert.strictEqual(res.B.ticketsOpened, 0);
});

// 5. Steadfast absence is a control, not a paid withdrawal.
check('steadfast absence is identical across all four worlds', () => {
  const res = M.runAll({
    seed: 27,
    ticks: 30,
    startA: 0.60,
    startB: 0.30,
    biasB: 0,
    fallowRate: 0,
    revisableB: 0,
    withdrawRate: 0,
    offerEveryA: 6,
    carrierLag: 5
  });
  const base = dynamics(res.fixed);
  M.MODES.forEach((mode) => {
    assert.deepStrictEqual(dynamics(res[mode]), base);
    assert.strictEqual(res[mode].B.nosSteadfast, 1);
    assert.strictEqual(res[mode].B.ticketsOpened, 0);
    assert.strictEqual(res[mode].B.absencesPublished, 0);
    assert.strictEqual(res[mode].A.reqsSent, 0);
    assert.strictEqual(res[mode].A.finalView, 'absent');
    assert.strictEqual(res[mode].B.finalDoor, 'absent');
  });
});

// 6. Hand-traced open, withdrawal, request crossing, and learned cadence.
const traceConfig = {
  seed: 27,
  ticks: 30,
  startA: 0.60,
  startB: 0.30,
  biasB: -0.20,
  fallowRate: 0,
  revisableB: 1,
  offerEveryA: 6,
  canPetitionA: true,
  petitionEvery: 11,
  maxCadence: 96,
  withdrawRate: 1,
  upkeepCost: 0.0005,
  withdrawCost: 0.002,
  absenceCost: 0.002,
  reqCost: 0.006,
  ansCost: 0.004,
  errBound: 0.05,
  carrierLag: 5
};

check('hand-traced announced closure crosses a fixed request but not a learned one', () => {
  const res = M.runAll(Object.assign({}, traceConfig, { announceWithdraw: true }));
  assert.strictEqual(res.fixed.A.reqsSent, 1);
  assert.strictEqual(res.fixed.A.reqsCrossed, 1);
  assert.strictEqual(res.fixed.A.reqsHitSilent, 0);
  assert.strictEqual(res.backoff.A.reqsSent, 0);
  assert.strictEqual(res.backoff.A.cadenceBackoffs, 1);
  assert.strictEqual(res.backoff.A.cadenceEvery, 22);
  assert.strictEqual(res.backoff.A.lastCadenceReason, 'withdrawn');
  assert.strictEqual(res.absent.A.reqsSent, 1);
  assert.strictEqual(res.absent.A.reqsCrossed, 1);
  assert.strictEqual(res.absent.B.absencesPublished, 1);
  assert.strictEqual(res.absent.A.finalView, 'absent');
  assert.strictEqual(res.declared.A.reqsSent, 0);
  assert.strictEqual(res.declared.B.absencesPublished, 1);
  assert.strictEqual(res.declared.A.finalView, 'absent');
  assert.strictEqual(res.declared.A.lastCadenceReason, 'absent');
});

check('hand-traced silent closure becomes a crossed request only when absence is published', () => {
  const res = M.runAll(Object.assign({}, traceConfig, { announceWithdraw: false }));
  assert.strictEqual(res.fixed.A.reqsSent, 1);
  assert.strictEqual(res.fixed.A.reqsHitSilent, 1);
  assert.strictEqual(res.fixed.A.reqsCrossed, 0);
  assert.strictEqual(res.backoff.A.reqsSent, 1);
  assert.strictEqual(res.backoff.A.reqsHitSilent, 1);
  assert.strictEqual(res.backoff.A.cadenceBackoffs, 1);
  assert.strictEqual(res.absent.A.reqsHitSilent, 0);
  assert.strictEqual(res.absent.A.reqsCrossed, 1);
  assert.strictEqual(res.absent.B.absencesPublished, 1);
  assert.strictEqual(res.declared.A.reqsSent, 0);
  assert.strictEqual(res.declared.B.absencesPublished, 1);
});

check('a crossed absent response still teaches the declared learner', () => {
  const res = M.runWorld('declared', Object.assign({}, traceConfig, {
    seed: 1,
    ticks: 60,
    withdrawRate: 0.06,
    announceWithdraw: true
  }), true);
  assert.strictEqual(res.A.reqsSent, 1);
  assert.strictEqual(res.A.reqsCrossed, 1);
  assert.strictEqual(res.A.cadenceBackoffs, 1);
  assert.strictEqual(res.A.cadenceEvery, 22);
  assert.strictEqual(res.A.lastCadenceReason, 'absent_crossed');
  assert.strictEqual(res.B.absencesPublished, 1);
  assert.strictEqual(res.A.finalView, 'absent');
  assert.strictEqual(res.B.finalDoor, 'withdrawn');
});

// 7. Absence must be truthful and funded.
check('unfunded absence is never published', () => {
  const res = M.runAll({
    seed: 27,
    ticks: 20,
    startA: 0.60,
    startB: 0.001,
    biasB: 0,
    fallowRate: 0,
    revisableB: 1,
    offerEveryA: 6,
    petitionEvery: 11,
    withdrawRate: 1,
    upkeepCost: 0,
    absenceCost: 0.005,
    withdrawCost: 0.005,
    announceWithdraw: true,
    carrierLag: 0
  });
  M.MODES.forEach((mode) => {
    assert.strictEqual(res[mode].B.absencesPublished, 0);
    assert.notStrictEqual(res[mode].A.finalView, 'absent');
    assert.strictEqual(res[mode].A.reqsHitSilent, 1);
  });
  assert.strictEqual(res.absent.B.absencesUnfunded, 1);
  assert.strictEqual(res.declared.B.absencesUnfunded, 1);
  assert.strictEqual(res.absent.B.withdrawalsUnfunded, 1);
});

check('zero-cost absence is allowed and preserves the true withdrawn door', () => {
  const res = M.runAll({
    seed: 27,
    ticks: 7,
    startA: 0.60,
    startB: 0.30,
    biasB: 0,
    fallowRate: 0,
    revisableB: 1,
    offerEveryA: 6,
    petitionEvery: 11,
    withdrawRate: 1,
    upkeepCost: 0,
    absenceCost: 0,
    withdrawCost: 0.002,
    announceWithdraw: false,
    carrierLag: 0
  });
  ['absent', 'declared'].forEach((mode) => {
    assert.strictEqual(res[mode].B.absencesPublished, 1);
    assert.strictEqual(res[mode].B.absenceCostPaid, 0);
    assert.strictEqual(res[mode].A.finalView, 'absent');
    assert.strictEqual(res[mode].B.finalDoor, 'withdrawn');
  });
  ['fixed', 'backoff'].forEach((mode) => {
    assert.strictEqual(res[mode].B.absencesPublished, 0);
    assert.strictEqual(res[mode].A.finalView, 'live');
    assert.strictEqual(res[mode].B.finalDoor, 'withdrawn');
  });
});

// 8. Determinism.
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG);
  const r2 = M.runAll(M.DEFAULT_CONFIG);
  assert.deepStrictEqual(r1, r2);
});

// 9. Conservation, bounds, and rate/state identity for every preset and mode.
Object.keys(M.PRESETS).forEach((presetKey) => {
  const res = M.runAll(M.PRESETS[presetKey]);
  M.MODES.forEach((mode) => {
    const w = res[mode];
    const cfg = w.config;

    check(presetKey + '/' + mode + ': bounds, states, delta, and signed rate identity', () => {
      assert.strictEqual(w.series.length, cfg.ticks);
      const views = ['open', 'live', 'absent', 'withdrawn', 'closed', 'spent', 'unfunded'];
      const doors = ['open', 'absent', 'live', 'withdrawn', 'lapsed', 'spent', 'expired', 'unfunded'];
      for (let i = 0; i < w.series.length; i++) {
        const row = w.series[i];
        const prevA = i === 0 ? cfg.startA : w.series[i - 1].storeA;
        const prevB = i === 0 ? cfg.startB : w.series[i - 1].storeB;
        assert.ok(row.storeA >= 0 && row.storeA <= M.MAX_STORE);
        assert.ok(row.storeB >= 0 && row.storeB <= M.MAX_STORE);
        assert.ok(views.indexOf(row.viewAofB) !== -1);
        assert.ok(doors.indexOf(row.doorB) !== -1);
        near(row.deltaA, row.storeA - M.FLOOR, 1e-12);
        near(row.deltaB, row.storeB - M.FLOOR, 1e-12);
        near(row.rateA, row.storeA - prevA, 1e-12);
        near(row.rateB, row.storeB - prevB, 1e-12);
        assert.ok(row.cadenceEvery >= cfg.petitionEvery || cfg.petitionEvery === 0);
        assert.ok(row.cadenceEvery <= cfg.maxCadence);
      }
    });

    check(presetKey + '/' + mode + ': cargo, ticket, request, answer, and cost conservation', () => {
      const a = w.A;
      const b = w.B;
      assert.strictEqual(a.cargoSown, a.cargoRooted + a.cargoRotted + a.cargoInFlight);
      assert.strictEqual(
        b.ticketsOpened,
        b.liveNow + b.ticketsExpired + b.answersUnfunded + b.ticketsSpent + b.ticketsLapsed + b.ticketsWithdrawn
      );
      assert.strictEqual(b.ticketsWithdrawn, b.withdrawalsAnnounced + b.withdrawalsSilent + b.withdrawalsUnfunded);
      assert.ok(b.absencesPublished <= b.withdrawalsAnnounced);
      assert.ok(b.absencesUnfunded <= b.ticketsWithdrawn);
      assert.strictEqual(
        a.reqsSent,
        a.reqsInFlight + a.reqsAnswered + b.answersUnfunded + a.reqsCrossed +
          a.reqsHitSilent + a.reqsHitLapsed + a.reqsMissedExpired + a.reqsMissedClosed
      );
      assert.strictEqual(a.reqsAnswered, b.answersGiven);
      assert.strictEqual(b.answersGiven, b.appealsOpened + b.appealsAmended);
      near(a.cargoDrawPaid, a.cargoSown * M.CARGO_DRAW, 1e-9);
      near(a.reqCostPaid, a.reqsSent * cfg.reqCost, 1e-9);
      near(b.ansCostPaid, b.answersGiven * cfg.ansCost, 1e-9);
      near(b.upkeepPaid, b.upkeepTicks * cfg.upkeepCost, 1e-9);
      near(b.withdrawCostPaid, (b.withdrawalsAnnounced - b.absencesPublished) * cfg.withdrawCost, 1e-9);
      near(b.absenceCostPaid, b.absencesPublished * cfg.absenceCost, 1e-9);
      near(b.noticeCostPaid, b.upkeepPaid + b.withdrawCostPaid + b.absenceCostPaid, 1e-9);
      if (!w.flags.publishAbsence) {
        assert.strictEqual(b.absencesPublished, 0);
        assert.strictEqual(b.absenceCostPaid, 0);
      }
      if (w.flags.lag === 0) assert.strictEqual(a.reqsCrossed, 0);
      if (!w.flags.adaptive) {
        assert.strictEqual(a.cadenceBackoffs, 0);
        assert.strictEqual(a.cadenceEvery, cfg.petitionEvery);
      }
    });
  });
});

// 10. Exact equivalence when ordinary closure is already announced and both
// publication fees are equal. Store and event trajectories are compared tick by
// tick. Only labels, cost decomposition, and cadence bookkeeping may differ.
['crossing', 'instant'].forEach((presetKey) => {
  check(presetKey + ': announced closure makes paid absence dynamically redundant over 24 fields', () => {
    for (let i = 0; i < 24; i++) {
      const cfg = Object.assign({}, M.PRESETS[presetKey], { seed: 27 + i * 7 });
      const fixed = M.runWorld('fixed', cfg, true);
      const absent = M.runWorld('absent', cfg, true);
      const backoff = M.runWorld('backoff', cfg, true);
      const declared = M.runWorld('declared', cfg, true);
      assert.deepStrictEqual(dynamics(absent), dynamics(fixed));
      assert.deepStrictEqual(dynamics(declared), dynamics(backoff));
      for (let t = 0; t < fixed.series.length; t++) {
        assert.strictEqual(absent.series[t].storeA, fixed.series[t].storeA);
        assert.strictEqual(absent.series[t].storeB, fixed.series[t].storeB);
        assert.strictEqual(absent.series[t].evtA, fixed.series[t].evtA);
        assert.strictEqual(absent.series[t].evtB, fixed.series[t].evtB);
        assert.strictEqual(declared.series[t].storeA, backoff.series[t].storeA);
        assert.strictEqual(declared.series[t].storeB, backoff.series[t].storeB);
        assert.strictEqual(declared.series[t].evtA, backoff.series[t].evtA);
        assert.strictEqual(declared.series[t].evtB, backoff.series[t].evtB);
      }
    }
  });
});

// 11. Exact 24-field headline figures. Seeds are 27 + 7i, as in notice.
check('24-field crossing figures are exact', () => {
  const b = M.runBatch(M.PRESETS.crossing, 24);
  const f = b.modes.fixed;
  const a = b.modes.absent;
  const back = b.modes.backoff;
  const d = b.modes.declared;
  assert.strictEqual(b.count, 24);
  assert.strictEqual(b.seedStep, 7);
  [f, a].forEach((x) => {
    assert.strictEqual(x.reqsSent, 115);
    assert.strictEqual(x.reqsCrossed, 31);
    assert.strictEqual(x.answersGiven, 41);
    assert.strictEqual(x.cargoRooted, 903);
    assert.strictEqual(x.split, 21);
    assert.strictEqual(x.drained, 19);
    assert.strictEqual(x.bothReady, 1);
    near(x.sumFinal50A, 8.259672529542785, 1e-12);
    near(x.sumFinal50B, 20.820787415104004, 1e-12);
  });
  assert.strictEqual(f.absencesPublished, 0);
  assert.strictEqual(a.absencesPublished, 61);
  [back, d].forEach((x) => {
    assert.strictEqual(x.reqsSent, 62);
    assert.strictEqual(x.reqsCrossed, 15);
    assert.strictEqual(x.answersGiven, 23);
    assert.strictEqual(x.cargoRooted, 874);
    assert.strictEqual(x.split, 23);
    assert.strictEqual(x.drained, 17);
    near(x.sumFinal50A, 7.98378698509847, 1e-12);
    near(x.sumFinal50B, 22.03269930304214, 1e-12);
  });
  assert.strictEqual(back.cadenceBackoffs, 84);
  assert.strictEqual(d.cadenceBackoffs, 15);
  assert.strictEqual(back.absencesPublished, 0);
  assert.strictEqual(d.absencesPublished, 69);
});

check('24-field silent-closure figures are exact', () => {
  const b = M.runBatch(M.PRESETS.silent, 24);
  const f = b.modes.fixed;
  const back = b.modes.backoff;
  const a = b.modes.absent;
  const d = b.modes.declared;
  assert.strictEqual(f.reqsSent, 132);
  assert.strictEqual(f.reqsHitSilent, 47);
  assert.strictEqual(f.answersGiven, 43);
  assert.strictEqual(f.cargoRooted, 909);
  assert.strictEqual(f.split, 22);
  assert.strictEqual(f.drained, 20);
  near(f.sumFinal50A, 8.057443832525117, 1e-12);
  near(f.sumFinal50B, 21.512629858405568, 1e-12);
  near(f.reqCostPaid, 0.7920000000000001, 1e-12);
  near(f.ansCostPaid, 0.172, 1e-12);
  near(f.noticeCostPaid, 0.4940000000000004, 1e-12);
  assert.strictEqual(back.reqsSent, 96);
  assert.strictEqual(back.reqsHitSilent, 42);
  assert.strictEqual(back.answersGiven, 18);
  assert.strictEqual(back.cargoRooted, 886);
  assert.strictEqual(back.split, 23);
  assert.strictEqual(back.drained, 19);
  near(back.sumFinal50A, 7.873650146147026, 1e-12);
  near(back.sumFinal50B, 22.112857419476352, 1e-12);
  assert.strictEqual(a.reqsSent, 115);
  assert.strictEqual(a.reqsCrossed, 31);
  assert.strictEqual(a.reqsHitSilent, 0);
  assert.strictEqual(a.answersGiven, 41);
  assert.strictEqual(a.cargoRooted, 903);
  assert.strictEqual(a.absencesPublished, 61);
  near(a.reqCostPaid, 0.6900000000000002, 1e-12);
  near(a.ansCostPaid, 0.164, 1e-12);
  near(a.noticeCostPaid, 0.6010000000000003, 1e-12);
  near(back.reqCostPaid, 0.5760000000000001, 1e-12);
  near(back.ansCostPaid, 0.072, 1e-12);
  near(back.noticeCostPaid, 0.5125000000000004, 1e-12);
  near(d.reqCostPaid, 0.3720000000000001, 1e-12);
  near(d.ansCostPaid, 0.092, 1e-12);
  near(d.noticeCostPaid, 0.6875000000000004, 1e-12);
  assert.strictEqual(d.reqsSent, 62);
  assert.strictEqual(d.reqsCrossed, 15);
  assert.strictEqual(d.reqsHitSilent, 0);
  assert.strictEqual(d.answersGiven, 23);
  assert.strictEqual(d.cargoRooted, 874);
  assert.strictEqual(d.absencesPublished, 69);
  assert.strictEqual(d.cadenceBackoffs, 15);
});

check('24-field instant and thin-ground controls are exact', () => {
  const instant = M.runBatch(M.PRESETS.instant, 24);
  assert.strictEqual(instant.modes.fixed.cargoRooted, 876);
  assert.strictEqual(instant.modes.backoff.cargoRooted, 876);
  assert.strictEqual(instant.modes.fixed.reqsSent, 61);
  assert.strictEqual(instant.modes.backoff.reqsSent, 35);
  assert.strictEqual(instant.modes.fixed.answersGiven, 61);
  assert.strictEqual(instant.modes.backoff.answersGiven, 35);
  assert.strictEqual(instant.modes.fixed.drained, 18);
  assert.strictEqual(instant.modes.backoff.drained, 19);
  assert.strictEqual(instant.modes.absent.absencesPublished, 53);
  assert.strictEqual(instant.modes.declared.absencesPublished, 66);

  const thin = M.runBatch(M.PRESETS.upkeep, 24);
  M.MODES.forEach((mode) => {
    assert.strictEqual(thin.modes[mode].cargoRooted, 0);
    assert.strictEqual(thin.modes[mode].drained, 24);
    assert.strictEqual(thin.modes[mode].deadPairs, 0);
  });
  assert.strictEqual(thin.modes.fixed.reqsSent, 17);
  assert.strictEqual(thin.modes.backoff.reqsSent, 10);
  assert.strictEqual(thin.modes.absent.absencesPublished, 15);
  assert.strictEqual(thin.modes.declared.absencesPublished, 17);

  const steadfast = M.runBatch(M.PRESETS.steadfast, 24);
  M.MODES.forEach((mode) => {
    assert.strictEqual(steadfast.modes[mode].reqsSent, 0);
    assert.strictEqual(steadfast.modes[mode].cargoRooted, 423);
    assert.strictEqual(steadfast.modes[mode].bothReady, 5);
    assert.strictEqual(steadfast.modes[mode].split, 19);
    assert.strictEqual(steadfast.modes[mode].drained, 13);
    assert.strictEqual(steadfast.modes[mode].absencesPublished, 0);
  });
});

// 12. Optional long sensitivity run. Default CI stays fast; maintainers can
// reproduce every 1,000-field figure with CADENCE_LONG=1 node test.js.
if (process.env.CADENCE_LONG === '1') {
  check('1,000-field announced-crossing figures are exact', () => {
    const b = M.runBatch(M.PRESETS.crossing, 1000);
    const f = b.modes.fixed;
    const a = b.modes.absent;
    const back = b.modes.backoff;
    const d = b.modes.declared;
    [f, a].forEach((x) => {
      assert.strictEqual(x.reqsSent, 4761);
      assert.strictEqual(x.reqsCrossed, 1243);
      assert.strictEqual(x.answersGiven, 1794);
      assert.strictEqual(x.cargoRooted, 35340);
      assert.strictEqual(x.split, 898);
      assert.strictEqual(x.drained, 808);
      assert.strictEqual(x.bothReady, 83);
      near(x.sumFinal50A, 338.40546719714087, 1e-9);
      near(x.sumFinal50B, 886.89351768351, 1e-9);
    });
    assert.strictEqual(a.absencesPublished, 2335);
    [back, d].forEach((x) => {
      assert.strictEqual(x.reqsSent, 2747);
      assert.strictEqual(x.reqsCrossed, 693);
      assert.strictEqual(x.answersGiven, 1054);
      assert.strictEqual(x.cargoRooted, 34952);
      assert.strictEqual(x.split, 888);
      assert.strictEqual(x.drained, 795);
      assert.strictEqual(x.bothReady, 98);
      near(x.sumFinal50A, 341.5732139200819, 1e-9);
      near(x.sumFinal50B, 884.1129635263983, 1e-9);
    });
    assert.strictEqual(back.cadenceBackoffs, 3349);
    assert.strictEqual(d.cadenceBackoffs, 693);
    assert.strictEqual(d.absencesPublished, 2659);
  });

  check('1,000-field silent-closure figures are exact', () => {
    const b = M.runBatch(M.PRESETS.silent, 1000);
    const f = b.modes.fixed;
    const back = b.modes.backoff;
    const a = b.modes.absent;
    const d = b.modes.declared;
    assert.strictEqual(f.reqsSent, 5249);
    assert.strictEqual(f.reqsHitSilent, 1688);
    assert.strictEqual(f.answersGiven, 1775);
    assert.strictEqual(f.cargoRooted, 35784);
    assert.strictEqual(f.split, 897);
    assert.strictEqual(f.drained, 820);
    assert.strictEqual(f.bothReady, 71);
    near(f.sumFinal50A, 336.0202997630689, 1e-9);
    near(f.sumFinal50B, 888.8388887314526, 1e-9);
    assert.strictEqual(back.reqsSent, 4161);
    assert.strictEqual(back.reqsHitSilent, 1619);
    assert.strictEqual(back.answersGiven, 1080);
    assert.strictEqual(back.cargoRooted, 34877);
    assert.strictEqual(back.split, 880);
    assert.strictEqual(back.drained, 796);
    assert.strictEqual(back.bothReady, 98);
    near(back.sumFinal50A, 341.14254374977304, 1e-9);
    near(back.sumFinal50B, 882.2131779892964, 1e-9);
    assert.strictEqual(a.reqsSent, 4761);
    assert.strictEqual(a.reqsCrossed, 1243);
    assert.strictEqual(a.reqsHitSilent, 0);
    assert.strictEqual(a.answersGiven, 1794);
    assert.strictEqual(a.cargoRooted, 35340);
    assert.strictEqual(a.absencesPublished, 2335);
    assert.strictEqual(d.reqsSent, 2747);
    assert.strictEqual(d.reqsCrossed, 693);
    assert.strictEqual(d.answersGiven, 1054);
    assert.strictEqual(d.cargoRooted, 34952);
    assert.strictEqual(d.absencesPublished, 2659);
    assert.strictEqual(d.cadenceBackoffs, 693);
  });

  check('1,000-field instant control exposes the 24-field tie as a tie only', () => {
    const b = M.runBatch(M.PRESETS.instant, 1000);
    assert.strictEqual(b.modes.fixed.cargoRooted, 35312);
    assert.strictEqual(b.modes.backoff.cargoRooted, 35489);
    assert.strictEqual(b.modes.declared.cargoRooted, 35489);
    assert.strictEqual(b.modes.fixed.reqsSent, 2731);
    assert.strictEqual(b.modes.backoff.reqsSent, 1738);
    assert.strictEqual(b.modes.fixed.split, 901);
    assert.strictEqual(b.modes.backoff.split, 893);
    assert.strictEqual(b.modes.fixed.drained, 813);
    assert.strictEqual(b.modes.backoff.drained, 819);
    assert.strictEqual(b.modes.absent.absencesPublished, 1980);
    assert.strictEqual(b.modes.declared.absencesPublished, 2401);
  });
}

console.log('bench/cadence: ' + passed + ' checks passed' + (process.env.CADENCE_LONG === '1' ? ' (including 1,000-field runs).' : '.'));
