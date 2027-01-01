/* Tests for The hesitation bench (bench/hesitation/).
 * Standard: node bench/hesitation/test.js
 * Robust:   HESITATION_ROBUST=1 node bench/hesitation/test.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./model.js');
const D = require('../deed/model.js');

const ROBUST = process.env.HESITATION_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function account(agg, delayPrice) {
  assert.strictEqual(agg.totalDeeds, agg.recalledDeeds + agg.unrecalledDeeds, agg.policy + ': deed partition');
  assert.strictEqual(agg.recalledStopped, agg.recalledStoppedFull + agg.recalledStoppedPartial, agg.policy + ': notice-stop split');
  assert.strictEqual(
    agg.recalledDeeds,
    agg.actedRecalledTotal + agg.recalledStoppedFull + agg.recalledNoNoticeNonAction,
    agg.policy + ': recalled partition'
  );
  assert.strictEqual(agg.unrecalledDeeds, agg.unrecalledActed + agg.unrecalledNeverActed, agg.policy + ': unrecalled partition');
  assert.strictEqual(
    agg.actedRecalledTotal,
    agg.actedRecalledBeforeNotice + agg.actedRecalledAfterNotice,
    agg.policy + ': before/after notice split'
  );
  assert.strictEqual(
    agg.totalPotentialBread,
    agg.breadSpent + agg.breadNotSpent,
    agg.policy + ': bread conservation'
  );
  assert.strictEqual(
    agg.breadNotSpent,
    agg.personDaysHunger + agg.stoppedBreadHunger,
    agg.policy + ': unfed bread decomposition'
  );
  assert.ok(agg.mistakeLossUnassigned <= agg.lossUnassigned, agg.policy + ': mistake loss subset');
  assert.ok(agg.lossUnassigned <= agg.breadSpent, agg.policy + ': loss subset of bread spent');
  assert.ok(agg.personDaysHunger >= 0 && agg.breadSpent >= 0 && agg.breadNotSpent >= 0, agg.policy + ': non-negative');
  const expectedCost = Math.round(agg.personDaysHunger * delayPrice * 100) / 100;
  assert.strictEqual(agg.delayCost, expectedCost, agg.policy + ': delay cost pricing');
}

function trace(extra) {
  return Object.assign({
    horizonDays: 7,
    householdSize: 2,
    recalled: true,
    isMistake: true,
    noticeLost: false,
    noticeArr: 2,
    confirmLost: false,
    confirmArr: Infinity,
    receiverConsents: true
  }, extra || {});
}

check('keyed matches Deed.keyed and is deterministic and unbiased over 10,000 draws', () => {
  assert.strictEqual(M.keyed, D.keyed);
  let sum = 0;
  for (let i = 1; i <= 10000; i++) {
    const a = M.keyed(i, 0, 41);
    const b = M.keyed(i, 0, 41);
    assert.strictEqual(a, b);
    assert.ok(a >= 0 && a < 1);
    sum += a;
  }
  const mean = sum / 10000;
  assert.ok(mean > 0.48 && mean < 0.52, 'mean ' + mean);
});

check('normalizeConfig preserves zeros, defaults blanks, and clamps bounds', () => {
  const z = M.normalizeConfig({
    seed: 0, waitDays: 0, immediateDays: 0, recallProb: 0, mistakeShare: 0,
    maxNoticeLag: 0, noticeLoss: 0, maxConfirmLag: 0, confirmLoss: 0, consentProb: 0, delayPrice: 0
  });
  assert.strictEqual(z.seed, 0);
  assert.strictEqual(z.waitDays, 0);
  assert.strictEqual(z.immediateDays, 0);
  assert.strictEqual(z.recallProb, 0);
  assert.strictEqual(z.delayPrice, 0);

  const clamped = M.normalizeConfig({
    horizonDays: 5, waitDays: 99, immediateDays: -4, recallProb: 2, delayPrice: -5
  });
  assert.strictEqual(clamped.horizonDays, 5);
  assert.strictEqual(clamped.waitDays, 5);
  assert.strictEqual(clamped.immediateDays, 0);
  assert.strictEqual(clamped.recallProb, 1);
  assert.strictEqual(clamped.delayPrice, 0);
});

check('publicView strips hidden evaluator fields', () => {
  const d = M.buildDeed({ seed: 7 }, null);
  const pub = M.publicView(d);
  assert.deepStrictEqual(
    Object.keys(pub).sort(),
    ['confirmArr', 'horizonDays', 'householdSize', 'noticeArr', 'receiverConsents']
  );
  assert.strictEqual(pub.recalled, undefined);
  assert.strictEqual(pub.isMistake, undefined);
  assert.strictEqual(pub.noticeLost, undefined);
  assert.strictEqual(pub.confirmLost, undefined);
});

check('hand trace A: unrecalled deed with confirmation at day 2', () => {
  const out = M.runAll(
    { seed: 1, horizonDays: 7, waitDays: 3, immediateDays: 2, delayPrice: 2.0 },
    trace({ recalled: false, isMistake: false, noticeArr: Infinity, confirmArr: 2 })
  );
  assert.strictEqual(out.act_now.personDaysHunger, 0);
  assert.strictEqual(out.act_now.breadSpent, 14);
  assert.strictEqual(out.act_now.delayCost, 0);

  assert.strictEqual(out.wait_fixed.personDaysHunger, 6);
  assert.strictEqual(out.wait_fixed.breadSpent, 8);
  assert.strictEqual(out.wait_fixed.delayCost, 12);

  assert.strictEqual(out.wait_confirm.personDaysHunger, 4);
  assert.strictEqual(out.wait_confirm.breadSpent, 10);
  assert.strictEqual(out.wait_confirm.delayCost, 8);

  assert.strictEqual(out.rabban_gamliel.personDaysHunger, 0);
  assert.strictEqual(out.rabban_gamliel.breadSpent, 14);

  assert.strictEqual(out.mutual_waiver.personDaysHunger, 0);
  assert.strictEqual(out.mutual_waiver.breadSpent, 14);

  assert.strictEqual(out.portion_first.personDaysHunger, 2);
  assert.strictEqual(out.portion_first.breadSpent, 12);
  assert.strictEqual(out.portion_first.delayCost, 4);

  M.POLICIES.forEach((p) => {
    account(out[p], 2.0);
    assert.strictEqual(out[p].lossUnassigned, 0, p);
    assert.strictEqual(out[p].actedRecalledTotal, 0, p);
  });
});

check('hand trace B: unrecalled deed with lost confirmation starves wait_confirm', () => {
  const out = M.runAll(
    { seed: 1, horizonDays: 7, waitDays: 3, immediateDays: 2, delayPrice: 1.5 },
    trace({ recalled: false, isMistake: false, noticeArr: Infinity, confirmLost: true, confirmArr: Infinity })
  );
  assert.strictEqual(out.wait_confirm.acted, false);
  assert.strictEqual(out.wait_confirm.unrecalledNeverActed, 1);
  assert.strictEqual(out.wait_confirm.personDaysHunger, 14);
  assert.strictEqual(out.wait_confirm.breadSpent, 0);
  assert.strictEqual(out.wait_confirm.delayCost, 21);
  assert.strictEqual(out.rabban_gamliel.personDaysHunger, 0);
  assert.strictEqual(out.rabban_gamliel.breadSpent, 14);
  M.POLICIES.forEach((p) => account(out[p], 1.5));
});

check('hand trace C: recalled mistake with notice arriving day 2 separates all policies', () => {
  const consent = M.runAll(
    { seed: 1, horizonDays: 7, waitDays: 3, immediateDays: 2, delayPrice: 1.0 },
    trace({ recalled: true, isMistake: true, noticeArr: 2, receiverConsents: true })
  );
  assert.strictEqual(consent.act_now.breadSpent, 14);
  assert.strictEqual(consent.act_now.lossUnassigned, 14);
  assert.strictEqual(consent.act_now.mistakeLossUnassigned, 14);
  assert.strictEqual(consent.act_now.actedRecalledBeforeNotice, 1);
  assert.strictEqual(consent.act_now.actedRecalledAfterNotice, 0);

  assert.strictEqual(consent.wait_fixed.acted, false);
  assert.strictEqual(consent.wait_fixed.recalledStopped, 1);
  assert.strictEqual(consent.wait_fixed.personDaysHunger, 0);
  assert.strictEqual(consent.wait_fixed.lossUnassigned, 0);

  assert.strictEqual(consent.wait_confirm.acted, false);
  assert.strictEqual(consent.wait_confirm.recalledStopped, 1);

  assert.strictEqual(consent.rabban_gamliel.acted, true);
  assert.strictEqual(consent.rabban_gamliel.daysFed, 2);
  assert.strictEqual(consent.rabban_gamliel.breadSpent, 4);
  assert.strictEqual(consent.rabban_gamliel.lossUnassigned, 4);
  assert.strictEqual(consent.rabban_gamliel.mistakeLossUnassigned, 4);
  assert.strictEqual(consent.rabban_gamliel.personDaysHunger, 0);

  assert.strictEqual(consent.mutual_waiver.daysFed, 2);
  assert.strictEqual(consent.mutual_waiver.breadSpent, 4);
  assert.strictEqual(consent.mutual_waiver.lossUnassigned, 4);

  assert.strictEqual(consent.portion_first.daysFed, 2);
  assert.strictEqual(consent.portion_first.breadSpent, 4);
  assert.strictEqual(consent.portion_first.personDaysHunger, 0);

  const refuse = M.runAll(
    { seed: 1, horizonDays: 7, waitDays: 3, immediateDays: 2, delayPrice: 1.0 },
    trace({ recalled: true, isMistake: true, noticeArr: 2, receiverConsents: false })
  );
  assert.strictEqual(refuse.mutual_waiver.daysFed, 7);
  assert.strictEqual(refuse.mutual_waiver.breadSpent, 14);
  assert.strictEqual(refuse.mutual_waiver.lossUnassigned, 14);
  assert.strictEqual(refuse.rabban_gamliel.daysFed, 2);

  M.POLICIES.forEach((p) => { account(consent[p], 1.0); account(refuse[p], 1.0); });
});

check('hand trace D: day-0 notice separates actedRecalledBeforeNotice from actedRecalledAfterNotice', () => {
  const refuse = M.runAll(
    { seed: 1, horizonDays: 7, waitDays: 3, immediateDays: 2, delayPrice: 1.0 },
    trace({ recalled: true, isMistake: false, noticeArr: 0, receiverConsents: false })
  );
  assert.strictEqual(refuse.act_now.actedRecalledAfterNotice, 1);
  assert.strictEqual(refuse.act_now.actedRecalledBeforeNotice, 0);
  assert.strictEqual(refuse.mutual_waiver.actedRecalledAfterNotice, 1);
  assert.strictEqual(refuse.mutual_waiver.actedRecalledBeforeNotice, 0);
  for (const p of ['wait_fixed', 'wait_confirm', 'rabban_gamliel', 'portion_first']) {
    assert.strictEqual(refuse[p].acted, false, p);
    assert.strictEqual(refuse[p].actedRecalledAfterNotice, 0, p);
    assert.strictEqual(refuse[p].recalledStopped, 1, p);
  }

  const consent = M.runAll(
    { seed: 1, horizonDays: 7, waitDays: 3, immediateDays: 2, delayPrice: 1.0 },
    trace({ recalled: true, isMistake: false, noticeArr: 0, receiverConsents: true })
  );
  assert.strictEqual(consent.mutual_waiver.acted, false);
  assert.strictEqual(consent.mutual_waiver.actedRecalledAfterNotice, 0);
  assert.strictEqual(consent.act_now.actedRecalledAfterNotice, 1);
});

check('hand trace E: late notice (day 5 > waitDays 3) exposes wait_fixed and portion_first', () => {
  const out = M.runAll(
    { seed: 1, horizonDays: 7, waitDays: 3, immediateDays: 2, delayPrice: 1.0 },
    trace({ recalled: true, isMistake: false, noticeArr: 5, receiverConsents: true })
  );
  assert.strictEqual(out.wait_fixed.acted, true);
  assert.strictEqual(out.wait_fixed.personDaysHunger, 6);
  assert.strictEqual(out.wait_fixed.breadSpent, 8);
  assert.strictEqual(out.wait_fixed.actedRecalledBeforeNotice, 1);
  assert.strictEqual(out.portion_first.personDaysHunger, 2);
  assert.strictEqual(out.portion_first.breadSpent, 12);
  assert.strictEqual(out.rabban_gamliel.personDaysHunger, 0);
  assert.strictEqual(out.rabban_gamliel.breadSpent, 10);
  M.POLICIES.forEach((p) => account(out[p], 1.0));
});

check('hidden mistake flag does not change any holder decision', () => {
  const a = M.runAll({ seed: 1 }, trace({ isMistake: false }));
  const b = M.runAll({ seed: 1 }, trace({ isMistake: true }));
  M.POLICIES.forEach((p) => {
    assert.strictEqual(a[p].acted, b[p].acted, p);
    assert.strictEqual(a[p].daysFed, b[p].daysFed, p);
    assert.strictEqual(a[p].breadSpent, b[p].breadSpent, p);
    assert.strictEqual(a[p].personDaysHunger, b[p].personDaysHunger, p);
  });
});

check('structural identities and policy directions hold across all presets', () => {
  Object.keys(M.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[key], { seed: 1 });
    const a = M.runBatch(cfg, 60, 0);
    const b = M.runBatch(cfg, 60, 0);
    assert.deepStrictEqual(a, b, key + ': deterministic');
    M.POLICIES.forEach((p) => account(a.modes[p], a.config.delayPrice));
    assert.strictEqual(a.modes.act_now.personDaysHunger, 0, key);
    assert.strictEqual(a.modes.rabban_gamliel.personDaysHunger, 0, key);
    assert.strictEqual(a.modes.mutual_waiver.personDaysHunger, 0, key);
    assert.strictEqual(a.modes.wait_confirm.actedRecalledTotal, 0, key);
    assert.strictEqual(a.modes.rabban_gamliel.actedRecalledAfterNotice, 0, key);
    assert.strictEqual(a.modes.wait_fixed.actedRecalledAfterNotice, 0, key);
    assert.strictEqual(a.modes.portion_first.actedRecalledAfterNotice, 0, key);
    assert.ok(a.modes.portion_first.personDaysHunger <= a.modes.wait_fixed.personDaysHunger, key);
    assert.ok(a.modes.rabban_gamliel.lossUnassigned <= a.modes.act_now.lossUnassigned, key);
    assert.ok(a.modes.rabban_gamliel.lossUnassigned <= a.modes.mutual_waiver.lossUnassigned, key);
  });
});

check('default 1,000-deed regression matches published figures exactly', () => {
  const b = M.runBatch({ seed: 1 }, 1000, 0);
  assert.deepStrictEqual(b.counts, {
    recalled: 164,
    unrecalled: 836,
    mistake: 39,
    noticeLost: 18,
    noticeDay0: 14,
    confirmLost: 170,
    totalPeople: 1982
  });
  const fields = [
    'personDaysHunger', 'stoppedBreadHunger', 'breadNotSpent',
    'actedRecalledTotal', 'actedRecalledBeforeNotice', 'actedRecalledAfterNotice',
    'recalledStoppedFull', 'recalledStoppedPartial', 'recalledNoNoticeNonAction',
    'unrecalledNeverActed', 'lossUnassigned', 'mistakeLossUnassigned', 'breadSpent', 'delayCost'
  ];
  const expected = {
    act_now:        [0,       0,    0, 164, 150, 14,   0,   0,  0,   0, 2254, 553, 13874,    0],
    wait_fixed:     [5508, 1022, 6530,  83,  83,  0,  81,   0,  0,   0,  704, 160,  7344, 5508],
    wait_confirm:   [6283, 2254, 8537,   0,   0,  0, 146,   0, 18, 170,    0,   0,  5337, 6283],
    rabban_gamliel: [0,    1053, 1053, 150, 150,  0,  14, 132,  0,   0, 1201, 296, 12821,    0],
    mutual_waiver:  [0,     609,  609, 153, 150,  3,  11,  70,  0,   0, 1645, 383, 13265,    0],
    portion_first:  [1836,  786, 2622, 150, 150,  0,  14,  67,  0,   0, 1292, 296, 11252, 1836]
  };
  M.POLICIES.forEach((p) => {
    account(b.modes[p], 1.0);
    assert.deepStrictEqual(fields.map((f) => b.modes[p][f]), expected[p], p + ': default regression');
  });
});

check('batch offset, partition, empty batch, unknown policy, negative count, and seed boundaries', () => {
  assert.throws(() => M.runDeed('unknown', M.DEFAULT_CONFIG), /Unknown hesitation policy/);
  assert.throws(() => M.decideAtHolder('unknown', M.publicView(M.buildDeed({}, null)), {}), /Unknown hesitation policy/);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED }, 2, 0), /ensemble exceeds MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: 1 }, 1, M.MAX_SEED), /ensemble exceeds MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: 1 }, -1, 0), /count must be an integer/);
  assert.throws(() => M.runBatch({ seed: 1 }, 10, -1), /offset must be a non-negative integer/);
  assert.strictEqual(M.runBatch({ seed: M.MAX_SEED }, 1, 0).count, 1);
  assert.strictEqual(M.runBatch({}, 0, 0).count, 0);

  const a = M.runBatch({ seed: 41 }, 20, 0);
  const b = M.runBatch({ seed: 1 }, 20, 40);
  M.POLICIES.forEach((p) => M.METRICS.forEach((f) => assert.strictEqual(a.modes[p][f], b.modes[p][f], p + ': offset ' + f)));

  const c = M.runBatch({ seed: 9 }, 9, 0);
  const d = M.runBatch({ seed: 9 }, 11, 9);
  const whole = M.runBatch({ seed: 9 }, 20, 0);
  M.POLICIES.forEach((p) => M.METRICS.forEach((f) => assert.strictEqual(whole.modes[p][f], c.modes[p][f] + d.modes[p][f], p + ': partition ' + f)));

  const list = M.runList([trace({ recalled: false, confirmArr: 2 }), trace({ recalled: true, noticeArr: 2 })], { seed: 1 });
  assert.strictEqual(list.count, 2);
  M.POLICIES.forEach((p) => account(list.modes[p], 1.0));
});

check('page inline script parses, carries Sam note verbatim, and declares responsive layout', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.match(html, /meta name="viewport"/);
  assert.match(html, /overflow-x:\s*auto/);
  assert.match(html, /Trust the deed in your hand; doubt is paid in bread\./);
  assert.match(html, /Z_DOUBT_AS_CARE/);
  assert.ok(
    html.includes('"As a general principle: the final understanding of each is a public/private mix and therefore trust is granting validity to private purpose."'),
    'Sam 10:05 PM note verbatim'
  );
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.strictEqual(scripts.length, 1);
  new vm.Script(scripts[0][1]);
});

check('README publishes the exact default table, offering, and Sam note verbatim', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  assert.match(readme, /Z_DOUBT_AS_CARE/);
  assert.match(readme, /Trust the deed in your hand; doubt is paid in bread\./);
  assert.ok(
    readme.includes('"As a general principle: the final understanding of each is a public/private mix and therefore trust is granting validity to private purpose."'),
    'README Sam note verbatim'
  );
  const b = M.runBatch({ seed: 1 }, 1000, 0);
  M.POLICIES.forEach((p) => {
    const m = b.modes[p];
    const row = '| ' + M.LABELS[p] + ' | ' +
      m.personDaysHunger.toLocaleString('en-US') + ' | ' +
      m.breadNotSpent.toLocaleString('en-US') + ' | ' +
      m.actedRecalledTotal + ' (' + m.actedRecalledBeforeNotice + ' / ' + m.actedRecalledAfterNotice + ') | ' +
      m.recalledStoppedFull + ' / ' + m.recalledStoppedPartial + ' / ' + m.recalledNoNoticeNonAction + ' | ' +
      m.unrecalledNeverActed + ' | ' +
      m.lossUnassigned.toLocaleString('en-US') + ' (' + m.mistakeLossUnassigned.toLocaleString('en-US') + ') | ' +
      m.breadSpent.toLocaleString('en-US') + ' | ' +
      m.delayCost.toFixed(2) + ' |';
    assert.ok(readme.includes(row), 'README missing row: ' + row);
  });
});

check('horizon boundary equalities: waitDays=H, immediateDays=H, noticeArr=H, confirmArr=H', () => {
  // Portion-first with waitDays = horizonDays on unrecalled deed counts all unfed days as delay hunger
  const pfUnrec = M.runDeed(
    'portion_first',
    { seed: 1, horizonDays: 7, waitDays: 7, immediateDays: 2, delayPrice: 1.0 },
    trace({ recalled: false, isMistake: false, noticeArr: Infinity })
  );
  assert.strictEqual(pfUnrec.daysFed, 2);
  assert.strictEqual(pfUnrec.daysWaited, 5);
  assert.strictEqual(pfUnrec.personDaysHunger, 10);
  assert.strictEqual(pfUnrec.stoppedBreadHunger, 0);
  assert.strictEqual(pfUnrec.breadNotSpent, 10);
  account(pfUnrec, 1.0);

  // Portion-first with immediateDays = horizonDays = waitDays feeds full horizon with 0 hunger
  const pfFull = M.runDeed(
    'portion_first',
    { seed: 1, horizonDays: 7, waitDays: 7, immediateDays: 7, delayPrice: 1.0 },
    trace({ recalled: false, isMistake: false, noticeArr: Infinity })
  );
  assert.strictEqual(pfFull.daysFed, 7);
  assert.strictEqual(pfFull.personDaysHunger, 0);
  assert.strictEqual(pfFull.breadNotSpent, 0);
  account(pfFull, 1.0);

  // Wait-fixed with waitDays = horizonDays and no notice is no-notice non-action, not a notice stop
  const wfHorizon = M.runDeed(
    'wait_fixed',
    { seed: 1, horizonDays: 7, waitDays: 7, delayPrice: 1.0 },
    trace({ recalled: true, noticeArr: Infinity })
  );
  assert.strictEqual(wfHorizon.acted, false);
  assert.strictEqual(wfHorizon.stoppedByNotice, false);
  assert.strictEqual(wfHorizon.recalledStopped, 0);
  assert.strictEqual(wfHorizon.recalledNoNoticeNonAction, 1);
  account(wfHorizon, 1.0);

  // Notice arriving at horizonDays (after days 0..H-1) does not stop wait_fixed or wait_confirm
  const wfAtH = M.runDeed(
    'wait_fixed',
    { seed: 1, horizonDays: 7, waitDays: 7, delayPrice: 1.0 },
    trace({ recalled: true, noticeArr: 7 })
  );
  assert.strictEqual(wfAtH.stoppedByNotice, false);
  assert.strictEqual(wfAtH.recalledNoNoticeNonAction, 1);
  const wcAtH = M.runDeed(
    'wait_confirm',
    { seed: 1, horizonDays: 7, delayPrice: 1.0 },
    trace({ recalled: true, noticeArr: 7 })
  );
  assert.strictEqual(wcAtH.stoppedByNotice, false);
  assert.strictEqual(wcAtH.recalledNoNoticeNonAction, 1);

  // Confirmation arriving exactly at horizonDays takes the no-act branch (zero days left in [0, H-1])
  const wcConfH = M.runDeed(
    'wait_confirm',
    { seed: 1, horizonDays: 7, delayPrice: 1.0 },
    trace({ recalled: false, isMistake: false, noticeArr: Infinity, confirmArr: 7 })
  );
  assert.strictEqual(wcConfH.acted, false);
  assert.strictEqual(wcConfH.unrecalledNeverActed, 1);
  assert.strictEqual(wcConfH.personDaysHunger, 14);
  account(wcConfH, 1.0);
});

if (ROBUST) {
  check('robust: keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let i = 1; i <= 600000; i++) sum += M.keyed(i, 0, 42);
    const mean = sum / 600000;
    assert.ok(mean > 0.495 && mean < 0.505, 'mean ' + mean);
  });

  check('robust: 10,000-deed ensemble preserves all identities and directions', () => {
    const b = M.runBatch({ seed: 1 }, 10000, 0);
    M.POLICIES.forEach((p) => account(b.modes[p], 1.0));
    assert.ok(b.modes.wait_confirm.personDaysHunger > b.modes.wait_fixed.personDaysHunger);
    assert.ok(b.modes.wait_fixed.personDaysHunger > b.modes.portion_first.personDaysHunger);
    assert.strictEqual(b.modes.rabban_gamliel.personDaysHunger, 0);
    assert.ok(b.modes.rabban_gamliel.lossUnassigned < b.modes.act_now.lossUnassigned);
    assert.ok(b.modes.rabban_gamliel.lossUnassigned < b.modes.mutual_waiver.lossUnassigned);
    assert.strictEqual(b.modes.wait_confirm.actedRecalledTotal, 0);
    assert.ok(b.modes.wait_confirm.unrecalledNeverActed > 1000);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('robust: fresh 1,000-deed block ' + startSeed + ' holds identities and directions', () => {
      const b = M.runBatch({ seed: startSeed }, 1000, 0);
      M.POLICIES.forEach((p) => account(b.modes[p], 1.0));
      assert.strictEqual(b.modes.rabban_gamliel.personDaysHunger, 0);
      assert.strictEqual(b.modes.rabban_gamliel.actedRecalledAfterNotice, 0);
      assert.strictEqual(b.modes.wait_confirm.actedRecalledTotal, 0);
      assert.ok(b.modes.wait_fixed.personDaysHunger > b.modes.portion_first.personDaysHunger);
      assert.ok(b.modes.rabban_gamliel.lossUnassigned < b.modes.act_now.lossUnassigned);
    });
  });

  check('robust: 400 deterministic fuzz configurations obey all accounting identities', () => {
    for (let i = 1; i <= 400; i++) {
      const h = 1 + Math.floor(M.keyed(i, 1, 71) * 14);
      const w = Math.floor(M.keyed(i, 2, 71) * (h + 1));
      const imm = Math.floor(M.keyed(i, 3, 71) * (h + 1));
      const cfg = {
        seed: i * 17,
        horizonDays: h,
        waitDays: w,
        immediateDays: imm,
        recallProb: M.keyed(i, 4, 71),
        mistakeShare: M.keyed(i, 5, 71),
        maxNoticeLag: Math.floor(M.keyed(i, 6, 71) * 12),
        noticeLoss: M.keyed(i, 7, 71),
        maxConfirmLag: Math.floor(M.keyed(i, 8, 71) * 12),
        confirmLoss: M.keyed(i, 9, 71),
        consentProb: M.keyed(i, 10, 71),
        delayPrice: Math.round(M.keyed(i, 11, 71) * 500) / 100
      };
      const b = M.runBatch(cfg, 12, 0);
      M.POLICIES.forEach((p) => account(b.modes[p], b.config.delayPrice));
    }
  });

  check('robust: monotonic sweeps on waitDays, delayPrice, confirmLoss, and recallProb', () => {
    let prevWaitHunger = -1;
    let prevWaitLoss = Infinity;
    for (const k of [0, 1, 2, 3, 4, 5, 6]) {
      const b = M.runBatch({ seed: 1, waitDays: k }, 400, 0);
      assert.ok(b.modes.wait_fixed.personDaysHunger >= prevWaitHunger, 'wait hunger monotonic at k=' + k);
      assert.ok(b.modes.wait_fixed.lossUnassigned <= prevWaitLoss, 'wait loss monotonic at k=' + k);
      prevWaitHunger = b.modes.wait_fixed.personDaysHunger;
      prevWaitLoss = b.modes.wait_fixed.lossUnassigned;
    }

    const p1 = M.runBatch({ seed: 1, delayPrice: 1.0 }, 200, 0);
    const p3 = M.runBatch({ seed: 1, delayPrice: 3.0 }, 200, 0);
    M.POLICIES.forEach((p) => {
      assert.strictEqual(p3.modes[p].delayCost, Math.round(p1.modes[p].delayCost * 3 * 100) / 100);
    });

    let prevConfHunger = -1;
    for (const cl of [0.0, 0.2, 0.5, 0.8, 1.0]) {
      const b = M.runBatch({ seed: 1, confirmLoss: cl }, 400, 0);
      assert.ok(b.modes.wait_confirm.personDaysHunger >= prevConfHunger);
      prevConfHunger = b.modes.wait_confirm.personDaysHunger;
    }
  });
}

console.log('bench/hesitation: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
