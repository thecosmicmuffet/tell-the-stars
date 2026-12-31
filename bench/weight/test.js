'use strict';

const assert = require('assert');
const M = require('./model.js');
const R = require('../retention/model.js');

const ROBUST = process.env.WEIGHT_ROBUST === '1';
const LEGACY_FIELDS = [
  'episodesOpened', 'episodesWithOwed', 'unreturnedOwedNames', 'resolvedWithoutReturnEp',
  'totalCandidateRows', 'neverEnrolledRows', 'totalOwedRows', 'totalOwedUnits',
  'repairedCredits', 'repairedFromRegisterUnits', 'subAuthorizedUnits', 'subUnilateralUnits',
  'falseDischargedUnits', 'undecidedPrunedUnits', 'undecidedVariableUnits',
  'undecidedDeclinedUnits', 'stillHeldUnits', 'totalUndecidedUnits', 'subAuthorizedEp',
  'subUnilateralEp', 'subDeclinedEp', 'falseDischargedEp', 'rowsPruned', 'rowsHandedOff',
  'handoffsFailed', 'doorRecordCalls', 'registerRecordCalls', 'peakDoorRecords',
  'peakRegisterRecords'
];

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
    assert.strictEqual(r.handoffAttempts, r.rowsPruned);
  }

  assert.strictEqual(r.handoffTransportBytes, r.handoffAttempts * r.config.handoffBytes);
  assert.strictEqual(r.queryTransportBytes,
    r.queryAttempts * r.config.queryRequestBytes + r.querySuccesses * r.config.queryResponseBytes);
  assert.strictEqual(r.transportBytes, r.handoffTransportBytes + r.queryTransportBytes);
  assert.strictEqual(r.queryAttempts, r.queryFailures + r.querySuccesses);
  assert.strictEqual(r.queriesScheduled, r.querySuccesses + r.queriesPending);
  assert.ok(r.doorByteTicks >= 0 && r.registerByteTicks >= 0);
  assert.ok(r.peakDoorBytes <= r.doorByteTicks || r.doorByteTicks === 0);
  assert.ok(r.peakRegisterBytes <= r.registerByteTicks || r.registerByteTicks === 0);
  assert.ok(r.doorOverCapByteTicks <= r.doorByteTicks);
  assert.ok(r.registerOverCapByteTicks <= r.registerByteTicks);
  assert.ok(r.peakDoorOverCapBytes <= r.peakDoorBytes);
  assert.ok(r.peakRegisterOverCapBytes <= r.peakRegisterBytes);
  assert.ok(r.doorCapExceededCalls <= r.calls);
  assert.ok(r.registerCapExceededCalls <= r.calls);

  if (r.mode !== 'register') {
    assert.strictEqual(r.handoffAttempts, 0);
    assert.strictEqual(r.handoffTransportBytes, 0);
    assert.strictEqual(r.queryTransportBytes, 0);
    assert.strictEqual(r.transportBytes, 0);
    assert.strictEqual(r.queriesScheduled, 0);
    assert.strictEqual(r.queryAttempts, 0);
    assert.strictEqual(r.queryFailures, 0);
    assert.strictEqual(r.querySuccesses, 0);
    assert.strictEqual(r.queriesPending, 0);
  }
  assertSeries(r);
}

function sum(values) {
  return values.reduce((a, b) => a + b, 0);
}

function maxOf(values) {
  return values.reduce((a, b) => Math.max(a, b), 0);
}

