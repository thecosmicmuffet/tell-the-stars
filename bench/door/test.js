'use strict';

const assert = require('assert');
const M = require('./model.js');
const Q = require('../quorum/model.js');

const ROBUST = process.env.NOTICE_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok ' + passed + ' - ' + name);
}

check('engine is the quorum engine', () => {
  assert.strictEqual(M.quorum, Q);
  assert.deepStrictEqual(M.HISTORIES, Q.HISTORIES);
  assert.strictEqual(M.DEFAULT_CONFIG.seed, Q.DEFAULT_CONFIG.seed);
  assert.strictEqual(M.DEFAULT_CONFIG.ticks, 50);
  assert.strictEqual(M.DEFAULT_CONFIG.eventTick, 11);
});

check('normalizeConfig clamps expiry and binding ratio', () => {
  const p = M.normalizeConfig({ expiry: 999, bindingRatio: 4 });
  assert.strictEqual(p.expiry, 200);
  assert.strictEqual(p.bindingRatio, 1);
  const q = M.normalizeConfig({ expiry: -3, bindingRatio: -1 });
  assert.strictEqual(q.expiry, 0);
  assert.strictEqual(q.bindingRatio, 0);
  const d = M.normalizeConfig({});
  assert.strictEqual(d.expiry, 15);
  assert.strictEqual(d.bindingRatio, 0.25);
});

check('baselines match the quorum bench on 1,000 default trials', () => {
  const ours = M.runBatch(M.DEFAULT_CONFIG, 1000);
  const theirs = Q.runBatch(Q.DEFAULT_CONFIG, 1000);
  assert.strictEqual(ours.modes.hold_old.correct, 37415);
  assert.strictEqual(ours.modes.return_pending.correct, 16678);
  assert.strictEqual(ours.modes.hold_old.correct, theirs.modes.hold_old.correct);
  assert.strictEqual(ours.modes.return_pending.correct, theirs.modes.return_pending.correct);
  assert.strictEqual(ours.modes.hold_old.wrongCopy, 0);
  assert.strictEqual(ours.modes.return_pending.wrongCopy, 0);
  assert.deepStrictEqual(ours.histCounts, {
    shelf_copy: 127, joint: 97, issuer_only: 107, keeper_only: 111,
    stranger_claim: 125, mismatched_version: 120, mismatched_target: 101,
    replay: 112, retire: 100
  });
});

check('hold with notice keeps hold-old destinations and warns the sender', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  assert.strictEqual(b.modes.hold_notice.correct, b.modes.hold_old.correct);
  assert.strictEqual(b.modes.hold_notice.wrongOrig, b.modes.hold_old.wrongOrig);
  assert.strictEqual(b.modes.hold_old.warnedWrong, 0);
  assert.strictEqual(b.modes.hold_notice.warnedWrong, 1973);
  assert.strictEqual(b.modes.hold_notice.wrongDeliveries, 2568);
  assert.strictEqual(b.modes.hold_notice.ordinaryHeld, 17798);
});

check('expiry ends the notice without changing hold-old delivery', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  assert.strictEqual(b.modes.hold_notice_expiry.correct, 37415);
  assert.strictEqual(b.modes.hold_notice_expiry.warnedWrong, 1144);
  assert.ok(b.modes.hold_notice_expiry.warnedWrong < b.modes.hold_notice.warnedWrong);
  const none = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { expiry: 0 }), 200);
  assert.strictEqual(none.modes.hold_notice_expiry.warnedWrong, 0);
  assert.strictEqual(none.modes.hold_notice_expiry.correct, none.modes.hold_old.correct);
});

check('act-sensitive waits on binding acts and keeps ordinary delivery', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  const a = b.modes.act_sensitive;
  assert.strictEqual(a.correct, 35190);
  assert.strictEqual(a.ordinaryCorrect, b.modes.hold_notice.ordinaryCorrect);
  assert.strictEqual(a.ordinaryHeld, 17798);
  assert.strictEqual(a.bindingWrong, 342);
  assert.strictEqual(a.bindingDelayed, 2647);
  assert.strictEqual(a.bindingDelayTicks, 2647);
  assert.ok(a.bindingWrong < b.modes.hold_notice.bindingWrong);
  assert.strictEqual(b.modes.hold_notice.bindingWrong, 625);
});

check('split by claim type matches the council scratch figure', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  assert.strictEqual(b.modes.claim_split.correct, 38322);
  assert.strictEqual(b.modes.claim_split.wrongCopy, 0);
  assert.strictEqual(b.modes.claim_split.bindingWrong, 382);
});

check('hold as certification binds some acts on an earlier held delivery', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  const c = b.modes.hold_as_certification;
  // The published 110 counted only the wrong certifications.
  assert.strictEqual(c.certified, 5346);
  assert.strictEqual(c.certifiedRight, 5236);
  assert.strictEqual(c.certifiedWrong, 110);
  assert.strictEqual(c.certifiedRight + c.certifiedWrong + c.certifiedNull, c.certified);
  assert.strictEqual(c.bindingWrong, 418);
  assert.strictEqual(c.correct, 37305);
  assert.ok(c.bindingWrong > b.modes.act_sensitive.bindingWrong);
});

