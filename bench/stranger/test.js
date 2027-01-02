'use strict';
const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.STRANGER_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

// 1. Determinism and exact conservation identities on single towns
check('determinism and exact conservation identities', function () {
  for (let seed = 1; seed <= 25; seed++) {
    const a = M.runAll({ seed: seed });
    const b = M.runAll({ seed: seed });
    assert.deepStrictEqual(a.refuse_unknown, b.refuse_unknown);
    assert.deepStrictEqual(a.provisional_conduct, b.provisional_conduct);

    const baseStr = a.refuse_unknown.strangersArrived;
    const baseKnw = a.refuse_unknown.knownArrived;
    for (const m of M.MODES) {
      const r = a[m];
      assert.strictEqual(r.strangersArrived, baseStr, 'matched strangersArrived');
      assert.strictEqual(r.knownArrived, baseKnw, 'matched knownArrived');
      assert.strictEqual(
        r.strangersRestored + r.knownRestored + r.wrongReturns + r.heldAtEnd,
        a.config.things,
        'exact partition of found things in ' + m
      );
      assert.strictEqual(
        r.knownOwnersHarmed,
        r.knownDispossessed + r.knownUnserved,
        'exact knownOwnersHarmed decomposition in ' + m
      );
      assert.ok(r.keeperTime >= r.inquiryTime, 'keeperTime >= inquiryTime');
    }
    // Structural zeroes by construction
    assert.strictEqual(a.refuse_unknown.strangersRestored, 0);
    assert.strictEqual(a.refuse_unknown.wrongReturns, 0);
    assert.strictEqual(a.refuse_unknown.knownDispossessed, 0);
    assert.strictEqual(a.refuse_unknown.inquiryTime, 0);
    assert.strictEqual(a.refuse_unknown.strangersLeft, 0);
    assert.strictEqual(a.voucher.strangersRestored, 0);
    assert.strictEqual(a.voucher.inquiryTime, 0);
    assert.strictEqual(a.voucher.strangersLeft, 0);
    assert.strictEqual(a.conduct.inquiryTime, 0);
    assert.strictEqual(a.conduct.provisionalSeasons, 0);
    assert.strictEqual(a.conduct.provisionalReclaimed, 0);
    assert.strictEqual(a.provisional_conduct.inquiryTime, 0);
  }
});

