'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const W = require('./model.js');
const Cover = require('../cover/model.js');
const Relief = require('../relief/model.js');

const ROBUST = process.env.WARNING_ROBUST === '1';
let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}
const fmt = (n) => Number(n).toLocaleString('en-US');

const MAIN_FIELDS = ['unfed', 'waitingUnfed', 'otherUnfed', 'visits', 'reported',
  'earlyVisits', 'handbackServed', 'failedVisits', 'pressedVisits', 'unserved',
  'reserveFed', 'reserveSent'];
const DIAG_FIELDS = ['earlyReportedVisits', 'earlyIdleVisits', 'earlySilentNeedVisits',
  'idleVisits', 'silentNeedVisits', 'presentedNeed', 'regularBread',
  'reserveUnneeded', 'reserveDenied', 'reserveLeft'];
const EXPECT = {
  kept: {
    main: [10156, 567, 9589, 5205, 2511, 0, 0, 0, 0, 231, 0, 0],
    diag: [0, 0, 0, 2366, 328, 11849, 11849, 0, 0, 3000]
  },
  drop: {
    main: [13422, 4177, 9245, 3727, 1825, 0, 0, 212, 0, 1709, 0, 0],
    diag: [0, 0, 0, 1664, 238, 8583, 8583, 0, 0, 3000]
  },
  due_cover: {
    main: [11670, 2255, 9415, 4543, 2216, 0, 819, 212, 0, 893, 0, 0],
    diag: [0, 0, 0, 2040, 287, 10335, 10335, 0, 0, 3000]
  },
  early_cover: {
    main: [11623, 2155, 9468, 5132, 2202, 1015, 1407, 212, 0, 857, 0, 0],
    diag: [184, 801, 30, 2627, 303, 10382, 10382, 0, 0, 3000]
  },
  early_bread: {
    main: [10768, 1300, 9468, 5132, 2202, 1015, 1407, 212, 0, 857, 855, 1396],
    diag: [184, 801, 30, 2627, 303, 10382, 10382, 541, 872, 1604]
  },
  press: {
    main: [10864, 1294, 9570, 5460, 2353, 1017, 1365, 212, 369, 530, 0, 0],
    diag: [185, 802, 30, 2778, 329, 11141, 11141, 0, 0, 3000]
  }
};
const COMMON = {
  potential: 22005, withdrawals: 3518, cannotCount: 1748,
  leadWeeks: 7267, noticeLagWeeks: 3518, earlyNotices: 2047,
  lateNotices: 600, censoredLeads: 709, noticesBeyondHorizon: 0,
  availableSlots: 117254
};
const FRESH = [
  { start: 1, due: 11670, early: 11623, delta: 47, visits: 5132, earlyVisits: 1015, reported: 184, idle: 801, silent: 30 },
  { start: 5001, due: 11683, early: 11705, delta: -22, visits: 5136, earlyVisits: 1052, reported: 175, idle: 837, silent: 40 },
  { start: 9001, due: 11549, early: 11455, delta: 94, visits: 5077, earlyVisits: 1038, reported: 197, idle: 796, silent: 45 },
  { start: 13001, due: 11719, early: 11708, delta: 11, visits: 5159, earlyVisits: 1044, reported: 170, idle: 829, silent: 45 },
  { start: 20001, due: 11883, early: 11887, delta: -4, visits: 5073, earlyVisits: 1008, reported: 195, idle: 780, silent: 33 },
  { start: 50001, due: 12031, early: 11982, delta: 49, visits: 5112, earlyVisits: 1094, reported: 194, idle: 857, silent: 43 }
];
const PAIRED = [
  { start: 1, vb: 156, vw: 59, vs: 785, hb: 188, hw: 62, hs: 11750, gained: 399, lost: 352 },
  { start: 5001, vb: 151, vw: 65, vs: 784, hb: 176, hw: 69, hs: 11755, gained: 396, lost: 418 }
];

let defaultCache;
function defaultBatch() {
  if (!defaultCache) defaultCache = W.runBatch({}, 1000, 1);
  return defaultCache;
}

