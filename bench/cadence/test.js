'use strict';

const assert = require('assert');
const M = require('./model.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

// Count order: knocks, crossings, silent hits at B, answers, rooted gifts,
// paid absences, cadence backoffs, carried restraints, split, drained, both ready.
const COUNT_KEYS = [
  'reqsSent', 'reqsCrossed', 'reqsHitSilent', 'answersGiven', 'cargoRooted',
  'absencesPublished', 'cadenceBackoffs', 'cadenceCarries', 'split', 'drained', 'bothReady'
];
const DETAIL_KEYS = ['sumFinal50A', 'sumFinal50B', 'reqCostPaid', 'ansCostPaid', 'noticeCostPaid'];

const COUNTS_24 = {
  "crossing": {
    "fixed": [
      115,
      31,
      0,
      41,
      903,
      0,
      0,
      0,
      21,
      19,
      1
    ],
    "backoff": [
      13,
      9,
      0,
      3,
      812,
      0,
      100,
      292,
      22,
      16,
      2
    ],
    "absent": [
      115,
      31,
      0,
      41,
      903,
      61,
      0,
      0,
      21,
      19,
      1
    ],
    "declared": [
      13,
      9,
      0,
      3,
      812,
      91,
      100,
      292,
      22,
      16,
      2
    ]
  },
  "silent": {
    "fixed": [
      132,
      0,
      47,
      43,
      909,
      0,
      0,
      0,
      22,
      20,
      1
    ],
    "backoff": [
      42,
      0,
      37,
      3,
      809,
      0,
      37,
      277,
      20,
      17,
      4
    ],
    "absent": [
      115,
      31,
      0,
      41,
      903,
      61,
      0,
      0,
      21,
      19,
      1
    ],
    "declared": [
      13,
      9,
      0,
      3,
      812,
      91,
      100,
      292,
      22,
      16,
      2
    ]
  },
  "upkeep": {
    "fixed": [
      17,
      8,
      0,
      9,
      0,
      0,
      0,
      0,
      0,
      24,
      0
    ],
    "backoff": [
      9,
      2,
      0,
      7,
      0,
      0,
      19,
      0,
      0,
      24,
      0
    ],
    "absent": [
      17,
      8,
      0,
      9,
      0,
      15,
      0,
      0,
      0,
      24,
      0
    ],
    "declared": [
      9,
      2,
      0,
      7,
      0,
      17,
      19,
      0,
      0,
      24,
      0
    ]
  },
  "steadfast": {
    "fixed": [
      0,
      0,
      0,
      0,
      423,
      0,
      0,
      0,
      19,
      13,
      5
    ],
    "backoff": [
      0,
      0,
      0,
      0,
      423,
      0,
      361,
      359,
      19,
      13,
      5
    ],
    "absent": [
      0,
      0,
      0,
      0,
      423,
      0,
      0,
      0,
      19,
      13,
      5
    ],
    "declared": [
      0,
      0,
      0,
      0,
      423,
      0,
      361,
      359,
      19,
      13,
      5
    ]
  },
  "instant": {
    "fixed": [
      61,
      0,
      0,
      61,
      876,
      0,
      0,
      0,
      22,
      18,
      1
    ],
    "backoff": [
      18,
      0,
      0,
      18,
      800,
      0,
      84,
      263,
      21,
      16,
      3
    ],
    "absent": [
      61,
      0,
      0,
      61,
      876,
      53,
      0,
      0,
      22,
      18,
      1
    ],
    "declared": [
      18,
      0,
      0,
      18,
      800,
      84,
      84,
      263,
      21,
      16,
      3
    ]
  }
};
const COUNTS_1000 = {
  "crossing": {
    "fixed": [
      4761,
      1243,
      0,
      1794,
      35340,
      0,
      0,
      0,
      898,
      808,
      83
    ],
    "backoff": [
      733,
      248,
      0,
      398,
      33853,
      0,
      3479,
      10567,
      872,
      758,
      110
    ],
    "absent": [
      4761,
      1243,
      0,
      1794,
      35340,
      2335,
      0,
      0,
      898,
      808,
      83
    ],
    "declared": [
      733,
      248,
      0,
      398,
      33853,
      3236,
      3479,
      10567,
      872,
      758,
      110
    ]
  },
  "silent": {
    "fixed": [
      5249,
      0,
      1688,
      1775,
      35784,
      0,
      0,
      0,
      897,
      820,
      71
    ],
    "backoff": [
      2042,
      0,
      1356,
      481,
      33975,
      0,
      1354,
      9460,
      871,
      771,
      105
    ],
    "absent": [
      4761,
      1243,
      0,
      1794,
      35340,
      2335,
      0,
      0,
      898,
      808,
      83
    ],
    "declared": [
      733,
      248,
      0,
      398,
      33853,
      3236,
      3479,
      10567,
      872,
      758,
      110
    ]
  },
  "upkeep": {
    "fixed": [
      701,
      162,
      0,
      539,
      0,
      0,
      0,
      0,
      0,
      1000,
      0
    ],
    "backoff": [
      479,
      111,
      0,
      368,
      0,
      0,
      743,
      0,
      0,
      1000,
      0
    ],
    "absent": [
      701,
      162,
      0,
      539,
      0,
      461,
      0,
      0,
      0,
      1000,
      0
    ],
    "declared": [
      479,
      111,
      0,
      368,
      0,
      632,
      743,
      0,
      0,
      1000,
      0
    ]
  },
  "steadfast": {
    "fixed": [
      0,
      0,
      0,
      0,
      15958,
      0,
      0,
      0,
      713,
      544,
      303
    ],
    "backoff": [
      0,
      0,
      0,
      0,
      15958,
      0,
      15278,
      15222,
      713,
      544,
      303
    ],
    "absent": [
      0,
      0,
      0,
      0,
      15958,
      0,
      0,
      0,
      713,
      544,
      303
    ],
    "declared": [
      0,
      0,
      0,
      0,
      15958,
      0,
      15278,
      15222,
      713,
      544,
      303
    ]
  },
  "instant": {
    "fixed": [
      2731,
      0,
      0,
      2731,
      35312,
      0,
      0,
      0,
      901,
      813,
      85
    ],
    "backoff": [
      921,
      0,
      0,
      921,
      34230,
      0,
      2970,
      9428,
      871,
      766,
      105
    ],
    "absent": [
      2731,
      0,
      0,
      2731,
      35312,
      1980,
      0,
      0,
      901,
      813,
      85
    ],
    "declared": [
      921,
      0,
      0,
      921,
      34230,
      2970,
      2970,
      9428,
      871,
      766,
      105
    ]
  }
};
const DETAILS_24 = {
  "crossing": {
    "fixed": [
      8.259672529542785,
      20.820787415104004,
      0.6900000000000002,
      0.16400000000000003,
      0.6010000000000003
    ],
    "backoff": [
      8.460344010027287,
      21.655723645980245,
      0.078,
      0.012,
      0.8765000000000003
    ],
    "absent": [
      8.259672529542785,
      20.820787415104004,
      0.6900000000000002,
      0.16400000000000003,
      0.6010000000000003
    ],
    "declared": [
      8.460344010027287,
      21.655723645980245,
      0.078,
      0.012,
      0.8765000000000003
    ]
  },
  "silent": {
    "fixed": [
      8.057443832525117,
      21.512629858405568,
      0.7920000000000001,
      0.17200000000000007,
      0.4940000000000004
    ],
    "backoff": [
      8.426696839699613,
      21.272603846256047,
      0.2520000000000001,
      0.012,
      0.6640000000000004
    ],
    "absent": [
      8.259672529542785,
      20.820787415104004,
      0.6900000000000002,
      0.16400000000000003,
      0.6010000000000003
    ],
    "declared": [
      8.460344010027287,
      21.655723645980245,
      0.078,
      0.012,
      0.8765000000000003
    ]
  }
};
const DETAILS_1000 = {
  "crossing": {
    "fixed": [
      338.40546719714087,
      886.89351768351,
      28.56600000000021,
      7.175999999999901,
      25.124000000000002
    ],
    "backoff": [
      348.3582721938839,
      878.1046370641601,
      4.397999999999968,
      1.5920000000000012,
      35.40549999999999
    ],
    "absent": [
      338.40546719714087,
      886.89351768351,
      28.56600000000021,
      7.175999999999901,
      25.124000000000002
    ],
    "declared": [
      348.3582721938839,
      878.1046370641601,
      4.397999999999968,
      1.5920000000000012,
      35.40549999999999
    ]
  },
  "silent": {
    "fixed": [
      336.0202997630689,
      888.8388887314526,
      31.494000000000224,
      7.099999999999905,
      19.985500000000002
    ],
    "backoff": [
      347.23545024682056,
      876.6207215515931,
      12.252000000000056,
      1.9240000000000015,
      28.19950000000005
    ],
    "absent": [
      338.40546719714087,
      886.89351768351,
      28.56600000000021,
      7.175999999999901,
      25.124000000000002
    ],
    "declared": [
      348.3582721938839,
      878.1046370641601,
      4.397999999999968,
      1.5920000000000012,
      35.40549999999999
    ]
  }
};
const NO_DOUBLING_24 = {
  "backoff": [
    41,
    14,
    0,
    13,
    835,
    0,
    92,
    0,
    23,
    16,
    0
  ],
  "declared": [
    41,
    14,
    0,
    13,
    835,
    78,
    92,
    0,
    23,
    16,
    0
  ]
};

function expectCounts(actual, values, label) {
  COUNT_KEYS.forEach((key, i) => assert.strictEqual(actual[key], values[i], (label || '') + ' ' + key));
}

function expectDetails(actual, values, label) {
  DETAIL_KEYS.forEach((key, i) => near(actual[key], values[i], 1e-9, (label || '') + ' ' + key));
}

// Physical and request dynamics, excluding intentional notice labels, the reason
// string, and the decomposition of equal-fee notice costs.
function dynamics(w) {
  return {
    A: {
      finalStore: w.A.finalStore,
      final50: w.A.final50,
      cargoSown: w.A.cargoSown,
      cargoRooted: w.A.cargoRooted,
      cargoRotted: w.A.cargoRotted,
      cargoInFlight: w.A.cargoInFlight,
      reqsSent: w.A.reqsSent,
      reqsInFlight: w.A.reqsInFlight,
      reqsAnswered: w.A.reqsAnswered,
      reqsCrossed: w.A.reqsCrossed,
      reqsHitSilent: w.A.reqsHitSilent,
      reqsHitLapsed: w.A.reqsHitLapsed,
      reqsMissedExpired: w.A.reqsMissedExpired,
      reqsMissedClosed: w.A.reqsMissedClosed,
      reqCostPaid: w.A.reqCostPaid,
      cadenceEvery: w.A.cadenceEvery,
      cadenceBackoffs: w.A.cadenceBackoffs,
      cadenceResets: w.A.cadenceResets,
      cadenceCarries: w.A.cadenceCarries
    },
    B: {
      finalStore: w.B.finalStore,
      final50: w.B.final50,
      finalDoor: w.B.finalDoor,
      ticketsOpened: w.B.ticketsOpened,
      ticketsSpent: w.B.ticketsSpent,
      ticketsExpired: w.B.ticketsExpired,
      ticketsWithdrawn: w.B.ticketsWithdrawn,
      ticketsLapsed: w.B.ticketsLapsed,
      answersGiven: w.B.answersGiven,
      answersUnfunded: w.B.answersUnfunded,
      upkeepTicks: w.B.upkeepTicks,
      noticeCostPaid: w.B.noticeCostPaid
    }
  };
}

function physicalDynamics(w) {
  const d = dynamics(w);
  delete d.A.cadenceEvery;
  delete d.A.cadenceBackoffs;
  delete d.A.cadenceResets;
  delete d.A.cadenceCarries;
  return d;
}

function comparableRow(r) {
  return [
    r.storeA, r.storeB, r.doorB, r.cadenceEvery, r.nextPetitionTick,
    r.knockA, r.evtB, Boolean(r.evtA)
  ];
}

function knockTicks(w) {
  return w.series.filter((r) => r.knockA).map((r) => r.tick);
}

const TRACE = {
  seed: 27,
  ticks: 30,
  startA: 0.60,
  startB: 0.30,
  biasB: -0.20,
  fallowRate: 0,
  revisableB: 1,
  offerEveryA: 6,
  canPetitionA: true,
  petitionEvery: 11,
  maxCadence: 96,
  withdrawRate: 1,
  upkeepCost: 0.0005,
  withdrawCost: 0.002,
  absenceCost: 0.002,
  reqCost: 0.006,
  ansCost: 0.004,
  errBound: 0.05,
  carrierLag: 5
};

// 1. Receiver break-even, mass independence, and forecast analytics.
check('receiver floor is 11/26', () => near(M.FLOOR, 11 / 26, 1e-12));
[1, 3, 6, 14].forEach((mass) => {
  check('expected receiver delta has the right sign at mass ' + mass, () => {
    near(M.expectedReceiverDelta(M.FLOOR, mass), 0, 1e-12);
    assert.ok(M.expectedReceiverDelta(M.FLOOR - 0.01, mass) < 0);
    assert.ok(M.expectedReceiverDelta(M.FLOOR + 0.01, mass) > 0);
  });
});
check('ticksToFloor handles floor, unreachable targets, and exact rates', () => {
  assert.strictEqual(M.ticksToFloor(M.FLOOR, 0.62, 0.012), 0);
  assert.strictEqual(M.ticksToFloor(0.75, 0.62, 0.012), 0);
  assert.strictEqual(M.ticksToFloor(0.30, 0.42, 0.012), Infinity);
  assert.strictEqual(M.ticksToFloor(0.30, M.FLOOR, 0.012), Infinity);
  assert.strictEqual(M.ticksToFloor(0.30, 0.62, 0), Infinity);
  assert.strictEqual(M.ticksToFloor(0.20, 0.60, 0.5), 2);
});
check('ticksToFloor satisfies the exact bracket property', () => {
  [0.10, 0.25, 0.35, 0.42].forEach((est) => {
    const k = M.ticksToFloor(est, 0.62, 0.012);
    const atK = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k);
    const atKm1 = 0.62 - (0.62 - est) * Math.pow(1 - 0.012, k - 1);
    assert.ok(atK >= M.FLOOR - 1e-12);
    assert.ok(atKm1 < M.FLOOR + 1e-12);
  });
});

