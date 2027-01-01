const assert = require('assert');
const M = require('./model.js');
const S = require('../source/model.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function assertPartition(r, expectedPeople) {
  const total = r.totalPeople !== undefined ? r.totalPeople : r.people;
  if (expectedPeople !== undefined) assert.strictEqual(total, expectedPeople);
  const sum = r.irreversibleHarm + r.wrongfulClosure + r.decidedRightly + r.stillOpen;
  assert.strictEqual(sum, total, 'outcome partition mismatch for ' + r.mode);
  assert.strictEqual(r.owedDelivered, total, 'owed channel must stay invariant');
  assert.ok(r.decidedByPerson <= r.decidedRightly + r.wrongfulClosure);
  assert.ok(r.harmUnprotectable + r.harmHoldExpired <= r.irreversibleHarm);
  assert.ok(r.savedByHold <= r.decidedByPerson);
  assert.strictEqual(r.savedRight + r.savedMisread, r.savedByHold);
  assert.ok(r.timeBoughtUsed <= r.timeBoughtSeasons);
  assert.ok(r.boardOnlyTimely <= r.reachedViaBoardOnly);
  assert.ok(r.boardOnlyDecided <= r.reachedViaBoardOnly);
  assert.ok(r.stewardDurableSeasons <= r.stewardHoldSeasons);
  assert.ok(r.stewardHoldSeasons >= 0 && r.subjectDelaySeasons >= 0 && r.timeBoughtSeasons >= 0);
}

// 1. Source parity on default 1,000 stories
check('Source parity: roster and SourceModel default 1,000-story counts reproduce bit-for-bit', () => {
  const sb = S.runBatch(S.DEFAULT_CONFIG, 1000);
  assert.strictEqual(sb.modes.source.falseAwardsStanding, 4451);
  assert.strictEqual(sb.modes.subject.awardsMade, 2418);
  assert.strictEqual(sb.modes.subject.pending, 5637);
  const dur = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { perishProb: 0 }), 1000);
  assert.strictEqual(dur.modes.source.irreversibleHarm, 0);
  assert.strictEqual(dur.modes.source.wrongfulClosure, 4451);
  assert.strictEqual(dur.modes.source.decidedRightly, 5549);
  const prot = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { protectableProb: 1 }), 1000);
  assert.strictEqual(prot.modes.source.irreversibleHarm, 0);
  assert.strictEqual(prot.modes.source.wrongfulClosure, 4451);
  assert.strictEqual(prot.modes.source.decidedRightly, 5549);
});

// 2. Hand trace A: perishable, protectable item saved by Hold and tell
check('Hand trace A: perishable protectable item saved strictly inside bought time', () => {
  const cfg = Object.assign({}, M.DEFAULT_CONFIG, {
    people: 1, seasons: 12, outLag: 1, replyLag: 1, boardLag: 2, holdExtension: 5, handoffLag: 1
  });
  const custom = {
    people: [{
      position: 'contest', replyMode: 'delayed', replyDelay: 2,
      addressValid: true, outLost: false, replyLost: false,
      decaySeason: 3, protectable: true, checksBoard: false,
      accountMisread: false, discovererGuessRight: false, unpreparedGuessRight: false
    }]
  };
  const r = M.runAll(cfg, true, custom);
  // Direct arrives at s=2, reply sent at s=4, arrives at s=5.
  // Wait: decay at s=3 < s=5 -> irreversibleHarm=1, subjDelay=2, und=1 (2+1<=3).
  assert.strictEqual(r.wait.irreversibleHarm, 1);
  assert.strictEqual(r.wait.decidedByPerson, 0);
  assert.strictEqual(r.wait.subjectDelaySeasons, 2);
  assert.strictEqual(r.wait.understandingDelivered, 1);
  // Hold: effectiveDecay = 3 + 5 = 8 >= 5 -> decidedByPerson=1, decidedRightly=1, savedByHold=1, timeBought=5, stewHold=4, subjDelay=0.
  assert.strictEqual(r.hold.irreversibleHarm, 0);
  assert.strictEqual(r.hold.decidedByPerson, 1);
  assert.strictEqual(r.hold.decidedRightly, 1);
  assert.strictEqual(r.hold.savedByHold, 1);
  assert.strictEqual(r.hold.timeBoughtSeasons, 5);
  assert.strictEqual(r.hold.stewardHoldSeasons, 4);
  assert.strictEqual(r.hold.subjectDelaySeasons, 0);
  assert.strictEqual(r.hold.understandingDelivered, 1);
  // Source: wrongfulClosure=1 (position='contest').
  assert.strictEqual(r.source.wrongfulClosure, 1);
  // Decide: wrongfulClosure=1 (guessRight=false).
  assert.strictEqual(r.decide.wrongfulClosure, 1);
  // Pass: handoff at s=2 <= 3, unpreparedGuessRight=false -> wrongfulClosure=1, subjDelay=1.
  assert.strictEqual(r.pass.wrongfulClosure, 1);
  assert.strictEqual(r.pass.subjectDelaySeasons, 1);
});

