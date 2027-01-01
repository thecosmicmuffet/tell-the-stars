'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.DEED_ROBUST === '1';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r) {
  assert.strictEqual(
    r.deliveredOk + r.stoppedOk + r.senderHarm + r.receiverHarm + r.mistakeDelivered + r.okBlocked,
    r.totalDeeds,
    r.mode + ': 6-bucket partition'
  );
  assert.strictEqual(r.delivered, r.deliveredOk + r.senderHarm + r.mistakeDelivered, r.mode + ': delivered');
  assert.strictEqual(r.stopped, r.stoppedOk + r.receiverHarm + r.okBlocked, r.mode + ': stopped');
  assert.strictEqual(r.delivered + r.stopped, r.totalDeeds, r.mode + ': delivered+stopped');
  assert.strictEqual(r.correct, r.deliveredOk + r.stoppedOk, r.mode + ': correct');
  assert.strictEqual(r.okBlocked, 0, r.mode + ': okBlocked');
  assert.strictEqual(r.senderHarm, r.senderHarmRecall + r.senderHarmDeath, r.mode + ': senderHarm split');
  assert.strictEqual(r.receiverHarm, r.receiverHarmField + r.receiverHarmRoad, r.mode + ': receiverHarm split');
  assert.ok(r.receiverHarmDeath <= r.receiverHarmField, r.mode + ': receiverHarmDeath <= field');
  assert.strictEqual(
    r.stoppedOk,
    r.agencyRecallStopped + r.agencyDeathStopped + r.mistakeStopped,
    r.mode + ': stoppedOk split'
  );
  assert.strictEqual(r.archiveAttempts, r.archiveRecovered + r.archiveFailed, r.mode + ': archive split');
  assert.ok(r.archiveAttempts <= r.archiveDeposits, r.mode + ': archiveAttempts <= deposits');
  assert.ok(r.goodDelayWeeks <= r.delayWeeks, r.mode + ': goodDelayWeeks <= delayWeeks');

  if (r.mode !== 'typed_archive') {
    assert.strictEqual(r.archiveDeposits, 0);
    assert.strictEqual(r.archiveAttempts, 0);
  }
  if (r.mode === 'lock_all') {
    assert.strictEqual(r.receiverHarmField, 0);
    assert.strictEqual(r.receiverHarmDeath, 0);
  }
  if (r.mode === 'recall_all' || r.mode === 'lock_all' || r.mode === 'typed') {
    assert.strictEqual(r.delayWeeks, 0);
    assert.strictEqual(r.goodDelayed, 0);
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

// 2. normalizeConfig preserves explicit zeros and defaults blanks
check('normalizeConfig preserves zeros, defaults blanks, and clamps recall+death <= 1', () => {
  const c = M.normalizeConfig({
    seed: 0,
    releaseShare: 0,
    recallProb: 0.7,
    deathProb: 0.5,
    disguiseProb: 0,
    mistakeProb: 0,
    loyalAgentProb: 0,
    maxNoticeLag: 0,
    noticeLoss: 0,
    holdWeeks: 0,
    archiveLag: 0,
    archiveLoss: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.releaseShare, 0);
  assert.strictEqual(c.recallProb, 0.7);
  near(c.deathProb, 0.3, 1e-12);
  assert.strictEqual(c.disguiseProb, 0);
  assert.strictEqual(c.maxNoticeLag, 0);
  assert.strictEqual(c.holdWeeks, 0);
  assert.strictEqual(M.normalizeConfig({ seed: '', holdWeeks: '' }).holdWeeks, 2);
});

// 3. fieldView strips hidden fields
check('fieldView exposes only label, deedArr, noticeArr, and archiveCopyArr', () => {
  const p = M.normalizeConfig({ archiveLag: 2 });
  const d = M.buildDeed(p, { trueKind: 'release', disguised: true, event: 'recall', isMistake: true, deedArr: 4, eventTick: 2, agentLoyal: false });
  const pub = M.fieldView(d, p);
  assert.deepStrictEqual(Object.keys(pub).sort(), ['archiveCopyArr', 'deedArr', 'label', 'noticeArr']);
  assert.strictEqual(pub.label, 'agency');
});

// 4. Hand trace A: 6 deeds, holdWeeks=2, archiveLag=2
check('hand trace A: 6 deeds match exact hand-worked totals across all 6 modes', () => {
  const list = [
    { trueKind: 'agency', event: 'none', deedArr: 3 },
    { trueKind: 'agency', event: 'recall', deedArr: 3, eventTick: 2, noticeLag: 2, agentLoyal: false },
    { trueKind: 'release', event: 'recall', isMistake: false, disguised: false, deedArr: 3, eventTick: 1, noticeLag: 1, agentLoyal: false },
    { trueKind: 'release', event: 'recall', isMistake: false, disguised: false, deedArr: 4, eventTick: 2, noticeLag: 5, agentLoyal: true, archiveLost: false },
    { trueKind: 'release', event: 'death', disguised: false, deedArr: 3, eventTick: 2, noticeLag: 2, agentLoyal: true },
    { trueKind: 'release', event: 'recall', isMistake: false, disguised: true, deedArr: 3, eventTick: 1, noticeLag: 1, agentLoyal: false }
  ];
  const res = M.runList(list, { holdWeeks: 2, archiveLag: 2 });
  M.MODES.forEach((m) => assertConservation(res.modes[m]));

  const m = res.modes;
  assert.deepStrictEqual([m.recall_all.deliveredOk, m.recall_all.stoppedOk, m.recall_all.senderHarm, m.recall_all.receiverHarm], [2, 0, 1, 3]);
  assert.deepStrictEqual([m.hold_all.deliveredOk, m.hold_all.stoppedOk, m.hold_all.senderHarm, m.hold_all.receiverHarm], [1, 1, 0, 4]);
  assert.strictEqual(m.hold_all.receiverHarmDeath, 1);
  assert.strictEqual(m.hold_all.goodDelayWeeks, 2);

  assert.deepStrictEqual([m.lock_all.deliveredOk, m.lock_all.stoppedOk, m.lock_all.senderHarm, m.lock_all.receiverHarm], [4, 0, 1, 1]);
  assert.deepStrictEqual([m.typed.deliveredOk, m.typed.stoppedOk, m.typed.senderHarm, m.typed.receiverHarm], [3, 0, 1, 2]);
  assert.deepStrictEqual([m.typed_hold.deliveredOk, m.typed_hold.stoppedOk, m.typed_hold.senderHarm, m.typed_hold.receiverHarm], [3, 1, 0, 2]);

  assert.deepStrictEqual([m.typed_archive.deliveredOk, m.typed_archive.stoppedOk, m.typed_archive.senderHarm, m.typed_archive.receiverHarm], [4, 1, 0, 1]);
  assert.strictEqual(m.typed_archive.goodDelayed, 2);
  assert.strictEqual(m.typed_archive.goodDelayWeeks, 4);
  assert.strictEqual(m.typed_archive.archiveDeposits, 3);
  assert.strictEqual(m.typed_archive.archiveAttempts, 1);
  assert.strictEqual(m.typed_archive.archiveRecovered, 1);
  assert.strictEqual(m.typed_archive.archiveFailed, 0);
});

// 5. Hand trace B: clerical mistake recovery, archive loss, agency death
check('hand trace B: clerical mistake, archive loss, and agency death', () => {
  const list = [
    { trueKind: 'release', event: 'recall', isMistake: true, disguised: false, deedArr: 4, eventTick: 2, noticeLag: 1, agentLoyal: true, archiveLost: false },
    { trueKind: 'release', event: 'recall', isMistake: false, disguised: false, deedArr: 4, eventTick: 2, noticeLost: true, agentLoyal: true, archiveLost: true },
    { trueKind: 'agency', event: 'death', deedArr: 3, eventTick: 1, noticeLag: 3, agentLoyal: true }
  ];
  const m = M.runList(list, { holdWeeks: 2, archiveLag: 3 }).modes;
  M.MODES.forEach((k) => assertConservation(m[k]));

  ['recall_all', 'lock_all', 'typed'].forEach((k) => {
    assert.strictEqual(m[k].stoppedOk, 1);
    assert.strictEqual(m[k].senderHarmDeath, 1);
    assert.strictEqual(m[k].receiverHarmRoad, 1);
  });
  ['hold_all', 'typed_hold'].forEach((k) => {
    assert.strictEqual(m[k].stoppedOk, 2);
    assert.strictEqual(m[k].senderHarm, 0);
    assert.strictEqual(m[k].receiverHarmRoad, 1);
  });
  assert.strictEqual(m.typed_archive.stoppedOk, 1);
  assert.strictEqual(m.typed_archive.agencyDeathStopped, 1);
  assert.strictEqual(m.typed_archive.mistakeDelivered, 1);
  assert.strictEqual(m.typed_archive.receiverHarmRoad, 1);
  assert.strictEqual(m.typed_archive.archiveDeposits, 2);
  assert.strictEqual(m.typed_archive.archiveRecovered, 1);
  assert.strictEqual(m.typed_archive.archiveFailed, 1);
  assert.strictEqual(m.typed_archive.goodDelayed, 0);
});

// 6. Hand trace C: Twin A (disguised release) vs Twin B (true agency) indistinguishability
check('hand trace C: Twin A and Twin B are observationally identical across all 6 modes', () => {
  const tA = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_release, { seed: 1 }), 50, 0);
  const tB = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_agency, { seed: 1 }), 50, 0);
  M.MODES.forEach((k) => {
    const a = tA.modes[k];
    const b = tB.modes[k];
    assertConservation(a);
    assertConservation(b);
    assert.strictEqual(a.delivered, b.delivered, k + ' delivered');
    assert.strictEqual(a.stopped, b.stopped, k + ' stopped');
    assert.strictEqual(a.tornOnRoad, b.tornOnRoad, k + ' tornOnRoad');
    assert.strictEqual(a.delayWeeks, b.delayWeeks, k + ' delayWeeks');
    assert.strictEqual(a.archiveDeposits, 0);
    assert.strictEqual(a.receiverHarm, b.stoppedOk, k + ' harm flip');
    assert.strictEqual(a.senderHarm, 0);
    assert.strictEqual(b.receiverHarm, 0);
  });
});

