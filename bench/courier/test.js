'use strict';

const assert = require('node:assert/strict');
const M = require('./model.js');
const Missed = require('../missed/model.js');

const ROBUST = process.env.COURIER_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok - ' + name);
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

const DOOR_FIELDS = [
  'history', 'hasPromise', 'questionHeld', 'truth', 'doorState', 'doorKnowsContent',
  'knownStatus', 'custodyAccepted', 'closedAt', 'closedBy', 'releaseAuthorized',
  'validPacketsAccepted', 'invalidPacketsRejected', 'keptOwed', 'settledReleased',
  'falseRelease', 'luckyRelease', 'unresolvedReleased', 'idleCorrect', 'accurate',
  'unauthorizedRelease', 'allLetters', 'droppedLetters', 'deliveredLetters',
  'inFlightLetters', 'packetSent', 'packetDropped', 'packetDelivered', 'packetInFlight',
  'deliveryReceiptsSent', 'deliveryReceiptsDropped', 'deliveryReceiptsReturned',
  'deliveryReceiptsInFlight', 'lateDeliveryReceipts', 'writerSawDeliveryBeforeDeparture',
  'acceptanceReceiptsSent', 'acceptanceReceiptsDropped', 'acceptanceReceiptsReturned',
  'acceptanceReceiptsInFlight', 'lateAcceptanceReceipts',
  'writerSawAcceptanceBeforeDeparture', 'packetDue', 'packetLost',
  'packetDeliveredAt', 'deliveryReceiptDue', 'acceptanceReceiptDue'
];

const DISPOSITION_FIELDS = [
  'history', 'hasPromise', 'questionHeld', 'truth', 'doorState', 'doorKnowsContent',
  'knownStatus', 'custodyAccepted', 'closedAt', 'closedBy', 'releaseAuthorized',
  'validPacketsAccepted', 'invalidPacketsRejected', 'keptOwed', 'settledReleased',
  'falseRelease', 'luckyRelease', 'unresolvedReleased', 'idleCorrect', 'accurate',
  'unauthorizedRelease', 'courierEverKnew', 'courierLearnedAt', 'courierKnownStatus',
  'packetSent', 'packetDropped', 'packetDelivered', 'packetInFlight', 'packetDue',
  'packetLost', 'packetDeliveredAt'
];

function projection(r, fields) {
  const out = {};
  fields.forEach(function (key) { out[key] = r[key]; });
  return out;
}

