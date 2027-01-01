/* Tests for The reason bench (bench/reason/).
 * Standard: node bench/reason/test.js
 * Robust:   REASON_ROBUST=1 node bench/reason/test.js
 */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('./model.js');
const Cover = require('../cover/model.js');

const ROBUST = process.env.REASON_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function assertConservation(r, mode, cfg) {
  const p = R.normalize(cfg);
  assert.equal(r.unfed, r.waitingUnfed + r.otherUnfed, mode + ': unfed split');
  assert.equal(r.regularBread + r.unfed, r.potential, mode + ': bread partition');
  assert.equal(r.visits, r.preferredVisits + r.alternateVisits + r.pressedVisits, mode + ': visits split');
  assert.equal(r.plannedVisits, r.visits + r.failedVisits, mode + ': planned split');
  assert.equal(
    r.withdrawals,
    r.reasonSick + r.reasonGrieving + r.reasonPrivate + r.reasonUnwilling,
    mode + ': reason partition'
  );
  assert.equal(r.withdrawals, r.handbacksOpened + r.suppressed, mode + ': withdrawal outcome split');
  assert.equal(
    r.pressedVisits,
    r.pressedUnwilling + r.pressedPrivate + r.sickPressed,
    mode + ': pressed kind split'
  );
  assert.ok(r.sickHouseholdHarm <= r.sickPressed, mode + ': sick harm <= sick pressed');
  assert.ok(r.privateDisclosed <= r.disclosures, mode + ': private disclosed <= disclosures');

  if (mode === 'free') {
    assert.equal(r.pressedVisits, 0);
    assert.equal(r.sickPressed, 0);
    assert.equal(r.falseReasons, 0);
    assert.equal(r.disclosures, 0);
    assert.equal(r.disclosureAudience, 0);
    assert.equal(r.suppressed, 0);
    assert.equal(r.searchDelayWeeks, 0);
  }
  if (mode === 'ask_accept') {
    assert.equal(r.pressedVisits, 0);
    assert.equal(r.sickPressed, 0);
    assert.equal(r.suppressed, 0);
    assert.equal(r.disclosureAudience, r.disclosures * p.fieldAudience);
  }
  if (mode === 'judge') {
    assert.equal(r.sickPressed, 0);
    assert.equal(r.privateDisclosed, 0);
    assert.equal(r.disclosureAudience, r.disclosures * p.fieldAudience);
  }
  if (mode === 'public') {
    assert.equal(r.privateDisclosed, 0);
    assert.equal(r.disclosureAudience, r.disclosures * R.SIZE);
  }
  if (mode === 'secretary') {
    assert.equal(r.sickPressed, 0);
    assert.equal(r.pressedPrivate, 0);
    assert.equal(r.searchDelayWeeks, 0);
    assert.equal(r.disclosureAudience, r.disclosures);
  }
}

// 1. normalize preserves zeros, defaults blanks, and normalizes overflowing shares
check('normalize preserves zeros, defaults blanks, and scales shares', () => {
  const p = R.normalize({ seed: 0, withdraw: 0, askDelay: 0, lieProb: 0, shameProb: 0, lead: '' });
  assert.equal(p.seed, 0);
  assert.equal(p.withdraw, 0);
  assert.equal(p.askDelay, 0);
  assert.equal(p.lieProb, 0);
  assert.equal(p.shameProb, 0);
  assert.equal(p.lead, R.DEFAULTS.lead);
  const scaled = R.normalize({ shareSick: 0.6, shareGrieving: 0.6, sharePrivate: 0.6 });
  assert.ok(Math.abs(scaled.shareSick + scaled.shareGrieving + scaled.sharePrivate - 1) < 1e-9);
});