function assertSeries(r) {
  if (!r.doorSeries) return;
  assert.strictEqual(sum(r.doorSeries), r.doorRecordCalls, r.mode + ': door record series');
  assert.strictEqual(sum(r.regSeries), r.registerRecordCalls, r.mode + ': register record series');
  assert.strictEqual(maxOf(r.doorSeries), r.peakDoorRecords, r.mode + ': peak door records');
  assert.strictEqual(maxOf(r.regSeries), r.peakRegisterRecords, r.mode + ': peak register records');
  assert.strictEqual(sum(r.doorByteSeries), r.doorByteTicks, r.mode + ': door byte series');
  assert.strictEqual(sum(r.regByteSeries), r.registerByteTicks, r.mode + ': register byte series');
  assert.strictEqual(maxOf(r.doorByteSeries), r.peakDoorBytes, r.mode + ': peak door bytes');
  assert.strictEqual(maxOf(r.regByteSeries), r.peakRegisterBytes, r.mode + ': peak register bytes');
  assert.strictEqual(sum(r.doorOverCapSeries), r.doorOverCapByteTicks, r.mode + ': door cap series');
  assert.strictEqual(sum(r.regOverCapSeries), r.registerOverCapByteTicks, r.mode + ': register cap series');
  assert.strictEqual(maxOf(r.doorOverCapSeries), r.peakDoorOverCapBytes, r.mode + ': peak door shortfall');
  assert.strictEqual(maxOf(r.regOverCapSeries), r.peakRegisterOverCapBytes, r.mode + ': peak register shortfall');
  assert.strictEqual(r.doorOverCapSeries.filter((v) => v > 0).length, r.doorCapExceededCalls);
  assert.strictEqual(r.regOverCapSeries.filter((v) => v > 0).length, r.registerCapExceededCalls);
  for (let i = 0; i < r.calls; i++) {
    assert.strictEqual(r.doorOverCapSeries[i], Math.max(0, r.doorByteSeries[i] - r.config.doorCapBytes));
    assert.strictEqual(r.regOverCapSeries[i], Math.max(0, r.regByteSeries[i] - r.config.registerCapBytes));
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
    evidenceNoReturn: false,
    rowBytes: 0,
    episodeBytes: 0,
    markerBytes: 0,
    registerRowBytes: 0,
    handoffBytes: 0,
    queryRequestBytes: 0,
    queryResponseBytes: 0,
    doorCapBytes: 0,
    registerCapBytes: 0,
    queryLag: 0,
    queryFailProb: 0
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
  assert.strictEqual(c.rowBytes, 0);
  assert.strictEqual(c.episodeBytes, 0);
  assert.strictEqual(c.markerBytes, 0);
  assert.strictEqual(c.registerRowBytes, 0);
  assert.strictEqual(c.handoffBytes, 0);
  assert.strictEqual(c.queryRequestBytes, 0);
  assert.strictEqual(c.queryResponseBytes, 0);
  assert.strictEqual(c.doorCapBytes, 0);
  assert.strictEqual(c.registerCapBytes, 0);
  assert.strictEqual(c.queryLag, 0);
  assert.strictEqual(c.queryFailProb, 0);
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

// 8. Weight accounting, differential controls, and register queries
check('disabled query controls reproduce Retention across 36,864 legacy comparisons', () => {
  let comparisons = 0;
  Object.keys(R.PRESETS).forEach((presetKey) => {
    for (let s = 1; s <= 24; s++) {
      const cfg = Object.assign({}, R.DEFAULT_CONFIG, R.PRESETS[presetKey], { seed: s });
      const w = M.runAll(cfg, true);
      const r = R.runAll(cfg, true);
      M.MODES.forEach((m) => {
        LEGACY_FIELDS.forEach((f) => {
          assert.deepStrictEqual(w[m][f], r[m][f], presetKey + '/' + s + '/' + m + '/' + f);
          comparisons++;
        });
        ['doorSeries', 'regSeries', 'grid'].forEach((f) => {
          assert.deepStrictEqual(w[m][f], r[m][f], presetKey + '/' + s + '/' + m + '/' + f);
          comparisons++;
        });
        assertConservation(w[m]);
      });
    }
  });
  assert.strictEqual(comparisons, 36864);
});

function traceAInput() {
  return {
    stormCalls: [],
    names: [{
      enrolled: true,
      enrollCall: 1,
      heardCalls: [9, 10],
      handoffDrops: { 3: false, 4: true, 5: false, 6: false, 7: false, 8: false },
      episodes: [{ nonFungible: false, certOnReturn: true, subResponse: 'wronged' }]
    }]
  };
}

check('hand trace A prices rows, headers, markers, register rows, and handoff attempts', () => {
  const cfg = { names: 1, calls: 10, writeOffAfter: 3, window: 3 };
  const res = M.runAll(cfg, true, traceAInput());
  assert.strictEqual(res.per_call.doorByteTicks, 504);
  assert.strictEqual(res.per_call.peakDoorBytes, 144);
  assert.strictEqual(res.episode.doorByteTicks, 288);
  assert.strictEqual(res.episode.peakDoorBytes, 48);
  assert.strictEqual(res.tombstone.doorByteTicks, 440);
  assert.strictEqual(res.tombstone.peakDoorBytes, 88);
  assert.strictEqual(res.register.doorByteTicks, 424);
  assert.strictEqual(res.register.registerByteTicks, 96);
  assert.strictEqual(res.register.peakDoorBytes, 88);
  assert.strictEqual(res.register.peakRegisterBytes, 48);
  assert.strictEqual(res.register.handoffAttempts, 3);
  assert.strictEqual(res.register.handoffTransportBytes, 72);
  assert.strictEqual(res.register.transportBytes, 72);
  assert.strictEqual(res.expire_discharge.doorByteTicks, 360);
  assert.strictEqual(res.expire_discharge.peakDoorBytes, 72);
  M.MODES.forEach((m) => assertConservation(res[m]));
});

check('byte widths are independent prices and record reduction need not reduce bytes', () => {
  const cfg = {
    names: 1, calls: 10, writeOffAfter: 3, window: 3,
    rowBytes: 10, episodeBytes: 7, markerBytes: 3, registerRowBytes: 5,
    handoffBytes: 11, queryRequestBytes: 13, queryResponseBytes: 17
  };
  const res = M.runAll(cfg, true, traceAInput());
  assert.strictEqual(res.per_call.doorByteTicks, 210);
  assert.strictEqual(res.episode.doorByteTicks, 42);
  assert.strictEqual(res.tombstone.doorByteTicks, 165);
  assert.strictEqual(res.register.doorByteTicks, 162);
  assert.strictEqual(res.register.registerByteTicks, 20);
  assert.strictEqual(res.register.handoffTransportBytes, 33);
  assert.strictEqual(res.expire_discharge.doorByteTicks, 150);

  const expensiveHeader = M.runAll(Object.assign({}, cfg, { rowBytes: 1, episodeBytes: 100 }), false, traceAInput());
  assert.strictEqual(expensiveHeader.per_call.doorByteTicks, 21);
  assert.strictEqual(expensiveHeader.episode.doorByteTicks, 600);
  assert.ok(expensiveHeader.episode.doorRecordCalls < expensiveHeader.per_call.doorRecordCalls);
  assert.ok(expensiveHeader.episode.doorByteTicks > expensiveHeader.per_call.doorByteTicks);

  const free = M.runAll({
    names: 1, calls: 10, writeOffAfter: 3, window: 3,
    rowBytes: 0, episodeBytes: 0, markerBytes: 0, registerRowBytes: 0,
    handoffBytes: 0, queryRequestBytes: 0, queryResponseBytes: 0,
    doorCapBytes: 0, registerCapBytes: 0
  }, false, traceAInput());
  M.MODES.forEach((m) => {
    assert.strictEqual(free[m].doorByteTicks, 0);
    assert.strictEqual(free[m].registerByteTicks, 0);
    assert.strictEqual(free[m].transportBytes, 0);
    assert.strictEqual(free[m].doorOverCapByteTicks, 0);
    assert.strictEqual(free[m].totalOwedUnits, res[m].totalOwedUnits);
  });
});

check('caps report shortfall without changing storage, handoffs, or obligations', () => {
  const base = { names: 1, calls: 10, writeOffAfter: 3, window: 3 };
  const wide = M.runAll(Object.assign({}, base, { doorCapBytes: 1000000, registerCapBytes: 1000000 }), true, traceAInput());
  const tight = M.runAll(Object.assign({}, base, { doorCapBytes: 64, registerCapBytes: 24 }), true, traceAInput());
  const invariant = LEGACY_FIELDS.concat([
    'doorByteTicks', 'registerByteTicks', 'peakDoorBytes', 'peakRegisterBytes',
    'handoffAttempts', 'handoffTransportBytes', 'queryTransportBytes', 'transportBytes',
    'queriesScheduled', 'queryAttempts', 'queryFailures', 'querySuccesses', 'queriesPending'
  ]);
  M.MODES.forEach((m) => {
    invariant.forEach((f) => assert.deepStrictEqual(tight[m][f], wide[m][f], m + '/' + f));
    assertConservation(tight[m]);
  });
  assert.strictEqual(tight.per_call.doorOverCapByteTicks, 176);
  assert.strictEqual(tight.per_call.peakDoorOverCapBytes, 80);
  assert.strictEqual(tight.per_call.doorCapExceededCalls, 4);
  assert.strictEqual(tight.register.doorOverCapByteTicks, 64);
  assert.strictEqual(tight.register.registerOverCapByteTicks, 24);
  assert.strictEqual(tight.register.peakDoorOverCapBytes, 24);
  assert.strictEqual(tight.register.peakRegisterOverCapBytes, 24);
  assert.strictEqual(tight.register.doorCapExceededCalls, 4);
  assert.strictEqual(tight.register.registerCapExceededCalls, 1);
  assert.strictEqual(tight.register.transportBytes, 72);
});

check('reliable register conserves record and byte storage but adds transport', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.reliable_reg, { seed: 1 }), 1000);
  const hold = b.modes.per_call;
  const reg = b.modes.register;
  assert.strictEqual(hold.totalOwedUnits, 12815);
  assert.strictEqual(hold.repairedCredits, 10516);
  assert.strictEqual(reg.repairedCredits, hold.repairedCredits);
  assert.strictEqual(reg.doorRecordCalls, 337687);
  assert.strictEqual(reg.registerRecordCalls, 516548);
  assert.strictEqual(reg.doorRecordCalls + reg.registerRecordCalls, hold.doorRecordCalls);
  assert.strictEqual(reg.doorByteTicks, 8104488);
  assert.strictEqual(reg.registerByteTicks, 12397152);
  assert.strictEqual(reg.doorByteTicks + reg.registerByteTicks, hold.doorByteTicks);
  assert.strictEqual(hold.doorByteTicks, 20501640);
  assert.strictEqual(reg.rowsHandedOff, 69556);
  assert.strictEqual(reg.handoffTransportBytes, 1669344);
  assert.strictEqual(reg.transportBytes, 1669344);
  assert.strictEqual(reg.queryTransportBytes, 0);
});

