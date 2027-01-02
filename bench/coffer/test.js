'use strict';

const assert = require('node:assert/strict');
const C = require('./model.js');

const ROBUST = process.env.COFFER_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function near(a, b, eps = 1e-7, msg = '') {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r) {
  near(r.poolStart, r.given + r.poolSpoiled + r.poolEnd, 1e-6, r.mode + ': pool conservation');
  near(r.openBarn + r.grown + r.received, r.eaten + r.barnOverflow + r.barnSpoiled + r.endBarn, 1e-6, r.mode + ': learner conservation');
  near(r.given, r.received, 1e-6, r.mode + ': given === received');
  if (r.mode === 'none' || r.mode === 'unpromised' || r.mode === 'lump' || r.mode === 'escrow') {
    assert.equal(r.brokenEvents, 0, r.mode + ': zero broken events');
    near(r.brokenAmount, 0, 1e-7, r.mode + ': zero broken amount');
  }
}

// 1. normalizeConfig preserves explicit zeros and defaults blanks
check('normalizeConfig preserves zeros and defaults blanks', () => {
  const c = C.normalizeConfig({ seed: 0, startPool: 0, spoilRate: 0, leanProb: 0, promiseCap: '' });
  assert.equal(c.seed, 0);
  assert.equal(c.startPool, 0);
  assert.equal(c.spoilRate, 0);
  assert.equal(c.leanProb, 0);
  assert.equal(c.promiseCap, C.DEFAULT_CONFIG.promiseCap);
});

// 2. Hand-worked Trace A (all expected values are hand-worked, not run)
check('hand-worked Trace A matches all six modes', () => {
  const cfg = {
    promiseCap: 2, startPool: 2, spoilRate: 0, barnCap: 6,
    fieldGood: 1.0, fieldLean: 0.0, learnGood: 0.5, learnLean: 0.0,
    sharedWeather: true
  };
  const custom = {
    lean: [false, true],
    learners: [
      { openBarn: 1.0, wantsCraft: true, learnYears: 2 },
      { openBarn: 0.0, wantsCraft: true, learnYears: 2 }
    ]
  };
  const out = C.runAll(cfg, custom);
  C.MODES.forEach((m) => assertConservation(out[m]));

  assert.deepEqual([out.none.started, out.none.learned, out.none.dropouts, out.none.brokenEvents], [1, 0, 1, 0]); // hand-worked
  near(out.none.short, 1.5); near(out.none.given, 0); // hand-worked

  assert.deepEqual([out.unpromised.started, out.unpromised.learned, out.unpromised.dropouts], [1, 1, 0]); // hand-worked
  near(out.unpromised.given, 1.5); near(out.unpromised.short, 0); near(out.unpromised.poolEnd, 0.5); // hand-worked

  assert.deepEqual([out.lump.started, out.lump.learned, out.lump.dropouts], [1, 1, 0]); // hand-worked
  near(out.lump.given, 2); near(out.lump.short, 1.0); near(out.lump.poolEnd, 0); // hand-worked

  assert.deepEqual([out.escrow.started, out.escrow.learned, out.escrow.dropouts], [1, 1, 0]); // hand-worked
  near(out.escrow.given, 0.5); near(out.escrow.short, 1.0); near(out.escrow.poolEnd, 1.5); // hand-worked

  ['shared', 'shared_trust'].forEach((m) => {
    assert.deepEqual([out[m].started, out[m].learned, out[m].dropouts, out[m].brokenEvents], [2, 2, 0, 0]); // hand-worked
    near(out[m].given, 2); near(out[m].short, 0); near(out[m].poolEnd, 0); // hand-worked
  });
});

// 3. Hand-worked Trace B (broken promise under shared coffer)
check('hand-worked Trace B triggers broken promise under shared coffer', () => {
  const cfg = {
    promiseCap: 2, startPool: 1.2, spoilRate: 0, barnCap: 6,
    fieldGood: 1.0, fieldLean: 0.0, learnGood: 0.5, learnLean: 0.0,
    sharedWeather: true
  };
  const custom = {
    lean: [false, true],
    learners: [
      { openBarn: 1.0, wantsCraft: true, learnYears: 2 },
      { openBarn: 0.0, wantsCraft: true, learnYears: 2 }
    ]
  };
  const out = C.runAll(cfg, custom);
  C.MODES.forEach((m) => assertConservation(out[m]));
  assert.deepEqual([out.shared.started, out.shared.learned, out.shared.dropouts, out.shared.brokenEvents], [2, 1, 1, 1]); // hand-worked
  near(out.shared.given, 1.2); near(out.shared.short, 0.8); near(out.shared.brokenAmount, 0.8); // hand-worked
  assert.equal(out.escrow.promisedCount, 0); near(out.escrow.poolEnd, 1.2); // hand-worked
});

// 4. Full coffer (startPool >= learners * promiseCap) with no spoilage yields zero broken promises
check('full coffer with no spoilage yields zero broken promises and matches escrow on started', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const out = C.runAll({ seed, startPool: 24, learners: 8, promiseCap: 3, spoilRate: 0 });
    assert.equal(out.shared.brokenEvents, 0);
    assert.equal(out.shared.started, out.escrow.started);
  }
});

check('full coffer at default spoilage records broken promises', () => {
  const m = C.runBatch({ startPool: 24, learners: 8, promiseCap: 3, spoilRate: 0.08 }, 1000, 1).modes;
  assert.equal(m.shared.brokenEvents, 729);
  assert.equal(m.shared.trustLostRuns, 109);
});

// 5. Determinism, conservation across presets, and API boundaries
check('determinism, conservation across presets, and seed overflow rejection', () => {
  Object.keys(C.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, C.DEFAULT_CONFIG, C.PRESETS[key], { seed: 1 });
    const a = C.runBatch(cfg, 24);
    const b = C.runBatch(cfg, 24);
    assert.deepEqual(a.modes, b.modes);
    C.MODES.forEach((m) => assertConservation(a.modes[m]));
  });
  assert.throws(() => C.runMode('unknown', {}), /Unknown coffer mode/);
  assert.throws(() => C.runBatch({ seed: C.MAX_SEED }, 2), /ensemble exceeds MAX_SEED/);
  assert.equal(C.runBatch({ seed: C.MAX_SEED }, 1).count, 1);
  assert.equal(C.runBatch({}, 0).count, 0);
});

if (ROBUST) {
  check('robust: 1,000-village default and fresh blocks preserve conservation and ordering', () => {
    [1, 5001, 9001].forEach((start) => {
      const m = C.runBatch({}, 1000, start).modes;
      C.MODES.forEach((k) => assertConservation(m[k]));
      assert.equal(m.escrow.brokenEvents, 0);
      assert.ok(m.shared.started >= m.escrow.started);
      assert.ok(m.shared.brokenEvents > 0);
      assert.ok(m.shared_trust.started <= m.shared.started);
    });
  });
}

console.log('bench/coffer: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));

