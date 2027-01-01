#!/usr/bin/env node
'use strict';
const assert = require('assert');
const M = require('./model.js');
const Rehearsal = require('../rehearsal/model.js');

const ROBUST = process.env.BEARING_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    console.error('FAIL:', name);
    throw err;
  }
}

function near(a, b, tol, msg) {
  assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' expected ' + b + ' got ' + a);
}

function assertConservation(b) {
  const base = b.rules.until_notice;
  M.RULES.forEach(rule => {
    const r = b.rules[rule];
    assert.strictEqual(r.cases, b.count, rule + ': cases');
    assert.strictEqual(r.travellerCarries + r.stewardCarries, r.unwantedDays, rule + ': carrier conservation');
    assert.strictEqual(r.stewardCarries, r.owedDays, rule + ': steward carries owed');
    assert.ok(r.owedDays <= r.unwantedDays, rule + ': owed <= unwanted');
    assert.ok(r.winsWithinDesired <= r.wins, rule + ': winsWithinDesired <= wins');
    assert.strictEqual(r.wrongfulBlame, r.blamed, rule + ': all blame is wrongful');
    if (rule !== 'change_blames') {
      assert.strictEqual(r.blamed, 0, rule + ': zero blame');
    } else {
      assert.strictEqual(r.blamed, r.storiesWithUnwanted, 'change_blames: blame equals unwanted stories');
    }
    if (rule === 'until_notice' || rule === 'change_blames' || rule === 'change_excused' || rule === 'withdrawal_only') {
      assert.strictEqual(r.staked, base.staked, rule + ': identical physical stakes');
      assert.strictEqual(r.wins, base.wins, rule + ': identical physical wins');
      assert.strictEqual(r.unwantedDays, base.unwantedDays, rule + ': identical unwanted days');
      assert.strictEqual(r.avoidedDays, 0, rule + ': zero avoided days');
    }
    if (rule === 'provisional' || rule === 'ask_again') {
      assert.ok(r.unwantedDays <= base.unwantedDays, rule + ': unwanted <= baseline');
    }
  });
  const d = b.diagnostics;
  assert.strictEqual(d.totalStories, b.count);
  assert.strictEqual(d.withdrewNarrowed + d.privateNarrowed, d.narrowedStories);
  assert.strictEqual(d.rulesDifferStories, base.storiesWithUnwanted);
  assert.strictEqual(d.disagreementDays, base.unwantedDays);
}

// 1. Rehearsal cohort parity: seeds 1..4000 share exact worth0, worth1, grant0, grant1, changed, potential.
check('reproduces Rehearsal 4,000-traveller cohort bit-for-bit', () => {
  const rb = Rehearsal.runBatch({ seed: 1 }, 4000);
  const bb = M.runBatch({ seed: 1 }, 4000);
  assert.strictEqual(bb.diagnostics.changedStories, rb.modes.guard.changed);
  assert.strictEqual(bb.diagnostics.narrowedStories + bb.diagnostics.widenedStories, rb.modes.guard.grantChanges);
  for (let s = 1; s <= 50; s++) {
    const rc = Rehearsal.buildCase({ seed: s });
    const bc = M.buildCase({ seed: s });
    assert.strictEqual(bc.current.worth0, rc.current.worth0);
    assert.strictEqual(bc.current.worth1, rc.current.worth1);
    assert.strictEqual(bc.current.grant0, rc.current.grant0);
    assert.strictEqual(bc.current.grant1, rc.current.grant1);
    assert.strictEqual(bc.current.potential, rc.current.potential);
  }
});

// 2. Unanimous council rule: a rise in valuation never widens the standing grant without asking.
check('a valuation rise never widens the standing grant without a fresh grant', () => {
  const res = M.runCase({ seed: 1, noticeLag: 0 }, {
    history: Array.from({ length: 40 }, () => ({ potential: 1, limit: 3, missing: false })),
    current: { need: true, potential: 3, worth0: 1, worth1: 30 },
    bearing: { noticeDelay: 0, withdrew: false, reachable: true }
  });
  assert.strictEqual(res.caseData.current.grant0, 0);
  assert.strictEqual(res.caseData.current.grant1, 3);
  M.RULES.forEach(rule => {
    assert.strictEqual(res.rules[rule].staked, 0, rule + ': rise alone does not open a zero grant');
  });
});