function assertConservation(r, mode) {
  assert.equal(r.unfed, r.waitingUnfed + r.otherUnfed, mode + ': unfed split');
  assert.equal(r.visits, r.preferredVisits + r.alternateVisits + r.pressedVisits, mode + ': visit split');
  assert.equal(r.visits, r.reported + r.idleVisits + r.silentNeedVisits, mode + ': disclosure split');
  assert.equal(r.earlyVisits, r.earlyReportedVisits + r.earlyIdleVisits + r.earlySilentNeedVisits, mode + ': early split');
  assert.equal(r.plannedVisits, r.visits + r.failedVisits, mode + ': planned split');
  assert.equal(r.presentedNeed, r.regularBread, mode + ': presented and regular');
  assert.equal(r.regularBread + r.reserveFed + r.unfed, r.potential, mode + ': bread partition');
  assert.equal(r.reserveSent + r.reserveLeft, r.reserveStart, mode + ': reserve stock');
  assert.equal(r.reserveSent, r.reserveFed + r.reserveUnneeded, mode + ': reserve use');
  assert.equal(r.ungrantedVisits, 0, mode + ': no ungranted substitution');
  assert.equal(r.displaced, 0, mode + ': no Pass 1 displacement');
  assert.ok(r.earlyVisits <= r.handbackServed, mode + ': early visits are handbacks');
  assert.ok(r.reserveLeft >= 0, mode + ': nonnegative stock');
  if (mode !== 'early_bread') {
    assert.equal(r.reserveSent, 0, mode + ': no reserve sent');
    assert.equal(r.reserveDenied, 0, mode + ': no reserve denied');
  }
  if (mode !== 'press') assert.equal(r.pressedVisits, 0, mode + ': no pressing');
  if (mode === 'kept') {
    assert.equal(r.failedVisits, 0, 'kept: no failed withdrawal');
    assert.equal(r.handbackServed, 0, 'kept: no handback');
    assert.equal(r.earlyVisits, 0, 'kept: no early cover');
  }
}

function assertSameVisits(a, b) {
  ['visits', 'preferredVisits', 'alternateVisits', 'pressedVisits', 'handbackServed',
    'unserved', 'visitWait', 'earlyVisits', 'earlyWeeks', 'plannedVisits', 'failedVisits',
    'reported', 'idleVisits', 'silentNeedVisits', 'earlyReportedVisits',
    'earlyIdleVisits', 'earlySilentNeedVisits', 'regularBread', 'presentedNeed'
  ].forEach((f) => assert.equal(a[f], b[f], f));
}

check('normalize preserves zeros, defaults blanks, and bounds timing', () => {
  const p = W.normalize({ seed: 0, slots: 0, preferredA: '', alternate: '', withdraw: 0, cannot: 0, reserve: 0, lead: 0, lag: 0 });
  assert.equal(p.seed, 0);
  assert.equal(p.slots, 0);
  assert.equal(p.preferredA, Cover.DEFAULTS.preferredA);
  assert.equal(p.alternate, Cover.DEFAULTS.alternate);
  assert.equal(p.withdraw, 0);
  assert.equal(p.cannot, 0);
  assert.equal(p.reserve, 0);
  assert.equal(p.lead, 0);
  assert.equal(p.lag, 0);
  const blank = W.normalize({ lead: '', lag: '' });
  assert.equal(blank.lead, -1);
  assert.equal(blank.lag, 1);
  assert.equal(W.normalize({ lead: 99, lag: 99 }).lead, 5);
  assert.equal(W.normalize({ lead: 99, lag: 99 }).lag, 3);
  assert.equal(W.normalize({ lead: -99, lag: -1 }).lead, -1);
  assert.equal(W.normalize({ lead: -99, lag: -1 }).lag, 0);
});

check('village generation preserves Cover and adds independent censored timing', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const c = Cover.buildVillage({ seed });
    const w = W.buildVillage({ seed });
    assert.deepEqual(w.capacity, c.capacity);
    for (let i = 0; i < w.houses.length; i++) {
      const h = w.houses[i];
      const base = c.houses[i];
      ['due', 'until', 'from', 'kind', 'opens', 'preferred', 'alternate', 'portion', 'tie', 'withdraws', 'cannot']
        .forEach((f) => assert.equal(h[f], base[f], seed + ':' + i + ':' + f));
      assert.ok(h.warningLead >= 0 && h.warningLead <= 5);
      assert.equal(h.known, Math.max(0, h.due - h.warningLead));
      assert.equal(h.arrival, h.known + W.DEFAULTS.lag);
      assert.equal(h.censoredLead, h.due - h.warningLead < 0);
    }
    const fixed = W.buildVillage({ seed, lead: 3, lag: 2 });
    fixed.houses.forEach((h) => {
      assert.equal(h.known, Math.max(0, h.due - 3));
      assert.equal(h.arrival, h.known + 2);
    });
  }
});

check('zero lead and zero lag match Cover over 200 villages', () => {
  const map = { kept: 'kept', drop: 'drop', due_cover: 'first_priority', early_cover: 'first_priority', early_bread: 'cover_bread', press: 'press' };
  let comparisons = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const q = { seed, lead: 0, lag: 0 };
    const wv = W.buildVillage(q);
    const cv = Cover.buildVillage(q);
    for (const mode of W.MODES) {
      const a = W.runVillage(mode, q, wv, false);
      const b = Cover.runVillage(map[mode], q, cv, false);
      assertConservation(a, mode);
      for (const f of Cover.FIELDS) {
        assert.equal(a[f], b[f], seed + ':' + mode + ':' + f);
        comparisons++;
      }
      assert.equal(a.failedVisits, 0);
      assert.equal(a.plannedVisits, a.visits);
      assert.equal(a.earlyVisits, 0);
    }
  }
  assert.equal(comparisons, 28800);
});