function assertConservation(r) {
  const buckets = r.keptOwed + r.settledReleased + r.falseRelease + r.luckyRelease +
    r.unresolvedReleased + r.idleCorrect;
  assert.strictEqual(buckets, 1, r.mode + ' outcome bucket');
  assert.strictEqual(r.accurate, r.keptOwed + r.settledReleased + r.idleCorrect);
  assert.strictEqual(r.unauthorizedRelease, r.falseRelease + r.luckyRelease);
  assert.strictEqual(r.questionHeld, r.hasPromise);
  assert.strictEqual(r.allLetters, r.droppedLetters + r.deliveredLetters + r.inFlightLetters);
  assert.strictEqual(r.packetSent, r.packetDropped + r.packetDelivered + r.packetInFlight);
  assert.strictEqual(r.deliveryReceiptsSent,
    r.deliveryReceiptsDropped + r.deliveryReceiptsReturned + r.deliveryReceiptsInFlight);
  assert.strictEqual(r.acceptanceReceiptsSent,
    r.acceptanceReceiptsDropped + r.acceptanceReceiptsReturned + r.acceptanceReceiptsInFlight);
  assert.strictEqual(r.deliveryReceiptsSent, r.packetDelivered);
  assert.strictEqual(r.deliveryReceiptsReturned,
    r.lateDeliveryReceipts + r.writerSawDeliveryBeforeDeparture);
  assert.strictEqual(r.acceptanceReceiptsReturned,
    r.lateAcceptanceReceipts + r.writerSawAcceptanceBeforeDeparture);
  assert.strictEqual(r.packetDropped, r.packetLost ? 1 : 0);

  if (!r.hasPromise) {
    assert.strictEqual(r.packetSent, 0);
    assert.strictEqual(r.deliveryReceiptsSent, 0);
    assert.strictEqual(r.acceptanceReceiptsSent, 0);
    assert.strictEqual(r.idleCorrect, 1);
    assert.strictEqual(r.courierEverKnew, false);
  }
  if (r.courierEverKnew) {
    assert.ok(r.mode === 'open' || r.mode === 'courier_close');
    assert.strictEqual(r.courierLearnedAt, r.config.writtenTick);
  }
  if (r.mode === 'direct' || r.mode === 'sealed' || r.mode === 'custody_close') {
    assert.strictEqual(r.courierEverKnew, false);
  }
  if (M.STRICT_MODES.indexOf(r.mode) >= 0) {
    assert.strictEqual(r.falseRelease, 0);
    assert.strictEqual(r.luckyRelease, 0);
    assert.strictEqual(r.unauthorizedRelease, 0);
    assert.strictEqual(r.acceptanceReceiptsSent, r.validPacketsAccepted);
    assert.strictEqual(r.custodyAccepted, r.validPacketsAccepted === 1);
    assert.strictEqual(r.doorKnowsContent, r.validPacketsAccepted === 1);
    if (r.invalidPacketsRejected) {
      assert.strictEqual(r.validPacketsAccepted, 0);
      assert.strictEqual(r.acceptanceReceiptsSent, 0);
    }
  }
  if (r.mode === 'courier_close') {
    assert.strictEqual(r.custodyAccepted, false);
    assert.strictEqual(r.doorKnowsContent, false);
    assert.strictEqual(r.acceptanceReceiptsSent, 0);
    assert.strictEqual(r.validPacketsAccepted, 0);
    if (r.doorState === 'released') assert.strictEqual(r.closedBy, 'courier');
  }
  if (r.mode === 'custody_close') {
    assert.strictEqual(r.doorKnowsContent, false);
    assert.strictEqual(r.validPacketsAccepted, 0);
    assert.strictEqual(r.invalidPacketsRejected, 0);
    assert.strictEqual(r.custodyAccepted, r.packetDelivered === 1);
    assert.strictEqual(r.acceptanceReceiptsSent, r.packetDelivered);
    if (r.doorState === 'released') assert.strictEqual(r.closedBy, 'custody');
  }
  if (r.releaseAuthorized) {
    assert.ok(M.STRICT_MODES.indexOf(r.mode) >= 0);
    assert.strictEqual(r.truth, 'released');
    assert.strictEqual(r.settledReleased, 1);
  }
}

function assertStrictMatched(res) {
  const direct = projection(res.direct, DOOR_FIELDS);
  assert.deepStrictEqual(projection(res.sealed, DOOR_FIELDS), direct);
  assert.deepStrictEqual(projection(res.open, DOOR_FIELDS), direct);
}

function clearConfig(history) {
  return Object.assign({}, M.DEFAULT_CONFIG, {
    ticks: 40,
    writtenTick: 4,
    departTick: 12,
    wireMinLag: 0,
    wireMaxLag: 0,
    lossRate: 0,
    history: history,
    allowDelegate: true
  });
}

check('shared keyed hash is deterministic and unbiased over 10,000 draws', () => {
  assert.strictEqual(M.keyed, Missed.keyed);
  let sum = 0;
  for (let i = 0; i < 10000; i++) {
    const a = M.keyed(41 + (i % 100), Math.floor(i / 100), 12);
    assert.strictEqual(a, M.keyed(41 + (i % 100), Math.floor(i / 100), 12));
    assert.ok(a >= 0 && a < 1);
    sum += a;
  }
  near(sum / 10000, 0.5, 0.02);
});