check('certification counts every certified row in the series, right or wrong', () => {
  for (const mode of ['hold_as_certification', 'certification_observed']) {
    let rows = 0, right = 0, wrong = 0;
    for (let i = 0; i < 1000; i++) {
      const cfg = Object.assign({}, M.DEFAULT_CONFIG, { seed: M.DEFAULT_CONFIG.seed + i });
      const r = M.runTrial(mode, cfg, true, Q.buildTrial(cfg, null));
      r.series.forEach((x) => {
        if (!x.isPost || x.reason !== 'certified_by_held_delivery') return;
        rows++;
        if (x.dest === x.truth) right++;
        else if (x.dest !== null) wrong++;
      });
    }
    const b = M.runBatch(M.DEFAULT_CONFIG, 1000).modes[mode];
    assert.strictEqual(b.certified, rows);
    assert.strictEqual(b.certifiedRight, right);
    assert.strictEqual(b.certifiedWrong, wrong);
  }
});

check('the observed-delivery misuse certifies from any earlier held delivery in the same pending episode', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  const o = b.modes.certification_observed;
  assert.strictEqual(o.certified, 5671);
  assert.strictEqual(o.certifiedRight, 5236);
  assert.strictEqual(o.certifiedWrong, 435);
  assert.strictEqual(o.bindingWrong, 577);
  assert.strictEqual(o.correct, 37229);
  assert.ok(o.certifiedWrong > b.modes.hold_as_certification.certifiedWrong);
});

check('notices sent, and wrong deliveries left unwarned after expiry', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  assert.strictEqual(b.modes.hold_notice.notices, 23730);
  assert.strictEqual(b.modes.hold_notice_expiry.notices, 10508);
  assert.strictEqual(b.modes.act_sensitive.notices, 10508);
  assert.strictEqual(b.modes.hold_notice_expiry.unwarnedWrongAfterExpiry, 829);
  assert.strictEqual(b.modes.act_sensitive.unwarnedWrongAfterExpiry, 829);
  assert.strictEqual(b.modes.hold_notice.unwarnedWrongAfterExpiry, 0);
  assert.strictEqual(b.modes.act_sensitive.bindingAfterExpiry, 3285);
  assert.strictEqual(b.modes.act_sensitive.bindingAfterExpiryWrong, 200);
  assert.strictEqual(b.modes.hold_notice.warnedWrong + b.modes.hold_notice_expiry.unwarnedWrongAfterExpiry +
    (b.modes.hold_notice.wrongDeliveries - b.modes.hold_notice.warnedWrong - b.modes.hold_notice_expiry.unwarnedWrongAfterExpiry),
    b.modes.hold_notice.wrongDeliveries);
});

check('ordinary and binding counts follow the binding ratio', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  assert.strictEqual(b.modes.hold_old.ordinaryMessages, 29927);
  assert.strictEqual(b.modes.hold_old.bindingMessages, 10073);
  const none = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { bindingRatio: 0 }), 1000);
  assert.strictEqual(none.modes.act_sensitive.correct, none.modes.hold_notice.correct);
  const all = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { bindingRatio: 1 }), 1000);
  assert.strictEqual(all.modes.act_sensitive.correct, 28639);
});

check('one stray signature stalls return pending for the rest of the trial', () => {
  const cfg = Object.assign({}, M.DEFAULT_CONFIG, { history: 'issuer_only', issuerLoss: 0, keeperLoss: 0 });
  const b = M.runBatch(cfg, 1000);
  assert.strictEqual(b.modes.return_pending.stalledTicks, 34104);
  assert.strictEqual(b.modes.return_pending.correct, 5896);
  assert.strictEqual(b.modes.hold_notice.stalledTicks, 0);
  assert.strictEqual(b.modes.hold_notice.correct, 40000);
  assert.strictEqual(b.modes.claim_split.stalledTicks, 0);
  let maxReturn = 0;
  let maxAct = 0;
  let maxActShort = 0;
  const short = Object.assign({}, cfg, { expiry: 5 });
  for (let i = 0; i < 1000; i++) {
    const c = Object.assign({}, cfg, { seed: cfg.seed + i });
    const trial = Q.buildTrial(c, null);
    const rp = M.runTrial('return_pending', c, false, trial);
    const act = M.runTrial('act_sensitive', c, false, trial);
    if (rp.stallSpan > maxReturn) maxReturn = rp.stallSpan;
    if (act.stallSpan > maxAct) maxAct = act.stallSpan;
    const cs = Object.assign({}, short, { seed: short.seed + i });
    const trial2 = Q.buildTrial(cs, null);
    const act2 = M.runTrial('act_sensitive', cs, false, trial2);
    if (act2.stallSpan > maxActShort) maxActShort = act2.stallSpan;
  }
  assert.strictEqual(maxReturn, 40);
  assert.strictEqual(maxAct, 15);
  assert.strictEqual(maxActShort, 5);
});

