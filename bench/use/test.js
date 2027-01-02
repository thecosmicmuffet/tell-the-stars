'use strict';

const assert = require('node:assert/strict');
const U = require('./model.js');

const ROBUST = process.env.USE_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function assertConservation(r, count, seasons) {
  assert.equal(r.ownerUse + r.nonOwnerUse + r.idleSeasons, count * seasons, r.mode + ': season partition');
  assert.equal(r.ownerReclaimed + r.ownerDispossessed, r.ownerReturns, r.mode + ': return partition');
  assert.equal(r.ownerReclaimed + r.hardenedRight + r.hardenedWrong + r.stillOpen, count, r.mode + ': status partition');
  assert.equal(r.upkeepPaid, r.ownerUse + r.nonOwnerUse, r.mode + ': upkeep');
  assert.equal(r.grossYield, 2 * r.upkeepPaid, r.mode + ': grossYield');
  assert.equal(r.netYield, r.upkeepPaid, r.mode + ': netYield');
  if (r.mode === 'locked' || r.mode === 'provisional' || r.mode === 'provisional_all') {
    assert.equal(r.ownerDispossessed, 0, r.mode + ': zero dispossessed');
    assert.equal(r.hardenedRight, 0, r.mode + ': zero hardenedRight');
    assert.equal(r.hardenedWrong, 0, r.mode + ': zero hardenedWrong');
  }
  if (r.mode === 'locked') assert.equal(r.nonOwnerUse, 0, 'locked: zero nonOwnerUse');
  if (r.mode === 'grant_now') assert.equal(r.stillOpen, 0, 'grant_now: zero stillOpen');
}

// 1. normalizeConfig preserves explicit zeros and defaults blanks
check('normalizeConfig preserves zeros and defaults blanks', () => {
  const c = U.normalizeConfig({ seed: 0, hardenAfter: 0, isOwnerProb: 0, returnProb: 0, cautiousProb: '' });
  assert.equal(c.seed, 0);
  assert.equal(c.hardenAfter, 0);
  assert.equal(c.isOwnerProb, 0);
  assert.equal(c.returnProb, 0);
  assert.equal(c.cautiousProb, U.DEFAULT_CONFIG.cautiousProb);
});

// 2. Hand-worked Trace A (all expected values are hand-worked, not run)
check('hand-worked Trace A matches all five modes', () => {
  const cfg = { seasons: 4, hardenAfter: 2 };
  const stories = [
    { isOwner: true, cautious: true, proofArr: Infinity },
    { isOwner: false, cautious: false, proofArr: 2 },
    { isOwner: false, cautious: false, proofArr: 3 }
  ];
  const sums = {};
  U.MODES.forEach((m) => {
    sums[m] = { mode: m };
    U.FIELDS.forEach((f) => { sums[m][f] = 0; });
  });
  stories.forEach((st) => {
    const out = U.runAll(cfg, st);
    U.MODES.forEach((m) => {
      U.FIELDS.forEach((f) => { sums[m][f] += out[m][f]; });
    });
  });
  U.MODES.forEach((m) => assertConservation(sums[m], 3, 4));

  const pick = (r) => [
    r.ownerUse, r.nonOwnerUse, r.idleSeasons,
    r.ownerReclaimed, r.ownerDispossessed, r.ownerSeasonsLost,
    r.hardenedRight, r.hardenedWrong, r.stillOpen, r.nonOwnerUpkeepAtReclaim
  ];
  assert.deepEqual(pick(sums.locked),          [5, 0, 7, 2, 0, 0, 0, 0, 1, 0]); // hand-worked
  assert.deepEqual(pick(sums.grant_now),       [4, 8, 0, 0, 2, 5, 1, 2, 0, 0]); // hand-worked
  assert.deepEqual(pick(sums.harden),          [5, 5, 2, 1, 1, 2, 1, 1, 0, 1]); // hand-worked
  assert.deepEqual(pick(sums.provisional),     [5, 3, 4, 2, 0, 0, 0, 0, 1, 3]); // hand-worked
  assert.deepEqual(pick(sums.provisional_all), [9, 3, 0, 2, 0, 0, 0, 0, 1, 3]); // hand-worked
});

// 3. Exact boundary equivalences
check('hardenAfter=0 matches grant_now; hardenAfter=seasons matches provisional; cautiousProb=0 matches provisional_all', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const a = U.runAll({ seed, hardenAfter: 0 });
    U.FIELDS.forEach((f) => assert.equal(a.harden[f], a.grant_now[f], 'k=0 ' + f));

    const b = U.runAll({ seed, seasons: 20, hardenAfter: 20 });
    U.FIELDS.forEach((f) => assert.equal(b.harden[f], b.provisional[f], 'k=T ' + f));

    const c = U.runAll({ seed, cautiousProb: 0 });
    U.FIELDS.forEach((f) => assert.equal(c.provisional[f], c.provisional_all[f], 'cautious=0 ' + f));
  }
});

// 4. Determinism, conservation across presets, and API boundaries
check('determinism, conservation across presets, and seed overflow rejection', () => {
  Object.keys(U.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, U.DEFAULT_CONFIG, U.PRESETS[key], { seed: 1 });
    const a = U.runBatch(cfg, 24);
    const b = U.runBatch(cfg, 24);
    assert.deepEqual(a.modes, b.modes);
    U.MODES.forEach((m) => assertConservation(a.modes[m], 24, cfg.seasons));
  });
  assert.throws(() => U.runMode('unknown', {}), /Unknown use mode/);
  assert.throws(() => U.runBatch({ seed: U.MAX_SEED }, 2), /ensemble exceeds MAX_SEED/);
  assert.equal(U.runBatch({ seed: U.MAX_SEED }, 1).count, 1);
  assert.equal(U.runBatch({}, 0).count, 0);
});

if (ROBUST) {
  check('robust: 1,000-story default and fresh blocks preserve conservation and ordering', () => {
    [1, 5001, 9001].forEach((start) => {
      const m = U.runBatch({}, 1000, start).modes;
      U.MODES.forEach((k) => assertConservation(m[k], 1000, U.DEFAULT_CONFIG.seasons));
      assert.equal(m.provisional.ownerDispossessed, 0);
      assert.ok(m.harden.ownerDispossessed > 0);
      assert.ok(m.grant_now.ownerDispossessed >= m.harden.ownerDispossessed);
      assert.ok(m.provisional.idleSeasons >= m.provisional_all.idleSeasons);
      assert.ok(m.locked.idleSeasons > m.provisional.idleSeasons);
    });
  });
}

console.log('bench/use: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));