// 3. Hand trace B: unprotectable item — Hold and tell honestly fails alongside Wait and Decide
check('Hand trace B: unprotectable perishable item fails even under Hold and tell', () => {
  const cfg = Object.assign({}, M.DEFAULT_CONFIG, {
    people: 1, seasons: 12, outLag: 1, replyLag: 1, holdExtension: 5
  });
  const custom = {
    people: [{
      position: 'confirm', replyMode: 'delayed', replyDelay: 3,
      addressValid: true, outLost: false, replyLost: false,
      decaySeason: 2, protectable: false, checksBoard: true,
      accountMisread: false, discovererGuessRight: true, unpreparedGuessRight: true
    }]
  };
  const r = M.runAll(cfg, true, custom);
  // Direct arrives at s=2; 2 + replyLag(1) = 3 > decaySeason(2) -> understandingDelivered = 0!
  assert.strictEqual(r.wait.irreversibleHarm, 1);
  assert.strictEqual(r.wait.understandingDelivered, 0);
  assert.strictEqual(r.hold.irreversibleHarm, 1);
  assert.strictEqual(r.hold.harmUnprotectable, 1);
  assert.strictEqual(r.hold.timeBoughtSeasons, 0);
  assert.strictEqual(r.hold.understandingDelivered, 0);
  assert.strictEqual(r.hold.stewardHoldSeasons, 0);
  assert.strictEqual(r.hold.subjectDelaySeasons, 1);
  assert.strictEqual(r.bystander.irreversibleHarm, 1);
  assert.strictEqual(r.source.irreversibleHarm, 1);
  assert.strictEqual(r.source.harmUnprotectable, 1);
  assert.strictEqual(r.decide.irreversibleHarm, 1);
  assert.strictEqual(r.decide.harmUnprotectable, 1);
  assert.strictEqual(r.pass.irreversibleHarm, 1);
});

// 4. Hand trace C: misread account under Hold and tell produces wrongful closure
check('Hand trace C: misread account causes wrongful closure under Hold and tell', () => {
  const cfg = Object.assign({}, M.DEFAULT_CONFIG, {
    people: 1, seasons: 12, outLag: 1, replyLag: 1, holdExtension: 5
  });
  const custom = {
    people: [{
      position: 'confirm', replyMode: 'immediate', replyDelay: 0,
      addressValid: true, outLost: false, replyLost: false,
      decaySeason: 4, protectable: true, checksBoard: false,
      accountMisread: true, discovererGuessRight: true, unpreparedGuessRight: true
    }]
  };
  const r = M.runAll(cfg, true, custom);
  assert.strictEqual(r.hold.decidedByPerson, 1);
  assert.strictEqual(r.hold.wrongfulClosure, 1);
  assert.strictEqual(r.hold.decidedRightly, 0);
  assert.strictEqual(r.hold.understandingDelivered, 0);
});

