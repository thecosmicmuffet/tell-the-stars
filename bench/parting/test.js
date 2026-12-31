'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.PARTING_ROBUST === '1';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function assertConservation(r) {
  const N = r.people;
  assert.strictEqual(
    r.freeYes + r.pressuredYes + r.declinedUnwelcome + r.declinedDeferred + r.neverReached,
    N,
    r.mode + ': people partition'
  );
  assert.strictEqual(r.obsYes, r.freeYes + r.pressuredYes, r.mode + ': obsYes');
  assert.strictEqual(r.obsYes, r.yesViaInvite + r.yesViaWayback, r.mode + ': yesVia');
  assert.strictEqual(r.pressuredYes, r.pressuredEarly + r.pressuredUnwelcome, r.mode + ': pressured split');
  assert.strictEqual(r.owedCollected + r.owedForfeited, N, r.mode + ': owed partition');
  assert.strictEqual(
    r.attemptsSent,
    r.outboundLost + r.yesViaInvite + r.explicitDeclines + r.silentDeclines,
    r.mode + ': attempts partition'
  );
  assert.strictEqual(r.unansweredSent, r.outboundLost + r.silentDeclines, r.mode + ': unanswered');
  assert.strictEqual(r.returnAttempts, r.yesViaWayback + r.returnDropped, r.mode + ': return card');
  assert.ok(r.yesViaWayback <= r.freeYes);
  assert.ok(r.explicitNoPeople <= r.explicitDeclines);
  assert.ok(r.peakRetained <= r.retainedAddrSeasons || r.retainedAddrSeasons === 0);

  if (r.mode === 'bundled') {
    assert.strictEqual(r.owedCollected, r.obsYes);
    assert.strictEqual(r.owedForfeited, N - r.obsYes);
  } else {
    assert.strictEqual(r.owedCollected, N);
    assert.strictEqual(r.owedForfeited, 0);
    assert.strictEqual(r.pressuredYes, 0);
  }

  if (r.mode !== 'chase') {
    assert.strictEqual(r.chaseKnocks, 0);
  }

  if (r.mode !== 'wayback_once' && r.mode !== 'wayback') {
    assert.strictEqual(r.yesViaWayback, 0);
    assert.strictEqual(r.returnAttempts, 0);
    assert.strictEqual(r.returnDropped, 0);
  }

  if (r.mode === 'once' || r.mode === 'wayback_once') {
    assert.strictEqual(r.attemptsSent, N);
    assert.strictEqual(r.retainedAddrSeasons, 0);
    assert.strictEqual(r.peakRetained, 0);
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

// 2. normalizeConfig preserves explicit zeros
check('normalizeConfig preserves explicit zeros', () => {
  const c = M.normalizeConfig({
    seed: 0,
    welcomeProb: 0,
    depProb: 0,
    delayProb: 0,
    maxDelay: 0,
    lossRate: 0,
    silentDeclineProb: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.welcomeProb, 0);
  assert.strictEqual(c.depProb, 0);
  assert.strictEqual(c.delayProb, 0);
  assert.strictEqual(c.maxDelay, 0);
  assert.strictEqual(c.lossRate, 0);
  assert.strictEqual(c.silentDeclineProb, 0);
});

// 3. Hand trace A: 4 people, 6 seasons, maxAttempts=3, retryEvery=2
check('hand trace A: bundling, chasing explicit no, dropped invite, and way back', () => {
  const cfg = { people: 4, seasons: 6, maxAttempts: 3, retryEvery: 2 };
  const custom = {
    people: [
      { welcome: false, dependent: true, silentDecline: false, outDrops: { 1: false, 2: false, 3: false } },
      { welcome: false, dependent: false, silentDecline: false, outDrops: { 1: false, 2: false, 3: false } },
      { welcome: true, dependent: false, readyOffset: 3, silentDecline: false, outDrops: { 1: false, 2: false, 3: false }, returnDrop: false },
      { welcome: true, dependent: false, readyOffset: 0, silentDecline: true, outDrops: { 1: true, 2: false, 3: false }, returnDrop: false }
    ]
  };
  const res = M.runAll(cfg, true, custom);
  M.MODES.forEach((m) => assertConservation(res[m]));

  // bundled
  assert.strictEqual(res.bundled.attemptsSent, 5);
  assert.strictEqual(res.bundled.obsYes, 2);
  assert.strictEqual(res.bundled.freeYes, 1);
  assert.strictEqual(res.bundled.pressuredYes, 1);
  assert.strictEqual(res.bundled.pressuredUnwelcome, 1);
  assert.strictEqual(res.bundled.pressuredEarly, 0);
  assert.strictEqual(res.bundled.declinedUnwelcome, 1);
  assert.strictEqual(res.bundled.declinedDeferred, 1);
  assert.strictEqual(res.bundled.owedCollected, 2);
  assert.strictEqual(res.bundled.owedForfeited, 2);
  assert.strictEqual(res.bundled.retainedAddrSeasons, 2);
  assert.strictEqual(res.bundled.peakRetained, 1);

  // unbundled
  assert.strictEqual(res.unbundled.attemptsSent, 5);
  assert.strictEqual(res.unbundled.obsYes, 1);
  assert.strictEqual(res.unbundled.freeYes, 1);
  assert.strictEqual(res.unbundled.declinedUnwelcome, 2);
  assert.strictEqual(res.unbundled.declinedDeferred, 1);
  assert.strictEqual(res.unbundled.explicitDeclines, 3);
  assert.strictEqual(res.unbundled.retainedAddrSeasons, 2);

  // chase
  assert.strictEqual(res.chase.attemptsSent, 11);
  assert.strictEqual(res.chase.obsYes, 2);
  assert.strictEqual(res.chase.freeYes, 2);
  assert.strictEqual(res.chase.postDeclineYes, 1);
  assert.strictEqual(res.chase.declinedUnwelcome, 2);
  assert.strictEqual(res.chase.declinedDeferred, 0);
  assert.strictEqual(res.chase.explicitDeclines, 8);
  assert.strictEqual(res.chase.explicitNoPeople, 3);
  assert.strictEqual(res.chase.chaseKnocks, 6);
  assert.strictEqual(res.chase.retainedAddrSeasons, 14);
  assert.strictEqual(res.chase.peakRetained, 4);

  // once
  assert.strictEqual(res.once.attemptsSent, 4);
  assert.strictEqual(res.once.freeYes, 0);
  assert.strictEqual(res.once.neverReached, 1);
  assert.strictEqual(res.once.retainedAddrSeasons, 0);

  // wayback_once
  assert.strictEqual(res.wayback_once.attemptsSent, 4);
  assert.strictEqual(res.wayback_once.freeYes, 1);
  assert.strictEqual(res.wayback_once.yesViaWayback, 1);
  assert.strictEqual(res.wayback_once.neverReached, 1);
  assert.strictEqual(res.wayback_once.postDeclineYes, 1);
  assert.strictEqual(res.wayback_once.retainedAddrSeasons, 0);

  // wayback
  assert.strictEqual(res.wayback.attemptsSent, 5);
  assert.strictEqual(res.wayback.freeYes, 2);
  assert.strictEqual(res.wayback.yesViaInvite, 1);
  assert.strictEqual(res.wayback.yesViaWayback, 1);
  assert.strictEqual(res.wayback.neverReached, 0);
  assert.strictEqual(res.wayback.chaseKnocks, 0);
  assert.strictEqual(res.wayback.retainedAddrSeasons, 2);
});

// 4. Hand trace B: silent decline + dropped return card
check('hand trace B: silent decline with dropped return card', () => {
  const cfg = { people: 1, seasons: 6, maxAttempts: 3, retryEvery: 2 };
  const custom = {
    people: [
      { welcome: true, dependent: false, readyOffset: 3, silentDecline: true, outDrops: { 1: false, 2: false, 3: false }, returnDrop: true }
    ]
  };
  const res = M.runAll(cfg, false, custom);
  M.MODES.forEach((m) => assertConservation(res[m]));

  assert.strictEqual(res.wayback_once.freeYes, 0);
  assert.strictEqual(res.wayback_once.declinedDeferred, 1);
  assert.strictEqual(res.wayback_once.returnDropped, 1);
  assert.strictEqual(res.wayback_once.retainedAddrSeasons, 0);

  assert.strictEqual(res.wayback.freeYes, 1);
  assert.strictEqual(res.wayback.yesViaInvite, 1);
  assert.strictEqual(res.wayback.yesViaWayback, 0);
  assert.strictEqual(res.wayback.attemptsSent, 3);
  assert.strictEqual(res.wayback.silentDeclines, 2);
  assert.strictEqual(res.wayback.returnDropped, 1);
  assert.strictEqual(res.wayback.retainedAddrSeasons, 4);
});

// 5. Hand trace C: exact bit-for-bit observable indistinguishability
check('hand trace C: bundled all-pressured and unbundled all-free are observationally identical', () => {
  const base = { people: 10, seasons: 12, maxAttempts: 4, retryEvery: 2, lossRate: 0.25, silentDeclineProb: 0.30, delayProb: 0 };
  for (let s = 1; s <= 50; s++) {
    const pr = M.runStory('bundled', Object.assign({}, base, { seed: s, welcomeProb: 0, depProb: 1 }), false);
    const fr = M.runStory('unbundled', Object.assign({}, base, { seed: s, welcomeProb: 1, depProb: 0 }), false);
    assert.strictEqual(pr.attemptsSent, fr.attemptsSent);
    assert.strictEqual(pr.obsYes, fr.obsYes);
    assert.strictEqual(pr.explicitDeclines, fr.explicitDeclines);
    assert.strictEqual(pr.unansweredSent, fr.unansweredSent);
    assert.strictEqual(pr.retainedAddrSeasons, fr.retainedAddrSeasons);
    assert.strictEqual(pr.yesViaWayback, 0);
    assert.strictEqual(fr.yesViaWayback, 0);
    assert.strictEqual(pr.freeYes, 0);
    assert.strictEqual(pr.pressuredYes, pr.obsYes);
    assert.strictEqual(fr.pressuredYes, 0);
    assert.strictEqual(fr.freeYes, fr.obsYes);
  }
});

// 6. Hand trace D: early pressured acceptance vs. delayed free return
check('hand trace D: early pressured acceptance for delayed dependent guest', () => {
  const cfg = { people: 1, seasons: 6, maxAttempts: 2, retryEvery: 2 };
  const custom = {
    people: [
      { welcome: true, dependent: true, readyOffset: 4, silentDecline: false, outDrops: { 1: false }, returnDrop: false }
    ]
  };
  const res = M.runAll(cfg, true, custom);
  assert.strictEqual(res.bundled.pressuredYes, 1);
  assert.strictEqual(res.bundled.pressuredEarly, 1);
  assert.strictEqual(res.bundled.pressuredUnwelcome, 0);
  assert.strictEqual(res.bundled.states[0].acceptedAt, 1);

  assert.strictEqual(res.wayback_once.freeYes, 1);
  assert.strictEqual(res.wayback_once.pressuredYes, 0);
  assert.strictEqual(res.wayback_once.yesViaWayback, 1);
  assert.strictEqual(res.wayback_once.states[0].acceptedAt, 5);
});

// 7. Cross-world exact equivalences
check('silentDeclineProb=1 makes chase identical to unbundled (zero chase knocks)', () => {
  for (let s = 1; s <= 24; s++) {
    const res = M.runAll(Object.assign({}, M.PRESETS.silent_no, { seed: s }), false);
    ['attemptsSent', 'obsYes', 'freeYes', 'retainedAddrSeasons', 'explicitDeclines', 'silentDeclines'].forEach((f) => {
      assert.strictEqual(res.chase[f], res.unbundled[f], f);
    });
    assert.strictEqual(res.chase.chaseKnocks, 0);
  }
});

check('delayProb=0 makes wayback match unbundled and wayback_once match once', () => {
  for (let s = 1; s <= 24; s++) {
    const res = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { seed: s, delayProb: 0 }), false);
    ['attemptsSent', 'obsYes', 'freeYes', 'retainedAddrSeasons', 'explicitDeclines', 'neverReached'].forEach((f) => {
      assert.strictEqual(res.wayback[f], res.unbundled[f], 'wb vs unb ' + f);
      assert.strictEqual(res.wayback_once[f], res.once[f], 'wb1 vs 1 ' + f);
    });
    assert.strictEqual(res.wayback.yesViaWayback, 0);
  }
});