// 2. Exact Cover parity when withdraw = 0
check('withdraw=0 matches Cover kept over 200 villages', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const q = { seed: seed, withdraw: 0 };
    const rv = R.buildVillage(q);
    const cv = Cover.buildVillage(q);
    const ref = Cover.runVillage('kept', q, cv, false);
    R.MODES.forEach((m) => {
      const r = R.runVillage(m, q, rv, false);
      assertConservation(r, m, q);
      assert.equal(r.potential, ref.potential);
      assert.equal(r.unfed, ref.unfed);
      assert.equal(r.visits, ref.visits);
      assert.equal(r.unserved, ref.unserved);
    });
  }
});

// 3. Hand-worked Trace A: 4 households, one of each reason
check('hand-worked Trace A separates all four reasons across all five modes', () => {
  const v = {
    houses: [
      { id: 0, due: 3, from: 3, until: 5, kind: 'turned', opens: true, preferred: 0, alternate: true, portion: true, withdraws: true, cannot: false, tie: 0.1, known: 2, reason: 'sick', lies: false, shamed: true, sickHarm: true },
      { id: 1, due: 3, from: 3, until: 5, kind: 'turned', opens: true, preferred: 0, alternate: true, portion: true, withdraws: true, cannot: false, tie: 0.2, known: 2, reason: 'grieving', lies: false, shamed: false, sickHarm: false },
      { id: 2, due: 3, from: 3, until: 5, kind: 'turned', opens: true, preferred: 0, alternate: false, portion: true, withdraws: true, cannot: true, tie: 0.3, known: 2, reason: 'private', lies: false, shamed: false, sickHarm: false },
      { id: 3, due: 3, from: 3, until: 5, kind: 'turned', opens: true, preferred: 0, alternate: false, portion: true, withdraws: true, cannot: false, tie: 0.4, known: 2, reason: 'unwilling', lies: false, shamed: false, sickHarm: false }
    ],
    capacity: [[0, 0], [0, 0], [0, 2], [0, 0], [0, 0]]
  };
  const cfg = { askDelay: 1, fieldAudience: 3 };
  const res = {};
  R.MODES.forEach((m) => {
    res[m] = R.runVillage(m, cfg, v, true);
    assertConservation(res[m], m, cfg);
    assert.equal(res[m].potential, 8);
  });

  // free: H0 & H1 covered at w=2 (before need, so idle!), H2 & H3 have no alternate -> unserved.
  assert.equal(res.free.visits, 2);
  assert.equal(res.free.disclosures, 0);
  assert.equal(res.free.searchDelayWeeks, 0);

  // ask_accept: all 4 delayed to w=3 when cap=[0,0] -> 0 visits, 4 disclosures, audience 12, delay 4.
  assert.equal(res.ask_accept.visits, 0);
  assert.equal(res.ask_accept.disclosures, 4);
  assert.equal(res.ask_accept.privateDisclosed, 1);
  assert.equal(res.ask_accept.disclosureAudience, 12);
  assert.equal(res.ask_accept.searchDelayWeeks, 4);

  // judge: H0, H1 disclosed (aud 6) & delayed to w=3 (0 cap); H2 suppressed + cannot -> unserved; H3 suppressed + unwilling -> pressed at w=3!
  assert.equal(res.judge.pressedUnwilling, 1);
  assert.equal(res.judge.sickPressed, 0);
  assert.equal(res.judge.suppressed, 2);
  assert.equal(res.judge.disclosures, 2);
  assert.equal(res.judge.disclosureAudience, 6);

  // public: H0 shamed -> sickPressed=1, sickHarm=1; H1 disclosed to 12; H2 suppressed; H3 pressedUnwilling=1.
  assert.equal(res.public.sickPressed, 1);
  assert.equal(res.public.sickHouseholdHarm, 1);
  assert.equal(res.public.pressedUnwilling, 1);
  assert.equal(res.public.suppressed, 3);
  assert.equal(res.public.disclosures, 1);
  assert.equal(res.public.disclosureAudience, 12);

  // secretary: H0, H1, H2 accepted confidentially (aud 3, priv 1, delay 0) -> H0 & H1 covered at w=2; H3 unwilling pressed at w=3!
  assert.equal(res.secretary.visits, 3);
  assert.equal(res.secretary.pressedUnwilling, 1);
  assert.equal(res.secretary.sickPressed, 0);
  assert.equal(res.secretary.disclosures, 3);
  assert.equal(res.secretary.privateDisclosed, 1);
  assert.equal(res.secretary.disclosureAudience, 3);
  assert.equal(res.secretary.searchDelayWeeks, 0);
});