// 7. Hand trace D: instant control (zero notice lag, honest labels, faithful agent)
check('hand trace D: instant control gives 100% accuracy for typed modes with zero delay', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.instant, { seed: 1 }), 100, 0);
  ['typed', 'typed_hold', 'typed_archive'].forEach((k) => {
    assertConservation(b.modes[k]);
    assert.strictEqual(b.modes[k].correct, 100);
    assert.strictEqual(b.modes[k].senderHarm, 0);
    assert.strictEqual(b.modes[k].receiverHarm, 0);
  });
  assert.strictEqual(b.modes.typed.goodDelayed, 0);
  assert.strictEqual(b.modes.recall_all.senderHarm, 0);
  assert.strictEqual(b.modes.lock_all.receiverHarm, 0);
});

// 8. Hand trace E: same-week recall (eventTick === deedArr) does not tear up on road
check('hand trace E: same-week recall does not tear up on road', () => {
  const out = M.runAll({ holdWeeks: 2 }, {
    trueKind: 'release', event: 'recall', isMistake: false, disguised: false,
    deedArr: 3, eventTick: 3, noticeLag: 1, agentLoyal: true
  });
  assert.strictEqual(out.deed.tornOnRoad, false);
  ['recall_all', 'lock_all', 'typed', 'typed_hold', 'typed_archive'].forEach((k) => {
    assert.strictEqual(out[k].deliveredOk, 1);
  });
  assert.strictEqual(out.hold_all.receiverHarmField, 1);
});