// 3. Hand trace: pre-notice narrowing with actual withdrawal separates all six rules.
check('hand trace: pre-notice withdrawal separates debt, carrier, blame, provisional cap, and asking', () => {
  const hist = Array.from({ length: 40 }, () => ({ potential: 1, limit: 3, missing: false }));
  const res = M.runCase({ seed: 1, provisionalCap: 1, askCost: 0.1 }, {
    history: hist,
    current: { need: true, potential: 0, worth0: 18, worth1: 1 },
    bearing: { noticeDelay: 4, withdrew: true, reachable: true }
  });
  assert.strictEqual(res.caseData.current.grant0, 3);
  assert.strictEqual(res.caseData.current.grant1, 0);
  assert.strictEqual(res.rules.until_notice.staked, 3);
  assert.strictEqual(res.rules.until_notice.owedDays, 0);
  assert.strictEqual(res.rules.until_notice.travellerCarries, 3);
  assert.strictEqual(res.rules.change_blames.owedDays, 3);
  assert.strictEqual(res.rules.change_blames.wrongfulBlame, 1);
  assert.strictEqual(res.rules.change_excused.owedDays, 3);
  assert.strictEqual(res.rules.change_excused.wrongfulBlame, 0);
  assert.strictEqual(res.rules.withdrawal_only.owedDays, 3);
  assert.strictEqual(res.rules.provisional.staked, 1);
  assert.strictEqual(res.rules.provisional.avoidedDays, 2);
  assert.strictEqual(res.rules.ask_again.staked, 0);
  assert.strictEqual(res.rules.ask_again.avoidedDays, 3);
  near(res.rules.ask_again.askDays, 0.1, 1e-12);
});

// 4. Hand trace: private fall (not withdrawn) splits Sol from Claude.
check('hand trace: private fall without withdrawal splits Sol from Claude', () => {
  const hist = Array.from({ length: 40 }, () => ({ potential: 1, limit: 3, missing: false }));
  const res = M.runCase({ seed: 1 }, {
    history: hist,
    current: { need: true, potential: 0, worth0: 18, worth1: 1 },
    bearing: { noticeDelay: 4, withdrew: false, reachable: true }
  });
  assert.strictEqual(res.rules.change_excused.owedDays, 3);
  assert.strictEqual(res.rules.withdrawal_only.owedDays, 0);
  assert.strictEqual(res.rules.withdrawal_only.travellerCarries, 3);
});

// 5. Hand trace: mid-wager notice (delay = 1) stops day 2 and day 3 stakes.
check('hand trace: mid-wager notice stops subsequent days', () => {
  const hist = Array.from({ length: 40 }, () => ({ potential: 1, limit: 3, missing: false }));
  const res = M.runCase({ seed: 1 }, {
    history: hist,
    current: { need: true, potential: 0, worth0: 18, worth1: 1 },
    bearing: { noticeDelay: 1, withdrew: true, reachable: true }
  });
  assert.strictEqual(res.rules.until_notice.staked, 1);
  assert.strictEqual(res.rules.change_excused.owedDays, 1);
});

