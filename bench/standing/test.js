'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.STANDING_ROBUST === '1';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r) {
  const errors = r.misdeliverCopy + r.misdeliverOrig + r.falseReturn;
  assert.strictEqual(r.correct, r.correctDeliver + r.correctReturn);
  assert.strictEqual(r.correct + errors, r.postMessages);
  assert.strictEqual(r.lagError + r.steadyError, errors);
  assert.strictEqual(r.uninvitedHit, r.misdeliverCopyUninvited + r.luckyTagHit);
  assert.ok(r.targetMissingReturn <= r.falseReturn);
  if (r.mode.indexOf('tag_') === 0) {
    assert.strictEqual(r.rejectedClaims, 0);
    assert.strictEqual(r.acceptedClaims, 0);
    assert.strictEqual(r.targetMissingReturn, 0);
  } else {
    assert.strictEqual(r.uninvitedHit, 0);
    assert.strictEqual(r.luckyTagHit, 0);
    assert.strictEqual(r.misdeliverCopyUninvited, 0);
    assert.ok(r.acceptedClaims + r.rejectedClaims <= 1);
  }
  if (r.history === 'shelf_copy') {
    assert.strictEqual(r.rejectedClaims, 0);
    assert.strictEqual(r.acceptedClaims, 0);
    assert.strictEqual(r.invLost, false);
    assert.strictEqual(r.crossingTicks, 0);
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

// 2. normalizeConfig preserves explicit zeros and clamps min <= max
check('normalizeConfig preserves zeros and enforces lag ordering', () => {
  const c = M.normalizeConfig({
    seed: 0,
    copyMinLag: 10,
    copyMaxLag: 4,
    invMinLag: 0,
    invMaxLag: 0,
    invLoss: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.copyMinLag, 10);
  assert.strictEqual(c.copyMaxLag, 10);
  assert.strictEqual(c.invMinLag, 0);
  assert.strictEqual(c.invMaxLag, 0);
  assert.strictEqual(c.invLoss, 0);
});

// 3. Hand trace A: joint migration, copy arrives before invitation
check('hand trace A: copy beats invitation on joint migration', () => {
  const cfg = { ticks: 20, eventTick: 6, msgEvery: 1, norm: 'both' };
  const res = M.runAll(cfg, true, { history: 'joint', copyLag: 2, invLag: 6, invLost: false });
  M.MODES.forEach((m) => assertConservation(res[m]));

  assert.strictEqual(res.both.postMessages, 15);
  assert.strictEqual(res.both.copyBeforeInv, true);
  assert.strictEqual(res.both.invBeforeCopy, false);
  assert.strictEqual(res.both.crossingTicks, 4);
  assert.strictEqual(res.both.misdeliverOrig, 6);
  assert.strictEqual(res.both.correct, 9);
  assert.strictEqual(res.both.lagError, 6);
  assert.strictEqual(res.both.steadyError, 0);
  assert.strictEqual(res.both.acceptedClaims, 1);

  assert.strictEqual(res.tag_newest.misdeliverOrig, 2);
  assert.strictEqual(res.tag_newest.correct, 13);
  assert.strictEqual(res.tag_newest.uninvitedHit, 13);
  assert.strictEqual(res.tag_newest.luckyTagHit, 13);
  assert.strictEqual(res.tag_newest.lagError, 2);
  assert.strictEqual(res.tag_newest.steadyError, 0);

  assert.strictEqual(res.tag_first.misdeliverOrig, 15);
  assert.strictEqual(res.tag_first.correct, 0);

  assert.strictEqual(res.tag_unique.misdeliverOrig, 2);
  assert.strictEqual(res.tag_unique.falseReturn, 13);
});

// 4. Hand trace B: joint migration, invitation arrives before copy
check('hand trace B: invitation beats copy (target missing returns)', () => {
  const cfg = { ticks: 20, eventTick: 6, msgEvery: 1, norm: 'both' };
  const res = M.runAll(cfg, true, { history: 'joint', copyLag: 6, invLag: 2, invLost: false });
  M.MODES.forEach((m) => assertConservation(res[m]));

  assert.strictEqual(res.both.invBeforeCopy, true);
  assert.strictEqual(res.both.crossingTicks, 4);
  assert.strictEqual(res.both.misdeliverOrig, 2);
  assert.strictEqual(res.both.falseReturn, 4);
  assert.strictEqual(res.both.targetMissingReturn, 4);
  assert.strictEqual(res.both.correct, 9);
  assert.strictEqual(res.both.lagError, 6);
  assert.strictEqual(res.both.steadyError, 0);
});

// 5. Hand trace C: retired promise with stray copy
check('hand trace C: retired promise with stray copy', () => {
  const cfg = { ticks: 20, eventTick: 6, msgEvery: 1, norm: 'both' };
  const res = M.runAll(cfg, true, { history: 'retired', copyLag: 2, invLag: 5, invLost: false });
  M.MODES.forEach((m) => assertConservation(res[m]));

  assert.strictEqual(res.both.crossingTicks, 3);
  assert.strictEqual(res.both.misdeliverOrig, 5);
  assert.strictEqual(res.both.correctReturn, 10);
  assert.strictEqual(res.both.correct, 10);
  assert.strictEqual(res.both.steadyError, 0);

  assert.strictEqual(res.tag_newest.misdeliverOrig, 2);
  assert.strictEqual(res.tag_newest.misdeliverCopy, 13);
  assert.strictEqual(res.tag_newest.uninvitedHit, 13);
  assert.strictEqual(res.tag_newest.luckyTagHit, 0);

  assert.strictEqual(res.tag_unique.misdeliverOrig, 2);
  assert.strictEqual(res.tag_unique.correctReturn, 13);
});

// 6. Hand trace D: stranger claim at zero lag
check('hand trace D: stranger claim fools any_invite and tag_newest, rejected by standing', () => {
  const cfg = { ticks: 20, eventTick: 6, msgEvery: 1, norm: 'both' };
  const res = M.runAll(cfg, false, { history: 'stranger_claim', copyLag: 0, invLag: 0, invLost: false });
  M.MODES.forEach((m) => assertConservation(res[m]));

  assert.strictEqual(res.any_invite.misdeliverCopy, 15);
  assert.strictEqual(res.any_invite.acceptedClaims, 1);
  assert.strictEqual(res.any_invite.uninvitedHit, 0);

  assert.strictEqual(res.tag_newest.misdeliverCopy, 15);
  assert.strictEqual(res.tag_newest.uninvitedHit, 15);

  ['issuer', 'keeper', 'both'].forEach((m) => {
    assert.strictEqual(res[m].correct, 15);
    assert.strictEqual(res[m].rejectedClaims, 1);
    assert.strictEqual(res[m].misdeliverCopy, 0);
  });
});

// 7. Hand trace E: issuer_only flips across norms
check('hand trace E: issuer_only flips validity between both and issuer norms', () => {
  const underBoth = M.runAll({ ticks: 20, eventTick: 6, norm: 'both' }, false, { history: 'issuer_only', copyLag: 0, invLag: 0 });
  assert.strictEqual(underBoth.both.correct, 15);
  assert.strictEqual(underBoth.keeper.correct, 15);
  assert.strictEqual(underBoth.issuer.misdeliverCopy, 15);

  const underIssuer = M.runAll({ ticks: 20, eventTick: 6, norm: 'issuer' }, false, { history: 'issuer_only', copyLag: 0, invLag: 0 });
  assert.strictEqual(underIssuer.issuer.correct, 15);
  assert.strictEqual(underIssuer.any_invite.correct, 15);
  assert.strictEqual(underIssuer.both.misdeliverOrig, 15);
  assert.strictEqual(underIssuer.keeper.misdeliverOrig, 15);
});

// 8. Hand trace F: dropped invitation
check('hand trace F: dropped invitation keeps both on slot 0', () => {
  const cfg = { ticks: 20, eventTick: 6, msgEvery: 1, norm: 'both' };
  const res = M.runAll(cfg, false, { history: 'joint', copyLag: 2, invLag: 2, invLost: true });
  M.MODES.forEach((m) => assertConservation(res[m]));

  assert.strictEqual(res.both.invLost, true);
  assert.strictEqual(res.both.crossingTicks, 13);
  assert.strictEqual(res.both.misdeliverOrig, 15);
  assert.strictEqual(res.both.lagError, 15);
  assert.strictEqual(res.both.steadyError, 0);

  assert.strictEqual(res.tag_newest.correct, 13);
  assert.strictEqual(res.tag_newest.luckyTagHit, 13);
});

// 9. Exact 50% half-bound on Shelf vs. Joint pair preset (24 trials, zero lag)
check('pair preset (zero lag) gives exact 50% for tag_first and tag_newest, 0% for tag_unique', () => {
  const b = M.runBatch(M.PRESETS.pair, 24);
  assert.strictEqual(b.modes.tag_first.postMessages, 960);
  assert.strictEqual(b.modes.tag_first.correct, 480);
  assert.strictEqual(b.modes.tag_newest.correct, 480);
  assert.strictEqual(b.modes.tag_newest.uninvitedHit, 960);
  assert.strictEqual(b.modes.tag_newest.luckyTagHit, 480);
  assert.strictEqual(b.modes.tag_unique.correct, 0);
  assert.strictEqual(b.modes.tag_unique.falseReturn, 960);
  ['any_invite', 'issuer', 'keeper', 'both'].forEach((m) => {
    assert.strictEqual(b.modes[m].correct, 960);
  });
});

// 10. Zero-lag matching norm achieves 100% across all 6 histories and 3 norms
check('matching norm reaches 100% at zero lag and zero loss across all histories', () => {
  M.NORMS.forEach((norm) => {
    M.HISTORIES.forEach((h) => {
      const r = M.runTrial(norm, { history: h, norm: norm, copyMinLag: 0, copyMaxLag: 0, invMinLag: 0, invMaxLag: 0, invLoss: 0 }, false);
      assert.strictEqual(r.correct, r.postMessages);
      assert.strictEqual(r.lagError, 0);
      assert.strictEqual(r.steadyError, 0);
    });
  });
});

// 11. Determinism and per-preset conservation
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG, true);
  const r2 = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(r1, r2);
});

