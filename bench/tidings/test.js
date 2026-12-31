'use strict';
var assert = require('assert');
var Quiet = require('../quiet/model.js');
var Restitution = require('../restitution/model.js');
var T = require('./model.js');

// 1. Exact Restitution legacy parity on default 4,000 stories
var restEns = Restitution.ensemble({ fields: 4000, seed: 1 });
var ens = T.ensemble(T.PRESETS.default, 4000, 1);

assert.strictEqual(ens.writtenOff, restEns.rows.dated.off, 'writtenOff must match Restitution.dated.off');
assert.strictEqual(ens.presentWrittenOff, restEns.rows.dated.wrongOff, 'presentWrittenOff must match Restitution.dated.wrongOff');
assert.strictEqual(ens.returnedPresent, restEns.rows.dated.wrongReturned, 'returnedPresent must match Restitution.dated.wrongReturned');
assert.strictEqual(ens.neverReturnedPresent, 73, '73 never-returning present names');
assert.strictEqual(ens.owedCredits, restEns.rows.dated.owed, 'owedCredits must match Restitution.dated.owed');
assert.strictEqual(ens.policies.silent.repaired, restEns.rows.dated.repaired, 'silent.repaired must match Restitution.dated.repaired');
assert.strictEqual(ens.policies.silent.stillOwed, restEns.rows.dated.outstanding, 'silent.stillOwed must match Restitution.dated.outstanding');

// Exact pinned headline figures (4,000 static stories, seeds 1..4000)
assert.strictEqual(ens.writtenOff, 14521);
assert.strictEqual(ens.presentWrittenOff, 580);
assert.strictEqual(ens.absentWrittenOff, 13941);
assert.strictEqual(ens.returnedPresent, 507);
assert.strictEqual(ens.neverReturnedPresent, 73);
assert.strictEqual(ens.owedCredits, 1104);

assert.strictEqual(ens.policies.silent.rollCalls, 168000);
assert.strictEqual(ens.policies.silent.rollBytes, 2688000);
assert.strictEqual(ens.policies.silent.noticesSent, 0);
assert.strictEqual(ens.policies.silent.learnedWriteOff, 0);
assert.strictEqual(ens.policies.silent.crossings, 0);
assert.strictEqual(ens.policies.silent.repaired, 812);
assert.strictEqual(ens.policies.silent.stillOwed, 292);
assert.strictEqual(ens.policies.silent.falseConsents, 0);

assert.strictEqual(ens.policies.bare.noticesSent, 14521);
assert.strictEqual(ens.policies.bare.noticesToPresent, 580);
assert.strictEqual(ens.policies.bare.noticesToAbsent, 13941);
assert.strictEqual(ens.policies.bare.noticeBytes, 348504);
assert.strictEqual(ens.policies.bare.learnedWriteOff, 174);
assert.strictEqual(ens.policies.bare.learnedAccount, 0);
assert.strictEqual(ens.policies.bare.neverReturnedReached, 0);
assert.strictEqual(ens.policies.bare.crossings, 172);
assert.strictEqual(ens.policies.bare.falseConsents, 0);

assert.strictEqual(ens.policies.account.noticesSent, 14521);
assert.strictEqual(ens.policies.account.noticeBytes, 697008);
assert.strictEqual(ens.policies.account.learnedWriteOff, 174);
assert.strictEqual(ens.policies.account.learnedAccount, 174);
assert.strictEqual(ens.policies.account.neverReturnedReached, 0);
assert.strictEqual(ens.policies.account.crossings, 172);
assert.strictEqual(ens.policies.account.falseConsents, 0);

assert.strictEqual(ens.policies.retried.noticesSent, 56867);
assert.strictEqual(ens.policies.retried.noticesToPresent, 1103);
assert.strictEqual(ens.policies.retried.noticesToAbsent, 55764);
assert.strictEqual(ens.policies.retried.noticeBytes, 2734400);
assert.strictEqual(ens.policies.retried.learnedWriteOff, 299);
assert.strictEqual(ens.policies.retried.learnedAccount, 299);
assert.strictEqual(ens.policies.retried.neverReturnedReached, 27);
assert.strictEqual(ens.policies.retried.neverReturnedLearnedAccount, 27);
assert.strictEqual(ens.policies.retried.crossings, 270);
assert.strictEqual(ens.policies.retried.falseConsents, 0);