// 2. Configuration and the two-by-two policy factorial.
check('normalizeConfig preserves explicit zeros and false booleans', () => {
  const c = M.normalizeConfig({
    seed: 0, startA: 0, startB: 0, fallowRate: 0, biasA: 0, biasB: 0,
    offerEveryA: 0, canPetitionA: false, petitionEvery: 0, maxCadence: 0,
    revisableB: 0, withdrawRate: 0, announceWithdraw: false, reqCost: 0,
    ansCost: 0, withdrawCost: 0, absenceCost: 0, upkeepCost: 0,
    errBound: 0, carrierLag: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.startA, 0);
  assert.strictEqual(c.fallowRate, 0);
  assert.strictEqual(c.offerEveryA, 0);
  assert.strictEqual(c.canPetitionA, false);
  assert.strictEqual(c.petitionEvery, 0);
  assert.strictEqual(c.maxCadence, 1);
  assert.strictEqual(c.announceWithdraw, false);
  assert.strictEqual(c.absenceCost, 0);
  assert.strictEqual(c.carrierLag, 0);
});
check('policy flags form the intended two-by-two factorial', () => {
  const cfg = M.normalizeConfig({});
  assert.deepStrictEqual(M.policyFlags('fixed', cfg), { lag: 5, adaptive: false, publishAbsence: false });
  assert.deepStrictEqual(M.policyFlags('backoff', cfg), { lag: 5, adaptive: true, publishAbsence: false });
  assert.deepStrictEqual(M.policyFlags('absent', cfg), { lag: 5, adaptive: false, publishAbsence: true });
  assert.deepStrictEqual(M.policyFlags('declared', cfg), { lag: 5, adaptive: true, publishAbsence: true });
  assert.throws(() => M.policyFlags('unknown', cfg), /Unknown mode/);
});

// 3. Analytical fallow and the steadfast-absence control.
check('zero-offer ground follows exact fallow relaxation', () => {
  const ticks = 100;
  const res = M.runWorld('fixed', {
    ticks: ticks, startA: 0.20, startB: 0.80, fallowA: 0.62, fallowB: 0.30,
    fallowRate: 0.012, offerEveryA: 0, canPetitionA: false
  });
  near(res.A.finalStore, 0.62 - 0.42 * Math.pow(1 - 0.012, ticks), 1e-12);
  near(res.B.finalStore, 0.30 + 0.50 * Math.pow(1 - 0.012, ticks), 1e-12);
  assert.strictEqual(res.A.reqsSent, 0);
  assert.strictEqual(res.B.ticketsOpened, 0);
});
check('steadfast absence has identical physical dynamics in all four worlds', () => {
  const res = M.runAll({
    seed: 27, ticks: 30, startA: 0.60, startB: 0.30, biasB: 0,
    fallowRate: 0, revisableB: 0, withdrawRate: 0, offerEveryA: 6, carrierLag: 5
  });
  const base = physicalDynamics(res.fixed);
  M.MODES.forEach((mode) => {
    assert.deepStrictEqual(physicalDynamics(res[mode]), base);
    assert.strictEqual(res[mode].B.nosSteadfast, 1);
    assert.strictEqual(res[mode].B.ticketsOpened, 0);
    assert.strictEqual(res[mode].B.absencesPublished, 0);
    assert.strictEqual(res[mode].A.reqsSent, 0);
    assert.strictEqual(res[mode].A.finalView, 'absent');
    assert.strictEqual(res[mode].B.finalDoor, 'absent');
  });
});

// 4. Receipt-time scheduling and the long-lag regression.
check('adaptive wait starts when the invitation arrives', () => {
  const w = M.runWorld('backoff', Object.assign({}, M.PRESETS.crossing, {
    seed: 27, ticks: 100, carrierLag: 5, petitionEvery: 12
  }), true);
  const open = w.series.find((r) => r.evtA === 'notice-open');
  assert.strictEqual(open.tick, 11);
  assert.strictEqual(open.nextPetitionTick, 23);
  assert.strictEqual(knockTicks(w)[0], 23);
});
check('carrier lag greater than the petition interval cannot strand the learner', () => {
  const b = M.runBatch(Object.assign({}, M.PRESETS.crossing, {
    carrierLag: 20, petitionEvery: 12
  }), 24);
  assert.strictEqual(b.modes.fixed.reqsSent, 73);
  assert.strictEqual(b.modes.absent.reqsSent, 73);
  assert.strictEqual(b.modes.backoff.reqsSent, 12);
  assert.strictEqual(b.modes.declared.reqsSent, 12);
  assert.ok(b.modes.backoff.reqsSent > 0);
  assert.ok(b.modes.declared.reqsSent > 0);

  const w = M.runWorld('backoff', Object.assign({}, M.PRESETS.crossing, {
    seed: 27, ticks: 100, carrierLag: 20, petitionEvery: 12
  }), true);
  const open = w.series.find((r) => r.evtA === 'notice-open');
  assert.strictEqual(open.tick, 26);
  assert.strictEqual(open.nextPetitionTick, 38);
  assert.strictEqual(knockTicks(w)[0], 38);
});

// 5. Carried doubling changes actual petition opportunities, not just a counter.
check('disabling doubling changes realized knock ticks in both adaptive worlds', () => {
  ['backoff', 'declared'].forEach((mode) => {
    const cfg = Object.assign({}, M.PRESETS.crossing, { seed: 34 });
    const learned = M.runWorld(mode, cfg, true);
    const control = M.runWorld(mode, Object.assign({}, cfg, {
      maxCadence: cfg.petitionEvery
    }), true);
    assert.deepStrictEqual(knockTicks(learned), [23]);
    assert.deepStrictEqual(knockTicks(control), [23, 71, 113, 167, 323]);
    assert.strictEqual(learned.A.cadenceCarries, 23);
    assert.strictEqual(learned.A.cadenceBackoffs, 5);
    assert.strictEqual(control.A.cadenceEvery, cfg.petitionEvery);
  });
});
check('24-field no-doubling control reproduces the receipt-clock-only figures', () => {
  const cfg = Object.assign({}, M.PRESETS.crossing, {
    maxCadence: M.PRESETS.crossing.petitionEvery
  });
  const b = M.runBatch(cfg, 24);
  expectCounts(b.modes.backoff, NO_DOUBLING_24.backoff, 'backoff control');
  expectCounts(b.modes.declared, NO_DOUBLING_24.declared, 'declared control');
  const learned = M.runBatch(M.PRESETS.crossing, 24);
  assert.notStrictEqual(learned.modes.backoff.reqsSent, b.modes.backoff.reqsSent);
  assert.notStrictEqual(learned.modes.declared.reqsSent, b.modes.declared.reqsSent);
});

// 6. Hand traces: suppression, prior invitation, temporary absence, and event timing.
check('announced withdrawn and absent both suppress new petitions', () => {
  const res = M.runAll(Object.assign({}, TRACE, { announceWithdraw: true }));
  assert.strictEqual(res.fixed.A.reqsSent, 1);
  assert.strictEqual(res.fixed.A.reqsCrossed, 1);
  assert.strictEqual(res.fixed.A.reqsHitSilent, 0);
  assert.strictEqual(res.fixed.A.finalView, 'closed');
  assert.strictEqual(res.absent.A.reqsSent, 1);
  assert.strictEqual(res.absent.A.reqsCrossed, 1);
  assert.strictEqual(res.absent.A.finalView, 'absent');
  assert.strictEqual(res.absent.B.absencesPublished, 1);
  assert.deepStrictEqual(dynamics(res.absent), dynamics(res.fixed));
  ['backoff', 'declared'].forEach((mode) => {
    assert.strictEqual(res[mode].A.reqsSent, 0);
    assert.strictEqual(res[mode].A.cadenceEvery, 22);
    assert.strictEqual(res[mode].A.cadenceBackoffs, 1);
    const open = res[mode].series.find((r) => r.evtA === 'notice-open');
    assert.strictEqual(open.tick, 11);
    assert.strictEqual(open.nextPetitionTick, 22);
  });
  assert.strictEqual(res.backoff.A.lastCadenceReason, 'withdrawn');
  assert.strictEqual(res.declared.A.lastCadenceReason, 'absent');
  assert.deepStrictEqual(dynamics(res.declared), dynamics(res.backoff));
});
check('silent-hit outcome is marked at B before A receives the closed response', () => {
  const w = M.runWorld('fixed', Object.assign({}, TRACE, { announceWithdraw: false }), true);
  const knock = w.series.find((r) => r.knockA);
  const silent = w.series.find((r) => r.evtB === 'silent');
  const closed = w.series.find((r) => r.evtA === 'notice-closed');
  assert.strictEqual(knock.tick, 11);
  assert.strictEqual(silent.tick, 16);
  assert.strictEqual(silent.viewAofB, 'live');
  assert.strictEqual(silent.evtA, null);
  assert.strictEqual(closed.tick, 21);
  assert.strictEqual(closed.viewAofB, 'closed');
  assert.strictEqual(w.A.reqsHitSilent, 1);
  assert.strictEqual(w.A.reqsCrossed, 0);
});
check('silent adaptive closure still receives a reliable closed response', () => {
  const w = M.runWorld('backoff', Object.assign({}, TRACE, {
    announceWithdraw: false, ticks: 40
  }), true);
  const silent = w.series.find((r) => r.evtB === 'silent');
  const closed = w.series.find((r) => r.evtA === 'notice-closed');
  assert.strictEqual(silent.tick, 27);
  assert.strictEqual(silent.viewAofB, 'live');
  assert.strictEqual(closed.tick, 32);
  assert.strictEqual(closed.viewAofB, 'closed');
  assert.strictEqual(closed.cadenceEvery, 22);
});
check('paid absent follows a live invitation and remains temporary', () => {
  const trace = M.runWorld('absent', Object.assign({}, TRACE, { announceWithdraw: true }), true);
  const open = trace.series.find((r) => r.evtA === 'notice-open');
  const absent = trace.series.find((r) => r.evtA === 'notice-absent');
  assert.strictEqual(open.tick, 11);
  assert.strictEqual(open.viewAofB, 'live');
  assert.strictEqual(absent.tick, 12);
  assert.strictEqual(absent.viewAofB, 'absent');
  assert.strictEqual(trace.B.finalDoor, 'withdrawn');

  const w = M.runWorld('declared', M.PRESETS.crossing, true);
  const index = w.series.findIndex((r) => r.evtA === 'notice-absent');
  assert.ok(index > 0);
  assert.ok(w.series.slice(0, index).some((r) => r.evtA === 'notice-open'));
  const end = w.series.slice(index + 1).find((r) => r.evtA === 'notice-lease_end');
  assert.ok(end);
  assert.strictEqual(end.viewAofB, 'open');
});
check('a crossed absent response still doubles the learned wait', () => {
  const w = M.runWorld('declared', Object.assign({}, M.PRESETS.crossing, {
    seed: 27, ticks: 100
  }), true);
  const index = w.series.findIndex((r) => r.evtA === 'notice-absent_crossed');
  assert.ok(index > 0);
  const row = w.series[index];
  const prior = w.series[index - 1].cadenceEvery;
  assert.strictEqual(row.viewAofB, 'absent');
  assert.strictEqual(row.cadenceEvery, Math.min(w.config.maxCadence, prior * 2));
  assert.strictEqual(row.evtB, null);
});

// 7. Absence must be truthful and funded, including the intermediate fallback.
check('unfunded absence and unfunded ordinary withdrawal publish no false absence', () => {
  const res = M.runAll({
    seed: 27, ticks: 20, startA: 0.60, startB: 0.001, biasB: 0,
    fallowRate: 0, revisableB: 1, offerEveryA: 6, petitionEvery: 11,
    withdrawRate: 1, upkeepCost: 0, absenceCost: 0.005, withdrawCost: 0.005,
    announceWithdraw: true, carrierLag: 0
  });
  M.MODES.forEach((mode) => {
    assert.strictEqual(res[mode].B.absencesPublished, 0);
    assert.notStrictEqual(res[mode].A.finalView, 'absent');
    assert.strictEqual(res[mode].A.reqsHitSilent, 1);
  });
  assert.strictEqual(res.absent.B.absencesUnfunded, 1);
  assert.strictEqual(res.declared.B.absencesUnfunded, 1);
  assert.strictEqual(res.absent.B.withdrawalsUnfunded, 1);
});
check('unfunded absence falls back to a funded ordinary withdrawal', () => {
  const res = M.runAll({
    seed: 27, ticks: 20, startA: 0.60, startB: 0.003, biasB: 0,
    fallowRate: 0, revisableB: 1, offerEveryA: 6, petitionEvery: 11,
    withdrawRate: 1, upkeepCost: 0, absenceCost: 0.005, withdrawCost: 0.002,
    announceWithdraw: true, carrierLag: 0
  });
  ['absent', 'declared'].forEach((mode) => {
    assert.strictEqual(res[mode].B.absencesPublished, 0);
    assert.strictEqual(res[mode].B.absencesUnfunded, 1);
    assert.strictEqual(res[mode].B.withdrawalsAnnounced, 1);
    assert.strictEqual(res[mode].B.withdrawalsUnfunded, 0);
    assert.strictEqual(res[mode].B.absenceCostPaid, 0);
    near(res[mode].B.withdrawCostPaid, 0.002, 1e-12);
    assert.strictEqual(res[mode].A.finalView, 'withdrawn');
  });
});
check('zero-cost absence is allowed and preserves the true withdrawn door', () => {
  const res = M.runAll({
    seed: 27, ticks: 7, startA: 0.60, startB: 0.30, biasB: 0,
    fallowRate: 0, revisableB: 1, offerEveryA: 6, petitionEvery: 11,
    withdrawRate: 1, upkeepCost: 0, absenceCost: 0, withdrawCost: 0.002,
    announceWithdraw: false, carrierLag: 0
  });
  ['absent', 'declared'].forEach((mode) => {
    assert.strictEqual(res[mode].B.absencesPublished, 1);
    assert.strictEqual(res[mode].B.absenceCostPaid, 0);
    assert.strictEqual(res[mode].A.finalView, 'absent');
    assert.strictEqual(res[mode].B.finalDoor, 'withdrawn');
  });
  ['fixed', 'backoff'].forEach((mode) => {
    assert.strictEqual(res[mode].B.absencesPublished, 0);
    assert.strictEqual(res[mode].A.finalView, 'live');
    assert.strictEqual(res[mode].B.finalDoor, 'withdrawn');
  });
});

// 8. Determinism.
check('runAll is strictly deterministic', () => {
  assert.deepStrictEqual(M.runAll(M.DEFAULT_CONFIG), M.runAll(M.DEFAULT_CONFIG));
});

// 9. Bounds, event timing, and conservation for every preset and mode.
Object.keys(M.PRESETS).forEach((presetKey) => {
  const res = M.runAll(M.PRESETS[presetKey]);
  M.MODES.forEach((mode) => {
    const w = res[mode];
    const cfg = w.config;
    check(presetKey + '/' + mode + ': bounds, state, delta, rate, and knock identity', () => {
      assert.strictEqual(w.series.length, cfg.ticks);
      const views = ['open', 'live', 'absent', 'withdrawn', 'closed', 'spent', 'unfunded'];
      const doors = ['open', 'absent', 'live', 'withdrawn', 'lapsed', 'spent', 'expired', 'unfunded'];
      let knocks = 0;
      for (let i = 0; i < w.series.length; i++) {
        const row = w.series[i];
        const prevA = i === 0 ? cfg.startA : w.series[i - 1].storeA;
        const prevB = i === 0 ? cfg.startB : w.series[i - 1].storeB;
        assert.ok(row.storeA >= 0 && row.storeA <= M.MAX_STORE);
        assert.ok(row.storeB >= 0 && row.storeB <= M.MAX_STORE);
        assert.ok(views.indexOf(row.viewAofB) !== -1);
        assert.ok(doors.indexOf(row.doorB) !== -1);
        near(row.deltaA, row.storeA - M.FLOOR, 1e-12);
        near(row.deltaB, row.storeB - M.FLOOR, 1e-12);
        near(row.rateA, row.storeA - prevA, 1e-12);
        near(row.rateB, row.storeB - prevB, 1e-12);
        assert.ok(row.cadenceEvery >= cfg.petitionEvery || cfg.petitionEvery === 0);
        assert.ok(row.cadenceEvery <= cfg.maxCadence);
        assert.ok(Number.isFinite(row.nextPetitionTick));
        assert.strictEqual(typeof row.knockA, 'boolean');
        if (row.knockA) knocks++;
        if (row.evtA) assert.ok(row.evtA.startsWith('notice-'));
      }
      assert.strictEqual(knocks, w.A.reqsSent);
    });
    check(presetKey + '/' + mode + ': cargo, ticket, request, answer, and cost conservation', () => {
      const a = w.A;
      const b = w.B;
      assert.strictEqual(a.cargoSown, a.cargoRooted + a.cargoRotted + a.cargoInFlight);
      assert.strictEqual(
        b.ticketsOpened,
        b.liveNow + b.ticketsExpired + b.answersUnfunded + b.ticketsSpent + b.ticketsLapsed + b.ticketsWithdrawn
      );
      assert.strictEqual(b.ticketsWithdrawn, b.withdrawalsAnnounced + b.withdrawalsSilent + b.withdrawalsUnfunded);
      assert.ok(b.absencesPublished <= b.withdrawalsAnnounced);
      assert.ok(b.absencesUnfunded <= b.ticketsWithdrawn);
      assert.strictEqual(
        a.reqsSent,
        a.reqsInFlight + a.reqsAnswered + b.answersUnfunded + a.reqsCrossed +
          a.reqsHitSilent + a.reqsHitLapsed + a.reqsMissedExpired + a.reqsMissedClosed
      );
      assert.strictEqual(a.reqsAnswered, b.answersGiven);
      assert.strictEqual(b.answersGiven, b.appealsOpened + b.appealsAmended);
      near(a.cargoDrawPaid, a.cargoSown * M.CARGO_DRAW, 1e-9);
      near(a.reqCostPaid, a.reqsSent * cfg.reqCost, 1e-9);
      near(b.ansCostPaid, b.answersGiven * cfg.ansCost, 1e-9);
      near(b.upkeepPaid, b.upkeepTicks * cfg.upkeepCost, 1e-9);
      near(b.withdrawCostPaid, (b.withdrawalsAnnounced - b.absencesPublished) * cfg.withdrawCost, 1e-9);
      near(b.absenceCostPaid, b.absencesPublished * cfg.absenceCost, 1e-9);
      near(b.noticeCostPaid, b.upkeepPaid + b.withdrawCostPaid + b.absenceCostPaid, 1e-9);
      if (!w.flags.publishAbsence) {
        assert.strictEqual(b.absencesPublished, 0);
        assert.strictEqual(b.absenceCostPaid, 0);
      }
      if (w.flags.lag === 0) assert.strictEqual(a.reqsCrossed, 0);
      if (!w.flags.adaptive) {
        assert.strictEqual(a.cadenceBackoffs, 0);
        assert.strictEqual(a.cadenceCarries, 0);
        assert.strictEqual(a.cadenceEvery, cfg.petitionEvery);
      }
    });
  });
});

// 10. Announced closure plus equal fees makes the two labels dynamically
// redundant. Compare complete store, clock, knock, B-event, and A-notice timing
// trajectories; only A's labels and the cost decomposition may differ.
['crossing', 'instant'].forEach((presetKey) => {
  check(presetKey + ': announced-closure equivalence over 24 full trajectories', () => {
    for (let i = 0; i < 24; i++) {
      const cfg = Object.assign({}, M.PRESETS[presetKey], { seed: 27 + i * 7 });
      const fixed = M.runWorld('fixed', cfg, true);
      const absent = M.runWorld('absent', cfg, true);
      const backoff = M.runWorld('backoff', cfg, true);
      const declared = M.runWorld('declared', cfg, true);
      assert.deepStrictEqual(dynamics(absent), dynamics(fixed));
      assert.deepStrictEqual(dynamics(declared), dynamics(backoff));
      for (let t = 0; t < fixed.series.length; t++) {
        assert.deepStrictEqual(comparableRow(absent.series[t]), comparableRow(fixed.series[t]));
        assert.deepStrictEqual(comparableRow(declared.series[t]), comparableRow(backoff.series[t]));
      }
    }
  });
});

// 11. Exact aggregate figures and full request/cargo accounting at 24 fields.
Object.keys(COUNTS_24).forEach((presetKey) => {
  check('24-field ' + presetKey + ' figures and aggregate conservation', () => {
    const b = M.runBatch(M.PRESETS[presetKey], 24);
    assert.strictEqual(b.count, 24);
    assert.strictEqual(b.seedStep, 7);
    M.MODES.forEach((mode) => {
      const a = b.modes[mode];
      expectCounts(a, COUNTS_24[presetKey][mode], presetKey + '/' + mode);
      assert.strictEqual(a.cargoSown, a.cargoRooted + a.cargoRotted + a.cargoInFlight);
      assert.strictEqual(
        a.reqsSent,
        a.reqsInFlight + a.answersGiven + a.answersUnfunded + a.reqsCrossed +
          a.reqsHitSilent + a.reqsHitLapsed + a.reqsMissedExpired + a.reqsMissedClosed
      );
      if (DETAILS_24[presetKey] && DETAILS_24[presetKey][mode]) {
        expectDetails(a, DETAILS_24[presetKey][mode], presetKey + '/' + mode);
      }
    });
  });
});

// 12. Optional long runs. Default CI stays fast; maintainers can reproduce every
// 1,000-field figure with CADENCE_LONG=1 node test.js.
if (process.env.CADENCE_LONG === '1') {
  Object.keys(COUNTS_1000).forEach((presetKey) => {
    check('1,000-field ' + presetKey + ' figures and aggregate conservation', () => {
      const b = M.runBatch(M.PRESETS[presetKey], 1000);
      M.MODES.forEach((mode) => {
        const a = b.modes[mode];
        expectCounts(a, COUNTS_1000[presetKey][mode], presetKey + '/' + mode);
        assert.strictEqual(a.cargoSown, a.cargoRooted + a.cargoRotted + a.cargoInFlight);
        assert.strictEqual(
          a.reqsSent,
          a.reqsInFlight + a.answersGiven + a.answersUnfunded + a.reqsCrossed +
            a.reqsHitSilent + a.reqsHitLapsed + a.reqsMissedExpired + a.reqsMissedClosed
        );
        if (DETAILS_1000[presetKey] && DETAILS_1000[presetKey][mode]) {
          expectDetails(a, DETAILS_1000[presetKey][mode], presetKey + '/' + mode);
        }
      });
    });
  });

  check('1,000-field lag-13 regression restores adaptive knocking', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.crossing, {
      carrierLag: 13, petitionEvery: 12
    }), 1000);
    assert.strictEqual(b.modes.fixed.reqsSent, 3009);
    assert.strictEqual(b.modes.absent.reqsSent, 3009);
    assert.strictEqual(b.modes.backoff.reqsSent, 609);
    assert.strictEqual(b.modes.declared.reqsSent, 609);
    assert.strictEqual(b.modes.backoff.answersGiven, 127);
    assert.strictEqual(b.modes.backoff.cargoRooted, 33893);
  });
}

console.log('bench/cadence: ' + passed + ' checks passed' +
  (process.env.CADENCE_LONG === '1' ? ' (including 1,000-field runs).' : '.'));
