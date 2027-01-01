'use strict';

const assert = require('node:assert/strict');
const L = require('./model.js');

const ROBUST = process.env.LARDER_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function near(a, b, eps = 1e-7, msg = '') {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r, totalSlots) {
  assert.equal(r.shared + r.spoiled, r.invited, r.mode + ': invited split');
  assert.equal(r.invited + r.tooLittle, totalSlots, r.mode + ': total slots');
  near(r.giverGave, r.restored + r.aidGiven + r.poolSpoiled + r.poolEnd, 1e-6, r.mode + ': giver grain conservation');
  if (r.mode === 'giver_pool' || r.mode === 'giver_pool_safe' || r.mode === 'private_funds') {
    assert.equal(r.restored + r.unassigned, r.spoiled, r.mode + ': spoiled split');
  }
  if (r.mode !== 'guest_pays') {
    assert.equal(r.guestPaid, 0);
    assert.equal(r.guestCannotPaid, 0);
  }
}

// 1. normalizeConfig preserves explicit zeros and defaults blanks
check('normalizeConfig preserves zeros and defaults blanks', () => {
  const c = L.normalizeConfig({ seed: 0, givers: 0, dropProb: 0, spoilRate: 0, pledge: '' });
  assert.equal(c.seed, 0);
  assert.equal(c.givers, 0);
  assert.equal(c.dropProb, 0);
  assert.equal(c.spoilRate, 0);
  assert.equal(c.pledge, L.DEFAULT_CONFIG.pledge);
});

// 2. Hand-worked Trace A (all expected values are hand-worked, not run)
check('hand-worked Trace A matches all six modes', () => {
  const cfg = {
    hosts: 2, givers: 1, occasions: 2,
    hostStart: 1, hostCap: 3, hostIncome: 0,
    giverStart: 1, giverCap: 4,
    pledge: 1, giverReserve: 1, poolCap: 10, spoilRate: 0
  };
  const custom = {
    hosts: 2, givers: 1, occasions: 2,
    drops: [[true, false], [false, false]],
    cannot: [[true, false], [false, false]],
    giverIncome: [[1, 0]]
  };
  const out = L.runAll(cfg, custom);
  L.MODES.forEach((m) => assertConservation(out[m], 4));

  assert.deepEqual([out.none.shared, out.none.spoiled, out.none.tooLittle, out.none.unassigned, out.none.giverGave, out.none.giverShort], [1, 1, 2, 1, 0, 0]); // hand-worked
  assert.deepEqual([out.guest_pays.shared, out.guest_pays.tooLittle, out.guest_pays.unassigned, out.guest_pays.guestPaid, out.guest_pays.guestCannotPaid], [2, 1, 0, 1, 1]); // hand-worked
  assert.deepEqual([out.giver_pool.shared, out.giver_pool.tooLittle, out.giver_pool.restored, out.giver_pool.unassigned, out.giver_pool.giverGave, out.giver_pool.giverShort], [2, 1, 1, 0, 1, 1]); // hand-worked
  assert.deepEqual([out.giver_pool_safe.shared, out.giver_pool_safe.tooLittle, out.giver_pool_safe.restored, out.giver_pool_safe.unassigned, out.giver_pool_safe.giverGave, out.giver_pool_safe.giverShort], [1, 2, 0, 1, 0, 0]); // hand-worked
  assert.deepEqual([out.private_funds.shared, out.private_funds.restored, out.private_funds.unassigned, out.private_funds.giverGave, out.private_funds.giverShort], [1, 0, 1, 1, 1]); // hand-worked
  near(out.private_funds.poolEnd, 1, 1e-7); // hand-worked
  assert.deepEqual([out.direct_aid.shared, out.direct_aid.tooLittle, out.direct_aid.restored, out.direct_aid.aidGiven, out.direct_aid.unassigned, out.direct_aid.giverShort], [2, 1, 0, 1, 1, 1]); // hand-worked
});

// 3. giverReserve = 0 makes giver_pool_safe match giver_pool; pledge = 0 collapses all giver modes to none
check('giverReserve=0 and pledge=0 collapse expected modes', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const r0 = L.runAll({ seed, giverReserve: 0 });
    L.FIELDS.forEach((f) => near(r0.giver_pool_safe[f], r0.giver_pool[f], 1e-7, f));

    const p0 = L.runAll({ seed, pledge: 0 });
    ['giver_pool', 'giver_pool_safe', 'direct_aid', 'private_funds'].forEach((m) => {
      L.FIELDS.forEach((f) => near(p0[m][f], p0.none[f], 1e-7, m + ' ' + f));
    });
  }
});

// 4. Determinism, conservation, and API boundaries
check('determinism, conservation across presets, and seed overflow rejection', () => {
  Object.keys(L.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, L.DEFAULT_CONFIG, L.PRESETS[key], { seed: 1 });
    const a = L.runBatch(cfg, 24);
    const b = L.runBatch(cfg, 24);
    assert.deepEqual(a.modes, b.modes);
    const slots = 24 * cfg.hosts * cfg.occasions;
    L.MODES.forEach((m) => assertConservation(a.modes[m], slots));
    assert.ok(a.modes.giver_pool_safe.giverShort <= a.modes.giver_pool.giverShort + 1e-7);
  });
  assert.throws(() => L.runMode('unknown', {}), /Unknown larder mode/);
  assert.throws(() => L.runBatch({ seed: L.MAX_SEED }, 2), /ensemble exceeds MAX_SEED/);
  assert.equal(L.runBatch({ seed: L.MAX_SEED }, 1).count, 1);
  assert.equal(L.runBatch({}, 0).count, 0);
});

if (ROBUST) {
  check('robust: 1,000-run default and fresh blocks preserve conservation and ordering', () => {
    [1, 5001, 9001].forEach((start) => {
      const m = L.runBatch({}, 1000, start).modes;
      const slots = 1000 * L.DEFAULT_CONFIG.hosts * L.DEFAULT_CONFIG.occasions;
      L.MODES.forEach((k) => assertConservation(m[k], slots));
      assert.ok(m.giver_pool.shared > m.none.shared);
      assert.ok(m.giver_pool.restored > 0);
      assert.ok(m.giver_pool.poolSpoiled > 0);
      assert.ok(m.giver_pool_safe.giverShort <= m.giver_pool.giverShort + 1e-7);
      assert.ok(m.guest_pays.guestPaid > 0);
      assert.ok(m.guest_pays.guestCannotPaid > 0);
    });
  });
}

console.log('bench/larder: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));

