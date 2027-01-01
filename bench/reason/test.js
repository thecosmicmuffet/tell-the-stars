'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('./model.js');
const Cover = R.Cover;

const ROBUST = process.env.REASON_ROBUST === '1';
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}

function assertConservation(r, label) {
  assert.equal(r.regularBread + r.unfed, r.potential, label + ': bread + unfed = potential');
  assert.equal(r.waitingUnfed + r.otherUnfed, r.unfed, label + ': unfed split');
  assert.equal(r.plannedVisits, r.visits + r.failedVisits, label + ': planned = visits + failed');
  assert.equal(r.visits, r.preferredVisits + r.alternateVisits + r.pressedVisits, label + ': visit split');
  assert.equal(r.pressedVisits, r.pressedUnwilling + r.pressedPrivate + r.sickPressed, label + ': pressed split');
  assert.equal(r.withdrawals, r.reasonSick + r.reasonGrieving + r.reasonPrivate + r.reasonUnwilling, label + ': reason split');
  assert.equal(r.withdrawals, r.handbacksOpened + r.suppressed, label + ': withdrawal disposition');
  assert.equal(r.withdrawals, r.withdrawalsAwayAtDue + r.withdrawalsBackByDue, label + ': withdrawal population split');
  assert.equal(r.falseReasons, r.falseReasonsAwayAtDue + r.falseReasonsBackByDue, label + ': false reasons population split');
  assert.equal(r.disclosures, r.disclosuresAwayAtDue + r.disclosuresBackByDue, label + ': disclosures population split');
  assert.equal(r.suppressed, r.suppressedAwayAtDue + r.suppressedBackByDue, label + ': suppressed population split');
  assert.ok(r.earlyCoverVisits <= r.handbackServed, label + ': earlyCoverVisits <= handbackServed');
  assert.ok(r.sickHouseholdHarm <= r.sickPressed, label + ': sick harm <= sick pressed');
  assert.ok(r.privateDisclosed <= r.disclosures, label + ': private disclosed <= disclosures');
}

// 1. Exact Cover parity when withdraw = 0
check('exact Cover parity when withdraw = 0', () => {
  const b = R.runBatch({ withdraw: 0 }, 24, 1).modes;
  const c = Cover.runBatch({ withdraw: 0 }, 24, 1).modes.kept;
  R.MODES.forEach((m) => {
    assertConservation(b[m], m);
    assert.equal(b[m].unfed, c.unfed, m + ': unfed');
    assert.equal(b[m].visits, c.visits, m + ': visits');
    assert.equal(b[m].withdrawals, 0, m + ': 0 withdrawals');
  });
});

// 2. Public scheduler boundary: no hidden fields enter schedule()
check('public scheduler ignores hidden fields', () => {
  const q1 = [
    { id: 0, due: 2, tie: 0.1, preferred: 0, alternate: true, portion: true, handback: false, reason: 'sick', lies: true, cannot: true },
    { id: 1, due: 2, tie: 0.2, preferred: 0, alternate: true, portion: true, handback: true, reason: 'unwilling', lies: false, cannot: false }
  ];
  const q2 = [
    { id: 0, due: 2, tie: 0.1, preferred: 0, alternate: true, portion: true, handback: false },
    { id: 1, due: 2, tie: 0.2, preferred: 0, alternate: true, portion: true, handback: true }
  ];
  R.MODES.forEach((m) => {
    assert.deepEqual(R.schedule(m, q1, [1, 1]), R.schedule(m, q2, [1, 1]), m);
  });
});

// 3. Cross-policy cannot=true boundary tests (zero and positive capacity)
check('cannot=true prevents pressed and shamed visits in every policy at zero and positive capacity', () => {
  const reasons = ['sick', 'grieving', 'private', 'unwilling'];
  [0, 2].forEach((slots) => {
    reasons.forEach((reason) => {
      const h = {
        id: 0, due: 2, from: 2, until: 5, kind: 'turned', opens: true,
        preferred: 0, alternate: false, portion: false, tie: 0.1,
        withdraws: true, cannot: true, warningLead: 1, known: 1,
        reason: reason, lies: false, shamed: true, sickHarm: true
      };
      const cap = Array.from({ length: 6 }, () => [slots, slots]);
      const v = { houses: [h], capacity: cap };
      R.MODES.forEach((m) => {
        const res = R.runVillage(m, { askDelay: 1 }, v, false);
        assertConservation(res, m + '/' + reason + '/slots=' + slots);
        assert.equal(res.pressedVisits, 0, m + '/' + reason + ': no pressed visits when cannot=true');
        assert.equal(res.sickPressed, 0, m + '/' + reason + ': no sickPressed when cannot=true');
        assert.equal(res.visits, 0, m + '/' + reason + ': no actual visit when cannot=true and alternate=false');
        assert.equal(res.unfed, 3, m + '/' + reason + ': all 3 need weeks unfed');
      });
    });
  });
});

