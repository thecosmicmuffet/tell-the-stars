'use strict';
var assert = require('assert');
var Quiet = require('../quiet/model.js');
var Restitution = require('../restitution/model.js');
var T = require('./model.js');

// 1. Exact Restitution legacy parity on default 4,000 stories
var restEns = Restitution.ensemble({ fields: 4000, seed: 1 });
var ens = T.ensemble(T.PRESETS.default, 4000, 1);

assert.strictEqual(ens.writtenOff, restEns.rows.dated.off, 'writtenOff must match Restitution.dated.off');
assert.strictEqual(ens.enrolledAtWriteOff, restEns.rows.dated.wrongOff, 'enrolledAtWriteOff must match Restitution.dated.wrongOff');
assert.strictEqual(ens.presentWrittenOff, restEns.rows.dated.wrongOff, 'static episodesWithOwed must match Restitution.dated.wrongOff');
assert.strictEqual(ens.returnedPresent, restEns.rows.dated.wrongReturned, 'returnedPresent must match Restitution.dated.wrongReturned');
assert.strictEqual(ens.neverReturnedPresent, 73, '73 never-returning present names');
assert.strictEqual(ens.owedCredits, restEns.rows.dated.owed, 'owedCredits must match Restitution.dated.owed');
assert.strictEqual(ens.policies.silent.repaired, restEns.rows.dated.repaired, 'silent.repaired must match Restitution.dated.repaired');
assert.strictEqual(ens.policies.silent.stillOwed, restEns.rows.dated.outstanding, 'silent.stillOwed must match Restitution.dated.outstanding');

// Exact pinned headline figures (4,000 static stories, seeds 1..4000)
assert.strictEqual(ens.writtenOff, 14521);
assert.strictEqual(ens.enrolledAtWriteOff, 580);
assert.strictEqual(ens.presentWrittenOff, 580);
assert.strictEqual(ens.absentWrittenOff, 13941);
assert.strictEqual(ens.returnedPresent, 507);
assert.strictEqual(ens.neverReturnedPresent, 73);
assert.strictEqual(ens.owedCredits, 1104);

assert.strictEqual(ens.policies.silent.rollCalls, 168000);
assert.strictEqual(ens.policies.silent.rollBytes, 2688000);
assert.strictEqual(ens.policies.silent.noticesSent, 0);
assert.strictEqual(ens.policies.silent.repaired, 812);
assert.strictEqual(ens.policies.silent.stillOwed, 292);
assert.strictEqual(ens.policies.silent.genuineStillOwed, 292);

assert.strictEqual(ens.policies.bare.noticesSent, 14521);
assert.strictEqual(ens.policies.bare.noticesToPresent, 580);
assert.strictEqual(ens.policies.bare.noticesToAbsent, 13941);
assert.strictEqual(ens.policies.bare.noticeBytes, 348504);
assert.strictEqual(ens.policies.bare.learnedWriteOff, 174);
assert.strictEqual(ens.policies.bare.learnedAccount, 0);
assert.strictEqual(ens.policies.bare.neverReturnedReached, 0);
assert.strictEqual(ens.policies.bare.crossings, 172);

assert.strictEqual(ens.policies.account.noticesSent, 14521);
assert.strictEqual(ens.policies.account.noticeBytes, 697008);
assert.strictEqual(ens.policies.account.learnedAccount, 174);
assert.strictEqual(ens.policies.account.neverReturnedLearnedAccount, 0);
assert.strictEqual(ens.policies.account.crossings, 172);

// Causal retried counts (fixed ack timing: 56,868 notices, 1,104 to present, 299 acks, 2,734,448 B)
assert.strictEqual(ens.policies.retried.noticesSent, 56868);
assert.strictEqual(ens.policies.retried.noticesToPresent, 1104);
assert.strictEqual(ens.policies.retried.noticesToAbsent, 55764);
assert.strictEqual(ens.policies.retried.acksSent, 299);
assert.strictEqual(ens.policies.retried.noticeBytes, 2734448);
assert.strictEqual(ens.policies.retried.learnedAccount, 299);
assert.strictEqual(ens.policies.retried.neverReturnedLearnedAccount, 27);
assert.strictEqual(ens.policies.retried.crossings, 270);

