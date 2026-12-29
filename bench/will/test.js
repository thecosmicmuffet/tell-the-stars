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
  return { config: world.config, summary: world.summary, series: world.series };
}

// 1. Exact break-even threshold and mass cancellation
check('break-even is 0.50', () => {
  near(M.BREAK_EVEN, 0.5, 1e-12);
});

[1, 3, 6, 17].forEach((mass) => {
  check('expected delta is zero at break-even for mass ' + mass, () => {
    near(M.expectedSeedDelta(M.BREAK_EVEN, mass), 0, 1e-12);
  });
  check('expected delta is negative below break-even for mass ' + mass, () => {
    assert.ok(M.expectedSeedDelta(0.49, mass) < 0);
  });
  check('expected delta is positive above break-even for mass ' + mass, () => {
    assert.ok(M.expectedSeedDelta(0.51, mass) > 0);
  });
});

// 2. ticksToBreakeven analytical checks
check('ticksToBreakeven returns 0 at or above break-even', () => {
  assert.strictEqual(M.ticksToBreakeven(0.50, 0.62, 0.015), 0);
  assert.strictEqual(M.ticksToBreakeven(0.75, 0.62, 0.015), 0);
});

check('ticksToBreakeven returns MAX_NO when target <= break-even or rate === 0', () => {
  assert.strictEqual(M.ticksToBreakeven(0.30, 0.50, 0.015), M.MAX_NO);
  assert.strictEqual(M.ticksToBreakeven(0.30, 0.62, 0), M.MAX_NO);
});

check('ticksToBreakeven matches exact analytical formula for 0.35 -> 0.50', () => {
  assert.strictEqual(M.ticksToBreakeven(0.35, 0.62, 0.015), 54);
});

// 3. Deterministic keyed hash
check('hash01 is deterministic and bounded in [0, 1)', () => {
  for (let i = 0; i < 20; i++) {
    const a = M.hash01(27, i, 2);
    const b = M.hash01(27, i, 2);
    assert.strictEqual(a, b);
    assert.ok(a >= 0 && a < 1);
  }
});

// 4. normalizeConfig preserves explicit zero values
check('normalizeConfig preserves explicit zeros', () => {
  const c = M.normalizeConfig({
    bias: 0,
    cadence: 0,
    willRate: 0,
    keepRate: 0,
    withdrawRate: 0,
    errBound: 0,
    fallowRate: 0
  });
  assert.strictEqual(c.bias, 0);
  assert.strictEqual(c.cadence, 0);
  assert.strictEqual(c.willRate, 0);
  assert.strictEqual(c.keepRate, 0);
  assert.strictEqual(c.withdrawRate, 0);
  assert.strictEqual(c.errBound, 0);
  assert.strictEqual(c.fallowRate, 0);
});

// 5. Analytical fallow curve with cadence 0
check('zero-cadence ground follows exact fallow relaxation', () => {
  const ticks = 100;
  const t0 = 0.30;
  const target = 0.62;
  const rate = 0.015;
  const res = M.runWorld('reading', {
    ticks,
    tilth0: t0,
    fallowTarget: target,
    fallowRate: rate,
    cadence: 0
  });
  const expected = target - (target - t0) * Math.pow(1 - rate, ticks);
  near(res.summary.finalTilth, expected, 1e-12);
  assert.strictEqual(res.summary.cargoSown, 0);
  assert.strictEqual(res.summary.reviewsRun, 0);
});

// 6. Exact cross-world equivalence when extra faculties are disabled
check('willRate=0 makes sovereign identical to reading', () => {
  const res = M.runAll({ willRate: 0, bias: -0.18, seed: 41 });
  assert.deepStrictEqual(stripMode(res.sovereign), stripMode(res.reading));
});

check('keepRate=0 makes steadfast identical to sovereign', () => {
  const res = M.runAll({ keepRate: 0, bias: -0.18, seed: 41 });
  assert.deepStrictEqual(stripMode(res.steadfast), stripMode(res.sovereign));
});

