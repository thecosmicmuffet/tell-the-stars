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
    assert.strictEqual(r.travellerAbsorbs + r.stewardOwes, r.unwantedDays, rule + ': carrier conservation');
    assert.strictEqual(r.stewardOwes, r.owedDays, rule + ': steward owes equals owed');
    assert.ok(r.owedDays <= r.unwantedDays, rule + ': owed <= unwanted');
    assert.ok(r.winsWithinDesired <= r.wins, rule + ': winsWithinDesired <= wins');
    assert.strictEqual(r.wrongfulBlame, r.blamed, rule + ': all blame is wrongful');
    if (rule !== 'conflated_control') {
      assert.strictEqual(r.blamed, 0, rule + ': zero blame');
    } else {
      assert.strictEqual(r.blamed, r.storiesWithUnwanted, 'conflated_control: blame equals unwanted stories');
    }
    if (rule === 'until_notice' || rule === 'conflated_control' || rule === 'change_excused' || rule === 'withdrawal_only') {
      assert.strictEqual(r.staked, base.staked, rule + ': identical physical stakes');
      assert.strictEqual(r.wins, base.wins, rule + ': identical physical wins');
      assert.strictEqual(r.unwantedDays, base.unwantedDays, rule + ': identical unwanted days');
      assert.strictEqual(r.preventedDays, 0, rule + ': zero prevented days');
    }
    if (rule === 'no_trade') {
      assert.strictEqual(r.staked, 0, 'no_trade: zero staked');
      assert.strictEqual(r.unwantedDays, 0, 'no_trade: zero unwanted');
      assert.strictEqual(r.preventedDays, base.unwantedDays, 'no_trade: prevents all baseline unwanted');
    }
    if (rule === 'blind_clamp' || rule === 'ask_last_word' || rule === 'ask_clamp') {
      assert.ok(r.unwantedDays <= base.unwantedDays, rule + ': unwanted <= baseline');
    }
  });
  const d = b.diagnostics;
  assert.strictEqual(d.totalStories, b.count);
  assert.strictEqual(d.withdrewNarrowed + d.privateNarrowed, d.narrowedStories);
  assert.strictEqual(d.rulesDifferStories, base.storiesWithUnwanted);
  assert.strictEqual(d.disagreementDays, base.unwantedDays);
}

// 1. Rehearsal cohort parity.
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

// 2. Unanimous council rule: a rise never widens a standing grant without a fresh grant.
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

// 3. Hand trace: pre-notice withdrawal on a partial grant (early road, 3 -> 2) ends permission at 0.
check('hand trace: actual withdrawal on a partial grant (3 -> 2) ends operative permission at 0', () => {
  const hist = Array.from({ length: 40 }, () => ({ potential: 1, limit: 3, missing: false }));
  const res = M.runCase({ seed: 1, roadShape: 'early', provisionalCap: 1, askCost: 0.1 }, {
    history: hist,
    current: { need: true, potential: 0, worth0: 18, worth1: 10 },
    bearing: { noticeDelay: 4, withdrew: true, reachable: true }
  });
  assert.strictEqual(res.caseData.current.grant0, 3);
  assert.strictEqual(res.caseData.current.grant1, 2);
  assert.strictEqual(res.caseData.current.effectiveCap, 0);
  assert.strictEqual(res.rules.withdrawal_only.staked, 3);
  assert.strictEqual(res.rules.withdrawal_only.unwantedDays, 3);
  assert.strictEqual(res.rules.withdrawal_only.owedDays, 3);
  assert.strictEqual(res.rules.ask_last_word.staked, 0);
  assert.strictEqual(res.rules.ask_clamp.staked, 0);
  assert.strictEqual(res.rules.blind_clamp.staked, 1);
  assert.strictEqual(res.rules.no_trade.staked, 0);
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
  assert.strictEqual(res.rules.withdrawal_only.travellerAbsorbs, 3);
});

// 5. Hand trace: day-0 revocation notice skips asking (zero pure-cost check).
check('hand trace: day-0 revocation notice skips asking', () => {
  const hist = Array.from({ length: 40 }, () => ({ potential: 1, limit: 3, missing: false }));
  const res = M.runCase({ seed: 1, askCost: 0.1 }, {
    history: hist,
    current: { need: true, potential: 0, worth0: 18, worth1: 1 },
    bearing: { noticeDelay: 0, withdrew: true, reachable: true }
  });
  assert.strictEqual(res.rules.until_notice.staked, 0);
  assert.strictEqual(res.rules.ask_last_word.askCount, 0);
  assert.strictEqual(res.rules.ask_clamp.askCount, 0);
});

// 6. Hand trace: mid-wager notice (delay = 1) stops day 2 and day 3 stakes.
check('hand trace: mid-wager notice stops subsequent days', () => {
  const hist = Array.from({ length: 40 }, () => ({ potential: 1, limit: 3, missing: false }));
  const res = M.runCase({ seed: 1 }, {
    history: hist,
    current: { need: true, potential: 0, worth0: 18, worth1: 1 },
    bearing: { noticeDelay: 1, withdrew: true, reachable: true }
  });
  assert.strictEqual(res.rules.until_notice.staked, 1);
  assert.strictEqual(res.rules.withdrawal_only.owedDays, 1);
});