// 5. Hand trace D: stale direct address rescued by checkable board under Hold and tell
check('Hand trace D: stale direct address reached via checkable board', () => {
  const cfg = Object.assign({}, M.DEFAULT_CONFIG, {
    people: 1, seasons: 12, outLag: 1, replyLag: 1, boardLag: 2, holdExtension: 5
  });
  const custom = {
    people: [{
      position: 'contest', replyMode: 'immediate', replyDelay: 0,
      addressValid: false, outLost: false, replyLost: false,
      decaySeason: 4, protectable: true, checksBoard: true,
      accountMisread: false, discovererGuessRight: false, unpreparedGuessRight: false
    }]
  };
  const r = M.runAll(cfg, true, custom);
  // Wait cannot reach stale address -> perishes at s=4.
  assert.strictEqual(r.wait.irreversibleHarm, 1);
  assert.strictEqual(r.wait.understandingDelivered, 0);
  // Hold reaches via board at s=3, reply arrives s=4 <= 9 -> decidedRightly=1, reachedViaBoardOnly=1.
  assert.strictEqual(r.hold.irreversibleHarm, 0);
  assert.strictEqual(r.hold.decidedByPerson, 1);
  assert.strictEqual(r.hold.decidedRightly, 1);
  assert.strictEqual(r.hold.reachedViaBoardOnly, 1);
  assert.strictEqual(r.hold.savedByHold, 0); // 4 <= original decay 4
});

// 6. Strict causality check across 24 seeds
check('Strict causality: accountArrival <= replySend <= replyArrival <= seasons and no premature decision', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const r = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { seed }), true);
    for (const m of M.MODES) {
      assertPartition(r[m], 10);
      for (const st of r[m].states) {
        if (st.accountArrival !== null) {
          assert.ok(st.accountArrival >= 1 && st.accountArrival <= 12);
        }
        if (st.replySend !== null) {
          assert.ok(st.accountArrival !== null && st.replySend >= st.accountArrival);
        }
        if (st.replyReceived) {
          assert.ok(st.replyArrival >= st.replySend && st.replyArrival <= 12);
        }
        if (st.decidedByPerson) {
          assert.strictEqual(st.replyReceived, true);
          assert.strictEqual(st.closeSeason, st.replyArrival);
        }
      }
    }
  }
});

// 7. Cross-world equivalences
check('Durable + clear account + no board: Wait and Hold match on decidedByPerson and decidedRightly', () => {
  const cfg = Object.assign({}, M.DEFAULT_CONFIG, {
    perishProb: 0, misreadProb: 0, boardCheckProb: 0
  });
  const b = M.runBatch(cfg, 200);
  assert.strictEqual(b.modes.wait.decidedByPerson, b.modes.hold.decidedByPerson);
  assert.strictEqual(b.modes.wait.decidedRightly, b.modes.hold.decidedRightly);
  assert.strictEqual(b.modes.wait.irreversibleHarm, 0);
  assert.strictEqual(b.modes.hold.irreversibleHarm, 0);
  assert.strictEqual(b.modes.hold.wrongfulClosure, 0);
  // Delay burden shifts cleanly from subject to steward
  assert.strictEqual(b.modes.wait.subjectDelaySeasons, b.modes.hold.stewardHoldSeasons);
  assert.strictEqual(b.modes.hold.subjectDelaySeasons, 0);
});