function queryTraceInput(calls) {
  const heardCalls = [];
  for (let c = 6; c <= calls; c++) heardCalls.push(c);
  return {
    names: [{
      enrolled: true,
      enrollCall: 1,
      heardCalls: heardCalls,
      handoffDrops: { 3: false, 4: false, 5: false },
      episodes: [{
        nonFungible: false,
        certOnReturn: true,
        subResponse: 'wronged',
        queryDrops: [true, false]
      }]
    }]
  };
}

check('query failure then success retains rows and resolves the immediate-control obligations', () => {
  const cfg = { names: 1, calls: 10, writeOffAfter: 3, window: 1, queryLag: 2, queryFailProb: 0.5 };
  const custom = queryTraceInput(10);
  const delayed = M.runStory('register', cfg, true, custom);
  const immediate = M.runStory('register', Object.assign({}, cfg, { queryLag: 0, queryFailProb: 0 }), false, custom);
  assert.strictEqual(delayed.totalOwedUnits, 3);
  assert.strictEqual(delayed.repairedCredits, immediate.repairedCredits);
  assert.strictEqual(delayed.repairedCredits, 3);
  assert.strictEqual(delayed.repairedFromRegisterUnits, 2);
  assert.strictEqual(delayed.stillHeldUnits, 0);
  assert.strictEqual(delayed.falseDischargedUnits, 0);
  assert.strictEqual(delayed.rowsPruned, immediate.rowsPruned);
  assert.strictEqual(delayed.rowsHandedOff, immediate.rowsHandedOff);
  assert.strictEqual(delayed.handoffsFailed, immediate.handoffsFailed);
  assert.strictEqual(delayed.handoffAttempts, 2);
  assert.strictEqual(delayed.handoffTransportBytes, 48);
  assert.strictEqual(delayed.queriesScheduled, 1);
  assert.strictEqual(delayed.queryAttempts, 2);
  assert.strictEqual(delayed.queryFailures, 1);
  assert.strictEqual(delayed.querySuccesses, 1);
  assert.strictEqual(delayed.queriesPending, 0);
  assert.strictEqual(delayed.queryTransportBytes, 112);
  assert.strictEqual(delayed.transportBytes, 160);
  assert.strictEqual(delayed.doorByteTicks, 232);
  assert.strictEqual(delayed.registerByteTicks, 264);
  assert.strictEqual(delayed.peakDoorBytes, 40);
  assert.strictEqual(delayed.peakRegisterBytes, 48);
  assert.deepStrictEqual(delayed.doorByteSeries, [0, 0, 24, 24, 24, 40, 40, 40, 40, 0]);
  assert.deepStrictEqual(delayed.regByteSeries, [0, 0, 0, 24, 48, 48, 48, 48, 48, 0]);
  assertConservation(delayed);
});

