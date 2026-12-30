'use strict';

const assert = require('assert');
const C = require('./model.js');
const Cad = require('../cadence/model.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= (eps || 1e-9), (msg || '') + ' expected ' + b + ', got ' + a);
}

// 1. Analytical constants & helpers
check('canon floor is 11/26', function () {
  near(C.FLOOR, 11 / 26, 1e-12);
  near(C.expectedReceiverDelta(C.FLOOR), 0, 1e-12);
  assert.strictEqual(C.ticksToFloor(C.FLOOR, 0.62, 0.012), 0);
  assert.strictEqual(C.ticksToFloor(0.30, 0.35, 0.012), Infinity);
});

// 2. Bit-for-bit parity with bench/cadence backoff mode (24 seeds, crossing & silent)
check('reliable mode matches bench/cadence backoff bit-for-bit on 24 crossing seeds', function () {
  for (let k = 0; k < 24; k++) {
    const s = 27 + k * 7;
    const r1 = C.runWorld('reliable', { seed: s }, false).summary;
    const r2 = Cad.runWorld('backoff', { seed: s }, false);
    near(r1.final50A, r2.A.final50, 1e-12, 'seed ' + s + ' final50A');
    near(r1.final50B, r2.B.final50, 1e-12, 'seed ' + s + ' final50B');
    assert.strictEqual(r1.reqsSent, r2.A.reqsSent, 'seed ' + s + ' reqsSent');
    assert.strictEqual(r1.answersGiven, r2.B.answersGiven, 'seed ' + s + ' answersGiven');
    assert.strictEqual(r1.cargoRooted, r2.A.cargoRooted, 'seed ' + s + ' cargoRooted');
    assert.strictEqual(r1.cadenceBackoffs, r2.A.cadenceBackoffs, 'seed ' + s + ' backoffs');
    assert.strictEqual(r1.noticesOvertaken, 0, 'seed ' + s + ' overtaking');
    assert.strictEqual(r1.silenceTimeouts, 0, 'seed ' + s + ' timeouts');
  }
});

check('reliable mode matches bench/cadence backoff bit-for-bit on 24 silent seeds', function () {
  for (let k = 0; k < 24; k++) {
    const s = 27 + k * 7;
    const r1 = C.runWorld('reliable', Object.assign({}, C.PRESETS.silent, { seed: s }), false).summary;
    const r2 = Cad.runWorld('backoff', Object.assign({}, C.PRESETS.silent, { seed: s }), false);
    near(r1.final50A, r2.A.final50, 1e-12, 'silent seed ' + s + ' final50A');
    near(r1.final50B, r2.B.final50, 1e-12, 'silent seed ' + s + ' final50B');
    assert.strictEqual(r1.reqsSent, r2.A.reqsSent, 'silent seed ' + s + ' reqsSent');
    assert.strictEqual(r1.answersGiven, r2.B.answersGiven, 'silent seed ' + s + ' answersGiven');
    assert.strictEqual(r1.cargoRooted, r2.A.cargoRooted, 'silent seed ' + s + ' cargoRooted');
    assert.strictEqual(r1.noticesOvertaken, 0, 'silent seed ' + s + ' overtaking');
  }
});

// 3. Determinism
check('deterministic across repeated runs', function () {
  const a = C.runAll(C.PRESETS.crossing, true);
  const b = C.runAll(C.PRESETS.crossing, true);
  assert.deepStrictEqual(a, b);
});

// 4. Clean wire control
check('clean wire control has zero loss, overtaking, timeouts, and false refusals across all 5 modes', function () {
  const b = C.runBatch(C.PRESETS.clean, 24, 27);
  for (const m of C.MODES) {
    const a = b.modes[m];
    assert.strictEqual(a.noticesDropped, 0, m + ' noticesDropped');
    assert.strictEqual(a.reqsDropped, 0, m + ' reqsDropped');
    assert.strictEqual(a.noticesOvertaken, 0, m + ' noticesOvertaken');
    assert.strictEqual(a.silenceTimeouts, 0, m + ' silenceTimeouts');
    assert.strictEqual(a.falseRefusals, 0, m + ' falseRefusals');
  }
  assert.strictEqual(b.modes.reliable.reqsSent, b.modes.reordered.reqsSent);
  assert.strictEqual(b.modes.reliable.reqsSent, b.modes.lossy.reqsSent);
  assert.strictEqual(b.modes.reliable.cargoRooted, b.modes.lossy.cargoRooted);
});