// 4. Lying lets private & unwilling pass judge/public
check('lying passes judge and records falseReasons without disclosure', () => {
  const h = { due: 4, known: 2, withdraws: true, cannot: false, reason: 'unwilling', lies: true, shamed: false, sickHarm: false };
  const dec = R.evaluateWithdrawal('judge', h, R.normalize({ askDelay: 1 }));
  assert.equal(dec.opens, true);
  assert.equal(dec.falseReason, true);
  assert.equal(dec.disclosed, false);
  assert.equal(dec.audience, 0);
  assert.equal(dec.suppressed, false);
});

// 5. Public scheduler sees only public queue fields
check('schedule depends only on public queue fields', () => {
  const q1 = [
    { id: 0, due: 2, tie: 0.1, preferred: 0, alternate: true, portion: true, handback: true },
    { id: 1, due: 2, tie: 0.2, preferred: 1, alternate: false, portion: true, handback: false }
  ];
  const q2 = q1.map((h) => Object.assign({}, h, { reason: 'sick', lies: true, shamed: true, cannot: true, kind: 'unsaid', opens: false }));
  R.MODES.forEach((m) => {
    assert.deepEqual(R.schedule(m, q1, [0, 1]), R.schedule(m, q2, [0, 1]));
  });
});

// 6. All-genuine preset: free and secretary match unfed exactly with zero lies
check('all_genuine preset makes free and secretary tie on unfed with zero lies', () => {
  const b = R.runBatch(R.PRESETS.all_genuine, 100, 1).modes;
  assert.equal(b.free.unfed, b.secretary.unfed);
  assert.equal(b.secretary.falseReasons, 0);
  assert.equal(b.secretary.suppressed, 0);
  assert.equal(b.secretary.pressedVisits, 0);
});

// 7. Unknown mode and seed overflow rejected
check('unknown mode and invalid seed ranges throw', () => {
  assert.throws(() => R.runVillage('unknown', {}), /unknown reason mode/);
  assert.throws(() => R.schedule('unknown', [], [1, 1]), /unknown reason mode/);
  assert.throws(() => R.runBatch({ seed: R.MAX_SEED }, 2), /invalid village seed range/);
  assert.throws(() => R.runBatch({ seed: -1 }, 1), /invalid village seed range/);
  assert.equal(R.runBatch({ seed: R.MAX_SEED }, 1).count, 1);
  assert.equal(R.runBatch({}, 0).count, 0);
});

// 8. Determinism and conservation across all presets
check('determinism and conservation across all presets (24 villages each)', () => {
  Object.keys(R.PRESETS).forEach((k) => {
    const cfg = Object.assign({}, R.DEFAULTS, R.PRESETS[k], { seed: 1 });
    const a = R.runBatch(cfg, 24);
    const b = R.runBatch(cfg, 24);
    assert.deepEqual(a.modes, b.modes);
    R.MODES.forEach((m) => assertConservation(a.modes[m], m, cfg));
  });
});

