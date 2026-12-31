'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.QUORUM_ROBUST === '1';
let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}
function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}
function assertConservation(r) {
  assert.strictEqual(r.correct, r.correctDeliver + r.correctReturn, r.mode + ' correct split');
  assert.strictEqual(r.correct + r.wrongCopy + r.wrongOrig + r.falseReturn, r.postMessages, r.mode + ' outcome conservation');
  assert.strictEqual(r.lagError + r.steadyError, r.wrongCopy + r.wrongOrig + r.falseReturn, r.mode + ' error conservation');
  assert.ok(r.unquorateCopy >= r.luckyCopy, r.mode + ' lucky subset');
  assert.ok(r.pendingReturn <= r.postMessages, r.mode + ' pending bound');
  assert.ok(r.targetMissingReturn <= r.postMessages, r.mode + ' target-missing bound');
  if (r.mode === 'hold_old' || r.mode === 'return_pending') {
    assert.strictEqual(r.wrongCopy, 0, r.mode + ' wrong copy');
    assert.strictEqual(r.unquorateCopy, 0, r.mode + ' unquorate copy');
    assert.strictEqual(r.luckyCopy, 0, r.mode + ' lucky copy');
  }
  if (r.mode === 'tag_follow') {
    assert.strictEqual(r.acceptedClaims, 0);
    assert.strictEqual(r.rejectedClaims, 0);
    assert.strictEqual(r.pendingReturn, 0);
    assert.strictEqual(r.targetMissingReturn, 0);
  }
}
function trace(custom) {
  const r = M.runAll({ ticks: 24, eventTick: 6, msgEvery: 1 }, true, custom);
  M.MODES.forEach(function (m) { assertConservation(r[m]); });
  return r;
}
const A = { history: 'joint', copyLag: 2, issuerSignDelay: 0, keeperSignDelay: 4, issuerLag: 1, keeperLag: 6, issuerLost: false, keeperLost: false };

// 1. Shared keyed hash sanity.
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

// 2. Configuration normalization.
check('normalizeConfig preserves zeros and orders every range', () => {
  const c = M.normalizeConfig({ seed: 0, copyMinLag: 9, copyMaxLag: 2, signGapMin: 8, signGapMax: 1, issuerMinLag: 7, issuerMaxLag: 3, keeperMinLag: 6, keeperMaxLag: 2, issuerLoss: 2, keeperLoss: -1 });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.copyMaxLag, 9);
  assert.strictEqual(c.signGapMax, 8);
  assert.strictEqual(c.issuerMaxLag, 7);
  assert.strictEqual(c.keeperMaxLag, 6);
  assert.strictEqual(c.issuerLoss, 1);
  assert.strictEqual(c.keeperLoss, 0);
});

// 3. Claim construction binds signer, version, kind, and target.
check('messagePair separates mismatched claims and identifies replay', () => {
  const version = M.messagePair('mismatched_version', 6, 10);
  assert.notStrictEqual(M.claimKey(version[0]), M.claimKey(version[1]));
  const target = M.messagePair('mismatched_target', 6, 10);
  assert.notStrictEqual(M.claimKey(target[0]), M.claimKey(target[1]));
  const replay = M.messagePair('replay', 6, 10);
  assert.strictEqual(replay[0].signatureId, replay[1].signatureId);
  assert.strictEqual(replay[0].signTick, replay[1].signTick);
  assert.strictEqual(replay[0].signer, 'issuer');
  assert.strictEqual(replay[1].signer, 'issuer');
});