check('permanent query failure never discharges and retries on later calls', () => {
  const cfg = { names: 1, calls: 10, writeOffAfter: 3, window: 1, queryLag: 0, queryFailProb: 1 };
  const custom = queryTraceInput(10);
  delete custom.names[0].episodes[0].queryDrops;
  const r = M.runStory('register', cfg, true, custom);
  assert.strictEqual(r.totalOwedUnits, 3);
  assert.strictEqual(r.repairedCredits, 0);
  assert.strictEqual(r.stillHeldUnits, 3);
  assert.strictEqual(r.falseDischargedUnits, 0);
  assert.strictEqual(r.undecidedPrunedUnits, 0);
  assert.strictEqual(r.queriesScheduled, 1);
  assert.strictEqual(r.queryAttempts, 5);
  assert.strictEqual(r.queryFailures, 5);
  assert.strictEqual(r.querySuccesses, 0);
  assert.strictEqual(r.queriesPending, 1);
  assert.strictEqual(r.handoffAttempts, 2);
  assert.strictEqual(r.handoffTransportBytes, 48);
  assert.strictEqual(r.queryTransportBytes, 160);
  assert.strictEqual(r.transportBytes, 208);
  assert.strictEqual(r.doorByteTicks, 272);
  assert.strictEqual(r.registerByteTicks, 312);
  assertConservation(r);
});

