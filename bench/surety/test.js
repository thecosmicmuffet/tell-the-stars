'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.SURETY_ROBUST === '1';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r) {
  assert.strictEqual(r.started + r.skipped, r.totalNeed, r.mode + ': need partition');
  assert.strictEqual(r.staked, r.repaid + r.defaulted + r.ownCare, r.mode + ': stake partition');
  assert.strictEqual(
    r.wonPaid + r.wonUnpaid + r.expiredPaid + r.strandedPaid + r.lostUnpaid + r.skipped,
    r.totalNeed,
    r.mode + ': 6-bucket partition'
  );
  assert.strictEqual(r.won, r.wonPaid + r.wonUnpaid, r.mode + ': won sum');
  assert.strictEqual(r.lockedEnd, 0, r.mode + ': no lingering escrow');
  assert.ok(r.cashEnd >= 0, r.mode + ': non-negative cash');
  assert.ok(r.defaultedWagers <= r.defaulted, r.mode + ': defaulted wagers bound');

  if (r.hasPurse) {
    assert.strictEqual(r.repaid + r.cashEnd, r.totalFunded, r.mode + ': purse conservation');
  } else {
    assert.strictEqual(r.repaid, 0, r.mode + ': no purse repaid');
    assert.strictEqual(r.cashEnd, 0, r.mode + ': no purse cash');
    assert.strictEqual(r.totalFunded, 0, r.mode + ': no purse funded');
  }

  if (r.mode === 'guard') {
    assert.strictEqual(r.started, 0);
    assert.strictEqual(r.staked, 0);
    assert.strictEqual(r.won, 0);
  }
  if (r.mode === 'escrow_step') {
    assert.strictEqual(r.defaulted, 0);
    assert.strictEqual(r.defaultedWagers, 0);
    assert.strictEqual(r.ownCare, 0);
  }
  if (r.mode === 'escrow_full') {
    assert.strictEqual(r.defaulted, 0);
    assert.strictEqual(r.defaultedWagers, 0);
    assert.strictEqual(r.stranded, 0);
    assert.strictEqual(r.ownCare, 0);
  }
  if (r.mode === 'escrow_then_grant') {
    assert.strictEqual(r.defaulted, 0);
    assert.strictEqual(r.defaultedWagers, 0);
    assert.strictEqual(r.stranded, 0);
  }
  if (r.mode !== 'escrow_then_grant') {
    assert.strictEqual(r.ownCare, 0);
  }
}

// 1. Shared keyed hash sanity
check('keyed is deterministic and unbiased over 10,000 draws', () => {
  let sum = 0;
  for (let i = 0; i < 10000; i++) {
    const a = M.keyed(41 + (i % 100), Math.floor(i / 100), 12);
    const b = M.keyed(41 + (i % 100), Math.floor(i / 100), 12);
    assert.strictEqual(a, b);
    assert.ok(a >= 0 && a < 1);
    sum += a;
  }
  near(sum / 10000, 0.5, 0.02);
});