assert.strictEqual(ens.policies.arrival_as_consent.falseConsents, 174);
assert.strictEqual(ens.policies.arrival_as_consent.falseReleasedCredits, 177);
assert.strictEqual(ens.policies.arrival_as_consent.genuineStillOwed, 469);
assert.strictEqual(ens.policies.arrival_as_consent.lateCertIgnored, 174);
assert.strictEqual(ens.policies.arrival_as_consent.repaired, 635);
assert.strictEqual(ens.policies.arrival_as_consent.stillOwed, 292);

// Silence after dispatch (misuse 2a) with delivered/undelivered and heard/silent decomposition
var sas = ens.policies.silence_after_send;
assert.strictEqual(sas.falseConsents, 299);
assert.strictEqual(sas.falseReleasedCredits, 823);
assert.strictEqual(sas.falseConsentsDelivered, 2);
assert.strictEqual(sas.falseReleasedCreditsDelivered, 5);
assert.strictEqual(sas.falseConsentsUndelivered, 297);
assert.strictEqual(sas.falseReleasedCreditsUndelivered, 818);
assert.strictEqual(sas.falseConsentsHeardBeforeDeadline, 147);
assert.strictEqual(sas.falseReleasedCreditsHeardBeforeDeadline, 294);
assert.strictEqual(sas.falseConsentsSilentAtDeadline, 152);
assert.strictEqual(sas.falseReleasedCreditsSilentAtDeadline, 529);
assert.strictEqual(sas.lateCertIgnored, 226);
assert.strictEqual(sas.repaired, 281);
assert.strictEqual(sas.stillOwed, 0);
assert.strictEqual(sas.genuineStillOwed, 823);

// Silence after delivered notice (misuse 2b) on default same road
var sad = ens.policies.silence_after_delivery;
assert.strictEqual(sad.falseConsents, 1);
assert.strictEqual(sad.falseReleasedCredits, 3);
assert.strictEqual(sad.falseConsentsDelivered, 1);
assert.strictEqual(sad.falseConsentsUndelivered, 0);
assert.strictEqual(sad.falseConsentsHeardBeforeDeadline, 1);
assert.strictEqual(sad.falseConsentsSilentAtDeadline, 0);
assert.strictEqual(sad.repaired, 809);
assert.strictEqual(sad.stillOwed, 292);
assert.strictEqual(sad.genuineStillOwed, 295);

// 2. Conservation & decomposition invariants across every policy and every preset
Object.keys(T.PRESETS).forEach(function (name) {
  var e = T.ensemble(T.PRESETS[name], 4000, 1);
  T.POLICIES.forEach(function (pol) {
    var x = e.policies[pol];
    assert.strictEqual(x.repaired + x.stillOwed + x.falseReleasedCredits, e.owedCredits, 'conservation failed for ' + name + '/' + pol);
    assert.strictEqual(x.stillOwed + x.falseReleasedCredits, x.genuineStillOwed, 'genuineStillOwed failed for ' + name + '/' + pol);
    assert.strictEqual(x.noticesToPresent + x.noticesToAbsent, x.noticesSent, 'notice split failed for ' + name + '/' + pol);
    assert.strictEqual(x.falseConsentsDelivered + x.falseConsentsUndelivered, x.falseConsents, 'deliv/undeliv split failed for ' + name + '/' + pol);
    assert.strictEqual(x.falseConsentsHeardBeforeDeadline + x.falseConsentsSilentAtDeadline, x.falseConsents, 'heard/silent split failed for ' + name + '/' + pol);
    assert.strictEqual(x.falseReleasedCreditsDelivered + x.falseReleasedCreditsUndelivered, x.falseReleasedCredits, 'deliv/undeliv credit split failed');
    assert.strictEqual(x.falseReleasedCreditsHeardBeforeDeadline + x.falseReleasedCreditsSilentAtDeadline, x.falseReleasedCredits, 'heard/silent credit split failed');
  });
});