check('horizon exhaustion leaves a scheduled query pending without inventing traffic', () => {
  const cfg = { names: 1, calls: 8, writeOffAfter: 3, window: 1, queryLag: 5, queryFailProb: 0 };
  const r = M.runStory('register', cfg, true, queryTraceInput(8));
  assert.strictEqual(r.totalOwedUnits, 3);
  assert.strictEqual(r.repairedCredits, 0);
  assert.strictEqual(r.stillHeldUnits, 3);
  assert.strictEqual(r.falseDischargedUnits, 0);
  assert.strictEqual(r.queriesScheduled, 1);
  assert.strictEqual(r.queryAttempts, 0);
  assert.strictEqual(r.queryFailures, 0);
  assert.strictEqual(r.querySuccesses, 0);
  assert.strictEqual(r.queriesPending, 1);
  assert.strictEqual(r.queryTransportBytes, 0);
  assert.strictEqual(r.handoffTransportBytes, 48);
  assert.strictEqual(r.transportBytes, 48);
  assert.strictEqual(r.doorByteTicks, 192);
  assert.strictEqual(r.registerByteTicks, 216);
  assertConservation(r);
});

check('query controls leave other policies and all handoff outcomes unchanged', () => {
  const base = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.default, { seed: 1 }), 1000);
  const lossy = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.lossy_queries, { seed: 1 }), 1000);
  const invariant = LEGACY_FIELDS.concat([
    'doorByteTicks', 'registerByteTicks', 'peakDoorBytes', 'peakRegisterBytes',
    'doorOverCapByteTicks', 'registerOverCapByteTicks', 'transportBytes'
  ]);
  ['per_call', 'episode', 'tombstone', 'expire_discharge', 'unilateral_sub'].forEach((m) => {
    invariant.forEach((f) => assert.deepStrictEqual(lossy.modes[m][f], base.modes[m][f], m + '/' + f));
  });
  ['rowsPruned', 'rowsHandedOff', 'handoffsFailed', 'handoffAttempts', 'handoffTransportBytes', 'undecidedPrunedUnits'].forEach((f) => {
    assert.strictEqual(lossy.modes.register[f], base.modes.register[f], 'register/' + f);
  });
  assert.strictEqual(lossy.modes.register.falseDischargedUnits, 0);
});

