'use strict';

const assert = require('node:assert/strict');
const W = require('./model.js');

const ROBUST = process.env.WILLING_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function assertConservation(r) {
  assert.equal(r.wanting, r.accompanied + r.alone, r.mode + ': wanting split');
  assert.equal(r.asks, r.accepted + r.declined, r.mode + ': asks split');
  assert.equal(r.accepted, r.extraDays, r.mode + ': accepted === extraDays');
  assert.equal(r.accepted, r.accompanied, r.mode + ': accepted === accompanied');
  assert.ok(r.withPref <= r.accompanied, r.mode + ': withPref <= accompanied');
  assert.ok(r.burnoutDeclines <= r.declined, r.mode + ': burnoutDeclines <= declined');
  if (r.mode === 'none') {
    assert.equal(r.asks, 0);
    assert.equal(r.extraDays, 0);
    assert.equal(r.burnouts, 0);
  }
}

// 1. normalizeConfig preserves explicit zeros and defaults blanks
check('normalizeConfig preserves zeros and defaults blanks', () => {
  const c = W.normalizeConfig({ seed: 0, awayProb: 0, wearPenalty: 0, cooldown: 0, annualCap: '' });
  assert.equal(c.seed, 0);
  assert.equal(c.awayProb, 0);
  assert.equal(c.wearPenalty, 0);
  assert.equal(c.cooldown, 0);
  assert.equal(c.annualCap, W.DEFAULT_CONFIG.annualCap);
});

// 2. Hand-worked Trace A (all expected values are hand-worked, not run)
check('hand-worked Trace A matches all six modes', () => {
  const cfg = { cooldown: 1, annualCap: 1, wearPenalty: 0.5, maxWear: 2, recover: 0 };
  const custom = {
    people: [
      { baseYes: 0.9, pref: 1 },
      { baseYes: 0.9, pref: 0 },
      { baseYes: 0.2, pref: 0 }
    ],
    away: [[true, false, false], [true, false, false]],
    wants: [[true, false, false], [true, false, false]],
    rolls: [
      [[0, 0.5, 0.5], [0, 0, 0], [0, 0, 0]],
      [[0, 0.5, 0.1], [0, 0, 0], [0, 0, 0]]
    ]
  };
  const out = W.runAll(cfg, custom);
  W.MODES.forEach((m) => assertConservation(out[m]));

  assert.deepEqual([out.none.asks, out.none.accepted, out.none.alone], [0, 0, 2]); // hand-worked
  ['pref_only', 'willing_first'].forEach((m) => {
    assert.deepEqual([out[m].asks, out[m].accepted, out[m].declined, out[m].withPref, out[m].maxGiven], [2, 1, 1, 1, 1]); // hand-worked
  });
  ['rotate', 'pref_then_rotate', 'capped'].forEach((m) => {
    assert.deepEqual([out[m].asks, out[m].accepted, out[m].declined, out[m].withPref, out[m].maxGiven], [2, 2, 0, 1, 1]); // hand-worked
  });
});

// 3. Hand-worked Trace B (burnout stops acceptance)
check('hand-worked Trace B triggers burnout decline', () => {
  const cfg = { maxWear: 1, wearPenalty: 0, recover: 0 };
  const custom = {
    people: [{ baseYes: 1.0, pref: 1 }, { baseYes: 1.0, pref: 0 }],
    away: [[true, false], [true, false]],
    wants: [[true, false], [true, false]],
    rolls: [[[0, 0], [0, 0]], [[0, 0], [0, 0]]]
  };
  const out = W.runAll(cfg, custom);
  assertConservation(out.pref_only);
  assert.deepEqual(
    [out.pref_only.asks, out.pref_only.accepted, out.pref_only.declined, out.pref_only.burnouts, out.pref_only.burnoutDeclines],
    [2, 1, 1, 1, 1] // hand-worked
  );
});

// 4. Determinism, conservation across presets, and API boundaries
check('determinism, conservation across presets, and seed overflow rejection', () => {
  Object.keys(W.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, W.DEFAULT_CONFIG, W.PRESETS[key], { seed: 1 });
    const a = W.runBatch(cfg, 24);
    const b = W.runBatch(cfg, 24);
    assert.deepEqual(a.modes, b.modes);
    W.MODES.forEach((m) => assertConservation(a.modes[m]));
  });
  const nw = W.runBatch(W.PRESETS.no_wear, 24);
  W.MODES.forEach((m) => assert.equal(nw.modes[m].burnouts, 0));
  assert.throws(() => W.runMode('unknown', {}), /Unknown willing mode/);
  assert.throws(() => W.runBatch({ seed: W.MAX_SEED }, 2), /ensemble exceeds MAX_SEED/);
  assert.equal(W.runBatch({ seed: W.MAX_SEED }, 1).count, 1);
  assert.equal(W.runBatch({}, 0).count, 0);
});

if (ROBUST) {
  check('robust: 1,000-company default and fresh blocks preserve conservation and bounds', () => {
    [1, 5001, 9001].forEach((start) => {
      const m = W.runBatch({}, 1000, start).modes;
      W.MODES.forEach((k) => assertConservation(m[k]));
      assert.ok(m.capped.maxGiven <= 1000 * W.DEFAULT_CONFIG.annualCap);
      assert.ok(m.willing_first.asks > 0 && m.willing_first.accepted > 0);
      assert.ok(m.pref_only.withPref > 0);
      assert.ok(m.rotate.maxGiven <= m.willing_first.maxGiven);
    });
  });
}

console.log('bench/willing: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));

