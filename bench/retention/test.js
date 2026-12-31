'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.RETENTION_ROBUST === '1';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r) {
  const sumUnits =
    r.repairedCredits +
    r.subAuthorizedUnits +
    r.subUnilateralUnits +
    r.falseDischargedUnits +
    r.undecidedPrunedUnits +
    r.undecidedVariableUnits +
    r.undecidedDeclinedUnits +
    r.stillHeldUnits;
  assert.strictEqual(sumUnits, r.totalOwedUnits, r.mode + ': owed unit partition');
  assert.strictEqual(
    r.totalUndecidedUnits,
    r.undecidedPrunedUnits + r.undecidedVariableUnits + r.undecidedDeclinedUnits + r.stillHeldUnits
  );
  assert.ok(r.repairedFromRegisterUnits <= r.repairedCredits);
  assert.ok(r.peakDoorRecords <= r.doorRecordCalls || r.doorRecordCalls === 0);

  if (r.mode !== 'expire_discharge') {
    assert.strictEqual(r.falseDischargedUnits, 0);
    assert.strictEqual(r.falseDischargedEp, 0);
  }
  if (r.mode !== 'unilateral_sub') {
    assert.strictEqual(r.subUnilateralUnits, 0);
    assert.strictEqual(r.subUnilateralEp, 0);
  }
  if (r.mode !== 'episode') {
    assert.strictEqual(r.undecidedVariableUnits, 0);
  }
  if (r.mode !== 'tombstone' && r.mode !== 'register') {
    assert.strictEqual(r.undecidedPrunedUnits, 0);
  }
  if (r.mode !== 'register') {
    assert.strictEqual(r.registerRecordCalls, 0);
    assert.strictEqual(r.repairedFromRegisterUnits, 0);
    assert.strictEqual(r.rowsHandedOff, 0);
    assert.strictEqual(r.handoffsFailed, 0);
  } else {
    assert.strictEqual(r.rowsPruned, r.rowsHandedOff + r.handoffsFailed);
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

// 2. normalizeConfig preserves explicit zeros and false booleans
check('normalizeConfig preserves explicit zeros and false', () => {
  const c = M.normalizeConfig({
    seed: 0,
    window: 0,
    enrolledProb: 0,
    lateEnrollProb: 0,
    stormRate: 0,
    dropProb: 0,
    certProb: 0,
    registerLoss: 0,
    nonFungibleProb: 0,
    subAcceptProb: 0,
    variableObligation: false,
    allowDelegate: false,
    evidenceNoReturn: false
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.window, 0);
  assert.strictEqual(c.enrolledProb, 0);
  assert.strictEqual(c.stormRate, 0);
  assert.strictEqual(c.certProb, 0);
  assert.strictEqual(c.registerLoss, 0);
  assert.strictEqual(c.nonFungibleProb, 0);
  assert.strictEqual(c.variableObligation, false);
  assert.strictEqual(c.allowDelegate, false);
  assert.strictEqual(c.evidenceNoReturn, false);
});

// 3. Hand trace A: fungible credits, window=3, late return at call 9
check('hand trace A: window=3 pruning, tombstone, register handoff, and false discharge', () => {
  const cfg = {
    names: 1,
    calls: 10,
    writeOffAfter: 3,
    window: 3,
    variableObligation: false,
    allowDelegate: true,
    evidenceNoReturn: false
  };
  const custom = {
    stormCalls: [],
    names: [{
      enrolled: true,
      enrollCall: 1,
      heardCalls: [9, 10],
      handoffDrops: { 3: false, 4: true, 5: false, 6: false, 7: false, 8: false },
      episodes: [{ nonFungible: false, certOnReturn: true, subResponse: 'wronged' }]
    }]
  };
  const res = M.runAll(cfg, true, custom);
  M.MODES.forEach((m) => assertConservation(res[m]));

  assert.strictEqual(res.per_call.totalOwedUnits, 6);
  assert.strictEqual(res.per_call.repairedCredits, 6);
  assert.strictEqual(res.per_call.doorRecordCalls, 21);
  assert.strictEqual(res.per_call.peakDoorRecords, 6);

  assert.strictEqual(res.episode.repairedCredits, 6);
  assert.strictEqual(res.episode.doorRecordCalls, 6);
  assert.strictEqual(res.episode.peakDoorRecords, 1);

  assert.strictEqual(res.tombstone.repairedCredits, 3);
  assert.strictEqual(res.tombstone.undecidedPrunedUnits, 3);
  assert.strictEqual(res.tombstone.rowsPruned, 3);
  assert.strictEqual(res.tombstone.doorRecordCalls, 20);
  assert.strictEqual(res.tombstone.peakDoorRecords, 4);

  assert.strictEqual(res.register.repairedCredits, 5);
  assert.strictEqual(res.register.repairedFromRegisterUnits, 2);
  assert.strictEqual(res.register.undecidedPrunedUnits, 1);
  assert.strictEqual(res.register.rowsHandedOff, 2);
  assert.strictEqual(res.register.handoffsFailed, 1);
  assert.strictEqual(res.register.doorRecordCalls, 19);
  assert.strictEqual(res.register.registerRecordCalls, 4);
  assert.strictEqual(res.register.peakRegisterRecords, 2);

  assert.strictEqual(res.expire_discharge.repairedCredits, 3);
  assert.strictEqual(res.expire_discharge.falseDischargedUnits, 3);
  assert.strictEqual(res.expire_discharge.falseDischargedEp, 1);
  assert.strictEqual(res.expire_discharge.doorRecordCalls, 15);
  assert.strictEqual(res.expire_discharge.peakDoorRecords, 3);
});

// 4. Hand trace B: non-fungible day, late enrollment, and substitution authority
check('hand trace B: non-fungible substitute authority and delegate norm flip', () => {
  const baseCfg = {
    names: 1,
    calls: 6,
    writeOffAfter: 3,
    window: 6,
    variableObligation: false,
    evidenceNoReturn: false
  };
  const declined = M.runAll(Object.assign({}, baseCfg, { allowDelegate: true }), false, {
    names: [{
      enrolled: true,
      enrollCall: 4,
      heardCalls: [6],
      episodes: [{ nonFungible: true, certOnReturn: true, subResponse: 'declined' }]
    }]
  });
  M.MODES.forEach((m) => assertConservation(declined[m]));
  assert.strictEqual(declined.per_call.totalOwedUnits, 2);
  assert.strictEqual(declined.per_call.undecidedDeclinedUnits, 2);
  assert.strictEqual(declined.per_call.subDeclinedEp, 1);
  assert.strictEqual(declined.unilateral_sub.subUnilateralUnits, 2);
  assert.strictEqual(declined.unilateral_sub.subUnilateralEp, 1);

  const delAllowed = M.runAll(Object.assign({}, baseCfg, { allowDelegate: true }), false, {
    names: [{
      enrolled: true,
      enrollCall: 4,
      heardCalls: [6],
      episodes: [{ nonFungible: true, certOnReturn: true, subResponse: 'prior_delegate' }]
    }]
  });
  M.MODES.forEach((m) => assert.strictEqual(delAllowed[m].subAuthorizedUnits, 2));

  const delDenied = M.runAll(Object.assign({}, baseCfg, { allowDelegate: false }), false, {
    names: [{
      enrolled: true,
      enrollCall: 4,
      heardCalls: [6],
      episodes: [{ nonFungible: true, certOnReturn: true, subResponse: 'prior_delegate' }]
    }]
  });
  assert.strictEqual(delDenied.per_call.undecidedDeclinedUnits, 2);
  assert.strictEqual(delDenied.unilateral_sub.subUnilateralUnits, 2);
});

// 5. Hand trace C: variable credits + evidence without return
check('hand trace C: variable credits break compact episode, saved by register', () => {
  const custom = {
    names: [{
      enrolled: true,
      enrollCall: 1,
      heardCalls: [],
      vals: { 1: 1, 2: 1, 3: 2, 4: 3, 5: 1 },
      handoffDrops: { 3: false, 4: false, 5: false },
      episodes: [{ nonFungible: false, certWithoutReturn: true }]
    }]
  };

  const noEv = M.runAll({ names: 1, calls: 5, writeOffAfter: 3, window: 1, variableObligation: true, evidenceNoReturn: false }, false, custom);
  assert.strictEqual(noEv.per_call.stillHeldUnits, 6);
  assert.strictEqual(noEv.per_call.unreturnedOwedNames, 1);
  assert.strictEqual(noEv.per_call.repairedCredits, 0);

  const withEv = M.runAll({ names: 1, calls: 5, writeOffAfter: 3, window: 1, variableObligation: true, evidenceNoReturn: true }, false, custom);
  M.MODES.forEach((m) => assertConservation(withEv[m]));
  assert.strictEqual(withEv.per_call.repairedCredits, 6);
  assert.strictEqual(withEv.per_call.resolvedWithoutReturnEp, 1);
  assert.strictEqual(withEv.episode.repairedCredits, 0);
  assert.strictEqual(withEv.episode.undecidedVariableUnits, 6);
  assert.strictEqual(withEv.register.repairedCredits, 6);
  assert.strictEqual(withEv.register.repairedFromRegisterUnits, 2);
  assert.strictEqual(withEv.tombstone.repairedCredits, 4);
  assert.strictEqual(withEv.tombstone.undecidedPrunedUnits, 2);
  assert.strictEqual(withEv.expire_discharge.repairedCredits, 4);
  assert.strictEqual(withEv.expire_discharge.falseDischargedUnits, 2);

  // Without return, wronged person cannot accept a non-fungible substitute.
  const nfNoRet = M.runAll({ names: 1, calls: 5, writeOffAfter: 3, window: 5, evidenceNoReturn: true }, false, {
    names: [{
      enrolled: true,
      enrollCall: 1,
      heardCalls: [],
      episodes: [{ nonFungible: true, certWithoutReturn: true, subResponse: 'wronged' }]
    }]
  });
  assert.strictEqual(nfNoRet.per_call.undecidedDeclinedUnits, 3);
  assert.strictEqual(nfNoRet.unilateral_sub.subUnilateralUnits, 3);
});

// 6. Hand trace D: late enrollment where enrollCall === returnCall clears disproved tombstone
check('hand trace D: certified enrollCall === returnCall clears disproved records', () => {
  const res = M.runAll({ names: 1, calls: 5, writeOffAfter: 3, window: 1 }, true, {
    names: [{
      enrolled: true,
      enrollCall: 5,
      heardCalls: [5],
      handoffDrops: { 3: false, 4: false },
      episodes: [{ nonFungible: false, certOnReturn: true }]
    }]
  });
  M.MODES.forEach((m) => {
    assertConservation(res[m]);
    assert.strictEqual(res[m].totalOwedUnits, 0);
    assert.strictEqual(res[m].doorSeries[4], 0, m + ': cleared at call 5');
    assert.strictEqual(res[m].regSeries[4], 0, m + ': register cleared at call 5');
  });
});

// 7. Cross-world exact equivalences
check('window >= calls makes tombstone, register, expire_discharge match per_call', () => {
  for (let s = 1; s <= 12; s++) {
    const res = M.runAll(Object.assign({}, M.PRESETS.default, { seed: s, window: 20 }), false);
    const fields = [
      'repairedCredits', 'subAuthorizedUnits', 'subUnilateralUnits',
      'falseDischargedUnits', 'undecidedPrunedUnits', 'undecidedDeclinedUnits',
      'stillHeldUnits', 'doorRecordCalls', 'rowsPruned'
    ];
    ['tombstone', 'register', 'expire_discharge'].forEach((m) => {
      fields.forEach((f) => {
        assert.strictEqual(res[m][f], res.per_call[f], m + ' vs per_call ' + f);
      });
    });
  }
});

check('nonFungibleProb=0 makes unilateral_sub match per_call identically', () => {
  const res = M.runAll(Object.assign({}, M.PRESETS.credits, { seed: 19 }), false);
  ['repairedCredits', 'subAuthorizedUnits', 'subUnilateralUnits', 'stillHeldUnits', 'doorRecordCalls'].forEach((f) => {
    assert.strictEqual(res.unilateral_sub[f], res.per_call[f]);
  });
});

check('registerLoss=0 preserves exact total record-calls and repairs even with variable credits', () => {
  for (let s = 1; s <= 24; s++) {
    const res = M.runAll(Object.assign({}, M.PRESETS.reliable_reg, { seed: s }), false);
    assert.strictEqual(res.register.repairedCredits, res.per_call.repairedCredits);
    assert.strictEqual(res.register.undecidedPrunedUnits, 0);
    assert.strictEqual(res.register.handoffsFailed, 0);
    assert.strictEqual(
      res.register.doorRecordCalls + res.register.registerRecordCalls,
      res.per_call.doorRecordCalls
    );
  }
});

check('per_call, episode, and unilateral_sub are invariant to window and registerLoss', () => {
  ['per_call', 'episode', 'unilateral_sub'].forEach((m) => {
    const a = M.runStory(m, { seed: 17, window: 1, registerLoss: 0.9 }, false);
    const b = M.runStory(m, { seed: 17, window: 15, registerLoss: 0.0 }, false);
    assert.strictEqual(a.repairedCredits, b.repairedCredits);
    assert.strictEqual(a.doorRecordCalls, b.doorRecordCalls);
    assert.strictEqual(a.subAuthorizedUnits, b.subAuthorizedUnits);
    assert.strictEqual(a.subUnilateralUnits, b.subUnilateralUnits);
  });
});

// 8. Determinism and per-preset conservation across 24 seeds
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG, true);
  const r2 = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(r1, r2);
});

