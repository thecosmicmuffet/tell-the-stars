'use strict';

const assert = require('assert');
const fs = require('fs');
const M = require('./model.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}
function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= (eps === undefined ? 1e-12 : eps),
    (msg || 'expected near') + ': ' + a + ' vs ' + b);
}
function pick(obj, keys) {
  const out = {};
  keys.forEach(function (k) { out[k] = obj[k]; });
  return out;
}
function cargoSignature(w) {
  return {
    series: w.series.map(function (r) { return [r.storeA, r.storeB, r.storeC]; }),
    A: pick(w.A, ['cargoSown', 'cargoRooted', 'cargoRotted', 'cargoToB', 'cargoToC',
      'cargoInFlight', 'cargoInFlightToB', 'cargoInFlightToC', 'cargoDrawPaid']),
    B: pick(w.B, ['cargoReceived', 'cargoRooted', 'cargoRotted', 'closedLandings']),
    C: pick(w.C, ['cargoReceived', 'cargoRooted', 'cargoRotted', 'closedLandings'])
  };
}

const SUMMARY_FIELDS = [
  'nearNothingFinal', 'nearNothing50', 'drained50', 'allReady50',
  'cargoSown', 'cargoRooted', 'cargoRotted', 'cargoToB', 'cargoToC',
  'redirectedGifts', 'giftsWhileRefused', 'closedLandings', 'heldNo', 'heldConsent',
  'recordsSent', 'recordsDropped', 'requestsSent', 'requestsDropped',
  'answersSent', 'answersDropped', 'consentGranted', 'consentRefused',
  'consentAccepted', 'timeouts', 'lateReplies', 'staleReplies'
];