// 2. Hand-constructed trace checking inquiry, conduct, provisional reclaim, and contested conduct
check('hand-constructed trace of all six rules', function () {
  const town = M.buildTown({ things: 4, seasons: 6, conductSeasons: 3, budgetPerSeason: 10, baseCheckCost: 1, inquiryCost: 3 }, {
    seasons: 6,
    items: [
      // Item 0: true stranger arrives season 0, has mark, passes inquiry, stays under provisional use (roll=0.10 < 0.18 leaves without use, >= 0.05 stays with use)
      {
        isStranger: true, ownerArrives: true, ownerSeason: 0,
        ownerPapers: false, ownerVoucher: false, ownerMark: true, ownerInquiryPass: true,
        falseArrives: false, falseSeason: -1, falseVoucher: false, falseMark: false, falseInquiryPass: false, falseOrderFirst: false,
        ownerLeaveRoll: [0.10, 0.9, 0.9, 0.9, 0.9, 0.9],
        falseLeaveRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9],
        falseSpotRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9]
      },
      // Item 1: known owner with papers arrives season 2; false claimant arrives season 0 (has mark, stays, not spotted)
      {
        isStranger: false, ownerArrives: true, ownerSeason: 2,
        ownerPapers: true, ownerVoucher: false, ownerMark: true, ownerInquiryPass: true,
        falseArrives: true, falseSeason: 0, falseVoucher: false, falseMark: true, falseInquiryPass: false, falseOrderFirst: false,
        ownerLeaveRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9],
        falseLeaveRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9],
        falseSpotRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9]
      },
      // Item 2: true stranger arrives season 1; false claimant arrives season 0 (both unproven -> contested under conduct/provisional)
      {
        isStranger: true, ownerArrives: true, ownerSeason: 1,
        ownerPapers: false, ownerVoucher: false, ownerMark: false, ownerInquiryPass: true,
        falseArrives: true, falseSeason: 0, falseVoucher: false, falseMark: false, falseInquiryPass: false, falseOrderFirst: false,
        ownerLeaveRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9],
        falseLeaveRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9],
        falseSpotRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9]
      },
      // Item 3: known owner with voucher (no papers) arrives season 0
      {
        isStranger: false, ownerArrives: true, ownerSeason: 0,
        ownerPapers: false, ownerVoucher: true, ownerMark: false, ownerInquiryPass: true,
        falseArrives: false, falseSeason: -1, falseVoucher: false, falseMark: false, falseInquiryPass: false, falseOrderFirst: false,
        ownerLeaveRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9],
        falseLeaveRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9],
        falseSpotRoll: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9]
      }
    ]
  });
  const cfg = { things: 4, seasons: 6, conductSeasons: 3, budgetPerSeason: 10, baseCheckCost: 1, inquiryCost: 3 };
  const out = M.runAll(cfg, town);

  // refuse_unknown: only Item 1 (papers) restored; 0 strangers, 0 wrong
  assert.strictEqual(out.refuse_unknown.knownRestored, 1);
  assert.strictEqual(out.refuse_unknown.strangersRestored, 0);
  assert.strictEqual(out.refuse_unknown.wrongReturns, 0);

  // mark_only: Item 0 stranger restored, Item 1 false claimant takes it in season 0 -> knownDispossessed=1
  assert.strictEqual(out.mark_only.strangersRestored, 1);
  assert.strictEqual(out.mark_only.wrongReturns, 1);
  assert.strictEqual(out.mark_only.knownDispossessed, 1);

  // voucher: Item 1 and Item 3 known restored, 0 strangers
  assert.strictEqual(out.voucher.knownRestored, 2);
  assert.strictEqual(out.voucher.strangersRestored, 0);

  // inquiry: Item 0 & Item 2 strangers restored, Item 1 & Item 3 known restored; 4 unproven claims * 2 extra = 8 inquiryTime
  assert.strictEqual(out.inquiry.strangersRestored, 2);
  assert.strictEqual(out.inquiry.knownRestored, 2);
  assert.strictEqual(out.inquiry.wrongReturns, 0);
  assert.strictEqual(out.inquiry.inquiryTime, 8);

  // conduct: Item 0 stranger leaves in season 0 (0.10 < 0.18); Item 1 known owner arrives season 2 and gets it; Item 2 contested; Item 3 voucher
  assert.strictEqual(out.conduct.strangersLeft, 1);
  assert.strictEqual(out.conduct.strangersRestored, 0);
  assert.strictEqual(out.conduct.knownRestored, 2);
  assert.strictEqual(out.conduct.contestedConduct, 1);

  // provisional_conduct: Item 0 stranger stays (0.10 >= 0.05) and restored after 3 seasons; Item 1 reclaimed cleanly in season 2; Item 2 contested
  assert.strictEqual(out.provisional_conduct.strangersLeft, 0);
  assert.strictEqual(out.provisional_conduct.strangersRestored, 1);
  assert.strictEqual(out.provisional_conduct.provisionalReclaimed, 1);
  assert.strictEqual(out.provisional_conduct.knownRestored, 2);
  assert.strictEqual(out.provisional_conduct.contestedConduct, 1);
});