check('normalizeConfig preserves zero, false, and lag ordering', () => {
  const c = M.normalizeConfig({ seed: 0, wireMinLag: 9, wireMaxLag: 3, lossRate: 0, allowDelegate: false });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.wireMinLag, 9);
  assert.strictEqual(c.wireMaxLag, 9);
  assert.strictEqual(c.lossRate, 0);
  assert.strictEqual(c.allowDelegate, false);
  assert.strictEqual(M.normalizeConfig({ history: 'not-a-history' }).history, 'mixed');
});

check('hand trace A: clear owed packet separates knowledge, custody, and authority', () => {
  const res = M.runAll(clearConfig('owed_silent'), true);
  M.MODES.forEach((mode) => assertConservation(res[mode]));
  M.STRICT_MODES.forEach((mode) => {
    const r = res[mode];
    assert.strictEqual(r.packetDeliveredAt, 4);
    assert.strictEqual(r.keptOwed, 1);
    assert.strictEqual(r.knownStatus, 'owed');
    assert.strictEqual(r.doorKnowsContent, true);
    assert.strictEqual(r.custodyAccepted, true);
    assert.strictEqual(r.acceptanceReceiptsReturned, 1);
    assert.strictEqual(r.writerSawAcceptanceBeforeDeparture, 1);
    assert.strictEqual(r.closedAt, null);
  });
  assert.strictEqual(res.direct.courierInvolved, false);
  assert.strictEqual(res.sealed.courierEverKnew, false);
  assert.strictEqual(res.open.courierEverKnew, true);
  assert.strictEqual(res.open.courierLearnedAt, 4);
  assert.strictEqual(res.open.courierKnownStatus, 'owed');
  assert.strictEqual(res.courier_close.falseRelease, 1);
  assert.strictEqual(res.courier_close.closedBy, 'courier');
  assert.strictEqual(res.courier_close.custodyAccepted, false);
  assert.strictEqual(res.custody_close.falseRelease, 1);
  assert.strictEqual(res.custody_close.closedBy, 'custody');
  assert.strictEqual(res.custody_close.custodyAccepted, true);
  assert.strictEqual(res.custody_close.doorKnowsContent, false);
  assert.strictEqual(res.custody_close.acceptanceReceiptsSent, 1);
  assertStrictMatched(res);
});

check('hand trace B: a lost packet causes no delivery receipt and no release', () => {
  const custom = { history: 'owed_silent', packetDrop: true, packetLag: 3 };
  const res = M.runAll(clearConfig('mixed'), true, custom);
  M.MODES.forEach((mode) => {
    const r = res[mode];
    assertConservation(r);
    assert.strictEqual(r.packetDropped, 1);
    assert.strictEqual(r.packetDelivered, 0);
    assert.strictEqual(r.deliveryReceiptsSent, 0);
    assert.strictEqual(r.acceptanceReceiptsSent, 0);
    assert.strictEqual(r.falseRelease, 0);
    assert.strictEqual(r.luckyRelease, 0);
    assert.strictEqual(r.keptOwed, 1);
  });
  assert.strictEqual(res.sealed.courierEverKnew, false);
  assert.strictEqual(res.open.courierEverKnew, true);
  assert.strictEqual(res.courier_close.courierEverKnew, true);
  assert.strictEqual(res.sealed.series[6].packet, 'lost');
  assertStrictMatched(res);
});

check('hand trace C: authorized release and unauthorized lucky releases differ', () => {
  const res = M.runAll(clearConfig('house_releases'), true);
  M.MODES.forEach((mode) => assertConservation(res[mode]));
  M.STRICT_MODES.forEach((mode) => {
    assert.strictEqual(res[mode].settledReleased, 1);
    assert.strictEqual(res[mode].closedAt, 4);
    assert.strictEqual(res[mode].closedBy, 'house');
    assert.strictEqual(res[mode].releaseAuthorized, true);
    assert.strictEqual(res[mode].acceptanceReceiptsSent, 1);
  });
  assert.strictEqual(res.courier_close.luckyRelease, 1);
  assert.strictEqual(res.courier_close.closedBy, 'courier');
  assert.strictEqual(res.courier_close.releaseAuthorized, false);
  assert.strictEqual(res.custody_close.luckyRelease, 1);
  assert.strictEqual(res.custody_close.closedBy, 'custody');
  assert.strictEqual(res.custody_close.releaseAuthorized, false);
});