assert.strictEqual(ens.policies.arrival_as_consent.falseConsents, 174);
assert.strictEqual(ens.policies.arrival_as_consent.falseReleasedCredits, 177);
assert.strictEqual(ens.policies.arrival_as_consent.lateCertIgnored, 174);
assert.strictEqual(ens.policies.arrival_as_consent.repaired, 635);
assert.strictEqual(ens.policies.arrival_as_consent.stillOwed, 292);

assert.strictEqual(ens.policies.silence_as_consent.falseConsents, 299);
assert.strictEqual(ens.policies.silence_as_consent.falseReleasedCredits, 823);
assert.strictEqual(ens.policies.silence_as_consent.lateCertIgnored, 226);
assert.strictEqual(ens.policies.silence_as_consent.repaired, 281);
assert.strictEqual(ens.policies.silence_as_consent.stillOwed, 0);

// 2. Conservation invariant across every policy and every preset
Object.keys(T.PRESETS).forEach(function (name) {
  var e = T.ensemble(T.PRESETS[name], 4000, 1);
  T.POLICIES.forEach(function (pol) {
    var x = e.policies[pol];
    assert.strictEqual(
      x.repaired + x.stillOwed + x.falseReleasedCredits,
      e.owedCredits,
      'conservation failed for ' + name + '/' + pol
    );
    assert.strictEqual(
      x.noticesToPresent + x.noticesToAbsent,
      x.noticesSent,
      'notice split failed for ' + name + '/' + pol
    );
  });
});

// 3. Controls: second road, immediate cert, independent loss, later enrollment
var sec = T.ensemble(T.PRESETS.second_road, 4000, 1);
assert.strictEqual(sec.policies.account.learnedAccount, 472);
assert.strictEqual(sec.policies.account.neverReturnedLearnedAccount, 61);
assert.strictEqual(sec.policies.retried.neverReturnedLearnedAccount, 73);
assert.strictEqual(sec.policies.arrival_as_consent.falseReleasedCredits, 902);
assert(sec.policies.arrival_as_consent.falseReleasedCredits > ens.policies.arrival_as_consent.falseReleasedCredits,
  'better delivery must worsen arrival_as_consent');

var imm = T.ensemble(T.PRESETS.immediate_cert, 4000, 1);
T.POLICIES.forEach(function (pol) {
  assert.strictEqual(imm.policies[pol].crossings, 0, 'certLag=0 must yield 0 crossings');
});
assert.strictEqual(imm.policies.silence_as_consent.falseConsents, 152);
assert.strictEqual(imm.policies.silence_as_consent.falseReleasedCredits, 529);

var indep = T.ensemble(T.PRESETS.indep_loss, 4000, 1);
assert.strictEqual(indep.presentWrittenOff, 273);
assert.strictEqual(indep.neverReturnedPresent, 3);
assert.strictEqual(indep.policies.retried.neverReturnedLearnedAccount, 3);

var later = T.ensemble(T.PRESETS.later_enroll, 4000, 1);
var restLater = Restitution.ensemble({ fields: 4000, seed: 1, join: 0.5 });
assert.strictEqual(later.owedCredits, restLater.rows.dated.owed, 'later_enroll owed parity with Restitution');
assert.strictEqual(later.policies.silent.repaired, restLater.rows.dated.repaired, 'later_enroll repaired parity with Restitution');

// 4. Regression hand-trace seeds: 70 (crossing), 66 (late cert past grace), 41 (one of the 73)
var s70 = T.run(Object.assign({}, T.PRESETS.default, { seed: 70 }));
assert.strictEqual(s70.presentWrittenOff, 6);
assert.strictEqual(s70.policies.account.crossings, 6);
assert.strictEqual(s70.policies.arrival_as_consent.falseConsents, 6);
assert.strictEqual(s70.trace[0].tSend0, 38);
assert.strictEqual(s70.trace[0].tArr0, 48);
assert.strictEqual(s70.trace[0].tCertSend, 46);
assert.strictEqual(s70.trace[0].tCertArr, 58);
assert.strictEqual(s70.trace[0].crossed0, true);