// 2. normalizeConfig preserves explicit zeros
check('normalizeConfig preserves explicit zeros', () => {
  const c = M.normalizeConfig({
    seed: 0,
    purse: 0,
    stipendPerWave: 0,
    needProb: 0,
    roadCorr: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.purse, 0);
  assert.strictEqual(c.stipendPerWave, 0);
  assert.strictEqual(c.needProb, 0);
  assert.strictEqual(c.roadCorr, 0);
});

// 3. chooseGrant exact breakpoints
check('chooseGrant matches exact breakpoints across all four road shapes', () => {
  assert.strictEqual(M.chooseGrant(7, 'uniform'), 0);
  assert.strictEqual(M.chooseGrant(8, 'uniform'), 3);

  assert.strictEqual(M.chooseGrant(4, 'early'), 0);
  assert.strictEqual(M.chooseGrant(5, 'early'), 1);
  assert.strictEqual(M.chooseGrant(6, 'early'), 1);
  assert.strictEqual(M.chooseGrant(7, 'early'), 2);
  assert.strictEqual(M.chooseGrant(10, 'early'), 2);
  assert.strictEqual(M.chooseGrant(11, 'early'), 3);

  assert.strictEqual(M.chooseGrant(6, 'late'), 0);
  assert.strictEqual(M.chooseGrant(7, 'late'), 3);

  assert.strictEqual(M.chooseGrant(100, 'dead'), 0);
});

// 4. Hand trace A: 1 wave, 3 travellers, purse = 4 (all 6 modes)
check('hand trace A: 1 wave, purse=4 contrasts IOU default, step stranding, and full escrow', () => {
  const cfg = { purse: 4, stipendPerWave: 0, roadShape: 'uniform' };
  const custom = {
    waves: [[
      { needsStake: true, winStep: 1, worth: 10 },
      { needsStake: true, winStep: 3, worth: 10 },
      { needsStake: true, winStep: 0, worth: 4 }
    ]]
  };
  const res = M.runAll(cfg, true, custom);
  M.MODES.forEach((m) => assertConservation(res[m]));

  assert.strictEqual(res.guard.skipped, 3);

  assert.strictEqual(res.reuben.started, 3);
  assert.strictEqual(res.reuben.won, 2);
  assert.strictEqual(res.reuben.staked, 7);
  assert.strictEqual(res.reuben.defaulted, 7);
  assert.strictEqual(res.reuben.defaultedWagers, 3);
  assert.strictEqual(res.reuben.unwantedCare, 3);

  assert.strictEqual(res.iou.started, 3);
  assert.strictEqual(res.iou.won, 2);
  assert.strictEqual(res.iou.staked, 7);
  assert.strictEqual(res.iou.repaid, 4);
  assert.strictEqual(res.iou.defaulted, 3);
  assert.strictEqual(res.iou.defaultedWagers, 1);
  assert.strictEqual(res.iou.stranded, 0);
  assert.strictEqual(res.iou.cashEnd, 0);

  assert.strictEqual(res.escrow_step.started, 3);
  assert.strictEqual(res.escrow_step.won, 1);
  assert.strictEqual(res.escrow_step.staked, 4);
  assert.strictEqual(res.escrow_step.repaid, 4);
  assert.strictEqual(res.escrow_step.defaulted, 0);
  assert.strictEqual(res.escrow_step.stranded, 2);
  assert.strictEqual(res.escrow_step.cashEnd, 0);

  assert.strictEqual(res.escrow_full.started, 1);
  assert.strictEqual(res.escrow_full.skipped, 2);
  assert.strictEqual(res.escrow_full.won, 1);
  assert.strictEqual(res.escrow_full.staked, 1);
  assert.strictEqual(res.escrow_full.repaid, 1);
  assert.strictEqual(res.escrow_full.stranded, 0);
  assert.strictEqual(res.escrow_full.cashEnd, 3);

  assert.strictEqual(res.escrow_then_grant.started, 2);
  assert.strictEqual(res.escrow_then_grant.skipped, 1);
  assert.strictEqual(res.escrow_then_grant.won, 2);
  assert.strictEqual(res.escrow_then_grant.staked, 4);
  assert.strictEqual(res.escrow_then_grant.repaid, 1);
  assert.strictEqual(res.escrow_then_grant.ownCare, 3);
  assert.strictEqual(res.escrow_then_grant.cashEnd, 3);
});

// 5. Hand trace B: 2 waves with stipend = 0 and stipend = 1
check('hand trace B: 2 waves, refund carry-over, and per-wave stipend replenishment', () => {
  const custom = {
    waves: [
      [
        { needsStake: true, winStep: 1, worth: 10 },
        { needsStake: true, winStep: 2, worth: 4 }
      ],
      [
        { needsStake: true, winStep: 0, worth: 10 },
        { needsStake: false }
      ]
    ]
  };

  const r0 = M.runAll({ purse: 3, stipendPerWave: 0, roadShape: 'uniform' }, false, custom);
  M.MODES.forEach((m) => assertConservation(r0[m]));
  assert.strictEqual(r0.iou.won, 2);
  assert.strictEqual(r0.iou.repaid, 3);
  assert.strictEqual(r0.iou.defaulted, 0);
  assert.strictEqual(r0.escrow_full.won, 1);
  assert.strictEqual(r0.escrow_full.repaid, 1);
  assert.strictEqual(r0.escrow_full.cashEnd, 2);

  const r1 = M.runAll({ purse: 3, stipendPerWave: 1, roadShape: 'uniform' }, false, custom);
  M.MODES.forEach((m) => assertConservation(r1[m]));
  assert.strictEqual(r1.escrow_full.totalFunded, 4);
  assert.strictEqual(r1.escrow_full.started, 2);
  assert.strictEqual(r1.escrow_full.staked, 4);
  assert.strictEqual(r1.escrow_full.repaid, 4);
  assert.strictEqual(r1.escrow_full.cashEnd, 0);

  assert.strictEqual(r1.iou.totalFunded, 4);
  assert.strictEqual(r1.iou.started, 3);
  assert.strictEqual(r1.iou.staked, 6);
  assert.strictEqual(r1.iou.repaid, 4);
  assert.strictEqual(r1.iou.defaulted, 2);
  assert.strictEqual(r1.iou.defaultedWagers, 1);
});

// 6. Hand trace C: IOU mid-wave cash exhaustion strands and defaults
check('hand trace C: IOU mid-wave cash exhaustion strands and defaults cleanly', () => {
  const res = M.runCareer('iou', { purse: 1, stipendPerWave: 0 }, false, {
    waves: [[
      { needsStake: true, winStep: 1, worth: 10 },
      { needsStake: true, winStep: 0, worth: 10 }
    ]]
  });
  assertConservation(res);
  assert.strictEqual(res.won, 1);
  assert.strictEqual(res.repaid, 1);
  assert.strictEqual(res.defaulted, 1);
  assert.strictEqual(res.stranded, 1);
  assert.strictEqual(res.lostUnpaid, 1);
  assert.strictEqual(res.strandedPaid, 0);
});

// 7. Hand trace D: authorized middling grant stopping at grantLimit is not stranded
check('hand trace D: middling grant stopping at its own limit is not stranded', () => {
  const res = M.runCareer('escrow_then_grant', { purse: 0, roadShape: 'early' }, false, {
    waves: [[
      { needsStake: true, winStep: 0, worth: 5 } // grant = 1
    ]]
  });
  assertConservation(res);
  assert.strictEqual(res.started, 1);
  assert.strictEqual(res.staked, 1);
  assert.strictEqual(res.ownCare, 1);
  assert.strictEqual(res.stranded, 0);
  assert.strictEqual(res.expiredPaid, 1);
});

// 8. Ample purse equivalence
check('ample purse makes all active policies match on won, started, and staked', () => {
  for (let s = 1; s <= 12; s++) {
    const res = M.runAll(Object.assign({}, M.PRESETS.ample, { seed: s }), false);
    M.MODES.forEach((m) => assertConservation(res[m]));
    ['reuben', 'iou', 'escrow_step', 'escrow_then_grant'].forEach((m) => {
      assert.strictEqual(res[m].won, res.escrow_full.won, m + ' won');
      assert.strictEqual(res[m].started, res.escrow_full.started, m + ' started');
      assert.strictEqual(res[m].staked, res.escrow_full.staked, m + ' staked');
    });
    assert.strictEqual(res.iou.defaulted, 0);
    assert.strictEqual(res.escrow_step.stranded, 0);
    assert.strictEqual(res.reuben.defaulted, res.escrow_full.repaid);
  }
});

// 9. Dead road equivalence
check('dead road yields 0 wins and makes escrow_then_grant match escrow_full', () => {
  for (let s = 1; s <= 12; s++) {
    const res = M.runAll(Object.assign({}, M.PRESETS.dead, { seed: s }), false);
    M.MODES.forEach((m) => assert.strictEqual(res[m].won, 0));
    assert.strictEqual(res.escrow_then_grant.ownCare, 0);
    assert.strictEqual(res.escrow_then_grant.started, res.escrow_full.started);
    assert.strictEqual(res.escrow_then_grant.staked, res.escrow_full.staked);
  }
});

// 10. Determinism & per-preset conservation
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG, true);
  const r2 = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(r1, r2);
});