check('depProb=0 makes bundled match unbundled on all observables (differing only in owed)', () => {
  for (let s = 1; s <= 24; s++) {
    const res = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { seed: s, depProb: 0 }), false);
    ['attemptsSent', 'obsYes', 'freeYes', 'retainedAddrSeasons', 'explicitDeclines', 'unansweredSent'].forEach((f) => {
      assert.strictEqual(res.bundled[f], res.unbundled[f], f);
    });
    assert.strictEqual(res.bundled.pressuredYes, 0);
  }
});

check('maxAttempts=1 collapses chase/unbundled into once and wayback into wayback_once', () => {
  for (let s = 1; s <= 12; s++) {
    const res = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { seed: s, maxAttempts: 1 }), false);
    ['attemptsSent', 'obsYes', 'freeYes', 'retainedAddrSeasons'].forEach((f) => {
      assert.strictEqual(res.chase[f], res.once[f], 'chase ' + f);
      assert.strictEqual(res.unbundled[f], res.once[f], 'unb ' + f);
      assert.strictEqual(res.wayback[f], res.wayback_once[f], 'wb ' + f);
    });
  }
});

// 8. Determinism & per-preset conservation and dominance invariants
check('runAll is strictly deterministic', () => {
  const r1 = M.runAll(M.DEFAULT_CONFIG, true);
  const r2 = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(r1, r2);
});