// 7. Published default figures reproduce exactly.
check('published default figures (4,000 travellers, seed 1) reproduce exactly', () => {
  const b = M.runBatch(M.PRESETS.default, 4000);
  assertConservation(b);
  assert.strictEqual(b.diagnostics.openedWagers, 2161);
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
  expectRow('no_trade', { winsWithinDesired: 0, desiredForgone: 839, staked: 0, unwantedDays: 0, owedDays: 0, travellerAbsorbs: 0, stewardOwes: 0, preventedDays: 528, wrongfulBlame: 0, askDays: 0 });
  expectRow('until_notice', { winsWithinDesired: 697, desiredForgone: 142, desiredWorthWon: 12883, staked: 5549, unwantedDays: 528, owedDays: 0, travellerAbsorbs: 528, stewardOwes: 0, preventedDays: 0, wrongfulBlame: 0, askDays: 0 });
  expectRow('conflated_control', { winsWithinDesired: 697, desiredForgone: 142, staked: 5549, unwantedDays: 528, owedDays: 528, travellerAbsorbs: 0, stewardOwes: 528, preventedDays: 0, wrongfulBlame: 264, askDays: 0 });
  expectRow('change_excused', { winsWithinDesired: 697, desiredForgone: 142, staked: 5549, unwantedDays: 528, owedDays: 528, travellerAbsorbs: 0, stewardOwes: 528, preventedDays: 0, wrongfulBlame: 0, askDays: 0 });
  expectRow('withdrawal_only', { winsWithinDesired: 697, desiredForgone: 142, staked: 5549, unwantedDays: 528, owedDays: 307, travellerAbsorbs: 221, stewardOwes: 307, preventedDays: 0, wrongfulBlame: 0, askDays: 0 });
  expectRow('blind_clamp', { winsWithinDesired: 261, desiredForgone: 578, desiredWorthWon: 5626, staked: 2488, unwantedDays: 264, owedDays: 264, travellerAbsorbs: 0, stewardOwes: 264, preventedDays: 264, wrongfulBlame: 0, askDays: 0 });
  expectRow('ask_last_word', { winsWithinDesired: 691, desiredForgone: 148, desiredWorthWon: 12833, staked: 5049, unwantedDays: 73, owedDays: 73, travellerAbsorbs: 0, stewardOwes: 73, preventedDays: 455, wrongfulBlame: 0, askCount: 2161, askDays: 216.1 });
  expectRow('ask_clamp', { winsWithinDesired: 637, desiredForgone: 202, desiredWorthWon: 11877, staked: 4588, unwantedDays: 38, owedDays: 38, travellerAbsorbs: 0, stewardOwes: 38, preventedDays: 490, wrongfulBlame: 0, askCount: 2161, askDays: 216.1 });
});

// 8. Instant notice (lag = 0) collapses all four accounting rules to zero disagreement.
check('instant notice (lag 0) makes the disagreement vanish across all four accounting rules', () => {
  const b = M.runBatch(M.PRESETS.instant, 4000);
  assertConservation(b);
  assert.strictEqual(b.diagnostics.rulesDifferStories, 0);
  assert.strictEqual(b.diagnostics.disagreementDays, 0);
  ['until_notice', 'conflated_control', 'change_excused', 'withdrawal_only'].forEach(rule => {
    assert.strictEqual(b.rules[rule].unwantedDays, 0);
    assert.strictEqual(b.rules[rule].owedDays, 0);
    assert.strictEqual(b.rules[rule].wrongfulBlame, 0);
    assert.strictEqual(b.rules[rule].winsWithinDesired, 697);
  });
  near(b.rules.ask_last_word.askDays, 189.7, 1e-6);
});

// 9. Cheap reachable check eliminates all unwanted days while losing 7 desired wins to noisy learned updates.
check('cheap reachable check eliminates all unwanted days (690 vs 697 desired wins due to learned-grant threshold)', () => {
  const b = M.runBatch(M.PRESETS.cheap_ask, 4000);
  assertConservation(b);
  assert.strictEqual(b.rules.ask_last_word.unwantedDays, 0);
  assert.strictEqual(b.rules.ask_last_word.preventedDays, 528);
  assert.strictEqual(b.rules.ask_last_word.winsWithinDesired, 690);
  near(b.rules.ask_last_word.askDays, 108.05, 1e-6);
});

// 10. Costly check exceeds the unwanted days it prevents.
check('costly check (0.50) costs more than twice the unwanted days it prevents', () => {
  const b = M.runBatch(M.PRESETS.costly_ask, 4000);
  assertConservation(b);
  near(b.rules.ask_clamp.askDays, 1080.5, 1e-6);
  assert.ok(b.rules.ask_clamp.askDays > 2 * b.rules.ask_clamp.preventedDays);
});