// 4. Hand trace A: issuer signs first, copy crosses before the second signature arrives.
check('hand trace A: split joint migration has six stale-origin and nine pending-return messages', () => {
  const r = trace(A);
  assert.strictEqual(r.trial.tCopy, 8);
  assert.strictEqual(r.trial.authoredQuorumTick, 10);
  assert.strictEqual(r.hold_old.firstCompleteTick, 16);
  assert.strictEqual(r.hold_old.postMessages, 19);
  assert.strictEqual(r.hold_old.correct, 13);
  assert.strictEqual(r.hold_old.wrongOrig, 6);
  assert.strictEqual(r.hold_old.wrongCopy, 0);
  assert.strictEqual(r.hold_old.lagError, 6);
  assert.strictEqual(r.hold_old.steadyError, 0);
  assert.strictEqual(r.return_pending.correct, 10);
  assert.strictEqual(r.return_pending.falseReturn, 9);
  assert.strictEqual(r.return_pending.pendingReturn, 9);
  assert.strictEqual(r.any_signature.correct, 16);
  assert.strictEqual(r.any_signature.wrongCopy, 2);
  assert.strictEqual(r.any_signature.falseReturn, 1);
  assert.strictEqual(r.any_signature.unquorateCopy, 8);
  assert.strictEqual(r.any_signature.luckyCopy, 6);
  assert.strictEqual(r.tag_follow.correct, 17);
  assert.strictEqual(r.tag_follow.wrongCopy, 2);
  assert.strictEqual(r.tag_follow.luckyCopy, 6);
});

// 5. Hand trace B: reversing signers and wires leaves quorum-safe results unchanged.
check('hand trace B: keeper-first mirror preserves safe outcomes', () => {
  const a = trace(A);
  const b = trace({ history: 'joint', copyLag: 2, issuerSignDelay: 4, keeperSignDelay: 0, issuerLag: 6, keeperLag: 1, issuerLost: false, keeperLost: false });
  assert.strictEqual(b.trial.signOrder, 'keeper_first');
  ['tag_follow', 'any_signature', 'two_arrivals', 'hold_old', 'return_pending'].forEach(function (m) {
    ['correct', 'wrongCopy', 'wrongOrig', 'falseReturn', 'pendingReturn', 'unquorateCopy', 'luckyCopy', 'lagError', 'steadyError'].forEach(function (k) {
      assert.strictEqual(b[m][k], a[m][k], m + ' ' + k);
    });
  });
  assert.strictEqual(b.issuer_only.correct, a.keeper_only.correct);
  assert.strictEqual(b.keeper_only.correct, a.issuer_only.correct);
});

// 6. Dropped second wire: authored truth moves, local knowledge does not.
check('hand trace C: dropped keeper wire separates authored quorum from local quorum', () => {
  const r = trace(Object.assign({}, A, { keeperLost: true }));
  assert.strictEqual(r.trial.authoredQuorumTick, 10);
  assert.strictEqual(r.hold_old.firstCompleteTick, Infinity);
  assert.strictEqual(r.hold_old.correct, 4);
  assert.strictEqual(r.hold_old.wrongOrig, 15);
  assert.strictEqual(r.hold_old.lagError, 7);
  assert.strictEqual(r.hold_old.steadyError, 8);
  assert.strictEqual(r.return_pending.correct, 1);
  assert.strictEqual(r.return_pending.falseReturn, 18);
  assert.strictEqual(r.return_pending.pendingReturn, 18);
  assert.strictEqual(r.issuer_only.luckyCopy, 15);
  assert.strictEqual(r.issuer_only.wrongCopy, 2);
});

// 7. Different versions are not one claim.
check('hand trace D: mismatched versions never complete a safe quorum', () => {
  const r = trace({ history: 'mismatched_version', copyLag: 0, issuerSignDelay: 0, keeperSignDelay: 4, issuerLag: 0, keeperLag: 0 });
  assert.strictEqual(r.hold_old.correct, 19);
  assert.strictEqual(r.hold_old.acceptedClaims, 0);
  assert.strictEqual(r.return_pending.falseReturn, 19);
  assert.strictEqual(r.two_arrivals.correct, 4);
  assert.strictEqual(r.two_arrivals.wrongCopy, 15);
  assert.strictEqual(r.any_signature.wrongCopy, 19);
  assert.strictEqual(r.hold_old.finalClaims.length, 2);
  assert.ok(r.hold_old.finalClaims.every(function (c) { return !c.complete; }));
});