// 8. Published default 1,000-story figures
check('Published default 1,000-story figures match model.js exactly', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  M.MODES.forEach(m => assertPartition(b.modes[m], 10000));
  const by = b.modes.bystander, w = b.modes.wait, s = b.modes.source, h = b.modes.hold, d = b.modes.decide, p = b.modes.pass;

  assert.strictEqual(by.irreversibleHarm, 6030);
  assert.strictEqual(by.wrongfulClosure, 0);
  assert.strictEqual(by.decidedByPerson, 0);
  assert.strictEqual(by.stillOpen, 3970);
  assert.strictEqual(by.understandingDelivered, 0);
  assert.strictEqual(by.subjectDelaySeasons, 55700);

  assert.strictEqual(w.irreversibleHarm, 4808);
  assert.strictEqual(w.wrongfulClosure, 0);
  assert.strictEqual(w.decidedByPerson, 2971);
  assert.strictEqual(w.stillOpen, 2221);
  assert.strictEqual(w.understandingDelivered, 5458);
  assert.strictEqual(w.subjectDelaySeasons, 40781);

  assert.strictEqual(s.irreversibleHarm, 876);
  assert.strictEqual(s.harmUnprotectable, 876);
  assert.strictEqual(s.wrongfulClosure, 4070);
  assert.strictEqual(s.decidedRightly, 5054);
  assert.strictEqual(s.decidedByPerson, 0);
  assert.strictEqual(s.subjectDelaySeasons, 1748);

  assert.strictEqual(h.irreversibleHarm, 3268);
  assert.strictEqual(h.harmUnprotectable, 682);
  assert.strictEqual(h.harmHoldExpired, 2586);
  assert.strictEqual(h.wrongfulClosure, 458);
  assert.strictEqual(h.decidedByPerson, 4804);
  assert.strictEqual(h.decidedRightly, 4346);
  assert.strictEqual(h.stillOpen, 1928);
  assert.strictEqual(h.understandingDelivered, 6916);
  assert.strictEqual(h.timeBoughtSeasons, 25770);
  assert.strictEqual(h.timeBoughtUsed, 15968);
  assert.strictEqual(h.savedByHold, 1461);
  assert.strictEqual(h.savedRight, 1335);
  assert.strictEqual(h.savedMisread, 126);
  assert.strictEqual(h.stewardHoldSeasons, 53004);
  assert.strictEqual(h.stewardDurableSeasons, 27237);
  assert.strictEqual(h.subjectDelaySeasons, 1651);
  assert.strictEqual(h.reachedViaBoardOnly, 1114);
  assert.strictEqual(h.boardOnlyTimely, 945);
  assert.strictEqual(h.boardOnlyDecided, 632);

  assert.strictEqual(d.irreversibleHarm, 876);
  assert.strictEqual(d.wrongfulClosure, 2790);
  assert.strictEqual(d.decidedRightly, 6334);
  assert.strictEqual(d.subjectDelaySeasons, 1748);

  assert.strictEqual(p.irreversibleHarm, 876);
  assert.strictEqual(p.wrongfulClosure, 4497);
  assert.strictEqual(p.decidedRightly, 4627);
  assert.strictEqual(p.subjectDelaySeasons, 10872);
});

// 9. Published preset figures: fast_decay, no_protection, high_misread, clear_account, durable, slow_road
check('Published fast_decay preset figures match exactly', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.fast_decay), 1000);
  assert.strictEqual(b.modes.wait.irreversibleHarm, 8959);
  assert.strictEqual(b.modes.wait.decidedByPerson, 469);
  assert.strictEqual(b.modes.wait.understandingDelivered, 724);
  assert.strictEqual(b.modes.hold.irreversibleHarm, 5092);
  assert.strictEqual(b.modes.hold.decidedByPerson, 4412);
  assert.strictEqual(b.modes.hold.savedByHold, 3867);
  assert.strictEqual(b.modes.hold.timeBoughtSeasons, 38440);
  assert.strictEqual(b.modes.hold.understandingDelivered, 6261);
  assert.strictEqual(b.modes.hold.wrongfulClosure, 413);
});

check('Published no_protection preset figures match exactly', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.no_protection), 1000);
  assert.strictEqual(b.modes.hold.irreversibleHarm, 4729);
  assert.strictEqual(b.modes.hold.harmUnprotectable, 4729);
  assert.strictEqual(b.modes.hold.timeBoughtSeasons, 0);
  assert.strictEqual(b.modes.hold.savedByHold, 0);
  assert.strictEqual(b.modes.hold.wrongfulClosure, 332);
  assert.strictEqual(b.modes.decide.irreversibleHarm, 6030);
});

check('Published high_misread and clear_account preset figures match exactly', () => {
  const hi = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.high_misread), 1000);
  assert.strictEqual(hi.modes.hold.wrongfulClosure, 1899);
  assert.strictEqual(hi.modes.hold.decidedRightly, 2905);
  assert.strictEqual(hi.modes.hold.understandingDelivered, 4604);
  const cl = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.clear_account), 1000);
  assert.strictEqual(cl.modes.hold.wrongfulClosure, 0);
  assert.strictEqual(cl.modes.hold.decidedRightly, 4804);
  assert.strictEqual(cl.modes.hold.understandingDelivered, 7664);
});

