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

// 1. Exact receiver floor (11/26) and mass independence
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

check('ticksToFloor bracket property on canon fallow', () => {
  [0.10, 0.25, 0.35, 0.42].forEach((est) => {
    const k = M.ticksToFloor(est, 0.62, 0.012);
    const atK = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k);
    const atKm1 = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k - 1);
    assert.ok(atK >= M.FLOOR - 1e-12);
    assert.ok(atKm1 < M.FLOOR + 1e-12);
  });
});

// 3. normalizeConfig preserves explicit zeros
check('normalizeConfig preserves explicit zeros', () => {
  const c = M.normalizeConfig({
    seed: 0,
    startA: 0,
    startB: 0,
    fallowRate: 0,
    biasA: 0,
    biasB: 0,
    offerEveryA: 0,
    offerEveryB: 0,
    checkEvery: 0,
    updateGap: 0,
    updateDelta: 0,
    noCost: 0,
    postCost: 0,
    upkeepCost: 0,
    readCost: 0,
    reqCost: 0,
    ansCost: 0,
    lossRate: 0,
    wireLag: 0,
    cairnLag: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.startA, 0);
  assert.strictEqual(c.fallowRate, 0);
  assert.strictEqual(c.offerEveryA, 0);
  assert.strictEqual(c.checkEvery, 0);
  assert.strictEqual(c.updateGap, 0);
  assert.strictEqual(c.updateDelta, 0);
  assert.strictEqual(c.upkeepCost, 0);
  assert.strictEqual(c.lossRate, 0);
  assert.strictEqual(c.cairnLag, 0);
});

// 4. Analytical fallow curve with zero offers
check('zero-offer ground follows exact fallow relaxation', () => {
  const ticks = 100;
  const res = M.runWorld('author', {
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
  assert.strictEqual(res.pair.checksSent, 0);
  assert.strictEqual(res.pair.stonesPlaced, 0);
});

// 5. Cross-world exact equivalences
check('author, reader, and shared are identical when upkeepCost=0', () => {
  const res = M.runAll({ upkeepCost: 0, seed: 41 });
  const base = stripMode(res.author);
  assert.deepStrictEqual(stripMode(res.reader), base);
  assert.deepStrictEqual(stripMode(res.shared), base);
});

check('visit is invariant to cairnLag and upkeepCost', () => {
  const r1 = M.runWorld('visit', { cairnLag: 0, upkeepCost: 0, seed: 41 });
  const r2 = M.runWorld('visit', { cairnLag: 17, upkeepCost: 0.05, seed: 41 });
  // Mystic: compare behavior, not the echoed config, which differs by the inputs under test.
  const s1 = stripMode(r1), s2 = stripMode(r2);
  delete s1.config;
  delete s2.config;
  assert.deepStrictEqual(s1, s2);
});

check('cairnLag=0 and postCost=0 eliminate superseded and expired-in-transit reads', () => {
  const res = M.runAll({ cairnLag: 0, postCost: 0, seed: 41 });
  ['author', 'reader', 'shared', 'push'].forEach((m) => {
    assert.strictEqual(res[m].pair.readsSuperseded, 0);
    assert.strictEqual(res[m].pair.readsExpired, 0);
  });
});

// 6. Hand-traced replacement crossing a reading in transit
// t=1: A sends read #1 (arrives t=6, returns t=11 with 'none', freshUntil=6+13=19).
// t=12: A offers; B refuses (ownV=1, until=Inf); post v1 due t=17 (expiresAt=25).
// t=17: v1 lands on B's cairn.
// t=19: A sends read #2 (arrives t=24).
// t=20: B updates to ownV=2; post v2 due t=25 (expiresAt=33).
// t=24: read #2 arrives at cairn, copies v1 (still live); return #2 due t=29.
// t=25: v2 lands. t=28: B updates to ownV=3; post v3 due t=33.
// t=29: return #2 arrives at A with v1 < ownV (3) -> readsSuperseded=1.
check('hand-traced replacement crosses a reading at cairnLag=5 (and not at 0)', () => {
  const baseCfg = {
    seed: 27,
    ticks: 35,
    startA: 0.60,
    startB: 0.50,
    biasB: -0.20,
    fallowRate: 0,
    lossRate: 1.0,
    wireLag: 5,
    offerEveryA: 12,
    offerEveryB: 0,
    checkEvery: 12,
    freshness: 13,
    updateGap: 8,
    updateDelta: 0,
    noCost: 0,
    postCost: 0,
    upkeepCost: 0,
    readCost: 0,
    reqCost: 0,
    ansCost: 0
  };

  const lagged = M.runAll(Object.assign({}, baseCfg, { cairnLag: 5 }));
  assert.strictEqual(lagged.author.A.checksSent, 2);
  assert.strictEqual(lagged.author.A.readsReceived, 2);
  assert.strictEqual(lagged.author.A.readsEmpty, 1);
  assert.strictEqual(lagged.author.A.readsSuperseded, 1);
  assert.strictEqual(lagged.author.A.readsCurrent, 0);
  assert.strictEqual(lagged.author.A.cargoSown, 0);
  assert.strictEqual(lagged.author.B.nosIssued, 1);
  assert.strictEqual(lagged.author.B.stonesPlaced, 3);
  assert.strictEqual(lagged.author.B.stonesReplaced, 2);
  assert.strictEqual(lagged.visit.A.readsReceived, 0);
  assert.strictEqual(lagged.visit.B.nosIssued, 0);

  const instant = M.runAll(Object.assign({}, baseCfg, { cairnLag: 0 }));
  assert.strictEqual(instant.author.A.readsReceived, 2);
  assert.strictEqual(instant.author.A.readsEmpty, 1);
  assert.strictEqual(instant.author.A.readsCurrent, 1);
  assert.strictEqual(instant.author.A.readsSuperseded, 0);
});

// 7. Hand-traced upkeep lapse split across author, reader, and shared
// t=6: A offers; B (0.010) pays postCost 0.002 -> 0.008; post v1 due t=7 (expiresAt=26).
// author (0.005/t): t=7 pays (0.003), t=8 lapses -> upkeepTicks=1, stonesLapsed=1; A reads lapsed at t=24.
// reader (0.005/t from A): A funds t=7..25 -> upkeepTicks=19, stonesLapsed=0; A reads current v1 at t=24.
// shared (0.0025/t each): B funds t=7,8,9 (0.0055, 0.0030, 0.0005), lapses t=10 -> upkeepTicks=3, stonesLapsed=1.
check('hand-traced upkeep lapse separates author, reader, and shared', () => {
  const res = M.runAll({
    seed: 27,
    ticks: 25,
    startA: 0.60,
    startB: 0.010,
    biasB: 0,
    fallowRate: 0,
    lossRate: 1.0,
    wireLag: 5,
    cairnLag: 1,
    offerEveryA: 6,
    offerEveryB: 0,
    checkEvery: 6,
    freshness: 20,
    updateGap: 0,
    noCost: 0,
    postCost: 0.002,
    upkeepCost: 0.005,
    readCost: 0
  });

  assert.strictEqual(res.author.B.stonesLapsed, 1);
  assert.strictEqual(res.author.B.upkeepTicks, 1);
  assert.strictEqual(res.author.A.readsSawLapsed, 1);

  assert.strictEqual(res.reader.B.stonesLapsed, 0);
  assert.strictEqual(res.reader.B.upkeepTicks, 19);
  near(res.reader.A.upkeepPaid, 19 * 0.005, 1e-12);
  assert.strictEqual(res.reader.A.readsCurrent, 1);

  assert.strictEqual(res.shared.B.stonesLapsed, 1);
  assert.strictEqual(res.shared.B.upkeepTicks, 3);
  near(res.shared.A.upkeepPaid, 3 * 0.0025, 1e-12);
  near(res.shared.B.upkeepPaid, 3 * 0.0025, 1e-12);
});

// 8. Heavy upkeep preset actually exercises lapses in author mode
check('heavy upkeep preset produces at least one lapse in author mode', () => {
  const res = M.runWorld('author', M.PRESETS.upkeep, false);
  assert.ok(res.B.stonesLapsed >= 1, 'expected at least one lapse in author mode');
});

// 9. Dark wire preset freezes visit while cairn never wakes author
check('dark wire freezes visit at 0 rooted gifts', () => {
  const res = M.runWorld('visit', M.PRESETS.dark, false);
  assert.strictEqual(res.pair.cargoRooted, 0);
  assert.strictEqual(res.pair.answersGiven, 0);
});

// 10. Full determinism
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG);
  const r2 = M.runAll(M.DEFAULT_CONFIG);
  assert.deepStrictEqual(r1, r2);
});