// 8. Same version with different targets is also not one claim.
check('hand trace E: mismatched targets defeat two-arrival counting', () => {
  const r = trace({ history: 'mismatched_target', copyLag: 0, issuerSignDelay: 4, keeperSignDelay: 0, issuerLag: 0, keeperLag: 0 });
  assert.strictEqual(r.hold_old.correct, 19);
  assert.strictEqual(r.return_pending.falseReturn, 19);
  assert.strictEqual(r.two_arrivals.correct, 4);
  assert.strictEqual(r.two_arrivals.wrongCopy, 15);
  assert.strictEqual(r.any_signature.correct, 4);
  assert.strictEqual(r.any_signature.wrongCopy, 15);
  assert.strictEqual(r.hold_old.finalClaims.length, 2);
});

// 9. Replaying one signature does not supply the other signer.
check('hand trace F: duplicate signature is deduplicated by signature id', () => {
  const r = trace({ history: 'replay', copyLag: 0, issuerSignDelay: 0, keeperSignDelay: 4, issuerLag: 0, keeperLag: 4 });
  assert.strictEqual(r.trial.issuerSignTick, r.trial.keeperSignTick);
  assert.strictEqual(r.trial.issuerSignTick, r.trial.messages[0].signTick);
  assert.strictEqual(r.trial.keeperSignTick, r.trial.messages[1].signTick);
  assert.strictEqual(r.trial.signOrder, 'simultaneous');
  assert.strictEqual(r.trial.authoredQuorumTick, Infinity);
  assert.strictEqual(r.hold_old.duplicateSignatures, 1);
  assert.strictEqual(r.hold_old.finalClaims.length, 1);
  assert.deepStrictEqual(r.hold_old.finalClaims[0].signers, ['issuer']);
  assert.strictEqual(r.hold_old.finalClaims[0].complete, false);
  assert.strictEqual(r.hold_old.correct, 19);
  assert.strictEqual(r.two_arrivals.wrongCopy, 15);
  assert.strictEqual(r.issuer_only.wrongCopy, 19);
  assert.strictEqual(r.keeper_only.correct, 19);
});

// 10. A stranger cannot supply standing or force a pending return by itself.
check('hand trace G: stranger signature is invalid and cannot pend alone', () => {
  const r = trace({ history: 'stranger_claim', copyLag: 0, issuerSignDelay: 0, keeperSignDelay: 4, issuerLag: 0, keeperLag: 0 });
  assert.strictEqual(r.hold_old.invalidSignatures, 1);
  assert.strictEqual(r.hold_old.correct, 19);
  assert.strictEqual(r.return_pending.correct, 4);
  assert.strictEqual(r.return_pending.pendingReturn, 15);
  assert.strictEqual(r.issuer_only.correct, 19);
  assert.strictEqual(r.any_signature.wrongCopy, 19);
  assert.strictEqual(r.two_arrivals.wrongCopy, 15);
  const strangerOnly = M.runTrial('return_pending', { ticks: 24, eventTick: 6, msgEvery: 1 }, true, Object.assign({}, r.trial, {
    messages: r.trial.messages.filter(function (m) { return m.signer === 'stranger'; })
  }));
  assert.strictEqual(strangerOnly.invalidSignatures, 1);
  assert.strictEqual(strangerOnly.correct, 19);
  assert.strictEqual(strangerOnly.pendingReturn, 0);
  assert.strictEqual(strangerOnly.falseReturn, 0);
});