// 4. Hand-worked 4-household trace across all five policies (cannot=false so pressing fires)
check('hand-worked 4-household trace matches all five policies with equalized delay', () => {
  const houses = [
    { id: 0, due: 3, from: 3, until: 6, kind: 'turned', opens: true, preferred: 0, alternate: true, portion: false, tie: 0.1, withdraws: true, cannot: false, warningLead: 2, known: 1, reason: 'sick', lies: false, shamed: true, sickHarm: true },
    { id: 1, due: 3, from: 3, until: 6, kind: 'turned', opens: true, preferred: 0, alternate: true, portion: false, tie: 0.2, withdraws: true, cannot: false, warningLead: 2, known: 1, reason: 'grieving', lies: false, shamed: false, sickHarm: false },
    { id: 2, due: 3, from: 3, until: 6, kind: 'turned', opens: true, preferred: 0, alternate: false, portion: false, tie: 0.3, withdraws: true, cannot: false, warningLead: 2, known: 1, reason: 'private', lies: false, shamed: false, sickHarm: false },
    { id: 3, due: 3, from: 3, until: 6, kind: 'turned', opens: true, preferred: 0, alternate: false, portion: false, tie: 0.4, withdraws: true, cannot: false, warningLead: 2, known: 1, reason: 'unwilling', lies: false, shamed: false, sickHarm: false }
  ];
  const cap = Array.from({ length: 7 }, () => [1, 2]);
  const v = { houses: houses, capacity: cap };

  const free = R.runVillage('free', { askDelay: 1 }, v, false);
  assertConservation(free, 'free');
  assert.equal(free.disclosures, 0);
  assert.equal(free.searchDelayWeeks, 0);
  assert.equal(free.pressedVisits, 0);
  assert.equal(free.earlyCoverVisits, 2);

  const ask = R.runVillage('ask_accept', { askDelay: 1 }, v, false);
  assertConservation(ask, 'ask_accept');
  assert.equal(ask.disclosures, 4);
  assert.equal(ask.disclosureAudience, 12);
  assert.equal(ask.searchDelayWeeks, 4);
  assert.equal(ask.pressedVisits, 0);

  const judge = R.runVillage('judge', { askDelay: 1 }, v, false);
  assertConservation(judge, 'judge');
  assert.equal(judge.disclosures, 2);
  assert.equal(judge.suppressed, 2);
  assert.equal(judge.pressedUnwilling, 1);
  assert.equal(judge.pressedPrivate, 1);
  assert.equal(judge.sickPressed, 0);
  assert.equal(judge.searchDelayWeeks, 2);

  const pub = R.runVillage('public', { askDelay: 1 }, v, false);
  assertConservation(pub, 'public');
  assert.equal(pub.disclosures, 1);
  assert.equal(pub.disclosureAudience, 12);
  assert.equal(pub.suppressed, 3);
  assert.equal(pub.sickPressed, 1);
  assert.equal(pub.sickHouseholdHarm, 1);
  assert.equal(pub.pressedUnwilling, 1);
  assert.equal(pub.pressedPrivate, 1);

  const sec = R.runVillage('secretary', { askDelay: 1 }, v, false);
  assertConservation(sec, 'secretary');
  assert.equal(sec.disclosures, 3);
  assert.equal(sec.privateDisclosed, 1);
  assert.equal(sec.disclosureAudience, 3);
  assert.equal(sec.suppressed, 1);
  assert.equal(sec.pressedUnwilling, 1);
  assert.equal(sec.pressedPrivate, 0);
  assert.equal(sec.sickPressed, 0);
  assert.equal(sec.searchDelayWeeks, 3);
});