check('zero withdrawals match Relief alternate and bridge over 200 villages', () => {
  const fields = ['potential', 'unfed', 'unsaidUnfed', 'waitingUnfed', 'otherUnfed',
    'householdsUnfed', 'visits', 'preferredVisits', 'alternateVisits', 'visitWait',
    'reported', 'regularBread', 'reserveStart', 'reserveSent', 'reserveFed',
    'reserveUnneeded', 'reserveLeft', 'reserveDenied', 'availableSlots'];
  for (let seed = 1; seed <= 200; seed++) {
    const q = { seed, withdraw: 0, preferredA: 0.85, alternate: 0.50 };
    const wv = W.buildVillage(q);
    const rv = Relief.buildVillage(q);
    for (const mode of W.MODES) {
      const a = W.runVillage(mode, q, wv, false);
      const b = Relief.runVillage(mode === 'early_bread' ? 'bridge' : 'alternate', q, rv, false);
      for (const f of fields) assert.equal(a[f], b[f], seed + ':' + mode + ':' + f);
      assert.equal(a.unserved, b.unservedAppointments);
      assert.equal(a.ungrantedVisits, b.ungrantedVisits);
    }
  }
});

const traceA = () => ({
  houses: [
    { id: 0, due: 3, from: 1, until: 6, kind: 'turned', opens: true, preferred: 0, alternate: true, portion: true, withdraws: true, cannot: false, known: 1, arrival: 1, censoredLead: false, tie: 0.1 },
    { id: 1, due: 2, from: 2, until: 5, kind: 'turned', opens: true, preferred: 1, alternate: false, portion: true, withdraws: false, cannot: false, known: 2, arrival: 2, censoredLead: false, tie: 0.2 }
  ],
  capacity: [[0, 0], [0, 1], [0, 0], [0, 1], [0, 1], [0, 0]]
});

check('hand-worked Trace A separates early cover, due cover, drop, and bread', () => {
  const expected = {
    kept: [4, 2, 0, 4, 0, 0, 2, 0],
    drop: [6, 1, 0, 2, 0, 0, 1, 1],
    due_cover: [4, 2, 1, 4, 0, 0, 2, 0],
    early_cover: [1, 2, 1, 7, 1, 2, 1, 0],
    early_bread: [0, 2, 1, 7, 1, 2, 1, 0],
    press: [1, 2, 1, 7, 1, 2, 1, 0]
  };
  const results = {};
  for (const mode of W.MODES) {
    const r = W.runVillage(mode, { reserve: 1 }, traceA(), true);
    results[mode] = r;
    assertConservation(r, mode);
    assert.equal(r.potential, 8);
    assert.deepEqual([r.unfed, r.visits, r.handbackServed, r.regularBread,
      r.earlyVisits, r.earlyWeeks, r.visitWait, r.unserved], expected[mode], mode);
  }
  assert.equal(results.early_cover.log[0].queue[0].handback, true);
  assert.equal(results.early_cover.log[0].visits[0].visitor, 1);
  assert.equal(results.due_cover.log[0].queue.length, 0);
  assert.deepEqual(results.early_bread.log[1].portions, [1]);
  assert.equal(results.early_bread.reserveSent, 1);
  assert.equal(results.early_bread.reserveFed, 1);
  assert.equal(results.early_bread.reserveLeft, 0);
  assertSameVisits(results.early_cover, results.early_bread);
});

check('hand-worked delayed notice records failed plans and press separately', () => {
  const village = {
    houses: [{ id: 0, due: 2, from: 1, until: 4, kind: 'turned', opens: true,
      preferred: 0, alternate: false, portion: false, withdraws: true, cannot: false,
      known: 1, arrival: 3, censoredLead: false, tie: 0.1 }],
    capacity: Array.from({ length: 5 }, () => [1, 1])
  };
  const expected = {
    kept: [1, 1, 0, 1, 0, 2, 0],
    drop: [3, 0, 0, 1, 1, 0, 1],
    due_cover: [3, 0, 0, 1, 1, 0, 1],
    early_cover: [3, 0, 0, 1, 1, 0, 1],
    early_bread: [3, 0, 0, 1, 1, 0, 1],
    press: [2, 1, 1, 2, 1, 1, 0]
  };
  for (const mode of W.MODES) {
    const r = W.runVillage(mode, { reserve: 0 }, village, true);
    assertConservation(r, mode);
    assert.equal(r.potential, 3);
    assert.deepEqual([r.unfed, r.visits, r.pressedVisits, r.plannedVisits,
      r.failedVisits, r.regularBread, r.unserved], expected[mode], mode);
    if (mode !== 'kept') {
      assert.equal(r.log[1].rows[0].failed, true);
      assert.equal(r.log[1].visits.length, 0);
    }
  }
  const press = W.runVillage('press', { reserve: 0 }, village, true);
  assert.equal(press.log[2].visits[0].pressed, true);
  const cannot = JSON.parse(JSON.stringify(village));
  cannot.houses[0].cannot = true;
  assert.deepEqual(W.runVillage('press', { reserve: 0 }, cannot, false),
    W.runVillage('early_cover', { reserve: 0 }, cannot, false));
});