// 3. Controls: second road, fast notice (lag 7), immediate cert, independent loss, later enrollment
var sec = T.ensemble(T.PRESETS.second_road, 4000, 1);
assert.strictEqual(sec.policies.account.learnedAccount, 472);
assert.strictEqual(sec.policies.account.neverReturnedLearnedAccount, 61);
assert.strictEqual(sec.policies.retried.noticesSent, 56681);
assert.strictEqual(sec.policies.retried.acksSent, 751);
assert.strictEqual(sec.policies.retried.noticeBytes, 2732704);
assert.strictEqual(sec.policies.retried.crossings, 359);
assert.strictEqual(sec.policies.retried.neverReturnedLearnedAccount, 73);
assert.strictEqual(sec.policies.arrival_as_consent.falseReleasedCredits, 902);
assert.strictEqual(sec.policies.silence_after_delivery.falseConsents, 120);
assert.strictEqual(sec.policies.silence_after_delivery.falseReleasedCredits, 421);
assert.strictEqual(sec.policies.silence_after_delivery.falseConsentsHeardBeforeDeadline, 59);
assert.strictEqual(sec.policies.silence_after_delivery.falseConsentsSilentAtDeadline, 61);

var fast = T.ensemble(T.PRESETS.fast_notice, 4000, 1);
assert.strictEqual(fast.policies.account.learnedAccount, 179);
T.POLICIES.forEach(function (pol) {
  assert.strictEqual(fast.policies[pol].crossings, 0, 'noticeLag=7 must yield 0 crossings');
});

var imm = T.ensemble(T.PRESETS.immediate_cert, 4000, 1);
T.POLICIES.forEach(function (pol) {
  assert.strictEqual(imm.policies[pol].crossings, 0, 'certLag=0 must yield 0 crossings');
});
assert.strictEqual(imm.policies.arrival_as_consent.falseConsents, 2);
assert.strictEqual(imm.policies.silence_after_send.falseConsents, 152);
assert.strictEqual(imm.policies.silence_after_delivery.falseConsents, 0);

// Same-tick tie-breaking test: noticeLag=8, certLag=0 -> tArr0 = 46 === tCertArr = 46; cert must take precedence
var tie = T.ensemble({ noticeLag: 8, certLag: 0 }, 4000, 1);
assert.strictEqual(tie.policies.arrival_as_consent.learnedAccount, 179);
assert.strictEqual(tie.policies.arrival_as_consent.falseConsents, 6, 'all 173 same-tick certs must take precedence over arrival_as_consent (leaving only 6 later returns)');

// Two-roll-road second-road routing test: road-1 people must get road 0, lifting reach for both roads
var twoSame = T.ensemble({ roads: 2, noticeRoad: 'same' }, 1000, 1);
var twoSec = T.ensemble({ roads: 2, noticeRoad: 'second' }, 1000, 1);
assert(twoSec.policies.account.learnedAccount > twoSame.policies.account.learnedAccount * 1.8, 'second road must use opposite road for both roll roads');

var later = T.ensemble(T.PRESETS.later_enroll, 4000, 1);
var restLater = Restitution.ensemble({ fields: 4000, seed: 1, join: 0.5 });
assert.strictEqual(later.enrolledAtWriteOff, 580, 'later_enroll enrolledAtWriteOff stays 580');
assert.strictEqual(later.presentWrittenOff, 1740, 'later_enroll episodesWithOwed is 1740');
assert.strictEqual(later.owedCredits, restLater.rows.dated.owed, 'later_enroll owed parity with Restitution');
assert.strictEqual(later.policies.silent.repaired, restLater.rows.dated.repaired, 'later_enroll repaired parity with Restitution');
assert.strictEqual(later.policies.retried.noticesToPresent, 2893, 'per-send retry attribution under later enrollment');

// 4. Regression hand-trace seeds: 70 (crossing), 66 (late cert past grace), 41 (4 of the 73), 2107 (causal ack), 3267 (clear dep, stormy arr)
var s70 = T.run(Object.assign({}, T.PRESETS.default, { seed: 70 }));
assert.strictEqual(s70.policies.account.crossings, 6);
assert.strictEqual(s70.policies.arrival_as_consent.falseConsents, 6);
assert.strictEqual(s70.trace[0].tSend0, 38);
assert.strictEqual(s70.trace[0].tArr0, 48);
assert.strictEqual(s70.trace[0].tCertSend, 46);
assert.strictEqual(s70.trace[0].tCertArr, 58);