Object.keys(M.PRESETS).forEach((presetKey) => {
  check('preset ' + presetKey + ' obeys conservation and exact identities over 24 careers', () => {
    for (let s = 1; s <= 24; s++) {
      const cfg = Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[presetKey], { seed: s });
      const res = M.runAll(cfg, false);
      M.MODES.forEach((m) => assertConservation(res[m]));
      assert.strictEqual(res.escrow_then_grant.repaid, res.escrow_full.repaid);
      assert.strictEqual(res.escrow_then_grant.cashEnd, res.escrow_full.cashEnd);
      assert.ok(res.escrow_then_grant.won >= res.escrow_full.won);
      if (cfg.roadShape === 'uniform' || cfg.roadShape === 'late' || cfg.roadShape === 'dead') {
        assert.strictEqual(res.guard.middlingGrants, 0);
      }
    }
  });
});

// 11. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runCareer('unknown', M.DEFAULT_CONFIG), /Unknown surety mode/);
});

// 12. Optional robust suite (SURETY_ROBUST=1)
if (ROBUST) {
  check('keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('2,000-career default preserves conservation and separation', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: 1 }), 2000);
    assert.strictEqual(b.modes.escrow_full.defaulted, 0);
    assert.strictEqual(b.modes.escrow_full.stranded, 0);
    assert.strictEqual(b.modes.escrow_step.defaulted, 0);
    assert.strictEqual(b.modes.escrow_then_grant.defaulted, 0);
    assert.strictEqual(b.modes.escrow_then_grant.stranded, 0);
    assert.ok(b.modes.iou.defaulted > 0);
    assert.ok(b.modes.escrow_step.stranded > 0);
    assert.ok(b.modes.reuben.defaulted > 0);
    assert.ok(b.modes.escrow_then_grant.won > b.modes.escrow_full.won);
    assert.strictEqual(b.modes.guard.middlingGrants, 0);
  });

  check('2,000-career early preset produces middling grants', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.early, { seed: 1 }), 2000);
    assert.ok(b.modes.guard.middlingGrants > 0);
    assert.strictEqual(b.modes.escrow_then_grant.stranded, 0);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('fresh 500-career block ' + startSeed + ' holds default separation', () => {
      const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: startSeed }), 500);
      assert.strictEqual(b.modes.escrow_full.defaulted, 0);
      assert.strictEqual(b.modes.escrow_full.stranded, 0);
      assert.strictEqual(b.modes.escrow_step.defaulted, 0);
      assert.ok(b.modes.iou.defaulted > 0);
      assert.ok(b.modes.escrow_step.stranded > 0);
      assert.ok(b.modes.reuben.defaulted > 0);
    });
  });
}

console.log('bench/surety: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));