// 11. Split revocation has the same quorum rule as split issue.
check('hand trace H: split retirement does not revoke early under safe policies', () => {
  const r = trace(Object.assign({}, A, { history: 'retire' }));
  assert.strictEqual(r.hold_old.correct, 13);
  assert.strictEqual(r.hold_old.correctReturn, 9);
  assert.strictEqual(r.hold_old.wrongOrig, 6);
  assert.strictEqual(r.return_pending.correct, 16);
  assert.strictEqual(r.return_pending.falseReturn, 3);
  assert.strictEqual(r.return_pending.pendingReturn, 9);
  assert.strictEqual(r.any_signature.falseReturn, 3);
  assert.strictEqual(r.tag_follow.wrongCopy, 17);
  assert.strictEqual(r.hold_old.firstCompleteTick, Infinity);
  assert.strictEqual(r.hold_old.series[14].authorization, 'partial');
  assert.strictEqual(r.hold_old.series[15].authorization, 'complete');
  assert.strictEqual(r.hold_old.series[15].quorum, 'none');
  assert.strictEqual(r.hold_old.series[15].truth, null);
  assert.strictEqual(r.return_pending.series[15].authorization, 'complete');
});

// 12. Complete authorization does not manufacture a missing target.
check('hand trace I: quorum before copy returns while the target is missing', () => {
  const r = trace(Object.assign({}, A, { copyLag: 12 }));
  assert.strictEqual(r.trial.tCopy, 18);
  assert.strictEqual(r.hold_old.firstCompleteTick, 16);
  assert.strictEqual(r.hold_old.targetMissingReturn, 2);
  assert.strictEqual(r.hold_old.falseReturn, 2);
  assert.strictEqual(r.hold_old.wrongOrig, 6);
  assert.strictEqual(r.hold_old.correct, 11);
  assert.strictEqual(r.return_pending.targetMissingReturn, 2);
  assert.strictEqual(r.return_pending.pendingReturn, 9);
});

// 13. Shelf copy has no claim and no pending state.
check('shelf copy leaves every non-tag policy on the original', () => {
  const r = trace({ history: 'shelf_copy', copyLag: 0, issuerSignDelay: 0, keeperSignDelay: 4, issuerLag: 0, keeperLag: 0 });
  M.MODES.filter(function (m) { return m !== 'tag_follow'; }).forEach(function (m) {
    assert.strictEqual(r[m].correct, 19, m);
    assert.strictEqual(r[m].partialTicks, 0, m);
  });
  assert.strictEqual(r.tag_follow.wrongCopy, 19);
});

// 14. Simultaneous arrivals have a declared deterministic wire-order tie break.
check('simultaneous unsafe arrivals use issuer-wire then keeper-wire order', () => {
  const r = trace({ history: 'mismatched_target', copyLag: 0, issuerSignDelay: 0, keeperSignDelay: 0, issuerLag: 0, keeperLag: 0 });
  assert.strictEqual(r.trial.signOrder, 'simultaneous');
  assert.strictEqual(r.any_signature.correct, 19);
  assert.strictEqual(r.two_arrivals.correct, 19);
  assert.strictEqual(r.hold_old.correct, 19);
});

// 15. Every preset obeys conservation and the safe-copy invariant.
Object.keys(M.PRESETS).forEach(function (preset) {
  check('preset ' + preset + ' obeys conservation over 24 trials', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const r = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[preset], { seed: seed }), false);
      M.MODES.forEach(function (m) { assertConservation(r[m]); });
    }
  });
});

// 16. Determinism.
check('runAll and runBatch are strictly deterministic', () => {
  assert.deepStrictEqual(M.runAll(M.DEFAULT_CONFIG, true), M.runAll(M.DEFAULT_CONFIG, true));
  assert.deepStrictEqual(M.runBatch(M.DEFAULT_CONFIG, 24), M.runBatch(M.DEFAULT_CONFIG, 24));
});

// 17. Matrix shape and ranges.
check('runMatrix returns nine histories and seven modes in range', () => {
  const mx = M.runMatrix(M.DEFAULT_CONFIG, 10);
  M.HISTORIES.forEach(function (h) {
    M.MODES.forEach(function (m) {
      assert.ok(mx.matrix[h][m] >= 0 && mx.matrix[h][m] <= 100);
    });
  });
});