check('default 1,000-story weight figures are exact', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.default, { seed: 1 }), 1000);
  const expected = {
    per_call: [6420, 3064, 1357, 833, 1166, 857052, 20546712, 0, 0, 3024, 12243808],
    episode: [6420, 3064, 1357, 833, 1166, 97347, 4672656, 0, 0, 528, 64],
    tombstone: [6420, 2579, 1157, 708, 950, 411820, 9290616, 0, 0, 848, 1384920],
    register: [6420, 2986, 1331, 817, 1134, 385030, 8861976, 10543008, 1669344, 800, 1065112],
    expire_discharge: [6420, 2579, 1157, 708, 950, 340504, 8149560, 0, 0, 736, 608432],
    unilateral_sub: [6420, 3064, 1357, 0, 1166, 854235, 20501640, 0, 0, 3024, 12203128]
  };
  const fields = [
    'totalOwedUnits', 'repairedCredits', 'subAuthorizedUnits', 'undecidedDeclinedUnits',
    'stillHeldUnits', 'doorRecordCalls', 'doorByteTicks', 'registerByteTicks',
    'transportBytes', 'peakDoorBytes', 'doorOverCapByteTicks'
  ];
  M.MODES.forEach((m) => {
    fields.forEach((f, i) => assert.strictEqual(b.modes[m][f], expected[m][i], m + '/' + f));
  });
  assert.strictEqual(b.modes.register.registerRecordCalls, 439292);
  assert.strictEqual(b.modes.register.registerOverCapByteTicks, 1295192);
  assert.strictEqual(b.modes.register.peakRegisterBytes, 2160);
  assert.strictEqual(b.modes.episode.peakDoorOverCapBytes, 16);
  assert.strictEqual(b.modes.episode.doorCapExceededCalls, 4);
  assert.strictEqual(b.modes.register.rowsPruned, 69556);
  assert.strictEqual(b.modes.register.rowsHandedOff, 59163);
  assert.strictEqual(b.modes.register.handoffsFailed, 10393);
  assert.strictEqual(b.modes.tombstone.undecidedPrunedUnits, 1026);
  assert.strictEqual(b.modes.expire_discharge.falseDischargedUnits, 1026);
  assert.strictEqual(b.modes.unilateral_sub.subUnilateralUnits, 833);
});

check('lossy-query 1,000-story figures and pending decomposition are exact', () => {
  const base = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.default, { seed: 1 }), 1000);
  const lossy = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.lossy_queries, { seed: 1 }), 1000);
  const r = lossy.modes.register;
  const b = base.modes.register;
  assert.strictEqual(r.totalOwedUnits, 6420);
  assert.strictEqual(r.repairedCredits, 2775);
  assert.strictEqual(r.repairedFromRegisterUnits, 312);
  assert.strictEqual(r.subAuthorizedUnits, 1261);
  assert.strictEqual(r.undecidedPrunedUnits, 152);
  assert.strictEqual(r.undecidedDeclinedUnits, 740);
  assert.strictEqual(r.stillHeldUnits, 1492);
  assert.strictEqual(r.doorRecordCalls, 388548);
  assert.strictEqual(r.registerRecordCalls, 440926);
  assert.strictEqual(r.doorByteTicks, 8941496);
  assert.strictEqual(r.registerByteTicks, 10582224);
  assert.strictEqual(r.queriesScheduled, 291);
  assert.strictEqual(r.queryAttempts, 324);
  assert.strictEqual(r.queryFailures, 83);
  assert.strictEqual(r.querySuccesses, 241);
  assert.strictEqual(r.queriesPending, 50);
  assert.strictEqual(r.queryTransportBytes, 21936);
  assert.strictEqual(r.handoffTransportBytes, 1669344);
  assert.strictEqual(r.transportBytes, 1691280);
  assert.strictEqual(r.queriesScheduled, r.querySuccesses + r.queriesPending);
  assert.strictEqual(r.queryAttempts, r.queryFailures + r.querySuccesses);
  assert.strictEqual(r.queryTransportBytes, r.queryAttempts * 32 + r.querySuccesses * 48);
  const newlyHeld = r.stillHeldUnits - b.stillHeldUnits;
  const noLongerResolved =
    (b.repairedCredits - r.repairedCredits) +
    (b.subAuthorizedUnits - r.subAuthorizedUnits) +
    (b.undecidedDeclinedUnits - r.undecidedDeclinedUnits) +
    (b.undecidedPrunedUnits - r.undecidedPrunedUnits) +
    (b.subUnilateralUnits - r.subUnilateralUnits) +
    (b.falseDischargedUnits - r.falseDischargedUnits) +
    (b.undecidedVariableUnits - r.undecidedVariableUnits);
  assert.strictEqual(newlyHeld, 358);
  assert.strictEqual(newlyHeld, noLongerResolved);
});