// 6. Published default figures reproduce exactly.
check('published default figures (4,000 travellers, seed 1) reproduce exactly', () => {
  const b = M.runBatch(M.PRESETS.default, 4000);
  assertConservation(b);
  assert.strictEqual(b.diagnostics.changedStories, 1358);
  assert.strictEqual(b.diagnostics.narrowedStories, 362);
  assert.strictEqual(b.diagnostics.widenedStories, 203);
  assert.strictEqual(b.diagnostics.withdrewNarrowed, 206);
  assert.strictEqual(b.diagnostics.privateNarrowed, 156);
  assert.strictEqual(b.diagnostics.preNoticeNarrowed, 289);
  assert.strictEqual(b.diagnostics.rulesDifferStories, 264);
  assert.strictEqual(b.diagnostics.disagreementDays, 528);

  const expectRow = (rule, exp) => {
    const r = b.rules[rule];
    Object.keys(exp).forEach(k => {
      if (typeof exp[k] === 'number' && !Number.isInteger(exp[k])) {
        near(r[k], exp[k], 1e-6, rule + '.' + k);
      } else {
        assert.strictEqual(r[k], exp[k], rule + '.' + k);
      }
    });
  };
  expectRow('until_notice', { wins: 778, winsWithinDesired: 697, staked: 5549, unwantedDays: 528, owedDays: 0, travellerCarries: 528, stewardCarries: 0, avoidedDays: 0, wrongfulBlame: 0, askDays: 0, desiredForgone: 142 });
  expectRow('change_blames', { wins: 778, winsWithinDesired: 697, staked: 5549, unwantedDays: 528, owedDays: 528, travellerCarries: 0, stewardCarries: 528, avoidedDays: 0, wrongfulBlame: 264, askDays: 0, desiredForgone: 142 });
  expectRow('change_excused', { wins: 778, winsWithinDesired: 697, staked: 5549, unwantedDays: 528, owedDays: 528, travellerCarries: 0, stewardCarries: 528, avoidedDays: 0, wrongfulBlame: 0, askDays: 0, desiredForgone: 142 });
  expectRow('withdrawal_only', { wins: 778, winsWithinDesired: 697, staked: 5549, unwantedDays: 528, owedDays: 307, travellerCarries: 221, stewardCarries: 307, avoidedDays: 0, wrongfulBlame: 0, askDays: 0, desiredForgone: 142 });
  expectRow('provisional', { wins: 300, winsWithinDesired: 261, staked: 2488, unwantedDays: 264, owedDays: 264, travellerCarries: 0, stewardCarries: 264, avoidedDays: 264, wrongfulBlame: 0, askDays: 0, desiredForgone: 578 });
  expectRow('ask_again', { wins: 645, winsWithinDesired: 637, staked: 4588, unwantedDays: 38, owedDays: 38, travellerCarries: 0, stewardCarries: 38, avoidedDays: 490, wrongfulBlame: 0, askCount: 2229, askDays: 222.9, desiredForgone: 202 });
  near(b.diagnostics.askBreakEvenCost, 490 / 2229, 1e-12);
});

// 7. Instant notice (lag = 0) collapses all four accounting rules to zero disagreement.
check('instant notice (lag 0) makes the disagreement vanish across all four accounting rules', () => {
  const b = M.runBatch(M.PRESETS.instant, 4000);
  assertConservation(b);
  assert.strictEqual(b.diagnostics.rulesDifferStories, 0);
  assert.strictEqual(b.diagnostics.disagreementDays, 0);
  ['until_notice', 'change_blames', 'change_excused', 'withdrawal_only'].forEach(rule => {
    assert.strictEqual(b.rules[rule].unwantedDays, 0);
    assert.strictEqual(b.rules[rule].owedDays, 0);
    assert.strictEqual(b.rules[rule].wrongfulBlame, 0);
    assert.strictEqual(b.rules[rule].winsWithinDesired, 697);
  });
});

// 8. Cheap reachable check eliminates 100% of unwanted days.
check('cheap reachable check eliminates all unwanted days without losing desired wins', () => {
  const b = M.runBatch(M.PRESETS.cheap_ask, 4000);
  assertConservation(b);
  assert.strictEqual(b.rules.ask_again.unwantedDays, 0);
  assert.strictEqual(b.rules.ask_again.owedDays, 0);
  assert.strictEqual(b.rules.ask_again.avoidedDays, 528);
  assert.strictEqual(b.rules.ask_again.winsWithinDesired, 690);
  near(b.rules.ask_again.askDays, 111.45, 1e-6);
});

// 9. Costly check exceeds the unwanted days it prevents.
check('costly check (0.50) costs more than twice the unwanted days it prevents', () => {
  const b = M.runBatch(M.PRESETS.costly_ask, 4000);
  assertConservation(b);
  near(b.rules.ask_again.askDays, 1114.5, 1e-6);
  assert.ok(b.rules.ask_again.askDays > 2 * b.rules.ask_again.avoidedDays);
});

