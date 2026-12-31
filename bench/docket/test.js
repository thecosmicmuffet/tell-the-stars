'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.DOCKET_ROBUST === '1';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r) {
  const buckets =
    r.keptOwed +
    r.settledReleased +
    r.falseRelease +
    r.luckyRelease +
    r.unresolvedReleased +
    r.untrackedOwed +
    r.idleCorrect;
  assert.strictEqual(buckets, 1);
  assert.strictEqual(r.accurate, r.keptOwed + r.settledReleased + r.idleCorrect);

  assert.strictEqual(
    r.allLetters,
    r.docketsSent + r.receiptsSent + r.eventsSent + r.remindersSent + r.asksSent + r.repliesSent
  );
  assert.strictEqual(
    r.allLetters,
    r.droppedLetters + r.deliveredLetters + r.inFlightLetters
  );
  assert.strictEqual(
    r.asksSent,
    r.asksDropped + r.asksIdleIgnored + r.asksInFlight + r.repliesSent
  );
  assert.strictEqual(
    r.repliesSent,
    r.repliesDropped + r.repliesInFlight + r.repliesReceived
  );
  assert.strictEqual(
    r.docketsSent,
    r.docketsDropped + r.docketsInFlight + r.docketsDelivered
  );
  assert.strictEqual(
    r.receiptsSent,
    r.receiptsDropped + r.receiptsInFlight + r.receiptsDelivered
  );

  if (r.mode === 'no_docket') {
    assert.strictEqual(r.asksSent, 0);
    assert.strictEqual(r.docketsSent, 0);
  }
  if (r.mode === 'census_delegate') {
    assert.strictEqual(r.docketsSent, 0);
  }
  if (!r.hasPromise) {
    assert.strictEqual(r.docketsSent, 0);
    assert.strictEqual(r.eventsSent, 0);
    assert.strictEqual(r.remindersSent, 0);
    assert.strictEqual(r.repliesSent, 0);
    if (r.mode !== 'census_delegate') {
      assert.strictEqual(r.asksSent, 0);
    }
  }
  if (r.config.allowDelegate && (
    r.mode === 'no_docket' ||
    r.mode === 'docket_house' ||
    r.mode === 'docket_delegate' ||
    r.mode === 'census_delegate'
  )) {
    assert.strictEqual(r.falseRelease, 0);
    assert.strictEqual(r.luckyRelease, 0);
  }
  if (r.mode === 'docket_house') {
    assert.strictEqual(r.falseRelease, 0);
    assert.strictEqual(r.luckyRelease, 0);
  }
  if (r.closedDespiteOwed) {
    assert.strictEqual(r.mode, 'docket_timeout');
    assert.strictEqual(r.falseRelease + r.luckyRelease, 1);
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

// 2. normalizeConfig preserves zeros and enforces lag ordering
check('normalizeConfig preserves zeros, false booleans, and min<=max lag', () => {
  const c = M.normalizeConfig({
    seed: 0,
    wireMinLag: 9,
    wireMaxLag: 3,
    lossRate: 0,
    houseRemind: false,
    allowDelegate: false
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.wireMinLag, 9);
  assert.strictEqual(c.wireMaxLag, 9);
  assert.strictEqual(c.lossRate, 0);
  assert.strictEqual(c.houseRemind, false);
  assert.strictEqual(c.allowDelegate, false);
});

// 3. Hand trace A: house_releases with crossing inquiry and answer
check('hand trace A: crossing inquiry/answer and premature keeper timeout', () => {
  const cfg = {
    ticks: 40,
    departTick: 12,
    releaseTick: 20,
    firstAsk: 12,
    askEvery: 10,
    timeoutTicks: 15,
    docketMode: 'stipulated',
    houseRemind: false,
    allowDelegate: true,
    lossRate: 0
  };
  const custom = {
    history: 'house_releases',
    eventDrop: false,
    eventLag: 8,
    askDrops: {},
    askLags: { 12: 5, 22: 5, 32: 2 },
    replyDrops: {},
    replyLags: { 12: 7, 22: 5, 32: 2 }
  };
  const res = M.runAll(cfg, true, custom);
  M.MODES.forEach((m) => assertConservation(res[m]));

  const hd = res.docket_delegate;
  assert.strictEqual(hd.closedAt, 28);
  assert.strictEqual(hd.closedBy, 'house');
  assert.strictEqual(hd.settledReleased, 1);
  assert.strictEqual(hd.accurate, 1);
  assert.strictEqual(hd.asksSent, 2);
  assert.strictEqual(hd.repliesReceived, 2);
  assert.strictEqual(hd.staleOwedReplies, 1);
  assert.strictEqual(hd.crossedAsks, 1);
  assert.strictEqual(hd.allLetters, 5);

  const tm = res.docket_timeout;
  assert.strictEqual(tm.closedAt, 16);
  assert.strictEqual(tm.closedBy, 'keeper_timeout');
  assert.strictEqual(tm.closedPrematurely, true);
  assert.strictEqual(tm.luckyRelease, 1);
  assert.strictEqual(tm.falseRelease, 0);
  assert.strictEqual(tm.accurate, 0);
  assert.strictEqual(tm.asksSent, 1);
  assert.strictEqual(tm.allLetters, 3);
});

// 4. Hand trace B: witness_closes and stranger_forges standing checks
check('hand trace B: witness and stranger closure claims rejected by strict policies', () => {
  const cfg = {
    ticks: 30,
    releaseTick: 15,
    firstAsk: 10,
    askEvery: 10,
    timeoutTicks: 20,
    docketMode: 'stipulated',
    allowDelegate: true
  };
  const wit = M.runAll(cfg, false, {
    history: 'witness_closes',
    eventDrop: false,
    eventLag: 2,
    askDrops: { 10: true, 20: true, 30: true }
  });
  M.MODES.forEach((m) => assertConservation(wit[m]));
  assert.strictEqual(wit.docket_any.falseRelease, 1);
  assert.strictEqual(wit.docket_witness.falseRelease, 1);
  assert.strictEqual(wit.docket_timeout.closedAt, 21);
  assert.strictEqual(wit.docket_timeout.closuresRejected, 1);
  assert.strictEqual(wit.docket_timeout.falseRelease, 1);
  assert.strictEqual(wit.docket_house.keptOwed, 1);
  assert.strictEqual(wit.docket_delegate.keptOwed, 1);
  assert.strictEqual(wit.census_delegate.untrackedOwed, 1);
  assert.strictEqual(wit.no_docket.untrackedOwed, 1);

  const str = M.runAll(cfg, false, {
    history: 'stranger_forges',
    eventDrop: false,
    eventLag: 2,
    askDrops: { 10: true, 20: true, 30: true }
  });
  M.MODES.forEach((m) => assertConservation(str[m]));
  assert.strictEqual(str.docket_any.falseRelease, 1);
  assert.strictEqual(str.docket_witness.closuresRejected, 1);
  assert.strictEqual(str.docket_witness.keptOwed, 1);
});

// 5. Hand trace C: mailed vs receipt-retried docket (and late receipt + reminder)
check('hand trace C: mailed vs receipt-retried docket, late receipt, and sealed reminder', () => {
  const base = {
    ticks: 40,
    departTick: 10,
    retryGap: 4,
    releaseTick: 25,
    firstAsk: 100,
    timeoutTicks: 100,
    houseRemind: false
  };
  const custom = {
    history: 'owed_silent',
    docketDrops: { 1: true, 2: false, 3: false },
    docketLags: { 1: 2, 2: 2, 3: 2 },
    receiptDrops: { 2: true, 3: false },
    receiptLags: { 2: 2, 3: 2 },
    remindDrop: false,
    remindLag: 3
  };

  const mailed = M.runStory('docket_delegate', Object.assign({}, base, { docketMode: 'mailed' }), false, custom);
  assertConservation(mailed);
  assert.strictEqual(mailed.docketsSent, 1);
  assert.strictEqual(mailed.docketsDelivered, 0);
  assert.strictEqual(mailed.receiptsSent, 0);
  assert.strictEqual(mailed.writerConfirmed, false);
  assert.strictEqual(mailed.hasDocket, false);
  assert.strictEqual(mailed.untrackedOwed, 1);

  const late = M.runStory('docket_delegate', Object.assign({}, base, { docketMode: 'receipt', departTick: 10 }), false, custom);
  assertConservation(late);
  assert.strictEqual(late.docketsSent, 3);
  assert.strictEqual(late.docketsDelivered, 2);
  assert.strictEqual(late.receiptsSent, 2);
  assert.strictEqual(late.lateReceipts, 1);
  assert.strictEqual(late.writerConfirmed, false);
  assert.strictEqual(late.hasDocket, true);
  assert.strictEqual(late.docketOpenedAt, 7);
  assert.strictEqual(late.keptOwed, 1);

  const conf = M.runStory('docket_delegate', Object.assign({}, base, { docketMode: 'receipt', departTick: 15 }), false, custom);
  assertConservation(conf);
  assert.strictEqual(conf.docketsSent, 3);
  assert.strictEqual(conf.writerConfirmed, true);
  assert.strictEqual(conf.lateReceipts, 0);

  const rem = M.runStory('docket_delegate', Object.assign({}, base, { docketMode: 'mailed', houseRemind: true, remindTick: 20 }), false, custom);
  assertConservation(rem);
  assert.strictEqual(rem.docketRestoredByReminder, 1);
  assert.strictEqual(rem.hasDocket, true);
  assert.strictEqual(rem.docketOpenedAt, 23);
  assert.strictEqual(rem.keptOwed, 1);

  const remNo = M.runStory('no_docket', Object.assign({}, base, { docketMode: 'mailed', houseRemind: true, remindTick: 20 }), false, custom);
  assertConservation(remNo);
  assert.strictEqual(remNo.docketRestoredByReminder, 0);
  assert.strictEqual(remNo.hasDocket, false);
});

// 6. Hand trace D: delegate_releases flips under allowDelegate
check('hand trace D: delegate_releases flips validity under allowDelegate', () => {
  const cfg = { ticks: 30, releaseTick: 10, firstAsk: 100, timeoutTicks: 100, docketMode: 'stipulated' };
  const custom = { history: 'delegate_releases', eventDrop: false, eventLag: 0 };

  const yes = M.runAll(Object.assign({}, cfg, { allowDelegate: true }), false, custom);
  assert.strictEqual(yes.docket_delegate.settledReleased, 1);
  assert.strictEqual(yes.docket_house.unresolvedReleased, 1);
  assert.strictEqual(yes.docket_house.closuresRejected, 1);

  const no = M.runAll(Object.assign({}, cfg, { allowDelegate: false }), false, custom);
  assert.strictEqual(no.docket_delegate.falseRelease, 1);
  assert.strictEqual(no.docket_house.keptOwed, 1);
  assert.strictEqual(no.docket_house.closuresRejected, 1);
});

// 7. Clear instant wire: strict policies achieve 100% across all 6 histories
check('clear instant wire: House+delegate and Census+delegate hit 100% on all histories', () => {
  M.HISTORIES.forEach((h) => {
    const res = M.runAll(Object.assign({}, M.PRESETS.clear, { history: h }), false);
    M.MODES.forEach((m) => assertConservation(res[m]));
    assert.strictEqual(res.docket_delegate.accurate, 1, 'docket_delegate on ' + h);
    assert.strictEqual(res.census_delegate.accurate, 1, 'census_delegate on ' + h);
    if (h === 'idle') {
      assert.strictEqual(res.census_delegate.asksWhenIdle, 8);
      assert.strictEqual(res.docket_delegate.asksWhenIdle, 0);
    }
  });
});

// 8. Determinism and per-preset conservation across 24 seeds
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG, true);
  const r2 = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(r1, r2);
});

