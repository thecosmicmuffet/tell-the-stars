'use strict';

const assert = require('node:assert/strict');
const C = require('./model.js');

const ROBUST = process.env.CIRCLE_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function assertConservation(r, totalOwners, cost) {
  assert.equal(r.payerPaid, r.keptOwn + r.paidToPot, r.mode + ': payerPaid split');
  assert.equal(r.paidToPot, r.toolsPot * cost + r.potEnd, r.mode + ': pot conservation');
  assert.equal(r.keptOwn, r.toolsOwn * cost + r.ownPocketEnd, r.mode + ': own pocket conservation');
  assert.equal(r.equipped, r.toolsOwn + r.toolsPot, r.mode + ': equipped split');
  assert.equal(r.equipped + r.unequipped, totalOwners, r.mode + ': owner count');
  assert.ok(r.keptAfterExit <= r.unpaidExit, r.mode + ': keptAfterExit <= unpaidExit');
  if (r.mode === 'alone') {
    assert.equal(r.members, 0);
    assert.equal(r.toolsPot, 0);
    assert.equal(r.exits, 0);
  }
  if (r.mode === 'fifo_all') {
    assert.equal(r.members, totalOwners);
    assert.equal(r.exits, 0);
    assert.equal(r.unpaidExit, 0);
  }
}

// 1. normalizeConfig preserves explicit zeros and defaults blanks
check('normalizeConfig preserves zeros and defaults blanks', () => {
  const c = C.normalizeConfig({ seed: 0, minShare: 0, poorProb: 0, optInProb: 0, stopAfterProb: '' });
  assert.equal(c.seed, 0);
  assert.equal(c.minShare, 0);
  assert.equal(c.poorProb, 0);
  assert.equal(c.optInProb, 0);
  assert.equal(c.stopAfterProb, C.DEFAULT_CONFIG.stopAfterProb);
});

// 2. Hand-worked Trace A (all expected values are hand-worked, not run)
check('hand-worked Trace A matches all five modes', () => {
  const cfg = { toolCost: 4, minShare: 2 };
  const custom = {
    owners: [
      { optIn: true, stopAfter: true },
      { optIn: true, stopAfter: false },
      { optIn: true, stopAfter: false }
    ],
    payments: [
      [2, 0, 2, 0],
      [1, 1, 1, 1],
      [1, 0, 0, 0]
    ]
  };
  const out = C.runAll(cfg, custom);
  C.MODES.forEach((m) => assertConservation(out[m], 3, 4));
  const pick = (r) => [r.weeksWithout, r.equipped, r.toolsOwn, r.toolsPot, r.potEnd, r.ownPocketEnd, r.exits, r.keptAfterExit, r.unpaidExit];

  assert.deepEqual(pick(out.alone),    [9, 2, 2, 0, 0, 1, 0, 0, 0]); // hand-worked
  assert.deepEqual(pick(out.fifo_all), [6, 2, 0, 2, 1, 0, 0, 0, 0]); // hand-worked
  ['fifo_vol', 'most_paid', 'deposit_safe'].forEach((m) => {
    assert.deepEqual(pick(out[m]),     [8, 1, 0, 1, 3, 2, 1, 2, 2]); // hand-worked
  });
});

// 3. Hand-worked Trace B (most_paid and deposit_safe diverge from fifo_vol)
check('hand-worked Trace B separates fifo_vol from most_paid and deposit_safe', () => {
  const cfg = { toolCost: 4, minShare: 2 };
  const custom = {
    owners: [{ optIn: true, stopAfter: true }, { optIn: true, stopAfter: false }],
    payments: [[1, 0, 0], [2, 1, 1]]
  };
  const out = C.runAll(cfg, custom);
  C.MODES.forEach((m) => assertConservation(out[m], 2, 4));
  assert.deepEqual([out.fifo_vol.weeksWithout, out.fifo_vol.equipped, out.fifo_vol.exits, out.fifo_vol.unpaidExit], [4, 1, 1, 3]); // hand-worked
  ['most_paid', 'deposit_safe'].forEach((m) => {
    assert.deepEqual([out[m].weeksWithout, out[m].equipped, out[m].exits, out[m].unpaidExit], [4, 1, 0, 0]); // hand-worked
  });
});

// 4. Exact boundary equivalences
check('optInProb=0, stopAfterProb=0, minShare=0, and minShare=toolCost collapse expected modes', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const a = C.runAll({ seed, optInProb: 0 });
    ['fifo_vol', 'most_paid', 'deposit_safe'].forEach((m) => {
      C.FIELDS.forEach((f) => assert.equal(a[m][f], a.alone[f], 'optIn=0 ' + m + ' ' + f));
    });

    const b = C.runAll({ seed, optInProb: 1, stopAfterProb: 0 });
    C.FIELDS.forEach((f) => assert.equal(b.fifo_vol[f], b.fifo_all[f], 'all/no-exit ' + f));

    const c = C.runAll({ seed, minShare: 0 });
    C.FIELDS.forEach((f) => assert.equal(c.deposit_safe[f], c.fifo_vol[f], 'minShare=0 ' + f));

    const d = C.runAll({ seed, toolCost: 10, minShare: 10 });
    assert.equal(d.deposit_safe.weeksWithout, d.alone.weeksWithout);
    assert.equal(d.deposit_safe.equipped, d.alone.equipped);
    assert.equal(d.deposit_safe.exits, 0);
  }
});

// 5. Determinism, conservation across presets, and API boundaries
check('determinism, conservation across presets, and seed overflow rejection', () => {
  Object.keys(C.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, C.DEFAULT_CONFIG, C.PRESETS[key], { seed: 1 });
    const a = C.runBatch(cfg, 24);
    const b = C.runBatch(cfg, 24);
    assert.deepEqual(a.modes, b.modes);
    C.MODES.forEach((m) => assertConservation(a.modes[m], 24 * cfg.owners, cfg.toolCost));
  });
  assert.throws(() => C.runMode('unknown', {}), /Unknown circle mode/);
  assert.throws(() => C.runBatch({ seed: C.MAX_SEED }, 2), /ensemble exceeds MAX_SEED/);
  assert.equal(C.runBatch({ seed: C.MAX_SEED }, 1).count, 1);
  assert.equal(C.runBatch({}, 0).count, 0);
});

if (ROBUST) {
  check('robust: 1,000-circle default and fresh blocks preserve conservation and ordering', () => {
    [1, 5001, 9001].forEach((start) => {
      const m = C.runBatch({}, 1000, start).modes;
      C.MODES.forEach((k) => assertConservation(m[k], 1000 * C.DEFAULT_CONFIG.owners, C.DEFAULT_CONFIG.toolCost));
      assert.ok(m.fifo_all.weeksWithout < m.alone.weeksWithout);
      assert.ok(m.fifo_vol.exits > 0);
      assert.ok(m.deposit_safe.unpaidExit <= m.fifo_vol.unpaidExit);
    });
  });
}

console.log('bench/circle: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));