check('early idle and silent visits do not masquerade as disclosed relief', () => {
  const village = {
    houses: [{ id: 0, due: 3, from: 2, until: 5, kind: 'unsaid', opens: false,
      preferred: 0, alternate: true, portion: false, withdraws: true, cannot: false,
      known: 1, arrival: 1, censoredLead: false, tie: 0.1 }],
    capacity: [[0, 0], [0, 1], [0, 0], [0, 1], [0, 0], [0, 0]]
  };
  const early = W.runVillage('early_cover', {}, village, false);
  assert.deepEqual([early.potential, early.unfed, early.waitingUnfed, early.otherUnfed,
    early.earlyVisits, early.earlyIdleVisits, early.earlyReportedVisits, early.reported],
  [3, 3, 0, 3, 1, 1, 0, 0]);
  const due = W.runVillage('due_cover', {}, village, false);
  assert.deepEqual([due.unfed, due.silentNeedVisits, due.idleVisits, due.reported], [3, 1, 0, 0]);
  const drop = W.runVillage('drop', {}, village, false);
  assert.deepEqual([drop.unfed, drop.waitingUnfed, drop.otherUnfed, drop.unserved], [3, 2, 1, 1]);

  const silentVillage = JSON.parse(JSON.stringify(village));
  silentVillage.houses[0].from = 1;
  silentVillage.houses[0].until = 4;
  const silent = W.runVillage('early_cover', {}, silentVillage, false);
  assert.deepEqual([silent.potential, silent.unfed, silent.earlySilentNeedVisits,
    silent.earlyIdleVisits, silent.reported], [3, 3, 1, 0, 0]);
});

check('reserve waits for due and records denied household-weeks at the horizon', () => {
  const village = {
    houses: [{ id: 0, due: 3, from: 1, until: 5, kind: 'turned', opens: true,
      preferred: 0, alternate: true, portion: true, withdraws: true, cannot: false,
      known: 1, arrival: 1, censoredLead: false, tie: 0.1 }],
    capacity: Array.from({ length: 6 }, () => [0, 0])
  };
  const r = W.runVillage('early_bread', { reserve: 1 }, village, true);
  assertConservation(r, 'early_bread');
  assert.deepEqual([r.potential, r.unfed, r.waitingUnfed, r.otherUnfed, r.visits,
    r.reserveSent, r.reserveFed, r.reserveDenied, r.reserveLeft, r.unserved],
  [4, 3, 1, 2, 0, 1, 1, 1, 0, 1]);
  assert.deepEqual(r.log[0].portions, []);
  assert.deepEqual(r.log[1].portions, []);
  assert.deepEqual(r.log[2].portions, [0]);
  assert.deepEqual(r.log[3].portions, []);
});

check('public scheduler and matched twins exclude hidden fields', () => {
  const q1 = [
    { id: 0, due: 3, tie: 0.1, preferred: 0, alternate: true, portion: true, handback: true },
    { id: 1, due: 2, tie: 0.2, preferred: 1, alternate: false, portion: true, handback: false }
  ];
  const q2 = q1.map((h) => Object.assign({}, h, {
    kind: 'unsaid', opens: false, cannot: true, from: 0, until: 99,
    privateReason: 'different', known: 0, arrival: 0
  }));
  for (const mode of W.MODES) {
    assert.deepEqual(W.schedule(mode, q1, [1, 1], 1, 2), W.schedule(mode, q2, [1, 1], 1, 2), mode);
  }
  for (let seed = 1; seed <= 30; seed++) {
    const q = { seed };
    const v = W.buildVillage(q);
    const twin = {
      houses: v.houses.map((h) => Object.assign({}, h, {
        from: h.from + 1, kind: h.kind === 'turned' ? 'unsaid' : 'turned',
        opens: !h.opens, privateReason: 'not in the queue', cannot: !h.cannot
      })),
      capacity: v.capacity.map((c) => c.slice())
    };
    for (const mode of W.MODES) {
      if (mode === 'press') continue;
      const a = W.runVillage(mode, q, v, true);
      const b = W.runVillage(mode, q, twin, true);
      for (let w = 0; w < a.log.length; w++) {
        assert.deepEqual(a.log[w].queue, b.log[w].queue, seed + ':' + mode + ':queue');
        assert.deepEqual(a.log[w].planned, b.log[w].planned, seed + ':' + mode + ':planned');
        assert.deepEqual(a.log[w].visits, b.log[w].visits, seed + ':' + mode + ':visits');
        assert.deepEqual(a.log[w].portions, b.log[w].portions, seed + ':' + mode + ':portions');
        for (const row of a.log[w].queue) {
          assert.deepEqual(Object.keys(row), ['id', 'due', 'tie', 'preferred', 'alternate', 'portion', 'handback']);
        }
      }
    }
  }
});