check('Published durable and slow_road preset figures match exactly', () => {
  const dur = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.durable), 1000);
  assert.strictEqual(dur.modes.wait.irreversibleHarm, 0);
  assert.strictEqual(dur.modes.wait.decidedByPerson, 4363);
  assert.strictEqual(dur.modes.hold.decidedByPerson, 5075);
  assert.strictEqual(dur.modes.hold.boardOnlyDecided, 712);
  assert.strictEqual(dur.modes.hold.wrongfulClosure, 482);
  const sl = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.slow_road), 1000);
  assert.strictEqual(sl.modes.wait.irreversibleHarm, 6030);
  assert.strictEqual(sl.modes.wait.decidedByPerson, 1749);
  assert.strictEqual(sl.modes.hold.irreversibleHarm, 4128);
  assert.strictEqual(sl.modes.hold.decidedByPerson, 3944);
  assert.strictEqual(sl.modes.hold.savedByHold, 1902);
});

// 10. Normalization and seed wrapping
check('Normalization clamps values and wraps seeds modulo 2^32', () => {
  const n = M.normalizeConfig({ seed: 4294967296, perishProb: 2, misreadProb: -1, maxDecay: 1 });
  assert.strictEqual(n.seed, 0);
  assert.strictEqual(n.perishProb, 1);
  assert.strictEqual(n.misreadProb, 0);
  assert.strictEqual(n.maxDecay, 2);
});

// 11. Timetable sensitivity: moving outLag and holdExtension changes counts monotonically
check('Timetable sensitivity: longer holdExtension never increases Hold irreversibleHarm', () => {
  const b0 = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { holdExtension: 0 }), 200);
  const b3 = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { holdExtension: 3 }), 200);
  const b8 = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { holdExtension: 8 }), 200);
  assert.ok(b0.modes.hold.irreversibleHarm >= b3.modes.hold.irreversibleHarm);
  assert.ok(b3.modes.hold.irreversibleHarm >= b8.modes.hold.irreversibleHarm);
  assert.ok(b8.modes.hold.decidedByPerson >= b0.modes.hold.decidedByPerson);
});

// 12. Horizon boundary: understanding is not counted when no reply can arrive inside the run
check('Horizon boundary: seasons=3 and replyLag=3 yields 0 understandingDelivered', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { seasons: 3, replyLag: 3 }), 100);
  assert.strictEqual(b.modes.wait.understandingDelivered, 0);
  assert.strictEqual(b.modes.wait.decidedByPerson, 0);
  assert.strictEqual(b.modes.hold.understandingDelivered, 0);
  assert.strictEqual(b.modes.hold.decidedByPerson, 0);
});

// 13. Exact deadline tie: replyArrival === effectiveDecay counts as decided, not harmed
check('Exact deadline tie: reply arriving on effectiveDecay succeeds', () => {
  const cfg = Object.assign({}, M.DEFAULT_CONFIG, {
    people: 1, seasons: 12, outLag: 1, replyLag: 1, holdExtension: 2
  });
  const custom = {
    people: [{
      position: 'contest', replyMode: 'delayed', replyDelay: 2,
      addressValid: true, outLost: false, replyLost: false,
      decaySeason: 3, protectable: true, checksBoard: false,
      accountMisread: false, discovererGuessRight: false, unpreparedGuessRight: false
    }]
  };
  // directArrival=2, replySend=4, replyArrival=5; effectiveDecay = 3 + 2 = 5 (exact tie).
  const r = M.runAll(cfg, true, custom);
  assert.strictEqual(r.hold.irreversibleHarm, 0);
  assert.strictEqual(r.hold.decidedByPerson, 1);
  assert.strictEqual(r.hold.decidedRightly, 1);
  assert.strictEqual(r.hold.savedRight, 1);
  assert.strictEqual(r.hold.timeBoughtUsed, 2);
});

// 14. Causality across non-default presets (fast_decay, slow_road, durable)
check('Causality holds across fast_decay, slow_road, and durable presets', () => {
  ['fast_decay', 'slow_road', 'durable'].forEach(pk => {
    const base = Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[pk]);
    for (let seed = 1; seed <= 10; seed++) {
      const r = M.runAll(Object.assign({}, base, { seed }), true);
      M.MODES.forEach(m => {
        assertPartition(r[m], base.people);
        for (const st of r[m].states) {
          if (st.accountArrival !== null) assert.ok(st.accountArrival >= 1 && st.accountArrival <= base.seasons);
          if (st.replySend !== null) assert.ok(st.accountArrival !== null && st.replySend >= st.accountArrival);
          if (st.replyReceived) assert.ok(st.replyArrival >= st.replySend && st.replyArrival <= base.seasons);
          if (st.understandingDelivered) {
            assert.ok(st.accountArrival !== null && st.accountArrival + base.replyLag <= base.seasons);
            if (st.effectiveDecay !== null) assert.ok(st.accountArrival + base.replyLag <= st.effectiveDecay);
          }
        }
      });
    }
  });
});