// 5. Conservation & accounting invariants
check('cargo, false-refusal, and billing conservation hold on every mode', function () {
  const run = C.runAll(C.PRESETS.crossing, true);
  for (const m of C.MODES) {
    const s = run.modes[m].summary;
    assert.strictEqual(s.cargoSown, s.cargoRooted + s.cargoRotted + s.cargoInFlight, m + ' cargo conservation');
    assert.strictEqual(
      s.falseRefusals,
      s.falseRefusalsAnswered + s.falseRefusalsDroppedReq + s.falseRefusalsSlowReply,
      m + ' falseRefusals sum'
    );
    assert.ok(s.falseRefusals + s.silentTrueRefusals <= s.silenceTimeouts, m + ' timeout partition');
    near(s.totalBillA, s.reqCostPaid + s.ackCostPaid, 1e-12, m + ' totalBillA');
    near(s.totalBillB, s.ansCostPaid + s.noticeCostPaid, 1e-12, m + ' totalBillB');
    near(s.noticeCostPaid, s.upkeepPaid + s.withdrawCostPaid + s.resendCostPaid, 1e-12, m + ' noticeCostPaid');
    assert.strictEqual(run.modes[m].series.length, run.config.ticks, m + ' series length');
  }
});

// 6. Exact 24-field crossing preset aggregates
check('24-field crossing preset exact counts', function () {
  const b = C.runBatch(C.PRESETS.crossing, 24, 27);
  const rel = b.modes.reliable;
  assert.strictEqual(rel.bothHealthy, 6);
  assert.strictEqual(rel.cargoRooted, 812);
  assert.strictEqual(rel.reqsSent, 13);
  assert.strictEqual(rel.answersGiven, 3);
  assert.strictEqual(rel.noticesOvertaken, 0);
  assert.strictEqual(rel.silenceTimeouts, 0);
  assert.strictEqual(rel.falseRefusals, 0);

  const reo = b.modes.reordered;
  assert.strictEqual(reo.bothHealthy, 6);
  assert.strictEqual(reo.cargoRooted, 812);
  assert.strictEqual(reo.reqsSent, 15);
  assert.strictEqual(reo.answersGiven, 3);
  assert.strictEqual(reo.noticesOvertaken, 55);
  assert.strictEqual(reo.withdrawalsOvertookOpen, 23);
  assert.strictEqual(reo.silenceTimeouts, 4);
  assert.strictEqual(reo.falseRefusals, 2);

  const los = b.modes.lossy;
  assert.strictEqual(los.bothHealthy, 6);
  assert.strictEqual(los.cargoRooted, 812);
  assert.strictEqual(los.reqsSent, 15);
  assert.strictEqual(los.answersGiven, 3);
  assert.strictEqual(los.noticesDropped, 94);
  assert.strictEqual(los.reqsDropped, 2);
  assert.strictEqual(los.silenceTimeouts, 7);
  assert.strictEqual(los.falseRefusals, 4);
  assert.strictEqual(los.falseRefusalsAnswered, 2);
  assert.strictEqual(los.falseRefusalsDroppedReq, 2);

  const res = b.modes.resend;
  assert.strictEqual(res.bothHealthy, 2);
  assert.strictEqual(res.cargoRooted, 936);
  assert.strictEqual(res.reqsSent, 11);
  assert.strictEqual(res.answersGiven, 2);
  assert.strictEqual(res.noticesOvertaken, 6);
  assert.strictEqual(res.silenceTimeouts, 6);
  assert.strictEqual(res.falseRefusals, 6);
  assert.strictEqual(res.falseRefusalsAnswered, 0);
  near(res.repairCostA, 0, 1e-12);
  near(res.repairCostB, 0.6225, 1e-9);

  const ack = b.modes.acked;
  assert.strictEqual(ack.bothHealthy, 6);
  assert.strictEqual(ack.cargoRooted, 678);
  assert.strictEqual(ack.reqsSent, 16);
  assert.strictEqual(ack.answersGiven, 2);
  assert.strictEqual(ack.noticesOvertaken, 64);
  assert.strictEqual(ack.withdrawalsOvertookOpen, 20);
  assert.strictEqual(ack.silenceTimeouts, 1);
  assert.strictEqual(ack.falseRefusals, 1);
  near(ack.repairCostA, 0.294, 1e-9);
  near(ack.repairCostB, 0.336, 1e-9);
});

// 7. Exact 24-field heavy & silent presets
check('24-field heavy storm preset exact counts', function () {
  const b = C.runBatch(C.PRESETS.heavy, 24, 27);
  assert.strictEqual(b.modes.lossy.reqsSent, 28);
  assert.strictEqual(b.modes.lossy.answersGiven, 2);
  assert.strictEqual(b.modes.lossy.silenceTimeouts, 16);
  assert.strictEqual(b.modes.lossy.falseRefusals, 13);
  assert.strictEqual(b.modes.reordered.noticesOvertaken, 69);
  assert.strictEqual(b.modes.acked.silenceTimeouts, 6);
  assert.strictEqual(b.modes.acked.falseRefusals, 3);
});