check('hand-traced joint migration shows notice, expiry, and certification', () => {
  const A = { history: 'joint', copyLag: 2, issuerSignDelay: 0, keeperSignDelay: 4, issuerLag: 1, keeperLag: 6, issuerLost: false, keeperLost: false };
  const tr = M.runAll({ ticks: 24, eventTick: 6, msgEvery: 1, bindingRatio: 0.25, expiry: 4 }, true, A);
  const notice = tr.hold_notice.series;
  assert.strictEqual(notice[6].pending, true);
  assert.strictEqual(notice[6].notice, true);
  assert.strictEqual(notice[6].dest, 0);
  assert.strictEqual(tr.return_pending.series[6].dest, null);
  assert.strictEqual(tr.hold_notice_expiry.series[9].notice, true);
  assert.strictEqual(tr.hold_notice_expiry.series[10].notice, false);
  assert.strictEqual(tr.hold_notice_expiry.series[10].dest, 0);
  const cert = tr.hold_as_certification.series[14];
  assert.strictEqual(cert.binding, true);
  assert.strictEqual(cert.reason, 'certified_by_held_delivery');
  assert.strictEqual(cert.dest, 0);
  assert.strictEqual(cert.truth, 1);
  assert.strictEqual(tr.hold_as_certification.certifiedWrong, 1);
  assert.strictEqual(tr.hold_as_certification.certified, 1);
  assert.strictEqual(tr.hold_as_certification.certifiedRight, 0);
  assert.strictEqual(tr.hold_notice.warnedWrong, 6);
  assert.strictEqual(tr.hold_old.warnedWrong, 0);
});

if (ROBUST) {
  check('robust 10,000-trial default keeps the published ordering', () => {
    const b = M.runBatch(M.DEFAULT_CONFIG, 10000);
    assert.ok(b.modes.claim_split.correct > b.modes.hold_notice.correct);
    assert.ok(b.modes.hold_notice.correct > b.modes.act_sensitive.correct);
    assert.ok(b.modes.act_sensitive.correct > b.modes.return_pending.correct);
    assert.strictEqual(b.modes.hold_old.correct, b.modes.hold_notice.correct);
    // Count certification rows independently of the counters.
    let rows = 0;
    for (let i = 0; i < 10000; i++) {
      const cfg = Object.assign({}, M.DEFAULT_CONFIG, { seed: M.DEFAULT_CONFIG.seed + i });
      const r = M.runTrial('hold_as_certification', cfg, true, Q.buildTrial(cfg, null));
      rows += r.series.filter((x) => x.isPost && x.reason === 'certified_by_held_delivery').length;
    }
    assert.strictEqual(b.modes.hold_as_certification.certified, rows);
    assert.strictEqual(b.modes.hold_as_certification.certified, 53566);
    assert.strictEqual(b.modes.hold_as_certification.certifiedWrong, 1362);
    assert.strictEqual(b.modes.certification_observed.certified, 57697);
    assert.strictEqual(b.modes.certification_observed.certifiedWrong, 5493);
  });

  check('robust eight fresh blocks keep baselines aligned with quorum', () => {
    for (let i = 0; i < 8; i++) {
      const cfg = Object.assign({}, M.DEFAULT_CONFIG, { seed: 200000 + i * 100000 });
      const ours = M.runBatch(cfg, 1000);
      const theirs = Q.runBatch(cfg, 1000);
      assert.strictEqual(ours.modes.hold_old.correct, theirs.modes.hold_old.correct);
      assert.strictEqual(ours.modes.return_pending.correct, theirs.modes.return_pending.correct);
      assert.ok(ours.modes.hold_notice.warnedWrong > 0);
      assert.ok(ours.modes.claim_split.correct >= ours.modes.hold_old.correct);
    }
  });

  check('robust expiry and ratio sweeps stay consistent', () => {
    for (const expiry of [0, 5, 15, 30]) {
      for (const bindingRatio of [0, 0.25, 1]) {
        const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { expiry, bindingRatio }), 200);
        assert.strictEqual(b.modes.hold_notice.correct, b.modes.hold_old.correct);
        assert.strictEqual(b.modes.hold_notice_expiry.correct, b.modes.hold_old.correct);
        M.MODES.forEach((m) => {
          const a = b.modes[m];
          assert.strictEqual(a.ordinaryCorrect + a.ordinaryWrongOrig + a.ordinaryWrongCopy + a.ordinaryFalseReturn, a.ordinaryMessages);
        });
      }
    }
  });
}

console.log('bench/door: ' + passed + ' checks passed' + (ROBUST ? ' (robust)' : '') + '.');