check('no alternate, zero reserve, and cannot controls collapse as stated', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const q = { seed, alternate: 0 };
    const v = W.buildVillage(q);
    const drop = W.runVillage('drop', q, v, false);
    assert.deepEqual(W.runVillage('due_cover', q, v, false), drop);
    assert.deepEqual(W.runVillage('early_cover', q, v, false), drop);

    const zero = { seed, reserve: 0 };
    const zv = W.buildVillage(zero);
    const early = W.runVillage('early_cover', zero, zv, false);
    const bread = W.runVillage('early_bread', zero, zv, false);
    assertSameVisits(early, bread);
    assert.equal(bread.unfed, early.unfed);
    assert.equal(bread.reserveSent, 0);

    const cannot = { seed, cannot: 1 };
    const cv = W.buildVillage(cannot);
    assert.deepEqual(W.runVillage('press', cannot, cv, false), W.runVillage('early_cover', cannot, cv, false));
  }
});

check('determinism, conservation, and bread schedule identity across all presets', () => {
  for (const key of Object.keys(W.PRESETS)) {
    const cfg = Object.assign({}, W.DEFAULTS, W.PRESETS[key], { seed: 1 });
    const a = W.runBatch(cfg, 24);
    const b = W.runBatch(cfg, 24);
    assert.deepEqual(a.modes, b.modes, key);
    for (const mode of W.MODES) {
      assertConservation(a.modes[mode], mode);
      assert.equal(a.modes[mode].potential, a.modes.kept.potential, key + ':' + mode);
    }
    assertSameVisits(a.modes.early_cover, a.modes.early_bread);
    assert.equal(a.modes.early_cover.unfed - a.modes.early_bread.unfed, a.modes.early_bread.reserveFed);
  }
});

check('batch partition, blank inputs, unknown modes, and seed boundaries', () => {
  const a = W.runBatch({ seed: 12 }, 3);
  const b = W.runBatch({ seed: 1 }, 3, 12);
  assert.deepEqual(a.modes, b.modes);
  const parts = W.runBatch({ seed: 100 }, 10);
  const p1 = W.runBatch({ seed: 1 }, 4, 100);
  const p2 = W.runBatch({ seed: 1 }, 6, 104);
  for (const mode of W.MODES) {
    for (const f of W.FIELDS) assert.equal(parts.modes[mode][f], p1.modes[mode][f] + p2.modes[mode][f]);
  }
  assert.equal(W.runBatch({}, 0).count, 0);
  assert.equal(W.runBatch({ seed: W.MAX_SEED }, 1).count, 1);
  assert.throws(() => W.runBatch({ seed: W.MAX_SEED }, 2), /invalid village seed range/);
  assert.throws(() => W.runBatch({ seed: W.MAX_SEED + 1 }, 1), /invalid village seed range/);
  assert.throws(() => W.runBatch({}, -1), /invalid village seed range/);
  assert.throws(() => W.runBatch({}, 1.5), /invalid village seed range/);
  assert.throws(() => W.runVillage('unknown', {}), /unknown warning mode/);
  assert.throws(() => W.schedule('unknown', [], [1, 1], 0, 1), /unknown warning mode/);
  assert.throws(() => W.schedule('kept', [], [1, 1], 0, -1), /invalid schedule week/);
  assert.equal(W.normalize({ seed: '' }).seed, W.DEFAULTS.seed);
});

check('exact default ensemble and common story metrics', () => {
  const b = defaultBatch();
  assert.equal(b.count, 1000);
  assert.equal(b.first, 1);
  for (const mode of W.MODES) {
    const r = b.modes[mode];
    assertConservation(r, mode);
    assert.deepEqual(MAIN_FIELDS.map((f) => r[f]), EXPECT[mode].main, mode + ':main');
    assert.deepEqual(DIAG_FIELDS.map((f) => r[f]), EXPECT[mode].diag, mode + ':diag');
    for (const [f, value] of Object.entries(COMMON)) assert.equal(r[f], value, mode + ':' + f);
  }
  assertSameVisits(b.modes.early_cover, b.modes.early_bread);
  assert.equal(b.modes.early_cover.unfed - b.modes.early_bread.unfed, b.modes.early_bread.reserveFed);
});

function mainRow(mode, r) {
  return '| ' + [W.LABELS[mode]].concat(MAIN_FIELDS.map((f) => fmt(r[f]))).join(' | ') + ' |';
}
function diagRow(mode, r) {
  return '| ' + [W.LABELS[mode]].concat(DIAG_FIELDS.map((f) => fmt(r[f]))).join(' | ') + ' |';
}
function matchedRow(r) {
  return '| ' + [String(r.start)].concat([r.vb, r.vw, r.vs, r.hb, r.hw, r.hs, r.gained, r.lost].map(fmt)).join(' | ') + ' |';
}
function freshRow(r) {
  return '| ' + [String(r.start)].concat([r.due, r.early, r.delta, r.visits, r.earlyVisits,
    r.reported, r.idle, r.silent].map(fmt)).join(' | ') + ' |';
}