// 3. Default 1,000-town ensemble (seeds 1..1,000) matches all published prose figures
check('default 1,000-town ensemble matches published figures', function () {
  const b = M.runBatch({}, 1000, 1);
  const m = b.modes;
  assert.strictEqual(m.refuse_unknown.strangersArrived, 10156);
  assert.strictEqual(m.refuse_unknown.knownArrived, 23825);

  assert.strictEqual(m.refuse_unknown.strangersRestored, 0);
  assert.strictEqual(m.refuse_unknown.knownRestored, 13056);
  assert.strictEqual(m.refuse_unknown.wrongReturns, 0);
  assert.strictEqual(m.refuse_unknown.heldAtEnd, 26944);
  assert.strictEqual(m.refuse_unknown.knownOwnersHarmed, 111);

  assert.strictEqual(m.mark_only.strangersRestored, 7256);
  assert.strictEqual(m.mark_only.knownRestored, 20149);
  assert.strictEqual(m.mark_only.wrongReturns, 2229);
  assert.strictEqual(m.mark_only.heldAtEnd, 10366);
  assert.strictEqual(m.mark_only.knownDispossessed, 1545);
  assert.strictEqual(m.mark_only.knownUnserved, 30);
  assert.strictEqual(m.mark_only.knownOwnersHarmed, 1575);

  assert.strictEqual(m.voucher.strangersRestored, 0);
  assert.strictEqual(m.voucher.knownRestored, 20683);
  assert.strictEqual(m.voucher.wrongReturns, 1060);
  assert.strictEqual(m.voucher.heldAtEnd, 18257);
  assert.strictEqual(m.voucher.knownOwnersHarmed, 688);

  assert.strictEqual(m.inquiry.strangersRestored, 5214);
  assert.strictEqual(m.inquiry.knownRestored, 14924);
  assert.strictEqual(m.inquiry.wrongReturns, 1633);
  assert.strictEqual(m.inquiry.heldAtEnd, 18229);
  assert.strictEqual(m.inquiry.inquiryTime, 32252);
  assert.strictEqual(m.inquiry.knownDispossessed, 1127);
  assert.strictEqual(m.inquiry.knownUnserved, 7681);
  assert.strictEqual(m.inquiry.knownOwnersHarmed, 8808);

  assert.strictEqual(m.conduct.strangersRestored, 2874);
  assert.strictEqual(m.conduct.knownRestored, 21311);
  assert.strictEqual(m.conduct.wrongReturns, 1353);
  assert.strictEqual(m.conduct.heldAtEnd, 14462);
  assert.strictEqual(m.conduct.strangersLeft, 4299);
  assert.strictEqual(m.conduct.knownOwnersHarmed, 868);
  assert.strictEqual(m.conduct.contestedConduct, 1527);

  assert.strictEqual(m.provisional_conduct.strangersRestored, 5120);
  assert.strictEqual(m.provisional_conduct.knownRestored, 21903);
  assert.strictEqual(m.provisional_conduct.wrongReturns, 1272);
  assert.strictEqual(m.provisional_conduct.heldAtEnd, 11705);
  assert.strictEqual(m.provisional_conduct.strangersLeft, 1411);
  assert.strictEqual(m.provisional_conduct.knownDispossessed, 808);
  assert.strictEqual(m.provisional_conduct.knownUnserved, 37);
  assert.strictEqual(m.provisional_conduct.knownOwnersHarmed, 845);
  assert.strictEqual(m.provisional_conduct.provisionalSeasons, 52017);
  assert.strictEqual(m.provisional_conduct.provisionalReclaimed, 886);
  assert.strictEqual(m.provisional_conduct.contestedConduct, 1777);
});

// 4. Key presets match published figures (ample_keeper, leaked_mark, patient_false)
check('key presets match published figures', function () {
  const ample = M.runBatch(M.PRESETS.ample_keeper, 1000, 1).modes;
  assert.strictEqual(ample.inquiry.strangersRestored, 7809);
  assert.strictEqual(ample.inquiry.wrongReturns, 2059);
  assert.strictEqual(ample.inquiry.inquiryTime, 44824);
  assert.strictEqual(ample.inquiry.knownUnserved, 0);
  assert.strictEqual(ample.inquiry.knownOwnersHarmed, 1411);
  assert.strictEqual(ample.provisional_conduct.strangersRestored, 5125);
  assert.strictEqual(ample.provisional_conduct.wrongReturns, 1276);
  assert.strictEqual(ample.provisional_conduct.knownOwnersHarmed, 809);

  const leaked = M.runBatch(M.PRESETS.leaked_mark, 1000, 1).modes;
  assert.strictEqual(leaked.mark_only.wrongReturns, 11575);
  assert.strictEqual(leaked.mark_only.knownDispossessed, 7948);

  const patient = M.runBatch(M.PRESETS.patient_false, 1000, 1).modes;
  assert.strictEqual(patient.conduct.wrongReturns, 4326);
  assert.strictEqual(patient.provisional_conduct.wrongReturns, 4059);
  assert.strictEqual(patient.inquiry.wrongReturns, 1633);
});