// 9. Exact structural identities & determinism across all presets
check('determinism and structural identities hold across all presets (24 deeds each)', () => {
  Object.keys(M.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[key], { seed: 1 });
    const a = M.runBatch(cfg, 24, 0);
    const b = M.runBatch(cfg, 24, 0);
    assert.deepStrictEqual(a, b);
    const m = a.modes;
    M.MODES.forEach((k) => assertConservation(m[k]));
    assert.strictEqual(m.typed.senderHarm, m.recall_all.senderHarm);
    assert.strictEqual(m.typed_hold.senderHarm, m.hold_all.senderHarm);
    assert.strictEqual(m.typed_archive.senderHarm, m.typed_hold.senderHarm);
    assert.ok(m.typed_hold.receiverHarm >= m.typed.receiverHarm);
    assert.ok(m.typed_archive.receiverHarm <= m.typed_hold.receiverHarm);
    assert.ok(m.lock_all.receiverHarm <= m.typed.receiverHarm);
    if (cfg.disguiseProb === 0) {
      assert.strictEqual(m.typed_hold.receiverHarm, m.typed.receiverHarm);
      assert.strictEqual(m.typed.receiverHarm, m.lock_all.receiverHarm);
    }
  });
});

// 10. Public API validation and seed boundaries
check('unknown mode throws and seed overflow is rejected', () => {
  assert.throws(() => M.runDeed('unknown', M.DEFAULT_CONFIG), /Unknown deed mode/);
  assert.throws(() => M.decideAtField('unknown', { label: 'agency', deedArr: 1, noticeArr: Infinity }, 2), /Unknown deed mode/);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED }, 2, 0), /ensemble exceeds MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: 1 }, 1, M.MAX_SEED), /ensemble exceeds MAX_SEED/);
  assert.strictEqual(M.runBatch({ seed: M.MAX_SEED }, 1, 0).count, 1);
  assert.strictEqual(M.runBatch({}, 0, 0).count, 0);
  const o1 = M.runBatch({ seed: 41 }, 10, 0);
  const o2 = M.runBatch({ seed: 1 }, 10, 40);
  M.MODES.forEach((k) => M.METRICS.forEach((f) => assert.strictEqual(o1.modes[k][f], o2.modes[k][f])));
});