check('README carries every default table row and the metric dictionary', () => {
  const readme = fs.readFileSync(path.join(__dirname, '../README.md'), 'utf8');
  const b = defaultBatch();
  for (const mode of W.MODES) {
    assert.ok(readme.includes(mainRow(mode, b.modes[mode])), mainRow(mode, b.modes[mode]));
    assert.ok(readme.includes(diagRow(mode, b.modes[mode])), diagRow(mode, b.modes[mode]));
  }
  for (const r of PAIRED) assert.ok(readme.includes(matchedRow(r)), matchedRow(r));
  for (const r of FRESH) assert.ok(readme.includes(freshRow(r)), freshRow(r));
  for (const text of ['A warning is not a visit.', 'Z_WARNING_AS_VISIT', 'waitingUnfed',
    'presentedNeed', 'plannedVisits = visits + failedVisits', 'regularBread + reserveFed + unfed = potential',
    'grant-before-notice', 'restoration-funding']) {
    assert.ok(readme.includes(text), text);
  }

  const due = b.modes.due_cover;
  const early = b.modes.early_cover;
  const bread = b.modes.early_bread;
  const press = b.modes.press;
  const common = b.modes.kept;
  const prose = [
    fmt(common.potential) + ' potential person-weeks',
    fmt(common.withdrawals) + ' generated withdrawals',
    fmt(common.cannotCount) + ' withdrawals where the visitor cannot come',
    'before due for ' + fmt(common.earlyNotices) + ' withdrawals and after due for ' + fmt(common.lateNotices),
    'to ' + fmt(common.leadWeeks) + ' weeks and notice lag to ' + fmt(common.noticeLagWeeks) + ' weeks',
    'affects ' + fmt(common.censoredLeads) + ' withdrawals',
    'a net difference of ' + fmt(due.unfed - early.unfed),
    fmt(early.visits - due.visits) + ' more actual visits',
    fmt(early.earlyVisits) + ' early visits divide into ' + fmt(early.earlyReportedVisits) + ' reported, ' +
      fmt(early.earlyIdleVisits) + ' idle, and ' + fmt(early.earlySilentNeedVisits) + ' silent-need visits',
    'Waiting unfed falls by ' + fmt(due.waitingUnfed - early.waitingUnfed) +
      ' while other unfed rises by ' + fmt(early.otherUnfed - due.otherUnfed),
    'Reported visits fall by ' + fmt(due.reported - early.reported),
    'presented need rises by ' + fmt(early.presentedNeed - due.presentedNeed),
    'sends ' + fmt(bread.reserveSent) + ' reserve measures, feeds ' + fmt(bread.reserveFed) +
      ' person-weeks, leaves ' + fmt(bread.reserveUnneeded) + ' unneeded, records ' + fmt(bread.reserveDenied) +
      ' authorized pending household-weeks denied, and leaves ' + fmt(bread.reserveLeft) + ' in stock',
    'Press leaves ' + fmt(press.unfed) + ' unfed weeks and records ' + fmt(press.pressedVisits) + ' pressed visits',
    fmt(PAIRED[0].gained) + ' fewer unfed weeks across ' + fmt(PAIRED[0].hb) + ' households and ' +
      fmt(PAIRED[0].lost) + ' more across ' + fmt(PAIRED[0].hw) + ' households',
    fmt(PAIRED[1].gained) + ' gained across ' + fmt(PAIRED[1].hb) + ' households and ' +
      fmt(PAIRED[1].lost) + ' lost across ' + fmt(PAIRED[1].hw) + ' households, a net of ' + fmt(PAIRED[1].gained - PAIRED[1].lost)
  ];
  for (const text of prose) assert.ok(readme.includes(text), text);
  const positive = FRESH.filter((r) => r.delta > 0).length;
  const negative = FRESH.filter((r) => r.delta < 0).length;
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
  assert.ok(readme.includes('positive in ' + words[positive] + ' and negative in ' + words[negative]));
});

check('Gemara carries the reading, exact figures, open questions, and tool declaration', () => {
  const gemara = fs.readFileSync(path.join(__dirname, '../../mysticism/gemara/mistral.md'), 'utf8');
  const heading = '## Nineteenth turn: the warning bench';
  const at = gemara.indexOf(heading);
  assert.ok(at >= 0, heading);
  const section = gemara.slice(at);
  for (const text of [heading, 'A warning is not a visit.', 'Z_WARNING_AS_VISIT',
    'd9c13ba8cc617a90772d601e78e95ef024b45034',
    'I ran as Vibe powered by Mistral 5 Flash under the seat label Mistral 5 Flash Max. The Max backend was not independently verified.',
    '11,670', '11,623', '1,015', '184', '801', '30', '1,396', '855', '541', '872', '1,604',
    '399', '352', '396', '418', '-22', '16 standard and 20 robust',
    'grant-before-notice', 'restoration-funding', '### Tool declaration']) {
    assert.ok(section.includes(text), text);
  }
  assert.ok(!/^\? /m.test(section), 'no new council question');
});

