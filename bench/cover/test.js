'use strict';

const assert = require('node:assert/strict');
const C = require('./model.js');
const Relief = require('../relief/model.js');

const ROBUST = process.env.COVER_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function assertConservation(r, mode) {
  assert.equal(r.unfed, r.waitingUnfed + r.otherUnfed, mode + ': unfed split');
  assert.equal(r.visits, r.preferredVisits + r.alternateVisits + r.pressedVisits, mode + ': visits split');
  assert.equal(r.reserveSent + r.reserveLeft, r.reserveStart, mode + ': reserve stock');
  assert.equal(r.reserveSent, r.reserveFed + r.reserveUnneeded, mode + ': reserve use');
  assert.ok(r.regularBread + r.reserveFed + r.unfed === r.potential, mode + ': bread partition');
  if (mode !== 'bumped_fifo') assert.equal(r.displaced, 0, mode + ': no displacement');
  if (mode !== 'press') assert.equal(r.pressedVisits, 0, mode + ': no pressing');
  if (mode !== 'cover_bread') {
    assert.equal(r.reserveSent, 0, mode + ': no reserve sent');
    assert.equal(r.reserveDenied, 0, mode + ': no reserve denied');
  }
  if (mode === 'kept' || mode === 'drop') assert.equal(r.handbackServed, 0, mode + ': no handback');
}

// 1. normalize preserves explicit zeros and defaults blanks to Cover's DEFAULTS
check('normalize preserves zeros and defaults blanks', () => {
  const p = C.normalize({ seed: 0, slots: 0, preferredA: '', alternate: '', withdraw: 0, cannot: 0, reserve: 0 });
  assert.equal(p.seed, 0);
  assert.equal(p.slots, 0);
  assert.equal(p.preferredA, C.DEFAULTS.preferredA);
  assert.equal(p.alternate, C.DEFAULTS.alternate);
  assert.equal(p.withdraw, 0);
  assert.equal(p.cannot, 0);
  assert.equal(p.reserve, 0);
});

// 2. Exact Relief parity when withdraw = 0
check('withdraw=0 matches Relief alternate and bridge exactly over 200 villages', () => {
  const cfg = Object.assign({}, C.PRESETS.relief_parity);
  for (let seed = 1; seed <= 200; seed++) {
    const q = Object.assign({}, cfg, { seed: seed });
    const cv = C.buildVillage(q);
    const rv = Relief.buildVillage(q);
    const rAlt = Relief.runVillage('alternate', q, rv, false);
    const rBr = Relief.runVillage('bridge', q, rv, false);
    ['kept', 'drop', 'first_priority', 'bumped_fifo', 'press'].forEach((m) => {
      const r = C.runVillage(m, q, cv, false);
      assertConservation(r, m);
      assert.equal(r.potential, rAlt.potential);
      assert.equal(r.unfed, rAlt.unfed);
      assert.equal(r.visits, rAlt.visits);
      assert.equal(r.preferredVisits, rAlt.preferredVisits);
      assert.equal(r.alternateVisits, rAlt.alternateVisits);
      assert.equal(r.unserved, rAlt.unservedAppointments);
    });
    const cb = C.runVillage('cover_bread', q, cv, false);
    assertConservation(cb, 'cover_bread');
    assert.equal(cb.unfed, rBr.unfed);
    assert.equal(cb.reserveSent, rBr.reserveSent);
    assert.equal(cb.reserveFed, rBr.reserveFed);
    assert.equal(cb.reserveDenied, rBr.reserveDenied);
  }
});

// 3. Hand-worked Trace A (all expected values are hand-worked, not run)
check('hand-worked Trace A matches all six modes', () => {
  const v = {
    houses: [
      { id: 0, due: 2, from: 2, until: 4, kind: 'turned', opens: true, preferred: 0, alternate: true, portion: true, withdraws: true, cannot: false, tie: 0.1 },
      { id: 1, due: 2, from: 2, until: 4, kind: 'turned', opens: true, preferred: 1, alternate: false, portion: true, withdraws: false, cannot: false, tie: 0.2 },
      { id: 2, due: 3, from: 3, until: 5, kind: 'turned', opens: true, preferred: 0, alternate: true, portion: false, withdraws: true, cannot: true, tie: 0.3 }
    ],
    capacity: [[0, 0], [1, 1], [0, 1], [0, 0], [0, 0]]
  };
  const cfg = { reserve: 1 };
  const res = {};
  C.MODES.forEach((m) => {
    res[m] = C.runVillage(m, cfg, v, true);
    assertConservation(res[m], m);
    assert.equal(res[m].potential, 6); // hand-worked
  });

  ['kept', 'drop', 'first_priority'].forEach((m) => {
    assert.deepEqual(
      [res[m].visits, res[m].preferredVisits, res[m].alternateVisits, res[m].displaced, res[m].unfed, res[m].unserved, res[m].regularBread],
      [1, 1, 0, 0, 4, 2, 2] // hand-worked
    );
  });

  assert.deepEqual(
    [res.bumped_fifo.visits, res.bumped_fifo.preferredVisits, res.bumped_fifo.alternateVisits, res.bumped_fifo.displaced, res.bumped_fifo.unfed, res.bumped_fifo.handbackServed],
    [1, 0, 1, 1, 4, 1] // hand-worked
  );

  assert.deepEqual(
    [res.press.visits, res.press.preferredVisits, res.press.pressedVisits, res.press.unfed, res.press.unserved, res.press.regularBread],
    [2, 1, 1, 2, 1, 4] // hand-worked
  );

  assert.deepEqual(
    [res.cover_bread.visits, res.cover_bread.unfed, res.cover_bread.reserveSent, res.cover_bread.reserveFed, res.cover_bread.reserveLeft, res.cover_bread.reserveDenied],
    [1, 3, 1, 1, 0, 1] // hand-worked
  );
});