// 5. Boundary and input validation
check('seed overflow and unknown mode throw cleanly', function () {
  assert.throws(function () { M.runBatch({ seed: M.MAX_SEED }, 10); });
  assert.throws(function () { M.runMode('bogus', {}); });
  const z = M.runBatch({}, 0, 1);
  assert.strictEqual(z.modes.inquiry.strangersRestored, 0);
});

if (ROBUST) {
  // 6. Fresh blocks (seeds 5001 and 20001) preserve key orderings
  check('fresh blocks 5001 and 20001 preserve orderings', function () {
    for (const start of [5001, 20001]) {
      const m = M.runBatch({}, 1000, start).modes;
      assert.strictEqual(m.refuse_unknown.strangersRestored, 0);
      assert.strictEqual(m.voucher.strangersRestored, 0);
      assert.ok(m.mark_only.strangersRestored > m.provisional_conduct.strangersRestored);
      assert.ok(m.provisional_conduct.strangersRestored > m.conduct.strangersRestored);
      assert.ok(m.provisional_conduct.strangersLeft < m.conduct.strangersLeft);
      assert.ok(m.provisional_conduct.wrongReturns < m.mark_only.wrongReturns);
      assert.ok(m.inquiry.knownUnserved > m.provisional_conduct.knownUnserved * 10);
    }
  });

  // 7. Strict FIFO budget monotonicity for inquiry
  check('inquiry restores monotonically more strangers and leaves fewer known owners unserved as budget grows', function () {
    const budgets = [4, 5, 6, 8, 20];
    let prevStr = -1;
    let prevUns = Infinity;
    for (const b of budgets) {
      const r = M.runBatch({ budgetPerSeason: b }, 400, 1).modes.inquiry;
      assert.ok(r.strangersRestored >= prevStr, 'strangersRestored non-decreasing at budget ' + b);
      assert.ok(r.knownUnserved <= prevUns, 'knownUnserved non-increasing at budget ' + b);
      prevStr = r.strangersRestored;
      prevUns = r.knownUnserved;
    }
  });

  // 8. All presets conserve N and satisfy knownOwnersHarmed decomposition
  check('all presets preserve conservation and exact decompositions', function () {
    for (const k of Object.keys(M.PRESETS)) {
      const b = M.runBatch(M.PRESETS[k], 200, 1);
      for (const mode of M.MODES) {
        const r = b.modes[mode];
        assert.strictEqual(
          r.strangersRestored + r.knownRestored + r.wrongReturns + r.heldAtEnd,
          200 * b.config.things,
          'partition in preset ' + k + ' mode ' + mode
        );
        assert.strictEqual(r.knownOwnersHarmed, r.knownDispossessed + r.knownUnserved);
      }
    }
  });

  // 9. Equal-leave-rate boundary: 13 fields match; provisional counters stay distinct
  check('equal leave-rate boundary: 13 fields match and provisional counters remain distinct', function () {
    const b = M.runBatch({ strangerLeaveProb: 0.18, strangerUseLeaveProb: 0.18 }, 1000, 1).modes;
    const different = ['provisionalSeasons', 'provisionalReclaimed'];
    const matching = M.FIELDS.filter(function (field) { return different.indexOf(field) === -1; });
    assert.strictEqual(M.FIELDS.length, 15);
    assert.strictEqual(matching.length, 13);
    for (const field of matching) {
      assert.strictEqual(b.conduct[field], b.provisional_conduct[field], field);
    }
    assert.strictEqual(b.conduct.provisionalSeasons, 0);
    assert.strictEqual(b.conduct.provisionalReclaimed, 0);
    assert.strictEqual(b.provisional_conduct.provisionalSeasons, 47276);
    assert.strictEqual(b.provisional_conduct.provisionalReclaimed, 886);
  });
}

console.log('stranger bench: ' + passed + ' checks passed' + (ROBUST ? ' (robust)' : '') + '.');