var s66 = T.run(Object.assign({}, T.PRESETS.default, { seed: 66 }));
var p66 = s66.trace[2];
assert.strictEqual(p66.tCertSend, 61);
assert.strictEqual(p66.tCertArr, 73);
assert.strictEqual(p66.deadlineSend, 68);
assert.strictEqual(s66.policies.silence_after_send.falseConsentsHeardBeforeDeadline, 1);
assert.strictEqual(s66.policies.silence_after_send.falseConsentsUndelivered, 1);

var s41 = T.run(Object.assign({}, T.PRESETS.default, { seed: 41 }));
assert.strictEqual(s41.neverReturnedPresent, 4);
assert.strictEqual(s41.policies.account.neverReturnedLearnedAccount, 0);
assert.strictEqual(s41.policies.retried.neverReturnedLearnedAccount, 4);
assert.strictEqual(s41.policies.silence_after_send.falseReleasedCredits, 16);

// Seed 2107 person 0: notice 38->48, ack arrives at 58, so retry at tick 53 MUST still fire!
var s2107 = T.run(Object.assign({}, T.PRESETS.default, { seed: 2107 }));
var p2107 = s2107.trace[0];
assert.strictEqual(p2107.ackArrivedAt, 58);
assert.strictEqual(p2107.retryEvents.length, 2, 'retry at tick 53 must fire before ack arrives at tick 58');
assert.strictEqual(p2107.retryEvents[0].tSend, 38);
assert.strictEqual(p2107.retryEvents[1].tSend, 53);

// Seed 3267 person 0: one of the 73 with clear departure (38) and stormy arrival (48)
var s3267 = T.run(Object.assign({}, T.PRESETS.default, { seed: 3267 }));
assert.strictEqual(s3267.sky[0][38], false);
assert.strictEqual(s3267.sky[0][48], true);
assert.strictEqual(s3267.trace[0].deliv0, false);

// 5. Determinism & malformed input normalization
var again = T.run({ seed: 70, noticeLag: 10, certLag: 12 });
assert.deepStrictEqual(s70.policies, again.policies);
var clean = T.normalize({ noticeLag: '', certLag: -5, graceCalls: 99, noticeRoad: 'bogus' });
assert.strictEqual(clean.noticeLag, 10);
assert.strictEqual(clean.certLag, 0);
assert.strictEqual(clean.graceCalls, 4);
assert.strictEqual(clean.noticeRoad, 'same');

console.log('tidings bench ok — 4,000 stories verified (causal retries 56,868 / 2,734,448 B; silence split 299 [2 deliv / 297 undeliv, 147 heard / 152 silent] vs 1 [3 cr], second-road 120 [421 cr])');

if (process.env.TIDINGS_ROBUST) {
  var big = T.ensemble(T.PRESETS.default, 10000, 1);
  assert(big.policies.account.neverReturnedLearnedAccount <= Math.ceil(big.neverReturnedPresent * 0.05), 'same-road single notice reaches almost none of never-returned over 10k stories');
  for (var b = 0; b < 8; b++) {
    var start = 10001 + b * 4000;
    var blk = T.ensemble(T.PRESETS.default, 4000, start);
    assert(blk.policies.account.learnedAccount < blk.presentWrittenOff * 0.45);
    assert(blk.policies.retried.learnedAccount > blk.policies.account.learnedAccount);
    assert(blk.policies.retried.neverReturnedLearnedAccount > blk.policies.account.neverReturnedLearnedAccount);
    assert(blk.policies.account.crossings > 100);
    assert(blk.policies.arrival_as_consent.falseReleasedCredits > 100);
    assert(blk.policies.silence_after_send.falseReleasedCredits > blk.owedCredits * 0.65);
    assert(blk.policies.silence_after_send.falseConsentsUndelivered > blk.policies.silence_after_send.falseConsentsDelivered);
    var blkSec = T.ensemble(T.PRESETS.second_road, 4000, start);
    assert(blkSec.policies.account.learnedAccount > blk.policies.account.learnedAccount * 2);
    assert(blkSec.policies.arrival_as_consent.falseReleasedCredits > blk.policies.arrival_as_consent.falseReleasedCredits * 3);
    assert(blkSec.policies.silence_after_delivery.falseReleasedCredits > 250, 'second road receipt-gated silence still erases >250 credits');
  }
  console.log('tidings bench robust ok — 10,000-story block + 8 fresh 4,000-story blocks verified');
}