check('hand trace D: delegation norm changes truth and validity together', () => {
  const yes = M.runAll(clearConfig('delegate_releases'), false);
  M.STRICT_MODES.forEach((mode) => assert.strictEqual(yes[mode].settledReleased, 1));
  assert.strictEqual(yes.courier_close.luckyRelease, 1);
  assert.strictEqual(yes.custody_close.luckyRelease, 1);

  const no = M.runAll(Object.assign(clearConfig('delegate_releases'), { allowDelegate: false }), false);
  M.MODES.forEach((mode) => assertConservation(no[mode]));
  M.STRICT_MODES.forEach((mode) => {
    assert.strictEqual(no[mode].truth, 'owed');
    assert.strictEqual(no[mode].keptOwed, 1);
    assert.strictEqual(no[mode].invalidPacketsRejected, 1);
    assert.strictEqual(no[mode].falseRelease, 0);
  });
  assert.strictEqual(no.courier_close.falseRelease, 1);
  assert.strictEqual(no.custody_close.falseRelease, 1);
});

check('hand trace E: witness and stranger claims are rejected by strict policies', () => {
  ['witness_closes', 'stranger_forges'].forEach((history) => {
    const res = M.runAll(clearConfig(history), false);
    M.MODES.forEach((mode) => assertConservation(res[mode]));
    M.STRICT_MODES.forEach((mode) => {
      assert.strictEqual(res[mode].keptOwed, 1);
      assert.strictEqual(res[mode].invalidPacketsRejected, 1);
      assert.strictEqual(res[mode].validPacketsAccepted, 0);
      assert.strictEqual(res[mode].falseRelease, 0);
    });
    assert.strictEqual(res.courier_close.falseRelease, 1);
    assert.strictEqual(res.custody_close.falseRelease, 1);
  });
});

check('hand trace F: delivery and acceptance receipts return on different roads', () => {
  const custom = { history: 'house_releases', packetLag: 2, deliveryLag: 1, acceptanceLag: 20 };
  const cfg = Object.assign(clearConfig('mixed'), { departTick: 10 });
  const r = M.runStory('sealed', cfg, true, custom);
  assertConservation(r);
  assert.strictEqual(r.packetDeliveredAt, 6);
  assert.strictEqual(r.closedAt, 6);
  assert.strictEqual(r.settledReleased, 1);
  assert.strictEqual(r.deliveryReceiptsReturned, 1);
  assert.strictEqual(r.writerSawDeliveryBeforeDeparture, 1);
  assert.strictEqual(r.acceptanceReceiptsReturned, 1);
  assert.strictEqual(r.lateAcceptanceReceipts, 1);
  assert.strictEqual(r.writerSawAcceptanceBeforeDeparture, 0);
});

check('hand trace G: a packet arriving after departure remains valid', () => {
  const custom = { history: 'house_releases', packetLag: 20, deliveryLag: 0, acceptanceLag: 0 };
  const cfg = Object.assign(clearConfig('mixed'), { departTick: 10 });
  M.STRICT_MODES.forEach((mode) => {
    const r = M.runStory(mode, cfg, false, custom);
    assertConservation(r);
    assert.strictEqual(r.packetDeliveredAt, 24);
    assert.strictEqual(r.closedAt, 24);
    assert.strictEqual(r.settledReleased, 1);
    assert.strictEqual(r.lateDeliveryReceipts, 1);
    assert.strictEqual(r.lateAcceptanceReceipts, 1);
    assert.strictEqual(r.writerSawDeliveryBeforeDeparture, 0);
    assert.strictEqual(r.writerSawAcceptanceBeforeDeparture, 0);
  });
});