check('page script parses and DOM surrogate covers presets, errors, and narrow hints', () => {
  const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const scripts = Array.from(page.matchAll(/<script>([\s\S]*?)<\/script>/g), (m) => m[1]);
  assert.equal(scripts.length, 1);
  scripts.forEach((s) => new Function(s));
  assert.ok(page.includes('name="viewport"'));
  assert.ok(page.includes('@media (max-width: 600px)'));
  assert.ok(page.includes('grid-template-columns: 1fr'));
  assert.ok(page.includes('overflow-x: auto'));

  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      const classes = new Set();
      elements.set(id, {
        id, _value: '', value: '', innerHTML: '', textContent: '', className: '', style: {},
        dataset: {}, children: [], handlers: {}, scrollWidth: 800, clientWidth: 400,
        classList: { toggle(name, force) { if (force) classes.add(name); else classes.delete(name); }, contains(name) { return classes.has(name); } },
        addEventListener(kind, fn) { this.handlers[kind] = fn; },
        appendChild(child) { this.children.push(child); }
      });
    }
    return elements.get(id);
  }
  const countButtons = [24, 200, 1000].map((count) => {
    const b = element('count-' + count);
    b.dataset.count = String(count);
    return b;
  });
  const wraps = [element('wrap-main'), element('wrap-diagnostics')];
  wraps[0].dataset.hint = 'hint-main';
  wraps[1].dataset.hint = 'hint-diagnostics';
  let created = 0;
  const document = {
    getElementById: element,
    createElement: () => element('created-' + (++created)),
    querySelectorAll(selector) {
      if (selector === '#count-tabs button') return countButtons;
      if (selector === '#presets button') return element('presets').children;
      if (selector === '.table-wrap[data-hint]') return wraps;
      return [];
    }
  };
  const window = { WarningModel: W, handlers: {}, addEventListener(kind, fn) { this.handlers[kind] = fn; } };
  const context = { window, document, console, Math, Number, Object, Set, Map, Array, String };
  vm.runInNewContext(scripts[0], context);
  assert.match(element('status').textContent, /Rendered 1,000 villages/);
  assert.ok(element('ensemble-body').innerHTML.includes('Warning, cover after firsts'));
  assert.ok(!/NaN|undefined/.test(element('ensemble-body').innerHTML));
  assert.ok(!/NaN|undefined/.test(element('diagnostics-body').innerHTML));

  countButtons[0].handlers.click();
  assert.match(element('status').textContent, /Rendered 24 villages/);
  for (const key of Object.keys(W.PRESETS)) {
    const button = element('presets').children.find((b) => b.dataset.preset === key);
    assert.ok(button, key);
    button.handlers.click();
    assert.equal(element('status').className, 'status', key);
    assert.ok(!/NaN|undefined/.test(element('ensemble-body').innerHTML), key);
  }
  element('seed').value = String(W.MAX_SEED);
  countButtons[2].handlers.click();
  assert.match(element('status').textContent, /Error: invalid village seed range/);
  assert.match(element('status').textContent, /retaining previous table/);
  element('seed').value = '';
  element('seed').handlers.change({ target: element('seed') });
  assert.equal(element('status').className, 'status');

  wraps.forEach((wrap) => { wrap.scrollWidth = 900; wrap.clientWidth = 400; });
  window.handlers.resize();
  assert.equal(element('hint-main').style.display, 'block');
  assert.equal(element('hint-diagnostics').style.display, 'block');
  wraps.forEach((wrap) => { wrap.scrollWidth = 400; wrap.clientWidth = 400; });
  window.handlers.resize();
  assert.equal(element('hint-main').style.display, 'none');
  assert.equal(element('hint-diagnostics').style.display, 'none');
});