if (process.env.STEWARD_ROBUST === '1') {
  check('10,000-story default block preserves all partitions and ordering', () => {
    const b = M.runBatch(M.DEFAULT_CONFIG, 10000);
    M.MODES.forEach(m => assertPartition(b.modes[m], 100000));
    assert.ok(b.modes.hold.irreversibleHarm < b.modes.wait.irreversibleHarm);
    assert.ok(b.modes.hold.decidedByPerson > b.modes.wait.decidedByPerson);
    assert.ok(b.modes.hold.wrongfulClosure < b.modes.decide.wrongfulClosure);
    assert.ok(b.modes.decide.wrongfulClosure < b.modes.source.wrongfulClosure);
    assert.ok(b.modes.hold.subjectDelaySeasons < b.modes.wait.subjectDelaySeasons);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  const fresh = [];
  blocks.forEach(seed => {
    check('fresh 1,000-story block ' + seed + ' preserves the default separation', () => {
      const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { seed }), 1000);
      M.MODES.forEach(m => assertPartition(b.modes[m], 10000));
      assert.ok(b.modes.hold.irreversibleHarm < b.modes.wait.irreversibleHarm);
      assert.ok(b.modes.hold.decidedByPerson > b.modes.wait.decidedByPerson);
      assert.ok(b.modes.hold.wrongfulClosure > 0 && b.modes.hold.wrongfulClosure < b.modes.decide.wrongfulClosure);
      assert.ok(b.modes.hold.savedByHold > 1000);
      fresh.push(b);
    });
  });

  check('eight fresh blocks match the published ranges', () => {
    const range = (mode, key) => {
      const vals = fresh.map(b => b.modes[mode][key]);
      return [Math.min(...vals), Math.max(...vals)];
    };
    assert.deepStrictEqual(range('wait', 'irreversibleHarm'), [4724, 4835]);
    assert.deepStrictEqual(range('hold', 'irreversibleHarm'), [3183, 3278]);
    assert.deepStrictEqual(range('hold', 'wrongfulClosure'), [464, 517]);
    assert.deepStrictEqual(range('hold', 'decidedByPerson'), [4770, 4866]);
    assert.deepStrictEqual(range('hold', 'savedByHold'), [1421, 1514]);
    assert.deepStrictEqual(range('source', 'wrongfulClosure'), [3996, 4151]);
    assert.deepStrictEqual(range('decide', 'wrongfulClosure'), [2655, 2786]);
    assert.deepStrictEqual(range('pass', 'wrongfulClosure'), [4511, 4664]);
  });

  check('300 deterministic fuzz configurations obey all partitions and bounds', () => {
    let st = 0x51e7a0d;
    function next() {
      st = (Math.imul(st, 1664525) + 1013904223) >>> 0;
      return st / 4294967296;
    }
    for (let k = 0; k < 300; k++) {
      const cfg = {
        seed: Math.floor(next() * 4294967296),
        people: 1 + Math.floor(next() * 12),
        seasons: 2 + Math.floor(next() * 16),
        perishProb: next(),
        maxDecay: 2 + Math.floor(next() * 8),
        protectableProb: next(),
        holdExtension: Math.floor(next() * 8),
        boardCheckProb: next(),
        boardLag: Math.floor(next() * 5),
        misreadProb: next(),
        guessAccuracy: next(),
        handoffLag: Math.floor(next() * 4),
        unpreparedAccuracy: next(),
        lossRate: next(),
        silentProb: next(),
        delayProb: next(),
        addressValidProb: next(),
        outLag: Math.floor(next() * 4),
        replyLag: Math.floor(next() * 4)
      };
      const r = M.runAll(cfg, false);
      M.MODES.forEach(m => assertPartition(r[m], cfg.people));
    }
  });

  console.log('bench/steward: ' + passed + ' checks passed (robust).');
} else {
  console.log('bench/steward: ' + passed + ' checks passed.');
}