check('withdrawRate=0 makes withdraw identical to sovereign', () => {
  const res = M.runAll({ withdrawRate: 0, bias: -0.18, seed: 41 });
  assert.deepStrictEqual(stripMode(res.withdraw), stripMode(res.sovereign));
});

check('withdrawRate=1 guarantees zero reviews run', () => {
  const res = M.runWorld('withdraw', { withdrawRate: 1, bias: -0.18, seed: 41 });
  assert.strictEqual(res.summary.reviewsRun, 0);
  near(res.summary.reviewCostPaid, 0, 1e-12);
});

// 7. Extreme optimism blindness in reading mode
check('bias=+0.55 prevents reading mode from ever issuing a no or running a review', () => {
  const res = M.runWorld('reading', { bias: 0.55, tilth0: 0.20, ticks: 300 });
  assert.strictEqual(res.summary.nosReading, 0);
  assert.strictEqual(res.summary.nosWill, 0);
  assert.strictEqual(res.summary.reviewsRun, 0);
});

// 8. Full determinism
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG);
  const r2 = M.runAll(M.DEFAULT_CONFIG);
  assert.strictEqual(JSON.stringify(r1), JSON.stringify(r2));
});

// 9. Per-preset invariants (bounds, rate/state identity, counting & cost conservation)
Object.keys(M.PRESETS).forEach((presetKey) => {
  const res = M.runAll(M.PRESETS[presetKey]);
  M.MODES.forEach((mode) => {
    const w = res[mode];
    const s = w.summary;
    const cfg = w.config;

    check(presetKey + '/' + mode + ': series length, bounds, and rate/state identity', () => {
      assert.strictEqual(w.series.length, cfg.ticks);
      for (let i = 0; i < w.series.length; i++) {
        const row = w.series[i];
        const prev = i === 0 ? cfg.tilth0 : w.series[i - 1].tilth;
        assert.ok(row.tilth >= 0 && row.tilth <= M.MAX_TILTH);
        assert.ok(row.ownReading >= 0 && row.ownReading <= 1);
        near(row.deltaTilth, row.tilth - M.BREAK_EVEN, 1e-12);
        near(row.netRate, row.tilth - prev, 1e-12);
      }
    });

    check(presetKey + '/' + mode + ': counting and cost conservation', () => {
      assert.ok(s.cargoRooted <= s.cargoSown);
      near(s.drawPaid, s.cargoSown * M.CARGO_MASS * M.DRAW, 1e-9);
      near(s.reviewCostPaid, s.reviewsRun * M.REVIEW_COST, 1e-9);
      assert.strictEqual(s.invitationsIssued, s.nosReading + s.nosWill);
      assert.ok(s.invitationsWithdrawn + s.reviewsRun <= s.invitationsIssued);
      assert.strictEqual(
        s.proposalsShortened + s.proposalsExtended + s.proposalsUnchanged + s.proposalsKeptOld,
        s.reviewsRun
      );
      if (mode === 'reading') assert.strictEqual(s.nosWill, 0);
      if (mode !== 'steadfast') assert.strictEqual(s.proposalsKeptOld, 0);
      if (mode !== 'withdraw') assert.strictEqual(s.invitationsWithdrawn, 0);
    });
  });
});

// 10. Batch runner sanity
check('runBatch aggregates 24 fields with valid counts', () => {
  const batch = M.runBatch(M.DEFAULT_CONFIG, 24);
  assert.strictEqual(batch.count, 24);
  M.MODES.forEach((m) => {
    const a = batch.modes[m];
    assert.ok(a.readyCount >= 0 && a.readyCount <= 24);
    assert.ok(a.deadCount >= 0 && a.deadCount <= 24);
    assert.ok(a.readyCount + a.deadCount <= 24);
  });
});

// 11. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runWorld('unknown', M.DEFAULT_CONFIG), /Unknown mode/);
});

console.log('bench/will: ' + passed + ' assertions passed.');