check('receipt loss never changes packet, custody, knowledge, or disposition', () => {
  M.HISTORIES.forEach((history) => {
    const base = { history: history, packetLag: 2, deliveryLag: 1, acceptanceLag: 2 };
    const variants = [
      base,
      Object.assign({}, base, { deliveryDrop: true }),
      Object.assign({}, base, { acceptanceDrop: true }),
      Object.assign({}, base, { deliveryDrop: true, acceptanceDrop: true })
    ];
    const runs = variants.map((custom) => M.runAll(clearConfig('mixed'), false, custom));
    M.MODES.forEach((mode) => {
      const expected = projection(runs[0][mode], DISPOSITION_FIELDS);
      runs.forEach((res) => {
        assertConservation(res[mode]);
        assert.deepStrictEqual(projection(res[mode], DISPOSITION_FIELDS), expected);
      });
    });
  });
});

check('Direct, Sealed, and Open match on every preset over 24 seeds', () => {
  Object.keys(M.PRESETS).forEach((preset) => {
    for (let seed = 1; seed <= 24; seed++) {
      const res = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[preset], { seed: seed }), false);
      M.MODES.forEach((mode) => assertConservation(res[mode]));
      assertStrictMatched(res);
      assert.strictEqual(res.open.courierEverKnew, res.open.hasPromise);
      assert.strictEqual(res.sealed.courierEverKnew, false);
    }
  });
});

check('strict policies have zero false and lucky releases across all histories', () => {
  M.HISTORIES.forEach((history) => {
    for (let seed = 1; seed <= 24; seed++) {
      const res = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { history: history, seed: seed }), false);
      M.STRICT_MODES.forEach((mode) => {
        assertConservation(res[mode]);
        assert.strictEqual(res[mode].falseRelease, 0);
        assert.strictEqual(res[mode].luckyRelease, 0);
      });
    }
  });
});

check('clear instant road gives every strict policy the accurate state in every history', () => {
  M.HISTORIES.forEach((history) => {
    const res = M.runAll(clearConfig(history), false);
    M.STRICT_MODES.forEach((mode) => {
      assert.strictEqual(res[mode].accurate, 1, mode + ' on ' + history);
      assert.strictEqual(res[mode].unresolvedReleased, 0);
    });
    assert.strictEqual(res.open.courierEverKnew, res.open.hasPromise);
    assert.strictEqual(res.sealed.courierEverKnew, false);
  });
});

check('runAll and runBatch are deterministic, including traces and seed boundaries', () => {
  const a = M.runAll(M.DEFAULT_CONFIG, true);
  const b = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(a, b);
  M.MODES.forEach((mode) => assertConservation(a[mode]));

  [0x7fffffff, Number.MAX_SAFE_INTEGER].forEach((start) => {
    const count = 24;
    const batch = M.runBatch({ seed: start }, count);
    const actual = Object.fromEntries(M.HISTORIES.map((history) => [history, 0]));
    for (let i = 0; i < count; i++) {
      const r = M.runStory('direct', { seed: start + i }, false, null);
      actual[r.history]++;
    }
    assert.deepStrictEqual(batch.histCounts, actual);
    assert.strictEqual(batch.modes.direct.promises, count - actual.idle);
    assert.deepStrictEqual(M.runBatch({ seed: start }, count), batch);
  });
});

check('runMatrix returns six histories and five policies in range', () => {
  const mx = M.runMatrix(M.DEFAULT_CONFIG, 10);
  assert.strictEqual(mx.perHistory, 10);
  M.HISTORIES.forEach((history) => {
    M.MODES.forEach((mode) => {
      const value = mx.matrix[history][mode];
      assert.ok(value >= 0 && value <= 100);
    });
  });
});