// 11. Withdrawal boundary identities: withdrawProb=1 matches Claude; withdrawProb=0 matches Grok.
check('withdrawal_only matches change_excused at withdrawProb=1 and until_notice at withdrawProb=0', () => {
  const w1 = M.runBatch(M.PRESETS.all_withdrawn, 4000);
  assertConservation(w1);
  assert.strictEqual(w1.rules.withdrawal_only.owedDays, w1.rules.change_excused.owedDays);
  assert.strictEqual(w1.rules.withdrawal_only.travellerAbsorbs, 0);
  const w0 = M.runBatch(M.PRESETS.all_private, 4000);
  assertConservation(w0);
  assert.strictEqual(w0.rules.withdrawal_only.owedDays, 0);
  assert.strictEqual(w0.rules.withdrawal_only.travellerAbsorbs, w0.rules.until_notice.travellerAbsorbs);
});

// 12. Published cap_two and early_road figures reproduce exactly.
check('published cap_two and early_road figures reproduce exactly', () => {
  const c2 = M.runBatch(M.PRESETS.cap_two, 4000);
  assertConservation(c2);
  assert.strictEqual(c2.rules.blind_clamp.unwantedDays, 432);
  assert.strictEqual(c2.rules.blind_clamp.winsWithinDesired, 493);
  assert.strictEqual(c2.rules.ask_clamp.unwantedDays, 62);
  assert.strictEqual(c2.rules.ask_clamp.winsWithinDesired, 666);

  const er = M.runBatch(M.PRESETS.early_road, 4000);
  assertConservation(er);
  assert.strictEqual(er.diagnostics.rulesDifferStories, 407);
  assert.strictEqual(er.diagnostics.disagreementDays, 613);
  assert.strictEqual(er.rules.withdrawal_only.owedDays, 407);
  assert.strictEqual(er.rules.withdrawal_only.travellerAbsorbs, 206);
  assert.strictEqual(er.rules.ask_last_word.winsWithinDesired, 951);
  assert.strictEqual(er.rules.ask_last_word.unwantedDays, 92);
});

// 13. Stable valuation has zero disagreement, exposing pure clamp and asking overhead.
check('stable valuation produces zero disagreement while exposing clamp and asking overhead', () => {
  const b = M.runBatch(M.PRESETS.stable, 4000);
  assertConservation(b);
  assert.strictEqual(b.diagnostics.disagreementDays, 0);
  assert.strictEqual(b.rules.blind_clamp.winsWithinDesired, 264);
  assert.strictEqual(b.rules.ask_last_word.winsWithinDesired, 836);
  assert.strictEqual(b.rules.ask_clamp.winsWithinDesired, 765);
  near(b.rules.ask_last_word.askDays, 222.9, 1e-6);
});

// 14. Notice lag monotonicity.
check('disagreement days increase monotonically with notice lag', () => {
  const lags = [0, 1, 2, 4].map(noticeLag => M.runBatch({ noticeLag }, 4000).diagnostics.disagreementDays);
  assert.deepStrictEqual(lags, [0, 313, 528, 674]);
});

// 15. Seed overflow boundary rejection & start offset parity.
check('runBatch rejects seed overflow and honors start offset', () => {
  assert.strictEqual(M.runBatch({ seed: M.MAX_SEED - 1 }, 2).count, 2);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED }, 2), /MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED }, 1, 1), /MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED + 1 }, 1), /MAX_SEED/);
  assert.strictEqual(M.runBatch({ seed: M.MAX_SEED + 1 }, 0).count, 0);
  const a = M.runBatch({ seed: 101 }, 100);
  const b = M.runBatch({ seed: 1 }, 100, 100);
  assert.deepStrictEqual(a.rules, b.rules);
  assert.deepStrictEqual(a.diagnostics, b.diagnostics);
});

if (ROBUST) {
  Object.keys(M.PRESETS).forEach(key => {
    check('robust: preset ' + key + ' conserves all ledgers', () => {
      assertConservation(M.runBatch(M.PRESETS[key], 4000));
    });
  });

  const blocks = [5001, 11001, 17001, 23001, 31001, 41001];
  blocks.forEach(startSeed => {
    check('robust: disjoint 500-case block ' + startSeed + ' preserves ordering and conservation', () => {
      const b = M.runBatch({ seed: startSeed }, 500);
      assertConservation(b);
      assert.ok(b.diagnostics.disagreementDays > 0);
      assert.ok(b.rules.conflated_control.wrongfulBlame > 0);
      assert.ok(b.rules.withdrawal_only.owedDays > 0 && b.rules.withdrawal_only.owedDays < b.rules.change_excused.owedDays);
      assert.ok(b.rules.ask_clamp.unwantedDays < b.rules.blind_clamp.unwantedDays);
      assert.ok(b.rules.ask_last_word.winsWithinDesired >= b.rules.ask_clamp.winsWithinDesired);
    });
  });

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
      assertConservation(M.runBatch(cfg, 200));
    });
  }
}

console.log('bench/bearing: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
