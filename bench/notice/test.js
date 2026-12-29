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

function stripMode(world) {
  return {
    config: world.config,
    A: world.A,
    B: world.B,
    pair: world.pair,
    series: world.series
  };
}

// 1. Exact receiver break-even floor (11/26) and mass independence
check('receiver floor is 11/26', () => {
  near(M.FLOOR, 11 / 26, 1e-12);
});

[1, 3, 6, 14].forEach((mass) => {
  check('expected receiver delta is zero at floor for mass ' + mass, () => {
    near(M.expectedReceiverDelta(M.FLOOR, mass), 0, 1e-12);
  });
  check('expected receiver delta is negative below floor for mass ' + mass, () => {
    assert.ok(M.expectedReceiverDelta(M.FLOOR - 0.01, mass) < 0);
  });
  check('expected receiver delta is positive above floor for mass ' + mass, () => {
    assert.ok(M.expectedReceiverDelta(M.FLOOR + 0.01, mass) > 0);
  });
});

// 2. ticksToFloor analytical checks
check('ticksToFloor returns 0 at or above floor', () => {
  assert.strictEqual(M.ticksToFloor(M.FLOOR, 0.62, 0.012), 0);
  assert.strictEqual(M.ticksToFloor(0.75, 0.62, 0.012), 0);
});

check('ticksToFloor returns Infinity when unreachable or rate is 0', () => {
  assert.strictEqual(M.ticksToFloor(0.30, 0.42, 0.012), Infinity);
  assert.strictEqual(M.ticksToFloor(0.30, M.FLOOR, 0.012), Infinity);
  assert.strictEqual(M.ticksToFloor(0.30, 0.62, 0), Infinity);
});

check('ticksToFloor exact for rate=0.5, target=0.60, est=0.20 (k=2)', () => {
  assert.strictEqual(M.ticksToFloor(0.20, 0.60, 0.5), 2);
});

check('ticksToFloor satisfies exact bracket property on canon fallow', () => {
  [0.10, 0.25, 0.35, 0.42].forEach((est) => {
    const k = M.ticksToFloor(est, 0.62, 0.012);
    const atK = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k);
    const atKm1 = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k - 1);
    assert.ok(atK >= M.FLOOR - 1e-12);
    assert.ok(atKm1 < M.FLOOR + 1e-12);
  });
});