// 18. Unknown mode fails explicitly.
check('unknown mode throws', () => {
  assert.throws(() => M.runTrial('unknown', M.DEFAULT_CONFIG), /Unknown quorum mode/);
});

// 19. Exact published default ensemble, seeds 1 through 1000.
check('default 1,000-trial ensemble matches every published count', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  assert.deepStrictEqual(b.histCounts, { shelf_copy: 127, joint: 97, issuer_only: 107, keeper_only: 111, stranger_claim: 125, mismatched_version: 120, mismatched_target: 101, replay: 112, retire: 100 });
  assert.strictEqual(b.copyBeforeQuorumTrials, 61);
  assert.strictEqual(b.quorumBeforeCopyTrials, 9);
  const expected = {
    tag_follow: [7110, 32626, 264, 0, 0, 0, 33755, 1129, 3296, 29594],
    any_signature: [18771, 19545, 595, 1089, 0, 976, 20434, 889, 2438, 18791],
    issuer_only: [24658, 13096, 1594, 652, 0, 578, 13574, 478, 1735, 13607],
    keeper_only: [27793, 10205, 1569, 433, 0, 394, 10616, 411, 1452, 10755],
    two_arrivals: [27945, 9368, 2568, 119, 0, 119, 9368, 0, 1063, 10992],
    hold_old: [37415, 0, 2568, 17, 0, 17, 0, 0, 961, 1624],
    return_pending: [16678, 0, 595, 22727, 23730, 17, 0, 0, 2620, 20702]
  };
  const fields = ['correct', 'wrongCopy', 'wrongOrig', 'falseReturn', 'pendingReturn', 'targetMissingReturn', 'unquorateCopy', 'luckyCopy', 'lagError', 'steadyError'];
  M.MODES.forEach(function (m) {
    assert.strictEqual(b.modes[m].postMessages, 40000, m + ' denominator');
    fields.forEach(function (k, i) { assert.strictEqual(b.modes[m][k], expected[m][i], m + ' ' + k); });
    assert.strictEqual(b.modes[m].lossTrials, 215, m + ' loss trials');
    near(b.modes[m].avgPartialTicks, 23.73, 1e-12, m + ' partial ticks');
  });
  const pending = { old: 0, moved: 0, retired: 0, holdCorrect: 0, returnCorrect: 0, movedBothWrong: 0 };
  let outsidePending = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const c = Object.assign({}, M.DEFAULT_CONFIG, { seed: seed });
    const trial = M.buildTrial(c, null);
    const h = M.runTrial('hold_old', c, true, trial);
    const p = M.runTrial('return_pending', c, true, trial);
    for (let i = 0; i < p.series.length; i++) {
      const pr = p.series[i];
      const hr = h.series[i];
      if (!pr.isPost) continue;
      if (pr.reason === 'pending') {
        if (pr.truth === 0) pending.old++;
        else if (pr.truth === 1) pending.moved++;
        else if (pr.truth === null) pending.retired++;
        if (hr.dest === hr.truth) pending.holdCorrect++;
        if (pr.dest === pr.truth) pending.returnCorrect++;
        if (pr.truth === 1 && hr.dest !== hr.truth && pr.dest !== pr.truth) pending.movedBothWrong++;
      } else {
        outsidePending++;
        assert.strictEqual(hr.dest, pr.dest, 'outside pending destination at seed ' + seed + ' tick ' + pr.tick);
        assert.strictEqual(hr.outcome, pr.outcome, 'outside pending outcome at seed ' + seed + ' tick ' + pr.tick);
      }
    }
  }
  assert.deepStrictEqual(pending, { old: 21757, moved: 953, retired: 1020, holdCorrect: 21757, returnCorrect: 1020, movedBothWrong: 953 });
  assert.strictEqual(outsidePending, 16270);
});