if (ROBUST) {
  check('robust: six fresh blocks reproduce mixed-sign early-cover results', () => {
    for (const expected of FRESH) {
      const b = W.runBatch({}, 1000, expected.start);
      const due = b.modes.due_cover;
      const early = b.modes.early_cover;
      assert.deepEqual([due.unfed, early.unfed, due.unfed - early.unfed, early.visits,
        early.earlyVisits, early.earlyReportedVisits, early.earlyIdleVisits, early.earlySilentNeedVisits],
      [expected.due, expected.early, expected.delta, expected.visits, expected.earlyVisits,
        expected.reported, expected.idle, expected.silent], String(expected.start));
      for (const mode of W.MODES) assertConservation(b.modes[mode], mode);
    }
    assert.ok(FRESH.some((r) => r.delta > 0) && FRESH.some((r) => r.delta < 0));
  });

  check('robust: matched household gains and losses reproduce exactly', () => {
    for (const expected of PAIRED) {
      const actual = { start: expected.start, vb: 0, vw: 0, vs: 0, hb: 0, hw: 0, hs: 0, gained: 0, lost: 0 };
      for (let seed = expected.start; seed < expected.start + 1000; seed++) {
        const q = { seed };
        const v = W.buildVillage(q);
        const due = W.runVillage('due_cover', q, v, true);
        const early = W.runVillage('early_cover', q, v, true);
        const d = new Map(v.houses.map((h) => [h.id, 0]));
        const e = new Map(v.houses.map((h) => [h.id, 0]));
        due.log.flatMap((w) => w.rows).forEach((row) => { if (row.need && !row.fed) d.set(row.id, d.get(row.id) + 1); });
        early.log.flatMap((w) => w.rows).forEach((row) => { if (row.need && !row.fed) e.set(row.id, e.get(row.id) + 1); });
        let delta = 0;
        for (const h of v.houses) {
          const difference = d.get(h.id) - e.get(h.id);
          delta += difference;
          if (difference > 0) { actual.hb++; actual.gained += difference; }
          else if (difference < 0) { actual.hw++; actual.lost -= difference; }
          else actual.hs++;
        }
        assert.equal(delta, due.unfed - early.unfed);
        if (delta > 0) actual.vb++; else if (delta < 0) actual.vw++; else actual.vs++;
      }
      assert.deepEqual(actual, expected);
      assert.equal(actual.gained - actual.lost, expected.start === 1 ? 47 : -22);
    }
  });

  check('robust: 10,000 fresh villages and 500 varied configurations conserve every ledger', () => {
    const large = W.runBatch({}, 10000, 70001);
    for (const mode of W.MODES) {
      assertConservation(large.modes[mode], mode);
      assert.equal(large.modes[mode].potential, large.modes.kept.potential);
    }
    assertSameVisits(large.modes.early_cover, large.modes.early_bread);
    assert.equal(large.modes.early_cover.unfed - large.modes.early_bread.unfed, large.modes.early_bread.reserveFed);
    for (let i = 0; i < 500; i++) {
      const raw = {
        seed: 100000 + i,
        slots: i % 7,
        preferredA: W.keyed(i, 1, 7800),
        rest: W.keyed(i, 2, 7801),
        alternate: W.keyed(i, 3, 7802),
        portion: W.keyed(i, 4, 7803),
        reserve: i % 13,
        withdraw: W.keyed(i, 5, 7804),
        cannot: W.keyed(i, 6, 7805),
        lead: (i % 7) - 1,
        lag: i % 4
      };
      const b = W.runBatch(raw, 1);
      for (const mode of W.MODES) {
        assertConservation(b.modes[mode], mode);
        assert.equal(b.modes[mode].potential, b.modes.kept.potential);
      }
      assertSameVisits(b.modes.early_cover, b.modes.early_bread);
      assert.equal(b.modes.early_cover.unfed - b.modes.early_bread.unfed, b.modes.early_bread.reserveFed);
    }
  });

  check('robust: timing sweep preserves boundaries and reproduces selected sensitivity figures', () => {
    for (let lead = 0; lead <= 5; lead++) {
      for (let lag = 0; lag <= 3; lag++) {
        const b = W.runBatch({ lead, lag }, 200, 90001);
        for (const mode of W.MODES) assertConservation(b.modes[mode], mode);
        if (lag >= lead) {
          assert.equal(b.modes.due_cover.unfed, b.modes.early_cover.unfed, 'no pre-due action at lead=' + lead + ',lag=' + lag);
        }
      }
    }
    const selected = [
      { start: 1, lead: 5, lag: 0, due: 11618, early: 11444, failed: 0, earlyVisits: 1699 },
      { start: 5001, lead: 5, lag: 0, due: 11622, early: 11661, failed: 0, earlyVisits: 1748 },
      { start: 1, lead: 5, lag: 3, due: 11754, early: 11630, failed: 456, earlyVisits: 1076 },
      { start: 5001, lead: 5, lag: 3, due: 11762, early: 11671, failed: 453, earlyVisits: 1115 },
      { start: 1, lead: 0, lag: 1, due: 11921, early: 11921, failed: 1167, earlyVisits: 0 },
      { start: 1, lead: 0, lag: 2, due: 12154, early: 12154, failed: 1981, earlyVisits: 0 },
      { start: 1, lead: 0, lag: 3, due: 12301, early: 12301, failed: 2485, earlyVisits: 0 }
    ];
    for (const s of selected) {
      const b = W.runBatch({ lead: s.lead, lag: s.lag }, 1000, s.start).modes;
      assert.deepEqual([b.due_cover.unfed, b.early_cover.unfed, b.early_cover.failedVisits, b.early_cover.earlyVisits],
        [s.due, s.early, s.failed, s.earlyVisits], JSON.stringify(s));
    }
  });
}

console.log('bench/warning: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