Object.keys(M.PRESETS).forEach((presetKey) => {
  check('preset ' + presetKey + ' obeys conservation over 24 trials', () => {
    for (let s = 1; s <= 24; s++) {
      const res = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[presetKey], { seed: s }), false);
      M.MODES.forEach((m) => assertConservation(res[m]));
      assert.strictEqual(res.both.steadyError, 0);
    }
  });
});

// 12. Matrix sanity & unknown mode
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
  assert.throws(() => M.runTrial('unknown', M.DEFAULT_CONFIG), /Unknown standing mode/);
});

// 13. Optional robust suite (STANDING_ROBUST=1)
if (ROBUST) {
  check('keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('10,000-trial pair preset holds exact 50% bound for tag resolvers', () => {
    const b = M.runBatch(M.PRESETS.pair, 10000);
    assert.strictEqual(b.modes.tag_first.correct, 200000);
    assert.strictEqual(b.modes.tag_newest.correct, 200000);
    assert.strictEqual(b.modes.tag_unique.correct, 0);
    assert.strictEqual(b.modes.both.correct, 400000);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('fresh 1,000-trial block ' + startSeed + ' holds mixed standing ordering', () => {
      const b = M.runBatch(Object.assign({}, M.PRESETS.mixed, { seed: startSeed }), 1000);
      assert.strictEqual(b.modes.both.steadyError, 0);
      assert.strictEqual(b.modes.both.uninvitedHit, 0);
      assert.ok(b.modes.both.correct > b.modes.any_invite.correct);
      assert.ok(b.modes.both.correct > b.modes.tag_first.correct);
      assert.ok(b.modes.both.correct > b.modes.tag_newest.correct);
      assert.ok(b.modes.both.correct > b.modes.tag_unique.correct);
      assert.ok(b.modes.tag_newest.misdeliverCopy > 0);
      assert.ok(b.modes.any_invite.misdeliverCopy > 0);
    });
  });

  M.NORMS.forEach((norm) => {
    check('10,000-trial instant preset: ' + norm + ' hits 100% under norm=' + norm, () => {
      const b = M.runBatch(Object.assign({}, M.PRESETS.instant, { norm: norm, seed: 1 }), 10000);
      assert.strictEqual(b.modes[norm].correct, 400000);
    });
  });
}

console.log('bench/standing: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));