Object.keys(M.PRESETS).forEach((presetKey) => {
  check('preset ' + presetKey + ' obeys exact conservation over 24 stories', () => {
    for (let s = 1; s <= 24; s++) {
      const res = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[presetKey], { seed: s }), false);
      M.MODES.forEach((m) => assertConservation(res[m]));
    }
  });
});

// 9. Matrix sanity & unknown mode
check('runMatrix returns all 6 histories and 7 modes in [0, 100]', () => {
  const mx = M.runMatrix(M.DEFAULT_CONFIG, 10);
  M.HISTORIES.forEach((h) => {
    M.MODES.forEach((m) => {
      const v = mx.matrix[h][m];
      assert.ok(v >= 0 && v <= 100);
    });
  });
});

check('unknown mode throws', () => {
  assert.throws(() => M.runStory('unknown', M.DEFAULT_CONFIG), /Unknown docket mode/);
});

// 10. Optional robust suite (DOCKET_ROBUST=1)
if (ROBUST) {
  check('keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('10,000-story default preserves strict standing safety and ordering', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: 1 }), 10000);
    ['no_docket', 'docket_house', 'docket_delegate', 'census_delegate'].forEach((m) => {
      assert.strictEqual(b.modes[m].falseRelease, 0);
      assert.strictEqual(b.modes[m].luckyRelease, 0);
    });
    assert.ok(b.modes.docket_delegate.accurate > b.modes.docket_any.accurate);
    assert.ok(b.modes.docket_delegate.accurate > b.modes.docket_witness.accurate);
    assert.ok(b.modes.docket_delegate.accurate > b.modes.docket_timeout.accurate);
    assert.ok(b.modes.census_delegate.asksWhenIdle > 0);
    assert.strictEqual(b.modes.docket_delegate.asksWhenIdle, 0);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('fresh 1,000-story block ' + startSeed + ' holds default standing invariants', () => {
      const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: startSeed }), 1000);
      assert.strictEqual(b.modes.docket_delegate.falseRelease, 0);
      assert.strictEqual(b.modes.docket_delegate.luckyRelease, 0);
      assert.ok(b.modes.docket_delegate.accurate > b.modes.docket_any.accurate);
      assert.ok(b.modes.docket_delegate.accurate > b.modes.docket_witness.accurate);
      assert.ok(b.modes.docket_delegate.accurate > b.modes.docket_timeout.accurate);
    });
  });

  check('10,000-story receipt-retried delivers strictly more dockets than mailed once', () => {
    const mailed = M.runBatch(Object.assign({}, M.PRESETS.mailed, { seed: 1 }), 10000);
    const receipt = M.runBatch(Object.assign({}, M.PRESETS.receipt, { seed: 1 }), 10000);
    assert.ok(
      receipt.modes.docket_delegate.docketDeliveredStories >
      mailed.modes.docket_delegate.docketDeliveredStories
    );
    assert.strictEqual(mailed.modes.docket_delegate.writerConfirmedStories, 0);
    assert.ok(receipt.modes.docket_delegate.writerConfirmedStories > 0);
  });
}

console.log('bench/docket: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));