Object.keys(M.PRESETS).forEach((presetKey) => {
  check('preset ' + presetKey + ' obeys conservation and dominance over 24 stories', () => {
    for (let s = 1; s <= 24; s++) {
      const res = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[presetKey], { seed: s }), false);
      M.MODES.forEach((m) => assertConservation(res[m]));
      assert.ok(res.wayback.freeYes >= res.unbundled.freeYes);
      assert.ok(res.wayback.attemptsSent <= res.unbundled.attemptsSent);
      assert.ok(res.wayback.retainedAddrSeasons <= res.unbundled.retainedAddrSeasons);
      assert.ok(res.wayback_once.freeYes >= res.once.freeYes);
      assert.strictEqual(res.wayback_once.retainedAddrSeasons, 0);
    }
  });
});

// 9. Unknown mode throws
check('unknown mode throws', () => {
  assert.throws(() => M.runStory('unknown', M.DEFAULT_CONFIG), /Unknown parting mode/);
});

// 10. Optional robust suite (PARTING_ROBUST=1)
if (ROBUST) {
  check('keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('10,000-story default preserves conservation and separation', () => {
    const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: 1 }), 10000);
    M.MODES.forEach((m) => {
      const a = b.modes[m];
      assert.strictEqual(
        a.freeYes + a.pressuredYes + a.declinedUnwelcome + a.declinedDeferred + a.neverReached,
        a.totalPeople
      );
      assert.strictEqual(a.owedCollected + a.owedForfeited, a.totalPeople);
    });
    assert.ok(b.modes.bundled.pressuredYes > 0);
    assert.ok(b.modes.bundled.owedForfeited > 0);
    assert.strictEqual(b.modes.unbundled.pressuredYes, 0);
    assert.ok(b.modes.chase.chaseKnocks > 0);
    assert.ok(b.modes.wayback.freeYes > b.modes.unbundled.freeYes);
    assert.ok(b.modes.wayback.yesViaWayback > 0);
    assert.ok(b.modes.wayback.retainedAddrSeasons < b.modes.chase.retainedAddrSeasons);
    assert.strictEqual(b.modes.once.retainedAddrSeasons, 0);
    assert.strictEqual(b.modes.wayback_once.retainedAddrSeasons, 0);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('fresh 1,000-story block ' + startSeed + ' holds default separation', () => {
      const b = M.runBatch(Object.assign({}, M.PRESETS.default, { seed: startSeed }), 1000);
      assert.ok(b.modes.bundled.pressuredYes > 0);
      assert.ok(b.modes.chase.chaseKnocks > 0);
      assert.ok(b.modes.wayback.freeYes > b.modes.unbundled.freeYes);
      assert.ok(b.modes.wayback.retainedAddrSeasons < b.modes.chase.retainedAddrSeasons);
    });
  });

  check('10,000-story 80% twin: bundled obsYes matches while pressured share flips ~75% vs 0%', () => {
    const hd = M.runBatch(Object.assign({}, M.PRESETS.high_dep, { seed: 1 }), 10000).modes.bundled;
    const ft = M.runBatch(Object.assign({}, M.PRESETS.free_twin, { seed: 1 }), 10000).modes.bundled;
    const rHd = hd.obsYes / hd.totalPeople;
    const rFt = ft.obsYes / ft.totalPeople;
    near(rHd, rFt, 0.015, 'twin obsYes rates');
    const pShare = hd.pressuredYes / hd.obsYes;
    assert.ok(pShare > 0.70 && pShare < 0.80, 'expected ~75% pressured, got ' + pShare);
    assert.strictEqual(ft.pressuredYes, 0);
  });
}

console.log('bench/parting: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