// 20. Published rounded percentages follow from the exact counts.
check('published one-decimal percentages match the default counts', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  const expected = { tag_follow: 17.8, any_signature: 46.9, issuer_only: 61.6, keeper_only: 69.5, two_arrivals: 69.9, hold_old: 93.5, return_pending: 41.7 };
  M.MODES.forEach(function (m) {
    assert.strictEqual(Number(b.modes[m].pctCorrect.toFixed(1)), expected[m], m);
  });
  assert.strictEqual(Number(b.modes.return_pending.pctFalseReturn.toFixed(1)), 56.8);
  assert.strictEqual(Number(b.modes.return_pending.pctPendingReturn.toFixed(1)), 59.3);
});

// 21. Seed wraparound follows the shared uint32 hash.
check('uint32 seed wraparound is deterministic', () => {
  assert.strictEqual(M.keyed(4294967295, 7, 9), M.keyed(-1, 7, 9));
  assert.strictEqual(M.keyed(4294967296, 7, 9), M.keyed(0, 7, 9));
  const a = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { seed: 4294967296 }), true);
  const b = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { seed: 0 }), true);
  assert.deepStrictEqual(a.trial, b.trial);
  M.MODES.forEach(function (m) {
    const aa = Object.assign({}, a[m]);
    const bb = Object.assign({}, b[m]);
    delete aa.config;
    delete bb.config;
    assert.deepStrictEqual(aa, bb, m);
  });
});

// 22. Message spacing preserves denominators and conservation.
check('msgEvery spaces post-event messages without changing safety', () => {
  for (let every = 1; every <= 7; every++) {
    const r = M.runAll({ ticks: 50, eventTick: 11, msgEvery: every, history: 'joint', signOrder: 'issuer_first', copyMinLag: 0, copyMaxLag: 8, signGapMin: 1, signGapMax: 6, issuerMinLag: 0, issuerMaxLag: 8, keeperMinLag: 0, keeperMaxLag: 8, issuerLoss: 0.2, keeperLoss: 0.2, seed: 40 + every }, true);
    M.MODES.forEach(function (m) {
      assertConservation(r[m]);
      assert.strictEqual(r[m].postMessages, Math.floor((50 - 11) / every) + 1);
    });
  }
});

// 23. Loss extremes are explicit and deterministic.
check('zero and total loss extremes preserve safe invariants', () => {
  [0, 1].forEach(function (loss) {
    const r = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { history: 'joint', issuerLoss: loss, keeperLoss: loss, seed: 91 }), true);
    M.MODES.forEach(function (m) { assertConservation(r[m]); });
    assert.strictEqual(r.trial.messages.every(function (m) { return m.lost === (loss === 1); }), true);
  });
});