var s66 = T.run(Object.assign({}, T.PRESETS.default, { seed: 66 }));
var p66 = s66.trace[2];
assert.strictEqual(p66.cOff, 2);
assert.strictEqual(p66.cRet, 4);
assert.strictEqual(p66.tCertArr, 73);
assert.strictEqual(p66.deadline, 68);
assert(p66.tCertArr > p66.deadline, 'seed 66 cert arrives after grace deadline');
assert.strictEqual(s66.policies.silence_as_consent.lateCertIgnored, 1);
assert.strictEqual(s66.policies.silence_as_consent.falseReleasedCredits, p66.owed);

var s41 = T.run(Object.assign({}, T.PRESETS.default, { seed: 41 }));
assert.strictEqual(s41.neverReturnedPresent, 4);
assert.strictEqual(s41.policies.account.neverReturnedLearnedAccount, 0);
assert.strictEqual(s41.policies.retried.neverReturnedLearnedAccount, 4);
assert.strictEqual(s41.policies.silence_as_consent.falseReleasedCredits, 16);

// 5. Determinism & malformed input normalization
var again = T.run({ seed: 70, noticeLag: 10, certLag: 12 });
assert.deepStrictEqual(s70.policies, again.policies);
var clean = T.normalize({ noticeLag: '', certLag: -5, graceCalls: 99, noticeRoad: 'bogus' });
assert.strictEqual(clean.noticeLag, 10);
assert.strictEqual(clean.certLag, 0);
assert.strictEqual(clean.graceCalls, 4);
assert.strictEqual(clean.noticeRoad, 'same');

console.log('tidings bench ok — 4,000 stories verified (580 present, 73 never-heard, 174/580 & 0/73 single notice, 299/580 & 27/73 retried, 172 crossings, 177/823 false credits)');

if (process.env.TIDINGS_ROBUST) {
  // 10,000-story block + 8 fresh 4,000-story blocks
  var big = T.ensemble(T.PRESETS.default, 10000, 1);
  assert(big.policies.account.neverReturnedLearnedAccount <= Math.ceil(big.neverReturnedPresent * 0.05), 'same-road single notice reaches almost none of never-returned over 10k stories');
  console.log('10k block:', { present: big.presentWrittenOff, never: big.neverReturnedPresent, singleAcct: big.policies.account.learnedAccount, singleNever: big.policies.account.neverReturnedLearnedAccount, retriedNever: big.policies.retried.neverReturnedLearnedAccount, crossings: big.policies.account.crossings, fArr: big.policies.arrival_as_consent.falseReleasedCredits, fSil: big.policies.silence_as_consent.falseReleasedCredits });
  for (var b = 0; b < 8; b++) {
    var start = 10001 + b * 4000;
    var blk = T.ensemble(T.PRESETS.default, 4000, start);
    assert(blk.policies.account.learnedAccount < blk.presentWrittenOff * 0.45, 'same-road single notice stays well under 45%');
    assert(blk.policies.retried.learnedAccount > blk.policies.account.learnedAccount, 'retried beats single notice in every block');
    assert(blk.policies.retried.neverReturnedLearnedAccount > blk.policies.account.neverReturnedLearnedAccount, 'retried beats single notice on never-returned');
    assert(blk.policies.account.crossings > 100, 'crossings exceed 100 per 4k block');
    assert(blk.policies.arrival_as_consent.falseReleasedCredits > 100, 'arrival_as_consent harms >100 credits per 4k block');
    assert(blk.policies.silence_as_consent.falseReleasedCredits > blk.owedCredits * 0.65, 'silence_as_consent erases >65% of owed credits');
    var blkSec = T.ensemble(T.PRESETS.second_road, 4000, start);
    assert(blkSec.policies.account.learnedAccount > blk.policies.account.learnedAccount * 2, 'second road more than doubles single-notice reach');
    assert(blkSec.policies.arrival_as_consent.falseReleasedCredits > blk.policies.arrival_as_consent.falseReleasedCredits * 3, 'second road triples arrival_as_consent harm');
  }
  console.log('tidings bench robust ok — 10,000-story block + 8 fresh 4,000-story blocks verified');
}