// 3. normalizeConfig preserves explicit zeros and false booleans
check('normalizeConfig preserves explicit zeros and booleans', () => {
  const c = M.normalizeConfig({
    seed: 0,
    startA: 0,
    startB: 0,
    fallowRate: 0,
    biasA: 0,
    biasB: 0,
    offerEveryA: 0,
    offerEveryB: 0,
    canPetitionA: false,
    canPetitionB: false,
    petitionEvery: 0,
    revisableA: 0,
    revisableB: 0,
    withdrawRate: 0,
    reqCost: 0,
    ansCost: 0,
    reopenCost: 0,
    withdrawCost: 0,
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
  assert.strictEqual(c.withdrawRate, 0);
  assert.strictEqual(c.upkeepCost, 0);
  assert.strictEqual(c.carrierLag, 0);
});

// 4. Analytical fallow curve with zero offers
check('zero-offer ground follows exact fallow relaxation', () => {
  const ticks = 100;
  const res = M.runWorld('delayed', {
    ticks: ticks,
    startA: 0.20,
    startB: 0.80,
    fallowA: 0.62,
    fallowB: 0.30,
    fallowRate: 0.012,
    offerEveryA: 0,
    offerEveryB: 0
  });
  near(res.A.finalStore, 0.62 - 0.42 * Math.pow(1 - 0.012, ticks), 1e-12);
  near(res.B.finalStore, 0.30 + 0.50 * Math.pow(1 - 0.012, ticks), 1e-12);
  assert.strictEqual(res.pair.reqsSent, 0);
  assert.strictEqual(res.pair.ticketsOpened, 0);
});

// 5. Cross-world exact equivalence ladder
check('delayed equals priced when carrierLag=0', () => {
  const res = M.runAll({ carrierLag: 0, seed: 41 });
  assert.deepStrictEqual(stripMode(res.delayed), stripMode(res.priced));
});

check('priced equals free when upkeepCost=0 and withdrawCost=0', () => {
  const res = M.runAll({ upkeepCost: 0, withdrawCost: 0, seed: 41 });
  assert.deepStrictEqual(stripMode(res.priced), stripMode(res.free));
});

check('all five worlds are identical when withdrawRate=0, upkeepCost=0, carrierLag=0', () => {
  const res = M.runAll({ withdrawRate: 0, upkeepCost: 0, withdrawCost: 0, carrierLag: 0, seed: 41 });
  const base = stripMode(res.pinned);
  ['free', 'priced', 'delayed', 'silent'].forEach((m) => {
    assert.deepStrictEqual(stripMode(res[m]), base);
  });
});

// 6. Hand-traced deterministic mid-water crossing scenario
// Tick 6: A offers, B refuses (until=Inf), opens (1,1); open due t=11 (lag=5).
// Tick 7: B withdraws (withdrawRate=1); withdrawn due t=12 (lag=5).
// Tick 11: A receives open, petitions (11%11===0); request due t=16.
// Tick 12: A receives withdrawn.
// Tick 16: B receives request for already-withdrawn ticket -> 1 crossed in delayed, 1 silent hit in silent, 0 in priced.
check('hand-traced mid-water crossing across pinned, priced, delayed, silent', () => {
  const cfg = {
    seed: 27,
    ticks: 30,
    startA: 0.60,
    startB: 0.30,
    biasB: -0.20,
    fallowRate: 0,
    revisableB: 1,
    offerEveryA: 6,
    offerEveryB: 0,
    canPetitionA: true,
    canPetitionB: false,
    petitionEvery: 11,
    withdrawRate: 1.0,
    upkeepCost: 0.0005,
    withdrawCost: 0.002,
    reqCost: 0.006,
    ansCost: 0.004,
    errBound: 0.05,
    carrierLag: 5
  };
  const res = M.runAll(cfg);

  assert.strictEqual(res.delayed.A.reqsSent, 1);
  assert.strictEqual(res.delayed.A.reqsCrossed, 1);
  assert.strictEqual(res.delayed.B.withdrawalsAnnounced, 1);
  assert.strictEqual(res.delayed.B.answersGiven, 0);

  assert.strictEqual(res.priced.A.reqsSent, 0);
  assert.strictEqual(res.priced.A.reqsCrossed, 0);
  assert.strictEqual(res.priced.B.withdrawalsAnnounced, 1);

  assert.strictEqual(res.silent.A.reqsSent, 1);
  assert.strictEqual(res.silent.A.reqsHitSilent, 1);
  assert.strictEqual(res.silent.A.reqsCrossed, 0);
  assert.strictEqual(res.silent.B.withdrawalsSilent, 1);

  assert.strictEqual(res.pinned.B.answersGiven, 1);
  assert.strictEqual(res.pinned.B.ticketsWithdrawn, 0);
});

// 7. Hand-traced unfunded upkeep lapse and unfunded answer
check('hand-traced unfunded upkeep lapse (priced) and unfunded answer (pinned)', () => {
  const cfg = {
    seed: 27,
    ticks: 20,
    startA: 0.60,
    startB: 0.001,
    biasB: 0,
    fallowRate: 0,
    revisableB: 1,
    offerEveryA: 6,
    offerEveryB: 0,
    petitionEvery: 11,
    withdrawRate: 0,
    upkeepCost: 0.005,
    ansCost: 0.004,
    carrierLag: 0
  };
  const res = M.runAll(cfg);
  assert.strictEqual(res.priced.B.ticketsLapsed, 1);
  assert.strictEqual(res.priced.A.reqsHitLapsed, 1);
  assert.strictEqual(res.priced.B.upkeepPaid, 0);

  assert.strictEqual(res.pinned.B.ticketsLapsed, 0);
  assert.strictEqual(res.pinned.B.answersUnfunded, 1);
  assert.strictEqual(res.pinned.B.answersGiven, 0);
});

// 8. Hand-traced unfunded withdrawal notice
check('hand-traced unfunded withdrawal closes silently without notice fee', () => {
  const res = M.runWorld('priced', {
    seed: 27,
    ticks: 20,
    startA: 0.60,
    startB: 0.001,
    biasB: 0,
    fallowRate: 0,
    revisableB: 1,
    offerEveryA: 6,
    offerEveryB: 0,
    petitionEvery: 11,
    withdrawRate: 1.0,
    upkeepCost: 0,
    withdrawCost: 0.005,
    carrierLag: 0
  });
  assert.strictEqual(res.B.withdrawalsUnfunded, 1);
  assert.strictEqual(res.B.withdrawalsAnnounced, 0);
  assert.strictEqual(res.B.withdrawCostPaid, 0);
  assert.strictEqual(res.A.reqsHitSilent, 1);
});

// 9. Hand-traced steadfast absence
check('steadfast refusal leaves ticket absent across all modes', () => {
  const res = M.runAll({
    seed: 27,
    ticks: 30,
    startA: 0.60,
    startB: 0.30,
    biasB: 0,
    fallowRate: 0,
    revisableB: 0,
    offerEveryA: 6,
    offerEveryB: 0
  });
  M.MODES.forEach((m) => {
    assert.strictEqual(res[m].B.nosSteadfast, 1);
    assert.strictEqual(res[m].B.ticketsOpened, 0);
    assert.strictEqual(res[m].A.reqsSent, 0);
    assert.strictEqual(res[m].A.finalView, 'absent');
  });
});

// 10. Full determinism
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG);
  const r2 = M.runAll(M.DEFAULT_CONFIG);
  assert.deepStrictEqual(r1, r2);
});