if (ROBUST) {
  check('robust: keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    near(sum / 600000, 0.5, 0.005);
  });

  check('robust: 10,000 default trials keep both safe policies at zero wrong copy', () => {
    const b = M.runBatch(M.DEFAULT_CONFIG, 10000);
    ['hold_old', 'return_pending'].forEach(function (m) {
      assert.strictEqual(b.modes[m].postMessages, 400000);
      assert.strictEqual(b.modes[m].wrongCopy, 0);
      assert.strictEqual(b.modes[m].unquorateCopy, 0);
      assert.strictEqual(b.modes[m].luckyCopy, 0);
    });
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach(function (start) {
    check('robust: fresh 1,000-trial block ' + start + ' preserves safety and conservation', () => {
      const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { seed: start }), 1000);
      M.MODES.forEach(function (m) {
        const a = b.modes[m];
        assert.strictEqual(a.correct + a.wrongCopy + a.wrongOrig + a.falseReturn, a.postMessages);
        assert.strictEqual(a.lagError + a.steadyError, a.wrongCopy + a.wrongOrig + a.falseReturn);
      });
      assert.strictEqual(b.modes.hold_old.wrongCopy, 0);
      assert.strictEqual(b.modes.return_pending.wrongCopy, 0);
      assert.strictEqual(b.modes.hold_old.unquorateCopy, 0);
      assert.strictEqual(b.modes.return_pending.unquorateCopy, 0);
    });
  });

  check('robust: 500 deterministic fuzz configurations preserve all invariants', () => {
    for (let i = 0; i < 500; i++) {
      const seed = 100000 + i * 17;
      const ticks = 20 + Math.floor(M.keyed(seed, 1, 81) * 51);
      const eventTick = 3 + Math.floor(M.keyed(seed, 2, 82) * Math.min(12, ticks - 2));
      const cfg = {
        seed: seed,
        ticks: ticks,
        eventTick: eventTick,
        msgEvery: 1 + Math.floor(M.keyed(seed, 3, 83) * 5),
        history: M.HISTORIES[Math.floor(M.keyed(seed, 4, 84) * M.HISTORIES.length)],
        signOrder: M.SIGN_ORDERS[Math.floor(M.keyed(seed, 5, 85) * M.SIGN_ORDERS.length)],
        copyMinLag: 0,
        copyMaxLag: Math.floor(M.keyed(seed, 6, 86) * 12),
        signGapMin: 0,
        signGapMax: Math.floor(M.keyed(seed, 7, 87) * 10),
        issuerMinLag: 0,
        issuerMaxLag: Math.floor(M.keyed(seed, 8, 88) * 12),
        keeperMinLag: 0,
        keeperMaxLag: Math.floor(M.keyed(seed, 9, 89) * 12),
        issuerLoss: M.keyed(seed, 10, 90),
        keeperLoss: M.keyed(seed, 11, 91)
      };
      const r = M.runAll(cfg, true);
      M.MODES.forEach(function (m) {
        assertConservation(r[m]);
        if (m === 'hold_old' || m === 'return_pending') {
          r[m].series.forEach(function (row) {
            if (row.isPost && row.dest === 1) {
              assert.strictEqual(row.quorum, 'complete', m + ' series quorum');
              assert.strictEqual(row.truth, 1, m + ' series truth');
            }
          });
        }
      });
    }
  });

  check('robust: 100 signer-wire mirrors preserve quorum-safe outcomes', () => {
    for (let i = 0; i < 100; i++) {
      const history = i % 2 === 0 ? 'joint' : 'retire';
      const a = { history: history, copyLag: i % 9, issuerSignDelay: i % 5, keeperSignDelay: (i * 3) % 7, issuerLag: (i * 2) % 8, keeperLag: (i * 5) % 9, issuerLost: i % 11 === 0, keeperLost: i % 13 === 0 };
      const b = { history: history, copyLag: a.copyLag, issuerSignDelay: a.keeperSignDelay, keeperSignDelay: a.issuerSignDelay, issuerLag: a.keeperLag, keeperLag: a.issuerLag, issuerLost: a.keeperLost, keeperLost: a.issuerLost };
      const ra = trace(a);
      const rb = trace(b);
      ['hold_old', 'return_pending'].forEach(function (m) {
        ['correct', 'correctDeliver', 'correctReturn', 'wrongCopy', 'wrongOrig', 'falseReturn', 'targetMissingReturn', 'pendingReturn', 'unquorateCopy', 'luckyCopy', 'lagError', 'steadyError', 'partialTicks'].forEach(function (k) {
          assert.strictEqual(rb[m][k], ra[m][k], 'mirror ' + i + ' ' + m + ' ' + k);
        });
      });
    }
  });

  check('robust: 10,000 instant joint trials never deliver safe policies before local quorum', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.instant, { history: 'joint', seed: 1 }), 10000);
    ['hold_old', 'return_pending'].forEach(function (m) {
      assert.strictEqual(b.modes[m].wrongCopy, 0);
      assert.strictEqual(b.modes[m].unquorateCopy, 0);
      assert.strictEqual(b.modes[m].steadyError, 0);
    });
  });
}

console.log('bench/quorum: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