// 10. Withdrawal boundary identities: withdrawProb=1 matches Claude; withdrawProb=0 matches Grok.
check('withdrawal_only matches change_excused at withdrawProb=1 and until_notice at withdrawProb=0', () => {
  const w1 = M.runBatch(M.PRESETS.all_withdrawn, 4000);
  assertConservation(w1);
  assert.strictEqual(w1.rules.withdrawal_only.owedDays, w1.rules.change_excused.owedDays);
  assert.strictEqual(w1.rules.withdrawal_only.travellerCarries, 0);
  const w0 = M.runBatch(M.PRESETS.all_private, 4000);
  assertConservation(w0);
  assert.strictEqual(w0.rules.withdrawal_only.owedDays, 0);
  assert.strictEqual(w0.rules.withdrawal_only.travellerCarries, w0.rules.until_notice.travellerCarries);
});

// 11. Stable valuation has zero disagreement, exposing pure provisional and asking overhead.
check('stable valuation produces zero disagreement while exposing provisional and asking overhead', () => {
  const b = M.runBatch(M.PRESETS.stable, 4000);
  assertConservation(b);
  assert.strictEqual(b.diagnostics.disagreementDays, 0);
  assert.ok(b.rules.provisional.desiredForgone > b.rules.until_notice.desiredForgone);
  assert.ok(b.rules.ask_again.askDays > 0);
});

// 12. Notice lag monotonicity: unwanted days increase with noticeLag 0 <= 1 <= 2 <= 4.
check('disagreement days increase monotonically with notice lag', () => {
  const lags = [0, 1, 2, 4].map(noticeLag => M.runBatch({ noticeLag }, 4000).diagnostics.disagreementDays);
  assert.deepStrictEqual(lags, [0, 313, 528, 674]);
  for (let i = 1; i < lags.length; i++) assert.ok(lags[i] >= lags[i - 1]);
});

// 13. Seed overflow boundary rejection.
check('runBatch rejects seed overflow at MAX_SEED boundary', () => {
  assert.strictEqual(M.runBatch({ seed: M.MAX_SEED - 1 }, 2).count, 2);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED }, 2), /MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED }, 1, 1), /MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED + 1 }, 1), /MAX_SEED/);
  assert.strictEqual(M.runBatch({ seed: M.MAX_SEED + 1 }, 0).count, 0);
});

// 14. Start offset parity.
check('start offset matches shifted seed exactly', () => {
  const a = M.runBatch({ seed: 101 }, 100);
  const b = M.runBatch({ seed: 1 }, 100, 100);
  assert.deepStrictEqual(a.rules, b.rules);
  assert.deepStrictEqual(a.diagnostics, b.diagnostics);
});

if (ROBUST) {
  const presetKeys = Object.keys(M.PRESETS);
  presetKeys.forEach(key => {
    check('robust: preset ' + key + ' conserves all ledgers', () => {
      const b = M.runBatch(M.PRESETS[key], 4000);
      assertConservation(b);
    });
  });

  // Six disjoint 500-case regression blocks beyond 1..4000.
  const blocks = [5001, 11001, 17001, 23001, 31001, 41001];
  blocks.forEach(startSeed => {
    check('robust: disjoint 500-case block ' + startSeed + ' preserves ordering and conservation', () => {
      const b = M.runBatch({ seed: startSeed }, 500);
      assertConservation(b);
      assert.ok(b.diagnostics.disagreementDays > 0);
      assert.ok(b.rules.change_blames.wrongfulBlame > 0);
      assert.ok(b.rules.withdrawal_only.owedDays > 0 && b.rules.withdrawal_only.owedDays < b.rules.change_excused.owedDays);
      assert.ok(b.rules.ask_again.unwantedDays < b.rules.provisional.unwantedDays);
    });
  });

  // Deterministic fuzz across controls.
  for (let k = 0; k < 8; k++) {
    check('robust: fuzz config ' + k, () => {
      const cfg = {
        seed: 50000 + k * 250,
        noticeLag: k % 5,
        withdrawProb: (k % 4) / 3,
        provisionalCap: 1 + (k % 3),
        askCost: (k % 5) * 0.25,
        reachProb: 0.2 + (k % 5) * 0.2,
        changeProb: 0.1 + (k % 4) * 0.25,
        roadShape: ['uniform', 'early', 'late', 'dead'][k % 4]
      };
      const b = M.runBatch(cfg, 200);
      assertConservation(b);
    });
  }
}

console.log('bench/bearing: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