// 5. Lying under pressure opens handback after askDelay
check('lying under pressure opens handback in judge, public, and secretary with equalized delay', () => {
  const h = {
    id: 0, due: 3, from: 3, until: 6, kind: 'turned', opens: true,
    preferred: 0, alternate: true, portion: false, tie: 0.1,
    withdraws: true, cannot: false, warningLead: 2, known: 1,
    reason: 'unwilling', lies: true, shamed: false, sickHarm: false
  };
  const p = R.normalize({ askDelay: 1 });
  ['judge', 'public', 'secretary'].forEach((m) => {
    const dec = R.evaluateWithdrawal(m, h, p);
    assert.equal(dec.opens, true, m);
    assert.equal(dec.falseReason, true, m);
    assert.equal(dec.delay, 1, m);
    assert.equal(dec.openWeek, 2, m);
    assert.equal(dec.suppressed, false, m);
  });
});

// 6. No unwilling preset: free beats secretary at askDelay=1, ties at askDelay=0
check('no-unwilling preset: free beats secretary at askDelay=1 and ties at askDelay=0', () => {
  const m1 = R.runBatch(R.PRESETS.all_genuine, 1000, 1).modes;
  assert.equal(m1.free.unfed, 11448);
  assert.equal(m1.secretary.unfed, 11613);
  assert.equal(m1.ask_accept.unfed, 11613);
  assert.equal(m1.judge.unfed, 11531);
  assert.equal(m1.secretary.falseReasons, 0);
  assert.equal(m1.secretary.suppressed, 0);

  const m0 = R.runBatch(Object.assign({}, R.PRESETS.all_genuine, { askDelay: 0 }), 1000, 1).modes;
  assert.equal(m0.free.unfed, 11448);
  assert.equal(m0.ask_accept.unfed, 11448);
  assert.equal(m0.secretary.unfed, 11448);
});

// 7. Unknown mode throws and seed overflow is rejected
check('unknown mode throws and MAX_SEED overflow is rejected', () => {
  assert.throws(() => R.runVillage('bogus', {}, null, false), /unknown reason mode/);
  assert.throws(() => R.schedule('bogus', [], [1, 1]), /unknown reason mode/);
  assert.throws(() => R.runBatch({ seed: R.MAX_SEED + 1 }, 1), /invalid village seed range/);
  assert.throws(() => R.runBatch({ seed: R.MAX_SEED }, 2), /invalid village seed range/);
  assert.throws(() => R.runBatch({ seed: -1 }, 1), /invalid village seed range/);
});

// 8. Determinism and conservation across all presets
check('determinism and conservation across all presets (24 villages)', () => {
  Object.keys(R.PRESETS).forEach((k) => {
    const a = R.runBatch(R.PRESETS[k], 24, 1).modes;
    const b = R.runBatch(R.PRESETS[k], 24, 1).modes;
    assert.deepEqual(a, b, k + ': deterministic');
    R.MODES.forEach((m) => assertConservation(a[m], k + '/' + m));
  });
});