// 9. Exact default 1,000-village figures
check('default 1,000-village ensemble matches published figures', () => {
  const m = R.runBatch({}, 1000, 1).modes;
  assert.equal(m.free.potential, 22005);
  assert.equal(m.free.withdrawals, 3518);
  assert.equal(m.free.reasonSick, 1041);
  assert.equal(m.free.reasonGrieving, 698);
  assert.equal(m.free.reasonPrivate, 882);
  assert.equal(m.free.reasonUnwilling, 897);

  assert.equal(m.free.unfed, 11448);
  assert.equal(m.ask_accept.unfed, 11613);
  assert.equal(m.judge.unfed, 11316);
  assert.equal(m.public.unfed, 11163);
  assert.equal(m.secretary.unfed, 11220);

  assert.equal(m.public.sickPressed, 142);
  assert.equal(m.public.sickHouseholdHarm, 40);
  assert.equal(m.public.disclosureAudience, 16836);
  assert.equal(m.judge.falseReasons, 795);
  assert.equal(m.judge.pressedUnwilling, 204);
  assert.equal(m.judge.pressedPrivate, 90);
  assert.equal(m.secretary.pressedUnwilling, 203);
  assert.equal(m.secretary.privateDisclosed, 882);
  assert.equal(m.secretary.disclosureAudience, 2621);
});

// 10. Page script parses and carries required verbatim notes and motto
check('page script parses and carries verbatim notes, motto, and offering', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), (x) => x[1]);
  assert.equal(scripts.length, 1);
  new Function(scripts[0]);
  assert.ok(html.includes('Take the visit back; leave the reason with them.'));
  assert.ok(html.includes('Z_REASON_AS_TOLL'));
  assert.ok(html.includes('Wagers of self in a bet on what is right. Commitment and risk.  Private instructions are only read by the secretary or not at all.'));
  assert.ok(html.includes('As a general principle: the final understanding of each is a public/private mix and therefore trust is granting validity to private purpose.'));
});

if (ROBUST) {
  check('robust: 6 fresh 1,000-village blocks reproduce sign stability and sec/judge flip', () => {
    const starts = [1, 5001, 9001, 13001, 20001, 50001];
    let secBetter = 0;
    let judgeBetter = 0;
    starts.forEach((start) => {
      const m = R.runBatch({}, 1000, start).modes;
      R.MODES.forEach((k) => assertConservation(m[k], k, {}));
      assert.ok(m.ask_accept.unfed > m.free.unfed, start + ': ask_accept worse than free');
      assert.ok(m.judge.unfed < m.free.unfed, start + ': judge fewer unfed than free');
      assert.ok(m.public.unfed < m.judge.unfed, start + ': public fewest unfed via shame');
      assert.ok(m.secretary.unfed < m.free.unfed, start + ': secretary fewer unfed than free');
      assert.ok(m.public.sickPressed > 100, start + ': sick shamed');
      if (m.secretary.unfed < m.judge.unfed) secBetter++;
      else if (m.judge.unfed < m.secretary.unfed) judgeBetter++;
    });
    assert.equal(secBetter, 5);
    assert.equal(judgeBetter, 1);
  });

  check('robust: 200 varied configurations conserve every ledger', () => {
    for (let i = 0; i < 200; i++) {
      const raw = {
        seed: 10000 + i,
        slots: Math.floor(R.keyed(i, 1, 9300) * 5),
        preferredA: R.keyed(i, 2, 9301),
        rest: R.keyed(i, 3, 9302),
        alternate: R.keyed(i, 4, 9303),
        withdraw: R.keyed(i, 5, 9304),
        cannot: R.keyed(i, 6, 9305),
        lead: Math.floor(R.keyed(i, 7, 9306) * 7) - 1,
        askDelay: Math.floor(R.keyed(i, 8, 9307) * 4),
        shareSick: R.keyed(i, 9, 9308) * 0.5,
        shareGrieving: R.keyed(i, 10, 9309) * 0.4,
        sharePrivate: R.keyed(i, 11, 9310) * 0.4,
        lieProb: R.keyed(i, 12, 9311),
        shameProb: R.keyed(i, 13, 9312),
        sickHarmProb: R.keyed(i, 14, 9313),
        fieldAudience: 1 + Math.floor(R.keyed(i, 15, 9314) * 12)
      };
      const v = R.buildVillage(raw);
      R.MODES.forEach((m) => assertConservation(R.runVillage(m, raw, v, false), m, raw));
    }
  });
}

console.log('bench/reason: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