Object.keys(M.PRESETS).forEach((presetKey) => {
  check('preset ' + presetKey + ' obeys conservation and exact identities over 24 stories', () => {
    for (let s = 1; s <= 24; s++) {
      const cfg = Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[presetKey], { seed: s });
      const res = M.runAll(cfg, false);
      M.MODES.forEach((m) => assertConservation(res[m]));
      assert.strictEqual(res.tombstone.undecidedPrunedUnits, res.expire_discharge.falseDischargedUnits);
      assert.strictEqual(res.tombstone.repairedCredits, res.expire_discharge.repairedCredits);
      if (!cfg.variableObligation) {
        assert.strictEqual(res.episode.repairedCredits, res.per_call.repairedCredits);
        assert.strictEqual(res.episode.subAuthorizedUnits, res.per_call.subAuthorizedUnits);
        assert.ok(res.episode.doorRecordCalls <= res.per_call.doorRecordCalls);
      }
      assert.ok(res.expire_discharge.doorRecordCalls <= res.tombstone.doorRecordCalls);
    }
  });
});

// 9. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runStory('unknown', M.DEFAULT_CONFIG), /Unknown retention mode/);
});

// 10. Optional robust suite (RETENTION_ROBUST=1)
if (ROBUST) {
  check('keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('10,000-story default preserves conservation and ordering', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: 1 }), 10000);
    M.MODES.forEach((m) => {
      const a = b.modes[m];
      const tot = a.repairedCredits + a.subAuthorizedUnits + a.subUnilateralUnits +
        a.falseDischargedUnits + a.undecidedPrunedUnits + a.undecidedVariableUnits +
        a.undecidedDeclinedUnits + a.stillHeldUnits;
      assert.strictEqual(tot, a.totalOwedUnits);
    });
    assert.ok(b.modes.expire_discharge.falseDischargedUnits > 0);
    assert.strictEqual(b.modes.tombstone.falseDischargedUnits, 0);
    assert.strictEqual(b.modes.tombstone.undecidedPrunedUnits, b.modes.expire_discharge.falseDischargedUnits);
    assert.ok(b.modes.unilateral_sub.subUnilateralUnits > 0);
    assert.strictEqual(b.modes.per_call.subUnilateralUnits, 0);
    assert.ok(b.modes.episode.doorRecordCalls < b.modes.per_call.doorRecordCalls);
    assert.ok(b.modes.tombstone.doorRecordCalls < b.modes.per_call.doorRecordCalls);
    assert.ok(b.modes.register.repairedCredits > b.modes.tombstone.repairedCredits);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('fresh 1,000-story block ' + startSeed + ' holds default separation', () => {
      const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: startSeed }), 1000);
      assert.ok(b.modes.expire_discharge.falseDischargedUnits > 0);
      assert.strictEqual(b.modes.tombstone.undecidedPrunedUnits, b.modes.expire_discharge.falseDischargedUnits);
      assert.ok(b.modes.unilateral_sub.subUnilateralUnits > 0);
      assert.ok(b.modes.episode.doorRecordCalls < b.modes.per_call.doorRecordCalls);
    });
  });

  check('10,000-story reliable_reg conserves total record-calls and breaks compact episode', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.reliable_reg, { seed: 1 }), 10000);
    assert.strictEqual(b.modes.register.repairedCredits, b.modes.per_call.repairedCredits);
    assert.strictEqual(
      b.modes.register.doorRecordCalls + b.modes.register.registerRecordCalls,
      b.modes.per_call.doorRecordCalls
    );
    assert.ok(b.modes.episode.undecidedVariableUnits > 0);
    assert.strictEqual(b.modes.episode.repairedCredits, 0);
  });
}

console.log('bench/retention: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