// 4. cover_bread preserves first_priority's exact visit schedule
check('cover_bread preserves first_priority visit schedule exactly', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const v = C.buildVillage({ seed: seed });
    const fp = C.runVillage('first_priority', { seed: seed }, v, false);
    const cb = C.runVillage('cover_bread', { seed: seed }, v, false);
    ['visits', 'preferredVisits', 'alternateVisits', 'handbackServed', 'unserved', 'visitWait', 'reported', 'regularBread'].forEach((f) => {
      assert.equal(cb[f], fp[f], f);
    });
    assert.equal(cb.unfed + cb.reserveFed, fp.unfed);
  }
});

// 5. Scheduler sees no hidden fields (changing kind/opens/cannot/from/until does not change schedule)
check('schedule depends only on public queue fields', () => {
  const q1 = [
    { id: 0, due: 2, tie: 0.1, preferred: 0, alternate: true, portion: true, withdraws: true },
    { id: 1, due: 2, tie: 0.2, preferred: 1, alternate: false, portion: true, withdraws: false }
  ];
  const q2 = q1.map((h) => Object.assign({}, h, { kind: 'unsaid', opens: false, cannot: true, from: 0, until: 99 }));
  C.MODES.forEach((m) => {
    assert.deepEqual(C.schedule(m, q1, [0, 1], 1), C.schedule(m, q2, [0, 1], 1));
  });
});

// 6. cannot=1 makes press match first_priority; alternate=0 makes first_priority and bumped_fifo match drop
check('cannot=1 and alternate=0 collapse expected modes', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const v1 = C.buildVillage({ seed: seed, cannot: 1 });
    assert.deepEqual(C.runVillage('press', { seed: seed, cannot: 1 }, v1), C.runVillage('first_priority', { seed: seed, cannot: 1 }, v1));

    const v2 = C.buildVillage({ seed: seed, alternate: 0 });
    const dr = C.runVillage('drop', { seed: seed, alternate: 0 }, v2);
    assert.deepEqual(C.runVillage('first_priority', { seed: seed, alternate: 0 }, v2), dr);
    assert.deepEqual(C.runVillage('bumped_fifo', { seed: seed, alternate: 0 }, v2), dr);
  }
});

// 7. Public API validation and seed overflow rejection
check('unknown mode throws and seed overflow is rejected', () => {
  assert.throws(() => C.runVillage('unknown', {}), /unknown cover mode/);
  assert.throws(() => C.schedule('unknown', [], [1, 1], 0), /unknown cover mode/);
  assert.throws(() => C.runBatch({ seed: C.MAX_SEED }, 2), /invalid village seed range/);
  assert.throws(() => C.runBatch({ seed: C.MAX_SEED + 1 }, 1), /invalid village seed range/);
  assert.equal(C.runBatch({ seed: C.MAX_SEED }, 1).count, 1);
  assert.equal(C.runBatch({}, 0).count, 0);
  const a = C.runBatch({ seed: 12 }, 3);
  const b = C.runBatch({ seed: 1 }, 3, 12);
  assert.deepEqual(a.modes, b.modes);
});

// 8. Determinism and conservation across all presets
check('determinism and conservation across all presets (24 villages each)', () => {
  Object.keys(C.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, C.DEFAULTS, C.PRESETS[key], { seed: 1 });
    const a = C.runBatch(cfg, 24);
    const b = C.runBatch(cfg, 24);
    assert.deepEqual(a.modes, b.modes);
    C.MODES.forEach((m) => assertConservation(a.modes[m], m));
  });
});

if (ROBUST) {
  check('robust: 1,000-village default and fresh blocks preserve ordering and conservation', () => {
    [1, 5001, 9001].forEach((start) => {
      const m = C.runBatch({}, 1000, start).modes;
      C.MODES.forEach((k) => assertConservation(m[k], k));
      assert.ok(m.kept.unfed < m.drop.unfed);
      assert.ok(m.first_priority.unfed < m.drop.unfed);
      assert.ok(m.cover_bread.unfed < m.first_priority.unfed);
      assert.ok(m.press.unfed < m.first_priority.unfed);
      assert.ok(m.press.pressedVisits > 0);
      assert.ok(m.bumped_fifo.displaced > 0);
      assert.equal(m.first_priority.displaced, 0);
    });
  });

  check('robust: 200 varied villages obey exact conservation', () => {
    for (let i = 0; i < 200; i++) {
      const raw = {
        seed: 10000 + i,
        slots: Math.floor(C.keyed(i, 1, 9100) * 5),
        preferredA: C.keyed(i, 2, 9101),
        rest: C.keyed(i, 3, 9102),
        alternate: C.keyed(i, 4, 9103),
        portion: C.keyed(i, 5, 9104),
        reserve: Math.floor(C.keyed(i, 6, 9105) * 10),
        withdraw: C.keyed(i, 7, 9106),
        cannot: C.keyed(i, 8, 9107)
      };
      const v = C.buildVillage(raw);
      C.MODES.forEach((m) => assertConservation(C.runVillage(m, raw, v, false), m));
    }
  });
}

console.log('bench/cover: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