// 9. Exact default 1,000-village totals (post-council: cannot respected, equalized delay, two populations)
check('default 1,000-village totals match published post-council figures', () => {
  const m = R.runBatch({}, 1000, 1).modes;
  R.MODES.forEach((k) => assertConservation(m[k], k));
  assert.equal(m.free.potential, 22005);
  assert.equal(m.free.withdrawals, 3518);
  assert.equal(m.free.withdrawalsAwayAtDue, 1583);
  assert.equal(m.free.withdrawalsBackByDue, 1935);
  assert.equal(m.free.reasonSick, 1041);
  assert.equal(m.free.reasonGrieving, 698);
  assert.equal(m.free.reasonPrivate, 882);
  assert.equal(m.free.reasonUnwilling, 897);

  assert.equal(m.free.unfed, 11448);
  assert.equal(m.ask_accept.unfed, 11613);
  assert.equal(m.judge.unfed, 11505);
  assert.equal(m.public.unfed, 11461);
  assert.equal(m.secretary.unfed, 11546);

  assert.equal(m.free.earlyCoverVisits, 1306);
  assert.equal(m.ask_accept.earlyCoverVisits, 1000);
  assert.equal(m.judge.earlyCoverVisits, 732);
  assert.equal(m.public.earlyCoverVisits, 627);
  assert.equal(m.secretary.earlyCoverVisits, 865);

  assert.equal(m.judge.pressedVisits, 200);
  assert.equal(m.judge.pressedUnwilling, 110);
  assert.equal(m.judge.pressedPrivate, 90);
  assert.equal(m.judge.falseReasons, 795);
  assert.equal(m.judge.falseReasonsAwayAtDue, 358);
  assert.equal(m.judge.falseReasonsBackByDue, 437);

  assert.equal(m.public.pressedVisits, 271);
  assert.equal(m.public.sickPressed, 71);
  assert.equal(m.public.sickHouseholdHarm, 17);
  assert.equal(m.public.disclosureAudience, 16836);

  assert.equal(m.secretary.pressedVisits, 110);
  assert.equal(m.secretary.pressedUnwilling, 110);
  assert.equal(m.secretary.pressedPrivate, 0);
  assert.equal(m.secretary.sickPressed, 0);
  assert.equal(m.secretary.falseReasons, 404);
  assert.equal(m.secretary.falseReasonsAwayAtDue, 188);
  assert.equal(m.secretary.privateDisclosed, 882);
  assert.equal(m.secretary.disclosureAudience, 2621);
  assert.equal(m.secretary.searchDelayWeeks, 3025);
});

// 10. Page script parses and carries required verbatim notes, motto, and revised figures
check('page script parses and carries verbatim notes, motto, offering, and revised figures', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), (x) => x[1]);
  assert.equal(scripts.length, 1);
  new Function(scripts[0]);
  assert.ok(html.includes('Take the visit back; leave the reason with them.'));
  assert.ok(html.includes('Z_REASON_AS_TOLL'));
  assert.ok(html.includes('11,505'));
  assert.ok(html.includes('11,461'));
  assert.ok(html.includes('11,546'));
  assert.ok(html.includes('1,583'));
  assert.ok(html.includes('1,935'));
  assert.ok(html.includes('Wagers of self in a bet on what is right. Commitment and risk.  Private instructions are only read by the secretary or not at all.'));
  assert.ok(html.includes('As a general principle: the final understanding of each is a public/private mix and therefore trust is granting validity to private purpose.'));
});

if (ROBUST) {
  check('robust: 6 deterministic blocks (default + 5 fresh) at askDelay=1 and askDelay=0', () => {
    const starts = [1, 5001, 9001, 13001, 20001, 50001];
    let freeBeatsJudge = 0;
    starts.forEach((start) => {
      const m1 = R.runBatch({}, 1000, start).modes;
      R.MODES.forEach((k) => assertConservation(m1[k], 'd1/' + start + '/' + k));
      assert.ok(m1.ask_accept.unfed > m1.free.unfed, 'ask_accept worse than free at ' + start);
      assert.ok(m1.secretary.unfed > m1.judge.unfed, 'equalized secretary trails judge at ' + start);
      if (m1.free.unfed < m1.judge.unfed) freeBeatsJudge++;

      const m0 = R.runBatch({ askDelay: 0 }, 1000, start).modes;
      R.MODES.forEach((k) => assertConservation(m0[k], 'd0/' + start + '/' + k));
      assert.equal(m0.ask_accept.unfed, m0.free.unfed, 'askDelay=0 ties ask_accept and free at ' + start);
      assert.ok(m0.secretary.unfed > m0.judge.unfed, 'askDelay=0 secretary still trails judge at ' + start);
    });
    assert.equal(freeBeatsJudge, 3, 'free beats judge in 3 of 6 blocks');
  });

  check('robust: 500 varied parameter configurations preserve all identities', () => {
    for (let i = 0; i < 500; i++) {
      const seed = 70001 + i;
      const cfg = {
        seed: seed,
        withdraw: (i % 5) * 0.2,
        cannot: ((i >> 2) % 5) * 0.25,
        askDelay: i % 4,
        lieProb: ((i >> 3) % 5) * 0.25,
        shameProb: ((i >> 4) % 5) * 0.25
      };
      const b = R.runBatch(cfg, 1, seed).modes;
      R.MODES.forEach((m) => assertConservation(b[m], 'fuzz/' + i + '/' + m));
    }
  });
}

console.log('bench/reason: ' + passed + ' checks passed.');