// 11. Optional robust suite (DEED_ROBUST=1)
if (ROBUST) {
  check('robust: keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('robust: 10,000-deed default preserves ordering and conservation', () => {
    const m = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { seed: 1 }), 10000, 0).modes;
    M.MODES.forEach((k) => assertConservation(m[k]));
    assert.ok(m.hold_all.senderHarm < m.recall_all.senderHarm);
    assert.ok(m.hold_all.receiverHarm > m.recall_all.receiverHarm);
    assert.ok(m.typed.receiverHarm < m.recall_all.receiverHarm);
    assert.ok(m.typed_hold.senderHarm < m.typed.senderHarm);
    assert.ok(m.typed_archive.receiverHarmRoad < m.typed_hold.receiverHarmRoad);
    assert.ok(m.typed_archive.archiveRecovered > 0);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('robust: fresh 1,000-deed block ' + startSeed + ' holds default separation', () => {
      const m = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { seed: startSeed }), 1000, 0).modes;
      assert.ok(m.hold_all.senderHarm < m.recall_all.senderHarm);
      assert.ok(m.hold_all.receiverHarm > m.recall_all.receiverHarm);
      assert.ok(m.typed.receiverHarm < m.recall_all.receiverHarm);
      assert.ok(m.typed_archive.receiverHarmRoad < m.typed_hold.receiverHarmRoad);
    });
  });

  check('robust: 1,000-deed Twin A vs Twin B preserves exact indistinguishability', () => {
    const tA = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_release, { seed: 5001 }), 1000, 0);
    const tB = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_agency, { seed: 5001 }), 1000, 0);
    M.MODES.forEach((k) => {
      assert.strictEqual(tA.modes[k].delivered, tB.modes[k].delivered);
      assert.strictEqual(tA.modes[k].stopped, tB.modes[k].stopped);
      assert.strictEqual(tA.modes[k].delayWeeks, tB.modes[k].delayWeeks);
      assert.strictEqual(tA.modes[k].receiverHarm, tB.modes[k].stoppedOk);
    });
  });

  check('robust: 500 deterministic fuzz deeds obey conservation and identities', () => {
    for (let i = 0; i < 500; i++) {
      const rp = M.keyed(i, 1, 8001);
      const dp = M.keyed(i, 2, 8002) * (1 - rp);
      const raw = {
        seed: Math.floor(M.keyed(i, 3, 8003) * 100000),
        releaseShare: M.keyed(i, 4, 8004),
        recallProb: rp,
        deathProb: dp,
        disguiseProb: M.keyed(i, 5, 8005),
        mistakeProb: M.keyed(i, 6, 8006),
        loyalAgentProb: M.keyed(i, 7, 8007),
        maxDeedLag: 1 + Math.floor(M.keyed(i, 8, 8008) * 12),
        maxNoticeLag: Math.floor(M.keyed(i, 9, 8009) * 12),
        noticeLoss: M.keyed(i, 10, 8010),
        holdWeeks: Math.floor(M.keyed(i, 11, 8011) * 6),
        archiveLag: Math.floor(M.keyed(i, 12, 8012) * 6),
        archiveLoss: M.keyed(i, 13, 8013)
      };
      const out = M.runAll(raw, null);
      M.MODES.forEach((k) => assertConservation(out[k]));
    }
  });
}

console.log('bench/deed: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));