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

// 2. Deterministic keyed hash
check('hash01 is deterministic and bounded in [0, 1)', () => {
  for (let i = 0; i < 20; i++) {
    const a = M.hash01(27, i, 1, 2);
    const b = M.hash01(27, i, 1, 2);
    assert.strictEqual(a, b);
    assert.ok(a >= 0 && a < 1);
  }
});

// 3. Full determinism of runAll
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG);
  const r2 = M.runAll(M.DEFAULT_CONFIG);
  assert.strictEqual(JSON.stringify(r1), JSON.stringify(r2));
});

// 4. Analytical fallow curve with zero senders
check('zero-sender ground follows exact fallow relaxation', () => {
  const ticks = 100;
  const t0 = 0.30;
  const target = 0.62;
  const rate = 0.015;
  const res = M.runWorld('blind', {
    ticks,
    tilth0: t0,
    fallowTarget: target,
    fallowRate: rate,
    cadenceA: 0,
    cadenceB: 0
  });
  const expected = target - (target - t0) * Math.pow(1 - rate, ticks);
  near(res.summary.finalTilth, expected, 1e-12);
  assert.strictEqual(res.summary.cargoSownTotal, 0);
  assert.strictEqual(res.summary.probesSownTotal, 0);
  assert.strictEqual(res.summary.totalDrawPaid, 0);
});

// 5. Exact exogenous shock with fallow disabled and zero senders
check('exogenous shock drops tilth by exact shockDrop at shockTick', () => {
  const res = M.runWorld('blind', {
    ticks: 120,
    tilth0: 0.70,
    fallowRate: 0,
    cadenceA: 0,
    cadenceB: 0,
    shockTick: 80,
    shockDrop: 0.30
  });
  near(res.series[78].tilth, 0.70, 1e-12);
  near(res.series[79].tilth, 0.40, 1e-12);
  near(res.series[79].netRate, -0.30, 1e-12);
});

// 6. Erasure wipes A's estimate on eraseATick (without beacon, at most 2 A-seeds can mature on tick 80 < MIN_WINDOW=3)
check('erasure clears A estimate at eraseATick in veiled mode', () => {
  const res = M.runWorld('veiled', {
    ticks: 150,
    tilth0: 0.72,
    eraseATick: 80
  });
  assert.strictEqual(res.series[79].estA, null);
});

// 7. Per-preset structural, counting, bounds, and rate/state invariants
Object.keys(M.PRESETS).forEach((presetKey) => {
  const res = M.runAll(M.PRESETS[presetKey]);
  ['blind', 'veiled', 'beacon'].forEach((mode) => {
    const w = res[mode];
    const s = w.summary;
    const cfg = w.config;

    check(presetKey + '/' + mode + ': series length matches ticks', () => {
      assert.strictEqual(w.series.length, cfg.ticks);
    });

    check(presetKey + '/' + mode + ': bounds, deltaTilth, and netRate identity', () => {
      for (let i = 0; i < w.series.length; i++) {
        const row = w.series[i];
        const prev = i === 0 ? cfg.tilth0 : w.series[i - 1].tilth;
        assert.ok(row.tilth >= 0 && row.tilth <= M.MAX_TILTH);
        near(row.deltaTilth, row.tilth - M.BREAK_EVEN, 1e-12);
        near(row.netRate, row.tilth - prev, 1e-12);
        if (row.estA !== null) assert.ok(row.estA >= 0 && row.estA <= 1);
        if (row.estB !== null) assert.ok(row.estB >= 0 && row.estB <= 1);
        if (row.div !== null) {
          assert.ok(row.div >= 0 && row.div <= 1);
          near(row.div, Math.abs(row.estA - row.estB), 1e-12);
        }
      }
    });

    check(presetKey + '/' + mode + ': counting & draw conservation', () => {
      assert.ok(s.cargoRootedA <= s.cargoSownA);
      assert.ok(s.cargoRootedB <= s.cargoSownB);
      assert.strictEqual(s.cargoRootedTotal, s.cargoRootedA + s.cargoRootedB);
      assert.strictEqual(s.cargoSownTotal, s.cargoSownA + s.cargoSownB);
      assert.ok(s.ticksBelowBreakeven >= 0 && s.ticksBelowBreakeven <= cfg.ticks);
      const expectedDraw =
        (s.cargoSownTotal * M.CARGO_MASS +
          s.probesSownTotal * M.PROBE_MASS +
          s.beaconsFired * M.BEACON_MASS) * M.DRAW;
      near(s.totalDrawPaid, expectedDraw, 1e-9);
    });

    check(presetKey + '/' + mode + ': beacon count & probe rule', () => {
      if (mode === 'blind') {
        assert.strictEqual(s.probesSownTotal, 0);
        assert.strictEqual(s.beaconsFired, 0);
      } else if (mode === 'veiled') {
        assert.strictEqual(s.beaconsFired, 0);
      } else {
        assert.strictEqual(s.beaconsFired, Math.floor(cfg.ticks / cfg.beaconEvery));
      }
    });
  });
});

// 8. Extreme initial tilth never produces NaN
check('extreme initial tilth stays finite and clamped', () => {
  [0, M.MAX_TILTH].forEach((t0) => {
    const res = M.runAll({ tilth0: t0, ticks: 500 });
    ['blind', 'veiled', 'beacon'].forEach((m) => {
      assert.ok(Number.isFinite(res[m].summary.finalTilth));
      assert.ok(res[m].summary.finalTilth >= 0 && res[m].summary.finalTilth <= M.MAX_TILTH);
    });
  });
});

console.log('bench/veil: ' + passed + ' assertions passed.');