// 11. Per-preset bounds, rate/state identity, and exact conservation
Object.keys(M.PRESETS).forEach((presetKey) => {
  const res = M.runAll(M.PRESETS[presetKey]);
  M.MODES.forEach((mode) => {
    const w = res[mode];
    const cfg = w.config;
    const isCairn = mode !== 'visit';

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

    check(presetKey + '/' + mode + ': gift, stone, post, check, read, and cost conservation', () => {
      [[w.A, w.B], [w.B, w.A]].forEach(([s, other]) => {
        // Gift conservation
        assert.strictEqual(s.cargoSown, s.cargoRooted + s.cargoRotted + s.cargoInFlight);
        near(s.cargoDrawPaid, s.cargoSown * M.CARGO_DRAW, 1e-9);
        near(s.noPaid, s.nosSent * cfg.noCost, 1e-9);
        near(s.postPaid, s.postsSent * cfg.postCost, 1e-9);
        near(s.ansPaid, s.answersGiven * cfg.ansCost, 1e-9);

        // Read breakdown
        assert.strictEqual(
          s.readsReceived,
          s.readsCurrent + s.readsSuperseded + s.readsExpired + s.readsEmpty
        );
        assert.strictEqual(
          s.readsEmpty,
          s.readsSawNone + s.readsSawWithdrawn + s.readsSawExpired + s.readsSawLapsed
        );

        if (isCairn) {
          assert.strictEqual(s.answersGiven, 0);
          assert.strictEqual(s.checksTimedOut, 0);
          near(s.readPaid, s.checksSent * cfg.readCost, 1e-9);
          assert.strictEqual(s.checksSent, s.readsReceived + s.readsInFlight);
          assert.strictEqual(
            s.postsSent,
            s.stonesPlaced + s.clearsApplied + s.postsInFlight + s.postsDroppedStale
          );
          assert.strictEqual(
            s.stonesPlaced,
            s.liveNow + s.stonesReplaced + s.stonesWithdrawn + s.stonesExpired + s.stonesLapsed
          );
          if (mode === 'author' || mode === 'push') {
            near(s.upkeepPaid, s.upkeepTicks * cfg.upkeepCost, 1e-9);
          } else if (mode === 'reader') {
            near(s.upkeepPaid, other.upkeepTicks * cfg.upkeepCost, 1e-9);
          } else if (mode === 'shared') {
            near(s.upkeepPaid, (s.upkeepTicks + other.upkeepTicks) * (cfg.upkeepCost / 2), 1e-9);
          }
        } else {
          assert.strictEqual(s.postsSent, 0);
          assert.strictEqual(s.stonesPlaced, 0);
          assert.strictEqual(s.upkeepPaid, 0);
          assert.strictEqual(s.readsEmpty, 0);
          near(s.readPaid, s.checksSent * cfg.reqCost, 1e-9);
          assert.strictEqual(
            s.checksSent,
            s.queriesDropped +
              other.answersUnfunded +
              other.repliesDropped +
              s.readsReceived +
              s.queriesInFlight +
              s.repliesInFlight
          );
        }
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
    assert.ok(a.nearNothingFinal >= 0 && a.nearNothingFinal <= 24);
    assert.ok(a.nearNothing50 >= 0 && a.nearNothing50 <= 24);
    assert.ok(a.drained >= 0 && a.drained <= 24);
    assert.ok(a.split >= 0 && a.split <= 24);
    assert.ok(Number.isFinite(a.avgA50) && Number.isFinite(a.avgB50));
  });
});

// 13. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runWorld('unknown', M.DEFAULT_CONFIG), /Unknown mode/);
});

console.log('bench/cairn: ' + passed + ' checks passed.');