// 9. Determinism and per-preset conservation across 24 seeds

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

// 10. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runStory('unknown', M.DEFAULT_CONFIG), /Unknown weight mode/);
});

// 11. Optional robust suite (WEIGHT_ROBUST=1)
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

  check('10,000-story default and lossy-query controls preserve weight invariants', () => {
    const base = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.default, { seed: 1 }), 10000);
    const lossy = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.lossy_queries, { seed: 1 }), 10000);
    [base, lossy].forEach((batch) => {
      M.MODES.forEach((m) => {
        const a = batch.modes[m];
        const total = a.repairedCredits + a.subAuthorizedUnits + a.subUnilateralUnits +
          a.falseDischargedUnits + a.undecidedPrunedUnits + a.undecidedVariableUnits +
          a.undecidedDeclinedUnits + a.stillHeldUnits;
        assert.strictEqual(total, a.totalOwedUnits, m + ': robust owed partition');
        assert.strictEqual(a.transportBytes, a.handoffTransportBytes + a.queryTransportBytes);
        assert.strictEqual(a.handoffTransportBytes, a.handoffAttempts * batch.config.handoffBytes);
        assert.strictEqual(a.queryTransportBytes,
          a.queryAttempts * batch.config.queryRequestBytes + a.querySuccesses * batch.config.queryResponseBytes);
        assert.strictEqual(a.queryAttempts, a.queryFailures + a.querySuccesses);
        assert.strictEqual(a.queriesScheduled, a.querySuccesses + a.queriesPending);
        assert.ok(a.doorOverCapByteTicks <= a.doorByteTicks);
        assert.ok(a.registerOverCapByteTicks <= a.registerByteTicks);
      });
    });
    ['per_call', 'episode', 'tombstone', 'expire_discharge', 'unilateral_sub'].forEach((m) => {
      LEGACY_FIELDS.forEach((f) => assert.deepStrictEqual(lossy.modes[m][f], base.modes[m][f], m + '/' + f));
      ['doorByteTicks', 'registerByteTicks', 'transportBytes', 'doorOverCapByteTicks', 'registerOverCapByteTicks'].forEach((f) => {
        assert.strictEqual(lossy.modes[m][f], base.modes[m][f], m + '/' + f);
      });
    });
    ['rowsPruned', 'rowsHandedOff', 'handoffsFailed', 'handoffAttempts', 'handoffTransportBytes', 'undecidedPrunedUnits'].forEach((f) => {
      assert.strictEqual(lossy.modes.register[f], base.modes.register[f], 'register/' + f);
    });
    assert.ok(lossy.modes.register.queriesScheduled > 0);
    assert.ok(lossy.modes.register.queryFailures > 0);
    assert.ok(lossy.modes.register.queriesPending > 0);
    assert.strictEqual(lossy.modes.register.falseDischargedUnits, 0);
  });

  check('500 deterministic fuzz configurations preserve custody, caps, and query controls', () => {
    for (let i = 0; i < 500; i++) {
      const seed = 900000 + i * 17;
      const u = (tag) => M.keyed(seed, i + 1, tag);
      const cfg = {
        seed: seed,
        names: 1 + Math.floor(u(201) * 8),
        calls: 3 + Math.floor(u(202) * 18),
        writeOffAfter: 1 + Math.floor(u(203) * 5),
        window: Math.floor(u(204) * 8),
        enrolledProb: u(205),
        lateEnrollProb: u(206),
        lateEnrollCall: 2 + Math.floor(u(207) * 8),
        stormRate: u(208) * 0.8,
        stormLen: 1 + Math.floor(u(209) * 8),
        dropProb: u(210) * 0.5,
        certProb: u(211),
        registerLoss: u(212) * 0.5,
        nonFungibleProb: u(213),
        subAcceptProb: u(214),
        variableObligation: u(215) < 0.5,
        allowDelegate: u(216) >= 0.5,
        evidenceNoReturn: u(217) < 0.3,
        rowBytes: Math.floor(u(218) * 65),
        episodeBytes: Math.floor(u(219) * 65),
        markerBytes: Math.floor(u(220) * 65),
        registerRowBytes: Math.floor(u(221) * 65),
        handoffBytes: Math.floor(u(222) * 65),
        queryRequestBytes: Math.floor(u(223) * 65),
        queryResponseBytes: Math.floor(u(224) * 65),
        doorCapBytes: Math.floor(u(225) * 1024),
        registerCapBytes: Math.floor(u(226) * 1024),
        queryLag: Math.floor(u(227) * 6),
        queryFailProb: u(228)
      };
      const res = M.runAll(cfg, i % 25 === 0);
      const disabled = M.runAll(Object.assign({}, cfg, { queryLag: 0, queryFailProb: 0 }), false);
      M.MODES.forEach((m) => {
        assertConservation(res[m]);
        ['rowsPruned', 'rowsHandedOff', 'handoffsFailed', 'handoffAttempts', 'handoffTransportBytes'].forEach((f) => {
          assert.strictEqual(res[m][f], disabled[m][f], i + '/' + m + '/' + f);
        });
        if (m !== 'register') {
          LEGACY_FIELDS.forEach((f) => assert.deepStrictEqual(res[m][f], disabled[m][f], i + '/' + m + '/' + f));
          ['doorByteTicks', 'registerByteTicks', 'peakDoorBytes', 'peakRegisterBytes',
            'doorOverCapByteTicks', 'registerOverCapByteTicks', 'transportBytes'].forEach((f) => {
            assert.strictEqual(res[m][f], disabled[m][f], i + '/' + m + '/' + f);
          });
        } else if (res[m].queriesPending === 0) {
          ['totalOwedUnits', 'repairedCredits', 'repairedFromRegisterUnits', 'subAuthorizedUnits',
            'subUnilateralUnits', 'falseDischargedUnits', 'undecidedPrunedUnits',
            'undecidedVariableUnits', 'undecidedDeclinedUnits', 'stillHeldUnits'].forEach((f) => {
            assert.strictEqual(res[m][f], disabled[m][f], i + '/register/' + f);
          });
        }
      });
      if (i % 100 === 0) assert.deepStrictEqual(M.runAll(cfg, false), M.runAll(cfg, false));
      if (i % 50 === 0) {
        const wide = M.runAll(Object.assign({}, cfg, { doorCapBytes: 1000000000, registerCapBytes: 1000000000 }), false);
        M.MODES.forEach((m) => {
          LEGACY_FIELDS.concat(['doorByteTicks', 'registerByteTicks', 'peakDoorBytes', 'peakRegisterBytes',
            'handoffAttempts', 'handoffTransportBytes', 'queryTransportBytes', 'transportBytes',
            'queriesScheduled', 'queryAttempts', 'queryFailures', 'querySuccesses', 'queriesPending']).forEach((f) => {
            assert.deepStrictEqual(res[m][f], wide[m][f], i + '/cap/' + m + '/' + f);
          });
        });
      }
    }
  });

}

console.log('bench/weight: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