check('24-field unannounced closure + loss preset exact counts', function () {
  const b = C.runBatch(C.PRESETS.silent, 24, 27);
  assert.strictEqual(b.modes.reliable.reqsSent, 42);
  assert.strictEqual(b.modes.lossy.silenceTimeouts, 21);
  assert.strictEqual(b.modes.lossy.falseRefusals, 11);
  assert.strictEqual(b.modes.acked.silenceTimeouts, 1);
  assert.strictEqual(b.modes.acked.falseRefusals, 1);
});

// 8. Retransmission creates overtaking on a lossy FIFO carrier
check('acked retries reintroduce overtaking even with reorderRate = 0', function () {
  const b = C.runBatch(Object.assign({}, C.PRESETS.crossing, { reorderRate: 0 }), 24, 27);
  assert.strictEqual(b.modes.reliable.noticesOvertaken, 0);
  assert.strictEqual(b.modes.lossy.noticesOvertaken, 0);
  assert.ok(b.modes.acked.noticesOvertaken > 0);
  assert.ok(b.modes.acked.withdrawalsOvertookOpen > 0);
});

// 9. Optional 1,000-field long checks (CARRIER_LONG=1 node test.js)
if (process.env.CARRIER_LONG === '1') {
  check('1,000-field crossing preset exact counts', function () {
    const b = C.runBatch(C.PRESETS.crossing, 1000, 27);
    assert.strictEqual(b.modes.reliable.bothHealthy, 132);
    assert.strictEqual(b.modes.reliable.cargoRooted, 33853);
    assert.strictEqual(b.modes.reliable.reqsSent, 733);
    assert.strictEqual(b.modes.reliable.answersGiven, 398);

    assert.strictEqual(b.modes.reordered.answersGiven, 274);
    assert.strictEqual(b.modes.reordered.noticesOvertaken, 2128);
    assert.strictEqual(b.modes.reordered.withdrawalsOvertookOpen, 749);
    assert.strictEqual(b.modes.reordered.silenceTimeouts, 334);
    assert.strictEqual(b.modes.reordered.falseRefusals, 278);

    assert.strictEqual(b.modes.lossy.answersGiven, 208);
    assert.strictEqual(b.modes.lossy.silenceTimeouts, 300);
    assert.strictEqual(b.modes.lossy.falseRefusals, 215);
    assert.strictEqual(b.modes.lossy.falseRefusalsAnswered, 58);
    assert.strictEqual(b.modes.lossy.falseRefusalsDroppedReq, 157);

    assert.strictEqual(b.modes.resend.cargoRooted, 32154);
    assert.strictEqual(b.modes.resend.answersGiven, 251);
    assert.strictEqual(b.modes.resend.falseRefusals, 169);
    assert.strictEqual(b.modes.resend.falseRefusalsAnswered, 9);
    near(b.modes.resend.repairCostB, 31.250, 1e-3);

    assert.strictEqual(b.modes.acked.cargoRooted, 33614);
    assert.strictEqual(b.modes.acked.answersGiven, 260);
    assert.strictEqual(b.modes.acked.noticesOvertaken, 1807);
    assert.strictEqual(b.modes.acked.withdrawalsOvertookOpen, 666);
    assert.strictEqual(b.modes.acked.silenceTimeouts, 153);
    assert.strictEqual(b.modes.acked.falseRefusals, 102);
    assert.strictEqual(b.modes.acked.falseRefusalsAnswered, 3);
    near(b.modes.acked.repairCostA, 10.580, 1e-3);
    near(b.modes.acked.repairCostB, 11.430, 1e-3);
  });

  check('1,000-field heavy storm preset exact counts', function () {
    const b = C.runBatch(C.PRESETS.heavy, 1000, 27);
    assert.strictEqual(b.modes.lossy.answersGiven, 99);
    assert.strictEqual(b.modes.lossy.silenceTimeouts, 590);
    assert.strictEqual(b.modes.lossy.falseRefusals, 473);
    assert.strictEqual(b.modes.acked.falseRefusals, 239);
  });

  check('1,000-field silent preset exact counts', function () {
    const b = C.runBatch(C.PRESETS.silent, 1000, 27);
    assert.strictEqual(b.modes.lossy.silenceTimeouts, 681);
    assert.strictEqual(b.modes.lossy.falseRefusals, 440);
    assert.strictEqual(b.modes.acked.silenceTimeouts, 119);
    assert.strictEqual(b.modes.acked.falseRefusals, 76);
  });
}

console.log('bench/carrier: ' + passed + ' checks passed');