// 11. Per-preset conservation, bounds, and rate/state identity
Object.keys(M.PRESETS).forEach((presetKey) => {
  const res = M.runAll(M.PRESETS[presetKey]);
  M.MODES.forEach((mode) => {
    const w = res[mode];
    const cfg = w.config;
    const flags = w.flags;

    check(presetKey + '/' + mode + ': bounds, delta, and signed rate identity', () => {
      assert.strictEqual(w.series.length, cfg.ticks);
      for (let i = 0; i < w.series.length; i++) {
        const row = w.series[i];
        const prevA = i === 0 ? cfg.startA : w.series[i - 1].storeA;
        const prevB = i === 0 ? cfg.startB : w.series[i - 1].storeB;
        assert.ok(row.storeA >= 0 && row.storeA <= M.MAX_STORE);
        assert.ok(row.storeB >= 0 && row.storeB <= M.MAX_STORE);
        near(row.deltaA, row.storeA - M.FLOOR, 1e-12);
        near(row.deltaB, row.storeB - M.FLOOR, 1e-12);
        near(row.rateA, row.storeA - prevA, 1e-12);
        near(row.rateB, row.storeB - prevB, 1e-12);
      }
    });

    check(presetKey + '/' + mode + ': ticket, request, gift, and cost conservation', () => {
      [[w.A, w.B], [w.B, w.A]].forEach(([s, other]) => {
        // Gift conservation
        assert.strictEqual(s.cargoSown, s.cargoRooted + s.cargoRotted + s.cargoInFlight);
        // Ticket conservation
        assert.strictEqual(
          s.ticketsOpened,
          s.liveNow + s.ticketsExpired + s.answersUnfunded + s.ticketsSpent + s.ticketsLapsed + s.ticketsWithdrawn
        );
        assert.strictEqual(
          s.ticketsWithdrawn,
          s.withdrawalsAnnounced + s.withdrawalsSilent + s.withdrawalsUnfunded
        );
        assert.strictEqual(s.answersGiven, s.appealsOpened + s.appealsAmended);
        // Request conservation (sent by s to other)
        assert.strictEqual(
          s.reqsSent,
          s.reqsInFlight +
            other.answersGiven +
            other.answersUnfunded +
            s.reqsCrossed +
            s.reqsHitSilent +
            s.reqsHitLapsed +
            s.reqsMissedExpired +
            s.reqsMissedClosed
        );
        // Cost conservation
        near(s.cargoDrawPaid, s.cargoSown * M.CARGO_DRAW, 1e-9);
        near(s.reqCostPaid, s.reqsSent * cfg.reqCost, 1e-9);
        near(s.ansCostPaid, s.answersGiven * cfg.ansCost, 1e-9);
        near(s.upkeepPaid, s.upkeepTicks * cfg.upkeepCost, 1e-9);
        near(s.withdrawCostPaid, flags.payWithdraw ? s.withdrawalsAnnounced * cfg.withdrawCost : 0, 1e-9);
        near(s.reopenCostPaid, s.reopenings * cfg.reopenCost, 1e-9);
        if (!flags.canWithdraw) assert.strictEqual(s.ticketsWithdrawn, 0);
        if (!flags.payUpkeep) assert.strictEqual(s.upkeepTicks, 0);
        if (flags.lag === 0) assert.strictEqual(s.reqsCrossed, 0);
      });
    });
  });
});

// 12. Batch runner sanity
check('runBatch aggregates 24 fields with valid counts', () => {
  const batch = M.runBatch(M.DEFAULT_CONFIG, 24);
  assert.strictEqual(batch.count, 24);
  M.MODES.forEach((m) => {
    const a = batch.modes[m];
    assert.ok(a.bothReady >= 0 && a.bothReady <= 24);
    assert.ok(a.split >= 0 && a.split <= 24);
    assert.ok(a.drained >= 0 && a.drained <= 24);
    assert.ok(a.deadPairs >= 0 && a.deadPairs <= 24);
    assert.ok(Number.isFinite(a.avgFinal50));
  });
});

// 13. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runWorld('unknown', M.DEFAULT_CONFIG), /Unknown mode/);
});

console.log('bench/notice: ' + passed + ' checks passed.');