const DEFAULT_24 = {
  open: [4, 2, 7, 17, 1200, 749, 427, 1200, 0, 0, 384, 383, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  absorb: [6, 4, 8, 16, 1200, 732, 444, 1200, 0, 0, 407, 406, 0, 0, 408, 196, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  stop: [0, 0, 0, 23, 994, 760, 212, 994, 0, 0, 106, 106, 206, 0, 184, 89, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  redirect: [0, 0, 0, 23, 1200, 897, 279, 994, 206, 206, 106, 158, 0, 0, 184, 89, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  consent: [0, 0, 0, 23, 1012, 770, 220, 994, 18, 0, 106, 106, 0, 206, 184, 89, 130, 64, 65, 33, 62, 3, 18, 97, 0, 12]
};

const THIRD_24 = {
  open: [2, 1, 4, 0, 1200, 897, 279, 1200, 0, 0, 216, 242, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  absorb: [3, 3, 5, 0, 1200, 880, 296, 1200, 0, 0, 233, 259, 0, 0, 281, 128, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  stop: [0, 0, 0, 0, 1065, 905, 137, 1065, 0, 0, 45, 77, 135, 0, 237, 115, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  redirect: [1, 1, 2, 1, 1200, 937, 239, 1065, 135, 135, 45, 188, 0, 0, 237, 115, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  consent: [0, 0, 0, 0, 1065, 905, 137, 1065, 0, 0, 45, 77, 0, 135, 237, 115, 86, 40, 45, 24, 0, 45, 0, 64, 0, 15]
};

const DEFAULT_1000 = {
  open: [142, 123, 221, 771, 50000, 30240, 18760, 50000, 0, 0, 16374, 16259, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  absorb: [158, 141, 231, 759, 50000, 29878, 19122, 50000, 0, 0, 16802, 16683, 0, 0, 16763, 8362, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  stop: [2, 0, 41, 941, 43215, 33594, 8670, 43215, 0, 0, 3617, 3607, 6785, 0, 6294, 3114, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  redirect: [2, 0, 41, 941, 50000, 38095, 10905, 43215, 6785, 6785, 3617, 5241, 0, 0, 6294, 3114, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  consent: [2, 0, 41, 941, 43787, 33923, 8910, 43215, 572, 0, 3617, 3612, 0, 6785, 6294, 3114, 4294, 2215, 2064, 1036, 1747, 317, 572, 3242, 0, 324]
};

const THIRD_1000 = {
  open: [79, 67, 120, 0, 50000, 37206, 11794, 50000, 0, 0, 8409, 9481, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  absorb: [89, 77, 128, 0, 50000, 36832, 12168, 50000, 0, 0, 8891, 9926, 0, 0, 11018, 5353, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  stop: [0, 0, 7, 0, 43527, 36088, 6504, 43527, 0, 0, 2315, 3532, 6473, 0, 10760, 5331, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  redirect: [22, 11, 71, 107, 50000, 38625, 10375, 43527, 6473, 6473, 2315, 7563, 0, 0, 10760, 5331, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  consent: [0, 0, 7, 0, 43527, 36088, 6504, 43527, 0, 0, 2315, 3532, 0, 6473, 10760, 5331, 4050, 2040, 1978, 1012, 0, 1978, 0, 3035, 0, 588]
};

const ROBUST_BLOCKS = [
  { start: 41, stopMean: 0.39990245780438755, redirectMean: 0.40756162356128955, difference: 0.007659165756900515, se: 0.0033825220954562057, drainedStop: 7, drainedRedirect: 71, nearStop: 0, nearRedirect: 22, higher: 250, lower: 321, equal: 429 },
  { start: 1041, stopMean: 0.39990245780438755, redirectMean: 0.39416849065417353, difference: -0.005733967150215761, se: 0.003291877676812618, drainedStop: 6, drainedRedirect: 105, nearStop: 0, nearRedirect: 26, higher: 235, lower: 374, equal: 391 },
  { start: 2041, stopMean: 0.39990245780438755, redirectMean: 0.3949144595449472, difference: -0.0049879982594422225, se: 0.0035552866075536952, drainedStop: 6, drainedRedirect: 126, nearStop: 0, nearRedirect: 28, higher: 237, lower: 411, equal: 352 },
  { start: 3041, stopMean: 0.39990245780438755, redirectMean: 0.38938920661425547, difference: -0.01051325119013395, se: 0.0030305891748932624, drainedStop: 10, drainedRedirect: 109, nearStop: 0, nearRedirect: 32, higher: 200, lower: 375, equal: 425 },
  { start: 4041, stopMean: 0.39990245780438755, redirectMean: 0.3867490885629666, difference: -0.013153369241422274, se: 0.0026551705916297514, drainedStop: 5, drainedRedirect: 98, nearStop: 0, nearRedirect: 20, higher: 166, lower: 364, equal: 470 },
  { start: 5041, stopMean: 0.39990245780438755, redirectMean: 0.3976114373016984, difference: -0.0022910205026913395, se: 0.003196181283553532, drainedStop: 9, drainedRedirect: 101, nearStop: 3, nearRedirect: 21, higher: 240, lower: 342, equal: 418 },
  { start: 10001, stopMean: 0.39990245780438755, redirectMean: 0.3981706468169739, difference: -0.0017318109874151148, se: 0.002789449707594816, drainedStop: 6, drainedRedirect: 82, nearStop: 0, nearRedirect: 13, higher: 224, lower: 325, equal: 451 },
  { start: 50001, stopMean: 0.39990245780438755, redirectMean: 0.3924708158578455, difference: -0.007431641946543552, se: 0.0034107944160670168, drainedStop: 3, drainedRedirect: 124, nearStop: 0, nearRedirect: 27, higher: 218, lower: 374, equal: 408 }
];

function assertSummary(actual, expectedArray, label) {
  const expected = {};
  SUMMARY_FIELDS.forEach(function (k, i) { expected[k] = expectedArray[i]; });
  assert.deepStrictEqual(pick(actual, SUMMARY_FIELDS), expected, label);
}

function pairBlock(start, count, preset) {
  let sumStop = 0, sumRedirect = 0;
  let drainedStop = 0, drainedRedirect = 0;
  let nearStop = 0, nearRedirect = 0;
  let higher = 0, lower = 0, equal = 0;
  const differences = [];
  for (let i = 0; i < count; i++) {
    const cfg = Object.assign({}, preset, { seed: start + i });
    const stop = M.runWorld('stop', cfg, false);
    const redirect = M.runWorld('redirect', cfg, false);
    const sv = stop.C.final50, rv = redirect.C.final50;
    const difference = rv - sv;
    differences.push(difference);
    sumStop += sv;
    sumRedirect += rv;
    drainedStop += stop.trio.drained50 ? 1 : 0;
    drainedRedirect += redirect.trio.drained50 ? 1 : 0;
    nearStop += stop.trio.nearNothingFinal ? 1 : 0;
    nearRedirect += redirect.trio.nearNothingFinal ? 1 : 0;
    if (difference > 1e-15) higher++;
    else if (difference < -1e-15) lower++;
    else equal++;
  }
  const stopMean = sumStop / count;
  const redirectMean = sumRedirect / count;
  const difference = (sumRedirect - sumStop) / count;
  const variance = differences.reduce(function (sum, d) {
    return sum + Math.pow(d - difference, 2);
  }, 0) / (count - 1);
  return {
    start: start, stopMean: stopMean, redirectMean: redirectMean,
    difference: difference, se: Math.sqrt(variance / count),
    drainedStop: drainedStop, drainedRedirect: drainedRedirect,
    nearStop: nearStop, nearRedirect: nearRedirect,
    higher: higher, lower: lower, equal: equal
  };
}

// 1. Canonical receiver physics.
check('receiver floor is exactly 11/26', function () {
  near(M.FLOOR, 11 / 26);
});
[1, 3, 6, 14].forEach(function (mass) {
  check('expected receiver delta has the floor sign at mass ' + mass, function () {
    near(M.expectedReceiverDelta(M.FLOOR, mass), 0);
    assert.ok(M.expectedReceiverDelta(M.FLOOR - 0.01, mass) < 0);
    assert.ok(M.expectedReceiverDelta(M.FLOOR + 0.01, mass) > 0);
  });
});

// 2. Forecast and normalization edges.
check('ticksToFloor handles reachable, unreachable, and exact-rate cases', function () {
  assert.strictEqual(M.ticksToFloor(M.FLOOR, 0.62, 0.012), 0);
  assert.strictEqual(M.ticksToFloor(0.30, 0.40, 0.012), Infinity);
  assert.strictEqual(M.ticksToFloor(0.30, 0.62, 0), Infinity);
  assert.strictEqual(M.ticksToFloor(0.20, 0.60, 0.5), 2);
});
check('ticksToFloor brackets the first tick at or above the floor', function () {
  [0.10, 0.25, 0.35, 0.42].forEach(function (est) {
    const k = M.ticksToFloor(est, 0.62, 0.012);
    const atK = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k);
    const before = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k - 1);
    assert.ok(atK >= M.FLOOR - 1e-12);
    assert.ok(before < M.FLOOR + 1e-12);
  });
});
check('normalizeConfig preserves explicit zeros', function () {
  const c = M.normalizeConfig({
    seed: 0, startA: 0, startB: 0, startC: 0, fallowRate: 0,
    biasB: 0, biasC: 0, offerEvery: 0, offerPhase: 0, reviewEvery: 0,
    noCost: 0, requestCost: 0, answerCost: 0, wireLoss: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.startC, 0);
  assert.strictEqual(c.fallowRate, 0);
  assert.strictEqual(c.offerEvery, 0);
  assert.strictEqual(c.offerPhase, 0);
  assert.strictEqual(c.reviewEvery, 0);
  assert.strictEqual(c.noCost, 0);
  assert.strictEqual(c.requestCost, 0);
  assert.strictEqual(c.answerCost, 0);
  assert.strictEqual(c.wireLoss, 0);
});

check('consent binding rejects a different id, gift, refusal version, or mass', function () {
  const req = { id: 7, offerSeq: 3, bVersion: 2, mass: M.CARGO_MASS };
  const data = { id: 7, offerSeq: 3, bVersion: 2, mass: M.CARGO_MASS };
  assert.strictEqual(M.sameConsentBinding(data, req), true);
  ['id', 'offerSeq', 'bVersion', 'mass'].forEach(function (key) {
    const changed = Object.assign({}, data);
    changed[key] = key === 'mass' ? M.CARGO_MASS + 1 : changed[key] + 1;
    assert.strictEqual(M.sameConsentBinding(changed, req), false, key);
  });
});

check('the disclosed published-hash bias remains pinned for this PR', function () {
  let sum = 0, count = 0;
  for (let seed = 41; seed <= 1040; seed++) {
    for (let tick = 1; tick <= 600; tick++) {
      sum += M.hash01(seed, tick, 12);
      count++;
    }
  }
  assert.strictEqual(count, 600000);
  near(sum / count, 0.47793447397488326);
});

// 3. With no offers or reviews, all three stores follow exact fallow curves.
check('zero-offer stores follow exact fallow relaxation', function () {
  const ticks = 100;
  const w = M.runWorld('stop', {
    ticks: ticks, startA: 0.20, startB: 0.80, startC: 0.30,
    fallowA: 0.62, fallowB: 0.30, fallowC: 0.70,
    fallowRate: 0.012, offerEvery: 0, reviewEvery: 0
  });
  near(w.A.finalStore, 0.62 - 0.42 * Math.pow(1 - 0.012, ticks));
  near(w.B.finalStore, 0.30 + 0.50 * Math.pow(1 - 0.012, ticks));
  near(w.C.finalStore, 0.70 - 0.40 * Math.pow(1 - 0.012, ticks));
  assert.strictEqual(w.A.cargoSown, 0);
  assert.strictEqual(w.B.recordsAuthored, 0);
});

// 4. Hand trace: B authors v1 at t=1, A hears it at t=6. With no fallow,
// B's date is infinite. Open and Absorb send six gifts to B; Stop holds all
// six; Redirect sends six to C without asking C; Consent asks at t=6, 18,
// and 30, and C refuses each request at t=11, 23, and 35.
const handCfg = {
  ticks: 40, seed: 27, startA: 0.60, startB: 0.30, startC: 0.30,
  fallowA: 0.80, fallowB: 0.62, fallowC: 0.62, fallowRate: 0,
  biasB: 0, biasC: 0, offerEvery: 6, offerPhase: 0, reviewEvery: 12,
  cargoLag: 12, wireLag: 5, wireLoss: 0,
  noCost: 0, requestCost: 0, answerCost: 0.004
};
const hand = M.runAll(handCfg);
check('hand trace: silence and an ignored no both send six gifts to B', function () {
  ['open', 'absorb'].forEach(function (m) {
    assert.strictEqual(hand[m].A.cargoSown, 6);
    assert.strictEqual(hand[m].A.cargoToB, 6);
    assert.strictEqual(hand[m].A.cargoToC, 0);
    assert.strictEqual(hand[m].B.cargoReceived, 4);
    assert.strictEqual(hand[m].A.cargoInFlight, 2);
  });
  assert.strictEqual(hand.open.B.recordsSent, 0);
  assert.strictEqual(hand.absorb.B.recordsSent, 1);
  assert.strictEqual(hand.absorb.A.knownV, 1);
  assert.strictEqual(hand.absorb.A.heardAddress, null);
});
check('hand trace: Stop holds all six scheduled offerings', function () {
  assert.strictEqual(hand.stop.A.cargoSown, 0);
  assert.strictEqual(hand.stop.A.heldNo, 6);
  assert.strictEqual(hand.stop.B.cargoReceived, 0);
  assert.strictEqual(hand.stop.A.heardAddress, null);
});
check('hand trace: Redirect sends six gifts to C without one request', function () {
  assert.strictEqual(hand.redirect.A.cargoToC, 6);
  assert.strictEqual(hand.redirect.A.redirectedGifts, 6);
  assert.strictEqual(hand.redirect.C.cargoReceived, 4);
  assert.strictEqual(hand.redirect.A.cargoInFlightToC, 2);
  assert.strictEqual(hand.redirect.A.requestsSent, 0);
  assert.strictEqual(hand.redirect.A.heardAddress, 2);
  assert.ok(hand.redirect.C.closedLandings >= 1);
});
check('hand trace: Consent receives three refusals and sends no cargo', function () {
  const w = hand.consent;
  assert.strictEqual(w.A.requestsSent, 3);
  assert.strictEqual(w.A.heldConsent, 6);
  assert.strictEqual(w.A.cargoSown, 0);
  assert.strictEqual(w.A.consentRefused, 3);
  assert.strictEqual(w.C.requestsReceived, 3);
  assert.strictEqual(w.C.answersSent, 3);
  assert.strictEqual(w.C.consentGranted, 0);
  assert.strictEqual(w.C.consentRefused, 3);
  near(w.C.answerPaid, 0.012);
  [6, 18, 30].forEach(function (t) {
    assert.ok(w.series[t - 1].evtA.indexOf('ask_c_') !== -1);
  });
  [[11, 1, 1], [23, 2, 3], [35, 3, 5]].forEach(function (x) {
    const events = w.series[x[0] - 1].evtC;
    const binding = '_gift_' + x[2] + '_b_v1';
    assert.ok(events.indexOf('request_' + x[1] + binding + '_mass_6') !== -1);
    assert.ok(events.indexOf('refuse_' + x[1] + binding) !== -1);
  });
  [16, 28, 40].forEach(function (t) {
    assert.ok(w.series[t - 1].evtA.indexOf('c_refused_') !== -1);
  });
});

// 5. Hand trace: C starts above the floor. Request 1 at t=6 is granted at
// t=11 and releases one cargo at t=16, due at t=28. Request 2 at t=18 is
// granted at t=23 and releases at t=28. Request 3 remains in flight at t=30.
check('hand trace: each grant releases only its own cargo', function () {
  const w = M.runWorld('consent', Object.assign({}, handCfg, {
    ticks: 30, startC: 0.60, requestCost: 0.006
  }));
  assert.strictEqual(w.A.requestsSent, 3);
  assert.strictEqual(w.C.requestsReceived, 2);
  assert.strictEqual(w.C.answersSent, 2);
  assert.strictEqual(w.C.consentGranted, 2);
  assert.strictEqual(w.A.repliesReceived, 2);
  assert.strictEqual(w.A.consentAccepted, 2);
  assert.strictEqual(w.A.cargoSown, 2);
  assert.strictEqual(w.A.cargoToC, 2);
  assert.strictEqual(w.A.redirectedGifts, 0);
  assert.strictEqual(w.C.cargoReceived, 1);
  assert.strictEqual(w.A.cargoInFlightToC, 1);
  near(w.A.requestPaid, 0.018);
  near(w.A.cargoDrawPaid, 0.048);
  near(w.C.answerPaid, 0.008);
  assert.ok(w.series[10].evtC.indexOf('request_1_gift_1_b_v1_mass_6') !== -1);
  assert.ok(w.series[10].evtC.indexOf('grant_1_gift_1_b_v1') !== -1);
  assert.ok(w.series[22].evtC.indexOf('request_2_gift_3_b_v1_mass_6') !== -1);
  assert.ok(w.series[15].evtA.indexOf('gift_C_v1') !== -1);
  assert.ok(w.series[27].evtA.indexOf('gift_C_v3') !== -1);
  assert.ok(w.series[27].evtC.indexOf('rooted_1') !== -1);
});

// 6. Hand trace: A sends to B at t=1 before hearing B's no. The cargo roots
// at t=3. B clears v2 at t=7; A hears the clear at t=12, the same tick C
// receives request 1. C grants it, but the reply at t=17 is stale and releases
// nothing. Seed 1 has hash01(1,3,11)=0.207320..., below B's 0.30 store.
check('hand trace: a clearance crossing a consent reply revokes that reply', function () {
  near(M.hash01(1, 3, 11), 0.20732002425938845);
  const w = M.runWorld('consent', {
    ticks: 18, seed: 1, startA: 0.60, startB: 0.30, startC: 0.60,
    fallowA: 0.80, fallowB: 0.62, fallowC: 0.62, fallowRate: 0,
    offerEvery: 6, offerPhase: 5, reviewEvery: 6,
    cargoLag: 2, wireLag: 5, wireLoss: 0,
    noCost: 0, requestCost: 0.006, answerCost: 0.004
  });
  assert.strictEqual(w.A.requestsSent, 1);
  assert.strictEqual(w.C.consentGranted, 1);
  assert.strictEqual(w.A.grantedReplies, 1);
  assert.strictEqual(w.A.staleReplies, 1);
  assert.strictEqual(w.A.consentAccepted, 0);
  assert.strictEqual(w.A.cargoToC, 0);
  assert.strictEqual(w.A.cargoToB, 2);
  assert.strictEqual(w.B.recordsAuthored, 2);
  assert.strictEqual(w.B.clearsAuthored, 1);
  assert.ok(w.series[2].evtB.indexOf('rooted_1') !== -1);
  assert.ok(w.series[6].evtB.indexOf('authored_clear_v2') !== -1);
  assert.ok(w.series[11].evtA.indexOf('heard_clear_v2') !== -1);
  assert.ok(w.series[11].evtC.indexOf('grant_1') !== -1);
  assert.ok(w.series[16].evtA.indexOf('stale_reply_1') !== -1);
});

check('a renewed no still naming C invalidates the earlier exact-version grant', function () {
  const w = M.runWorld('consent', {
    ticks: 18, seed: 2, startA: 0.60, startB: 0.30, startC: 0.60,
    fallowA: 0.80, fallowB: 0.62, fallowC: 0.62, fallowRate: 0.012,
    offerEvery: 6, offerPhase: 5, reviewEvery: 6,
    cargoLag: 2, wireLag: 5, wireLoss: 0,
    noCost: 0, requestCost: 0.006, answerCost: 0.004
  });
  assert.strictEqual(w.B.recordsAuthored, 2);
  assert.strictEqual(w.B.refusalsAuthored, 2);
  assert.strictEqual(w.B.clearsAuthored, 0);
  assert.strictEqual(w.B.ownActive, true);
  assert.strictEqual(w.A.knownV, 2);
  assert.strictEqual(w.A.heardActive, true);
  assert.strictEqual(w.A.heardAddress, 2);
  assert.ok(w.series[6].evtB.indexOf('authored_no_v2') !== -1);
  assert.ok(w.series[11].evtA.indexOf('heard_no_v2') !== -1);
  assert.ok(w.series[11].evtC.indexOf('request_1_gift_2_b_v1_mass_6') !== -1);
  assert.ok(w.series[11].evtC.indexOf('grant_1_gift_2_b_v1') !== -1);
  assert.ok(w.series[16].evtA.indexOf('stale_reply_1') !== -1);
  assert.strictEqual(w.A.staleReplies, 1);
  assert.strictEqual(w.A.staleGrantedReplies, 1);
  assert.strictEqual(w.A.staleRefusedReplies, 0);
  assert.strictEqual(w.A.consentAccepted, 0);
  assert.strictEqual(w.A.cargoToC, 0);
});

check('seed 43 lost clearance releases on A knowledge, not B private state', function () {
  const w = M.runWorld('consent', Object.assign({}, M.DEFAULT_CONFIG, {
    seed: 43, ticks: 94
  }));
  assert.ok(w.series[83].evtA.indexOf('ask_c_2') !== -1);
  assert.strictEqual(w.series[84].evtB, 'authored_clear_v5;record_lost');
  assert.ok(w.series[88].evtC.indexOf('request_2_gift_7_b_v4_mass_6') !== -1);
  assert.ok(w.series[88].evtC.indexOf('grant_2_gift_7_b_v4') !== -1);
  assert.ok(w.series[93].evtA.indexOf('c_granted_2') !== -1);
  assert.ok(w.series[93].evtA.indexOf('gift_C_v7') !== -1);
  assert.strictEqual(w.A.knownV, 4);
  assert.strictEqual(w.A.heardActive, true);
  assert.strictEqual(w.A.heardAddress, 2);
  assert.strictEqual(w.B.ownV, 5);
  assert.strictEqual(w.B.ownActive, false);
  assert.strictEqual(w.A.consentAccepted, 1);
  assert.strictEqual(w.A.cargoToC, 1);
});

check('natural expiry resumes giving without authoring a clearance', function () {
  const w = M.runWorld('stop', {
    ticks: 10, seed: 1, startA: 0.60, startB: 0.30, startC: 0.30,
    fallowA: 0.80, fallowB: 0.62, fallowC: 0.62, fallowRate: 0.10,
    offerEvery: 2, reviewEvery: 12, cargoLag: 2, wireLag: 1, wireLoss: 0,
    noCost: 0, requestCost: 0, answerCost: 0
  });
  assert.strictEqual(M.ticksToFloor(0.30, 0.62, 0.10), 5);
  assert.strictEqual(w.B.ownUntil, 6);
  assert.strictEqual(w.B.ownActive, false);
  assert.strictEqual(w.B.recordsAuthored, 1);
  assert.strictEqual(w.B.clearsAuthored, 0);
  assert.strictEqual(w.B.recordsSent, 1);
  assert.strictEqual(w.A.heldNo, 2);
  assert.strictEqual(w.A.cargoSown, 3);
  assert.strictEqual(w.A.cargoToB, 3);
  assert.strictEqual(w.series[1].offerA, 'held_no');
  assert.strictEqual(w.series[3].offerA, 'held_no');
  assert.strictEqual(w.series[5].viewA, 'expired');
  assert.strictEqual(w.series[5].offerA, 'to_b');
});

check('giftsWhileRefused excludes a landing on the exact expiry tick', function () {
  const cfg = {
    ticks: 10, seed: 1, startA: 0.60, startB: 0.30, startC: 0.30,
    fallowA: 0.80, fallowB: 0.62, fallowC: 0.62, fallowRate: 0.10,
    offerEvery: 4, offerPhase: 0, reviewEvery: 12,
    wireLag: 1, wireLoss: 0, noCost: 0, requestCost: 0, answerCost: 0
  };
  const before = M.runWorld('open', Object.assign({}, cfg, { cargoLag: 1 }));
  const atExpiry = M.runWorld('open', Object.assign({}, cfg, { cargoLag: 2 }));
  assert.strictEqual(before.B.ownUntil, 6);
  assert.strictEqual(atExpiry.B.ownUntil, 6);
  assert.ok(/rooted_1|rotted_1/.test(before.series[4].evtB));
  assert.ok(/rooted_1|rotted_1/.test(atExpiry.series[5].evtB));
  assert.strictEqual(before.A.giftsWhileRefused, 1);
  assert.strictEqual(atExpiry.A.giftsWhileRefused, 0);
  assert.strictEqual(atExpiry.B.ownActive, false);
});

check('a rot before review extends the date and authors a new version', function () {
  const w = M.runWorld('absorb', {
    ticks: 10, seed: 1, startA: 0.60, startB: 0.30, startC: 0.30,
    fallowA: 0.80, fallowB: 0.62, fallowC: 0.62, fallowRate: 0.012,
    offerEvery: 6, reviewEvery: 6, cargoLag: 1, wireLag: 5, wireLoss: 0,
    noCost: 0, requestCost: 0, answerCost: 0
  });
  assert.strictEqual(w.B.ownV, 2);
  assert.strictEqual(w.B.ownUntil, 72);
  assert.strictEqual(w.B.ownActive, true);
  assert.strictEqual(w.B.recordsAuthored, 2);
  assert.strictEqual(w.B.refusalsAuthored, 2);
  assert.strictEqual(w.B.recordsSent, 2);
  assert.strictEqual(w.B.recordsInFlight, 1);
  assert.strictEqual(w.A.recordsReceived, 1);
  assert.strictEqual(w.A.cargoToB, 1);
  assert.strictEqual(w.B.cargoRotted, 1);
  assert.ok(w.series[6].evtB.indexOf('rotted_1') !== -1);
  assert.ok(w.series[6].evtB.indexOf('authored_no_v2') !== -1);
});

// 7. Cross-world controls.
check('a free unheard word leaves Open and Absorb cargo-identical', function () {
  const r = M.runAll({ ticks: 120, seed: 41, noCost: 0, wireLoss: 0.5 });
  assert.deepStrictEqual(cargoSignature(r.absorb), cargoSignature(r.open));
  assert.ok(r.absorb.B.recordsSent > 0);
  assert.strictEqual(r.open.B.recordsSent, 0);
});
check('a dark free wire makes every policy cargo-identical', function () {
  const r = M.runAll({
    ticks: 120, seed: 41, wireLoss: 1, noCost: 0,
    requestCost: 0, answerCost: 0
  });
  const base = cargoSignature(r.open);
  ['absorb', 'stop', 'redirect', 'consent'].forEach(function (m) {
    assert.deepStrictEqual(cargoSignature(r[m]), base, m);
    assert.strictEqual(r[m].A.recordsReceived, 0);
  });
  assert.strictEqual(r.consent.A.requestsSent, 0);
  assert.ok(r.redirect.B.recordsDropped > 0);
});

// 8. Full funding and unfunded words.
check('an accepted grant can remain undispatched when cargo funding fails', function () {
  const cfg = {
    ticks: 20, seed: 27, startA: 0.01, startB: 0.30, startC: 0.60,
    fallowRate: 0, offerEvery: 6, reviewEvery: 12, wireLoss: 0,
    noCost: 0, requestCost: 0.006, answerCost: 0.004
  };
  const open = M.runWorld('open', cfg);
  assert.strictEqual(open.A.cargoSown, 0);
  assert.strictEqual(open.A.unfundedOffers, 3);
  near(open.A.finalStore, 0.01);

  const consent = M.runWorld('consent', cfg);
  assert.strictEqual(consent.A.requestsSent, 1);
  assert.strictEqual(consent.A.consentAccepted, 1);
  assert.strictEqual(consent.A.cargoSown, 0);
  assert.strictEqual(consent.A.unfundedOffers, 1);
  assert.strictEqual(consent.A.requestsUnfunded, 1);
  near(consent.A.requestPaid, 0.006);
  near(consent.A.cargoDrawPaid, 0);
  near(consent.A.finalStore, 0.004);
});
check('an unfunded refusal remains local and sends no record', function () {
  const w = M.runWorld('stop', {
    ticks: 20, seed: 27, startA: 0.60, startB: 0.001, startC: 0.60,
    fallowRate: 0, offerEvery: 6, reviewEvery: 12,
    wireLoss: 0, noCost: 0.002, requestCost: 0, answerCost: 0
  });
  assert.strictEqual(w.B.recordsAuthored, 1);
  assert.strictEqual(w.B.recordsUnfunded, 1);
  assert.strictEqual(w.B.recordsSent, 0);
  assert.strictEqual(w.A.recordsReceived, 0);
  assert.strictEqual(w.A.knownV, 0);
});

check('an unfunded answer sends no reply and times out without cargo', function () {
  const w = M.runWorld('consent', {
    ticks: 20, seed: 27, startA: 0.60, startB: 0.30, startC: 0.001,
    fallowRate: 0, offerEvery: 6, reviewEvery: 12, wireLoss: 0,
    noCost: 0, requestCost: 0, answerCost: 0.004
  });
  assert.strictEqual(w.A.requestsSent, 1);
  assert.strictEqual(w.C.requestsReceived, 1);
  assert.strictEqual(w.C.answersUnfunded, 1);
  assert.strictEqual(w.C.answersSent, 0);
  near(w.C.answerPaid, 0);
  assert.strictEqual(w.A.repliesReceived, 0);
  assert.strictEqual(w.A.timeouts, 1);
  assert.strictEqual(w.A.consentAccepted, 0);
  assert.strictEqual(w.A.cargoSown, 0);
  assert.ok(w.series[10].evtC.indexOf('answer_unfunded_1') !== -1);
  assert.ok(w.series[17].evtA.indexOf('timeout_1') !== -1);
});

// 9. Page regressions.
check('opening chart seed 34 is independent of table base seed 41', function () {
  const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
  const match = html.match(/let chartSeed = (\d+);/);
  assert.ok(match, 'chart seed declaration');
  const chartSeed = Number(match[1]);
  assert.strictEqual(chartSeed, 34);
  assert.strictEqual(M.DEFAULT_CONFIG.seed, 41);
  assert.ok(html.indexOf('M.runBatch(state, batchCount)') !== -1);
  assert.ok(html.indexOf('M.runAll(Object.assign({}, state, { seed: chartSeed }))') !== -1);
  const all = M.runAll({ seed: chartSeed });
  assert.strictEqual(all.stop.A.recordsReceived, 7);
  assert.strictEqual(all.redirect.A.recordsReceived, 7);
  assert.strictEqual(all.redirect.A.cargoToC, 25);
  assert.strictEqual(all.consent.A.requestsSent, 16);
  assert.strictEqual(all.consent.A.consentAccepted, 3);
  assert.strictEqual(all.consent.A.cargoToC, 3);
  assert.strictEqual(all.consent.A.consentRefused, 1);
  assert.strictEqual(all.consent.A.staleReplies, 1);
  assert.strictEqual(all.consent.A.repliesReceived, 5);
  const distinctCurves = new Set(M.MODES.map(function (m) {
    return all[m].C.final50.toFixed(12);
  }));
  assert.ok(distinctCurves.size >= 3);
});

check('the table scroll hint uses measured overflow at every width', function () {
  const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
  assert.ok(html.indexOf('wrap.scrollWidth > wrap.clientWidth + 1') !== -1);
  assert.ok(html.indexOf("hint.classList.toggle('is-visible', overflows)") !== -1);
  assert.ok(html.indexOf('id="ensemble-table-wrap"') !== -1);
  assert.ok(html.indexOf('id="ensemble-scroll-hint"') !== -1);
  assert.strictEqual(html.indexOf('@media (max-width: 760px)'), -1);
  assert.ok(html.indexOf('Stale replies') !== -1);
  assert.strictEqual(html.indexOf('staleConsents'), -1);
  assert.strictEqual(html.indexOf('stale_consent'), -1);
});

// 10. Determinism.
check('runAll is strictly deterministic', function () {
  assert.deepStrictEqual(M.runAll(M.DEFAULT_CONFIG), M.runAll(M.DEFAULT_CONFIG));
});

// 11. Every preset and mode: bounds, signed rates, tail means, and conservation.
Object.keys(M.PRESETS).forEach(function (presetKey) {
  const res = M.runAll(M.PRESETS[presetKey]);
  M.MODES.forEach(function (mode) {
    const w = res[mode];
    const cfg = w.config;
    check(presetKey + '/' + mode + ': bounds, rates, and tail-state identity', function () {
      assert.strictEqual(w.series.length, cfg.ticks);
      for (let i = 0; i < w.series.length; i++) {
        const row = w.series[i];
        const prevA = i === 0 ? cfg.startA : w.series[i - 1].storeA;
        const prevB = i === 0 ? cfg.startB : w.series[i - 1].storeB;
        const prevC = i === 0 ? cfg.startC : w.series[i - 1].storeC;
        [row.storeA, row.storeB, row.storeC].forEach(function (v) {
          assert.ok(v >= 0 && v <= M.MAX_STORE);
        });
        near(row.deltaA, row.storeA - M.FLOOR);
        near(row.deltaB, row.storeB - M.FLOOR);
        near(row.deltaC, row.storeC - M.FLOOR);
        near(row.rateA, row.storeA - prevA);
        near(row.rateB, row.storeB - prevB);
        near(row.rateC, row.storeC - prevC);
      }
      const win = Math.min(50, cfg.ticks);
      const tail = w.series.slice(-win);
      ['A', 'B', 'C'].forEach(function (s) {
        const mean = tail.reduce(function (n, r) { return n + r['store' + s]; }, 0) / win;
        near(w[s].final50, mean);
        assert.strictEqual(w[s].ready, w[s].finalStore >= M.FLOOR);
        assert.strictEqual(w[s].nearNothingFinal, w[s].finalStore < M.NEAR_NOTHING);
        assert.strictEqual(w[s].nearNothing50, w[s].final50 < M.NEAR_NOTHING);
      });
    });

    check(presetKey + '/' + mode + ': cargo, word, request, reply, and cost conservation', function () {
      const A = w.A, B = w.B, C = w.C;
      assert.strictEqual(A.cargoSown, A.cargoRooted + A.cargoRotted + A.cargoInFlight);
      assert.strictEqual(A.cargoSown, A.cargoToB + A.cargoToC);
      assert.strictEqual(A.cargoToB, B.cargoReceived + A.cargoInFlightToB);
      assert.strictEqual(A.cargoToC, C.cargoReceived + A.cargoInFlightToC);
      assert.strictEqual(A.cargoInFlight, A.cargoInFlightToB + A.cargoInFlightToC);
      if (mode === 'redirect') assert.strictEqual(A.redirectedGifts, A.cargoToC);
      else assert.strictEqual(A.redirectedGifts, 0, mode);
      near(A.cargoDrawPaid, A.cargoSown * M.CARGO_DRAW, 1e-9);
      near(B.noPaid, B.recordsSent * cfg.noCost, 1e-9);
      near(A.requestPaid, A.requestsSent * cfg.requestCost, 1e-9);
      near(C.answerPaid, C.answersSent * cfg.answerCost, 1e-9);

      assert.strictEqual(A.recordsReceived, A.recordsApplied + A.recordsStale);
      assert.strictEqual(B.recordsSent, B.recordsDropped + A.recordsReceived + B.recordsInFlight);
      assert.strictEqual(A.requestsSent, A.requestsDropped + C.requestsReceived + A.requestsInFlight);
      assert.strictEqual(C.requestsReceived, C.answersSent + C.answersUnfunded);
      assert.strictEqual(C.answersSent, C.answersDropped + A.repliesReceived + A.repliesInFlight);
      assert.strictEqual(C.answersSent, C.consentGranted + C.consentRefused);
      assert.strictEqual(A.repliesReceived, A.grantedReplies + A.refusedReplies);
      assert.strictEqual(A.staleReplies, A.staleGrantedReplies + A.staleRefusedReplies);
      if (mode !== 'open') {
        assert.strictEqual(B.recordsAuthored, B.recordsSent + B.recordsUnfunded);
      } else {
        assert.strictEqual(B.recordsSent, 0);
        assert.strictEqual(B.noPaid, 0);
      }
      if (mode !== 'consent') {
        assert.strictEqual(A.requestsSent, 0);
        assert.strictEqual(C.answersSent, 0);
        assert.strictEqual(A.heldConsent, 0);
      }
      if (mode === 'open' || mode === 'absorb' || mode === 'stop') {
        assert.strictEqual(A.cargoToC, 0);
      }
      near(w.trio.totalPaid, w.trio.costA + w.trio.costB + w.trio.costC, 1e-9);
      near(w.trio.coordPaid, w.trio.totalPaid - A.cargoDrawPaid, 1e-9);
    });
  });
});

// 12. Batch sanity and exact published 24-field figures.
check('runBatch aggregates 24 fields with valid counts and finite means', function () {
  const batch = M.runBatch(M.DEFAULT_CONFIG, 24);
  assert.strictEqual(batch.count, 24);
  M.MODES.forEach(function (m) {
    const a = batch.modes[m];
    ['nearNothingFinal', 'nearNothing50', 'drained50', 'allReady50', 'split50'].forEach(function (k) {
      assert.ok(a[k] >= 0 && a[k] <= 24, m + '/' + k);
    });
    assert.ok(Number.isFinite(a.avgA50) && Number.isFinite(a.avgB50) && Number.isFinite(a.avgC50));
  });
});

const defaultBatch = M.runBatch(M.DEFAULT_CONFIG, 24);
M.MODES.forEach(function (m) {
  check('default 24-field figures: ' + m, function () {
    assertSummary(defaultBatch.modes[m], DEFAULT_24[m], m);
  });
});
const thirdBatch = M.runBatch(M.PRESETS.third, 24);
M.MODES.forEach(function (m) {
  check('thin-third 24-field figures: ' + m, function () {
    assertSummary(thirdBatch.modes[m], THIRD_24[m], m);
  });
});
check('default and thin-third tail means match the published rounded values', function () {
  near(defaultBatch.modes.redirect.avgC50, 0.6400943810000518);
  near(defaultBatch.modes.consent.avgC50, 0.6225643228605877);
  near(thirdBatch.modes.stop.avgC50, 0.39990245780439065);
  near(thirdBatch.modes.redirect.avgC50, 0.37818882696020095);
  near(thirdBatch.modes.consent.avgC50, 0.39911343327600707);
  assert.ok(thirdBatch.modes.redirect.avgC50 < thirdBatch.modes.stop.avgC50);
});

// 13. Optional 1,000-field regression figures used in the Gemara and ring.
const LONG = process.env.ADDRESS_LONG === '1';
const ROBUST = process.env.ADDRESS_ROBUST === '1';
if (LONG || ROBUST) {
  const longDefault = M.runBatch(M.DEFAULT_CONFIG, 1000);
  const longThird = M.runBatch(M.PRESETS.third, 1000);
  M.MODES.forEach(function (m) {
    check('default 1,000-field figures: ' + m, function () {
      assertSummary(longDefault.modes[m], DEFAULT_1000[m], 'long default/' + m);
    });
    check('thin-third 1,000-field figures: ' + m, function () {
      assertSummary(longThird.modes[m], THIRD_1000[m], 'long third/' + m);
    });
  });
  check('long-run tail means preserve the published-block distinction', function () {
    near(longDefault.modes.redirect.avgC50, 0.6397198482308873);
    near(longDefault.modes.consent.avgC50, 0.6211528837965831);
    near(longThird.modes.stop.avgC50, 0.39990245780438755);
    near(longThird.modes.redirect.avgC50, 0.40756162356128955);
    near(longThird.modes.consent.avgC50, 0.3992366256859821);
    assert.ok(longThird.modes.redirect.avgC50 > longThird.modes.stop.avgC50);
    near(longDefault.modes.consent.coordPaid, 46.60800000000003, 1e-9);
    near(longThird.modes.consent.coordPaid, 53.73199999999985, 1e-9);
    assert.strictEqual(longDefault.modes.consent.consentAccepted, 572);
    assert.strictEqual(longDefault.modes.consent.cargoToC, 572);
    near(longThird.modes.consent.costC, 7.912, 1e-9);
  });
  check('default stale replies split into grants and refusals', function () {
    assert.strictEqual(longDefault.modes.consent.staleReplies, 324);
    assert.strictEqual(longDefault.modes.consent.staleGrantedReplies, 297);
    assert.strictEqual(longDefault.modes.consent.staleRefusedReplies, 27);
    M.MODES.forEach(function (m) {
      const a = longDefault.modes[m];
      assert.strictEqual(a.staleReplies, a.staleGrantedReplies + a.staleRefusedReplies, m);
    });
  });
}

// 14. Fresh-seed robustness. This runs the long suite as well.
if (ROBUST) {
  const results = ROBUST_BLOCKS.map(function (expected) {
    return { expected: expected, actual: pairBlock(expected.start, 1000, M.PRESETS.third) };
  });
  results.forEach(function (row) {
    const expected = row.expected, actual = row.actual;
    check('thin-third robust block beginning at seed ' + expected.start, function () {
      near(actual.stopMean, expected.stopMean);
      near(actual.redirectMean, expected.redirectMean);
      near(actual.difference, expected.difference);
      near(actual.se, expected.se);
      assert.strictEqual(actual.drainedStop, expected.drainedStop);
      assert.strictEqual(actual.drainedRedirect, expected.drainedRedirect);
      assert.strictEqual(actual.nearStop, expected.nearStop);
      assert.strictEqual(actual.nearRedirect, expected.nearRedirect);
      assert.strictEqual(actual.higher, expected.higher);
      assert.strictEqual(actual.lower, expected.lower);
      assert.strictEqual(actual.equal, expected.equal);
    });
  });
  check('eight blocks keep the worse tail but change the mean sign', function () {
    assert.strictEqual(results.filter(function (row) {
      return row.actual.difference > 0;
    }).length, 1);
    results.forEach(function (row) {
      assert.ok(row.actual.drainedRedirect > row.actual.drainedStop);
      assert.ok(row.actual.nearRedirect > row.actual.nearStop);
    });
  });
  const tenThousand = pairBlock(41, 10000, M.PRESETS.third);
  check('thin-third 10,000-field mean and tail robustness', function () {
    near(tenThousand.stopMean, 0.39990245780436096);
    near(tenThousand.redirectMean, 0.3945284207483377);
    near(tenThousand.difference, -0.005374037056046214);
    near(tenThousand.se, 0.0010276067149518687);
    assert.strictEqual(tenThousand.drainedStop, 80);
    assert.strictEqual(tenThousand.drainedRedirect, 1050);
    assert.strictEqual(tenThousand.nearStop, 3);
    assert.strictEqual(tenThousand.nearRedirect, 234);
    assert.strictEqual(tenThousand.higher, 2149);
    assert.strictEqual(tenThousand.lower, 3647);
    assert.strictEqual(tenThousand.equal, 4204);
  });
  const blocks24 = [];
  for (let i = 0; i < 41; i++) {
    blocks24.push(pairBlock(41 + i * 24, 24, M.PRESETS.third));
  }
  check('the 24-field sign is noise across 41 consecutive blocks', function () {
    near(blocks24[0].difference, -0.0217136308441897);
    near(blocks24[0].se, 0.017443651061635392);
    assert.strictEqual(blocks24.filter(function (b) {
      return b.difference < 0;
    }).length, 17);
  });
}

check('unknown mode throws', function () {
  assert.throws(function () { M.runWorld('unknown', M.DEFAULT_CONFIG); }, /Unknown mode/);
});

console.log('bench/address: ' + passed + ' checks passed' +
  (ROBUST ? ' (robust)' : (LONG ? ' (long)' : '')) + '.');