check('record validation and unknown mode fail closed', () => {
  const yes = M.normalizeConfig({ allowDelegate: true });
  const no = M.normalizeConfig({ allowDelegate: false });
  assert.strictEqual(M.validRecord(M.storyRecord('house_releases'), yes), true);
  assert.strictEqual(M.validRecord(M.storyRecord('delegate_releases'), yes), true);
  assert.strictEqual(M.validRecord(M.storyRecord('delegate_releases'), no), false);
  assert.strictEqual(M.validRecord(M.storyRecord('witness_closes'), yes), false);
  assert.strictEqual(M.validRecord(M.storyRecord('stranger_forges'), yes), false);
  assert.strictEqual(M.validRecord(M.storyRecord('idle'), yes), false);
  assert.throws(() => M.runStory('unknown', M.DEFAULT_CONFIG), /Unknown courier mode/);
});

check('default 1,000-story ensemble matches the published decomposition', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  assert.deepStrictEqual(b.histCounts, {
    idle: 174,
    owed_silent: 157,
    house_releases: 169,
    delegate_releases: 199,
    witness_closes: 146,
    stranger_forges: 155
  });
  const expected = {
    direct: [942, 458, 310, 0, 0, 58, 0, 451, 700, 451, 386],
    sealed: [942, 458, 310, 0, 0, 58, 0, 451, 700, 451, 386],
    open: [942, 458, 310, 0, 0, 58, 826, 451, 700, 451, 386],
    courier_close: [242, 68, 0, 390, 310, 58, 826, 0, 700, 0, 0],
    custody_close: [242, 68, 0, 390, 310, 58, 0, 700, 700, 700, 594]
  };
  const fields = [
    'accurate', 'keptOwed', 'settledReleased', 'falseRelease', 'luckyRelease',
    'unresolvedReleased', 'courierEverKnew', 'custodyAccepted', 'packetDelivered',
    'acceptanceReceiptsSent', 'acceptanceReceiptsReturned'
  ];
  M.MODES.forEach((mode) => {
    const actual = fields.map((key) => b.modes[mode][key]);
    assert.deepStrictEqual(actual, expected[mode], mode);
    assert.strictEqual(b.modes[mode].idleCorrect, 174);
    assert.strictEqual(b.modes[mode].deliveryReceiptsSent, 700);
  });
  assert.strictEqual(b.modes.direct.promises, 826);
  assert.strictEqual(b.modes.direct.validPacketsAccepted, 451);
  assert.strictEqual(b.modes.direct.invalidPacketsRejected, 249);
});

if (ROBUST) {
  check('robust: 10,000 default stories preserve strict safety and matched roads', () => {
    const b = M.runBatch(M.DEFAULT_CONFIG, 10000);
    M.STRICT_MODES.forEach((mode) => {
      assert.strictEqual(b.modes[mode].falseRelease, 0);
      assert.strictEqual(b.modes[mode].luckyRelease, 0);
      assert.strictEqual(b.modes[mode].accurate, b.modes.direct.accurate);
      assert.strictEqual(b.modes[mode].packetDelivered, b.modes.direct.packetDelivered);
      assert.strictEqual(b.modes[mode].custodyAccepted, b.modes.direct.custodyAccepted);
    });
    assert.strictEqual(b.modes.open.courierEverKnew, b.modes.open.promises);
    assert.strictEqual(b.modes.sealed.courierEverKnew, 0);
    assert.ok(b.modes.courier_close.falseRelease > 0);
    assert.ok(b.modes.courier_close.luckyRelease > 0);
    assert.strictEqual(b.modes.custody_close.acceptanceReceiptsSent, b.modes.custody_close.packetDelivered);
    assert.strictEqual(b.modes.courier_close.acceptanceReceiptsSent, 0);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('robust: fresh 1,000-story block ' + startSeed + ' preserves the invariants', () => {
      const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { seed: startSeed }), 1000);
      M.STRICT_MODES.forEach((mode) => {
        assert.strictEqual(b.modes[mode].falseRelease, 0);
        assert.strictEqual(b.modes[mode].luckyRelease, 0);
        assert.strictEqual(b.modes[mode].accurate, b.modes.direct.accurate);
        assert.strictEqual(b.modes[mode].packetDelivered, b.modes.direct.packetDelivered);
      });
      assert.strictEqual(b.modes.open.courierEverKnew, b.modes.open.promises);
      assert.strictEqual(b.modes.sealed.courierEverKnew, 0);
    });
  });

  check('robust: 10,000 clear stories are accurate under every strict policy', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.clear, { seed: 2001 }), 10000);
    M.STRICT_MODES.forEach((mode) => {
      assert.strictEqual(b.modes[mode].accurate, 10000);
      assert.strictEqual(b.modes[mode].falseRelease, 0);
      assert.strictEqual(b.modes[mode].luckyRelease, 0);
      assert.strictEqual(b.modes[mode].unresolvedReleased, 0);
    });
  });

  check('robust: 500 deterministic fuzz configurations conserve every road and outcome', () => {
    for (let i = 0; i < 500; i++) {
      const seed = 5000 + i;
      const ticks = 5 + Math.floor(M.keyed(seed, 1, 700) * 120);
      const writtenTick = 1 + Math.floor(M.keyed(seed, 2, 701) * ticks);
      const departTick = writtenTick + Math.floor(M.keyed(seed, 3, 702) * (ticks - writtenTick + 1));
      const wireMinLag = Math.floor(M.keyed(seed, 4, 703) * 10);
      const raw = {
        seed: seed,
        ticks: ticks,
        writtenTick: writtenTick,
        departTick: departTick,
        wireMinLag: wireMinLag,
        wireMaxLag: wireMinLag + Math.floor(M.keyed(seed, 5, 704) * 15),
        lossRate: M.keyed(seed, 6, 705),
        history: M.HISTORY_OPTIONS[Math.floor(M.keyed(seed, 7, 706) * M.HISTORY_OPTIONS.length)],
        allowDelegate: M.keyed(seed, 8, 707) >= 0.5
      };
      const custom = {
        history: M.HISTORIES[Math.floor(M.keyed(seed, 9, 708) * M.HISTORIES.length)],
        packetLag: Math.floor(M.keyed(seed, 10, 709) * 15),
        packetDrop: M.keyed(seed, 11, 710) < 0.2,
        deliveryLag: Math.floor(M.keyed(seed, 12, 711) * 15),
        deliveryDrop: M.keyed(seed, 13, 712) < 0.2,
        acceptanceLag: Math.floor(M.keyed(seed, 14, 713) * 15),
        acceptanceDrop: M.keyed(seed, 15, 714) < 0.2
      };
      const res = M.runAll(raw, false, custom);
      M.MODES.forEach((mode) => assertConservation(res[mode]));
      assertStrictMatched(res);
    }
  });

  check('robust: 100 receipt-loss mirrors leave every disposition unchanged', () => {
    for (let i = 0; i < 100; i++) {
      const seed = 8000 + i;
      const base = {
        history: M.HISTORIES[i % M.HISTORIES.length],
        packetLag: i % 12,
        packetDrop: i % 17 === 0,
        deliveryLag: (i * 3) % 14,
        acceptanceLag: (i * 5) % 16,
        allowDelegate: i % 2 === 0
      };
      const raw = Object.assign({}, M.DEFAULT_CONFIG, {
        seed: seed,
        ticks: 100,
        allowDelegate: base.allowDelegate
      });
      const variants = [
        base,
        Object.assign({}, base, { deliveryDrop: true }),
        Object.assign({}, base, { acceptanceDrop: true }),
        Object.assign({}, base, { deliveryDrop: true, acceptanceDrop: true })
      ];
      const runs = variants.map((custom) => M.runAll(raw, false, custom));
      M.MODES.forEach((mode) => {
        const expected = projection(runs[0][mode], DISPOSITION_FIELDS);
        runs.forEach((res) => {
          assertConservation(res[mode]);
          assert.deepStrictEqual(projection(res[mode], DISPOSITION_FIELDS), expected);
        });
      });
    }
  });
}

console.log('bench/courier: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
