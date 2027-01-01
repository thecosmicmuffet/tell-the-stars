'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./model.js');
const D = require('../deed/model.js');

const ROBUST = process.env.WAIVER_ROBUST === '1';
const MUTUAL_POLICIES = ['mutual_waiver', 'witness_mutual', 'hesitant_mutual', 'witness_hesitant'];
const MISUSE_POLICIES = ['sender_waiver', 'silence_waiver'];
let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('ok ' + passed + ' - ' + name);
}
function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function account(r) {
  assert.strictEqual(r.totalDeeds, r.agencyDeeds + r.releaseDeeds, r.policy + ': kind partition');
  assert.strictEqual(r.agencyDeeds, r.agencyDelivered + r.agencyStopped, r.policy + ': agency partition');
  assert.strictEqual(r.releaseDeeds, r.releaseDelivered + r.releaseStopped, r.policy + ': release partition');
  assert.strictEqual(r.delivered, r.agencyDelivered + r.releaseDelivered, r.policy + ': delivered partition');
  assert.strictEqual(r.stopped, r.agencyStopped + r.releaseStopped, r.policy + ': stopped partition');
  assert.strictEqual(r.delivered + r.stopped, r.totalDeeds, r.policy + ': outcome partition');
  assert.strictEqual(r.releaseStopped, r.baselineReleaseStops + r.waiverStops, r.policy + ': release stop origin');
  assert.strictEqual(r.waiverStops, r.authorizedWaivers + r.unauthorizedStops, r.policy + ': waiver stop authority');
  assert.strictEqual(r.waiverStops, r.consentPresentWaiverStops + r.unconsentedWaiverStops, r.policy + ': waiver stop consent');
  assert.strictEqual(r.authorizedWaivers, r.genuineMistakeWaivers + r.nonMistakeWaivers, r.policy + ': waiver allegation partition');
  assert.ok(r.consentPresentWaiverStops <= r.waiverStops, r.policy + ': consent-present bound');
  assert.ok(r.authorizedWaivers <= r.consentPresentWaiverStops, r.policy + ': authorized consent bound');
  assert.strictEqual(r.mistakeDeeds, r.genuineMistakesKept + r.genuineMistakeWaivers + r.genuineMistakeUnauthorized + r.genuineMistakeBaselineStops, r.policy + ': mistake partition');
  assert.strictEqual(r.disguisedReleases, r.disguisedReleaseStops + r.disguisedReleaseDelivered, r.policy + ': disguise partition');
  assert.strictEqual(r.senderHarm, r.senderHarmRecall + r.senderHarmDeath, r.policy + ': sender harm split');
  assert.ok(r.senderHarm <= r.agencyDelivered, r.policy + ': sender harm bound');
  assert.ok(r.senderWaivers <= r.unauthorizedStops, r.policy + ': sender waiver bound');
  assert.ok(r.silentWaivers <= r.unauthorizedStops, r.policy + ': silent waiver bound');
  assert.ok(r.consentTooLate <= r.releaseDelivered, r.policy + ': late consent bound');
  assert.strictEqual(r.archiveAttempts, r.archiveRecovered + r.archiveFailed, r.policy + ': archive partition');
  assert.ok(r.archiveAttempts <= r.archiveDeposits, r.policy + ': archive attempt bound');
  assert.ok(r.releaseDelayWeeks <= r.delayWeeks, r.policy + ': release delay bound');
  assert.ok(r.unprovokedHesitationWeeks <= r.hesitationWeeks, r.policy + ': idle hesitation bound');
  if (r.policy === 'release_copy') {
    assert.strictEqual(r.waiverStops, 0, r.policy + ': baseline has no waiver overlay');
    assert.strictEqual(r.unauthorizedStops, 0, r.policy + ': baseline stops are not waiver stops');
    assert.strictEqual(r.unconsentedWaiverStops, 0, r.policy + ': baseline stops are not overlay stops');
  }
  if (MUTUAL_POLICIES.includes(r.policy)) {
    assert.strictEqual(r.authorizedWaivers, r.waiverStops, r.policy + ': every mutual stop has consent');
    assert.strictEqual(r.consentPresentWaiverStops, r.waiverStops, r.policy + ': mutual consent presence');
    assert.strictEqual(r.unauthorizedStops, 0, r.policy + ': mutual stop without authority');
    assert.strictEqual(r.unconsentedWaiverStops, 0, r.policy + ': mutual stop without consent');
  }
  if (MISUSE_POLICIES.includes(r.policy)) {
    assert.strictEqual(r.authorizedWaivers, 0, r.policy + ': misuse cannot authorize itself');
    assert.strictEqual(r.unauthorizedStops, r.waiverStops, r.policy + ': misuse stop authority');
    assert.strictEqual(r.unconsentedWaiverStops, r.waiverStops - r.consentPresentWaiverStops, r.policy + ': misuse stop consent');
  }
}

const baseCustom = {
  trueKind: 'release', event: 'recall', isMistake: true, disguised: false,
  deedArr: 4, eventTick: 2, noticeLag: 1, noticeLost: false,
  agentLoyal: false, archiveLost: false, responseLost: false
};
function trace(extra) {
  return Object.assign({}, baseCustom, extra || {});
}
function decision(r) {
  return {
    delivered: r.delivered,
    stopped: r.stopped,
    execTick: r.execTick,
    arrivalTick: r.arrivalTick,
    scheduledTick: r.scheduledTick,
    stoppedBy: r.stoppedBy,
    waiverApplied: r.waiverApplied
  };
}

check('keyed is deterministic and unbiased over 10,000 draws', () => {
  let sum = 0;
  for (let i = 0; i < 10000; i++) {
    const a = M.keyed(41 + (i % 100), Math.floor(i / 100), 31);
    assert.strictEqual(a, M.keyed(41 + (i % 100), Math.floor(i / 100), 31));
    assert.ok(a >= 0 && a < 1);
    sum += a;
  }
  near(sum / 10000, 0.5, 0.02);
});

check('normalizeConfig preserves zeros, defaults blanks, and clamps answer probabilities', () => {
  const c = M.normalizeConfig({
    seed: 0, consentProb: 0.8, refusalProb: 0.5, responseLoss: 0,
    maxResponseLag: 0, waiverWindow: 0, hesitationWeeks: 0,
    recallProb: 0, deathProb: 0, disguiseProb: 0, mistakeProb: 0
  });
  assert.strictEqual(c.seed, 0);
  assert.strictEqual(c.consentProb, 0.8);
  near(c.refusalProb, 0.2, 1e-12);
  assert.strictEqual(c.responseLoss, 0);
  assert.strictEqual(c.maxResponseLag, 0);
  assert.strictEqual(c.waiverWindow, 0);
  assert.strictEqual(c.hesitationWeeks, 0);
  const blanks = M.normalizeConfig({ consentProb: '', refusalProb: '', waiverWindow: '', hesitationWeeks: '' });
  assert.strictEqual(blanks.consentProb, M.DEFAULT_CONFIG.consentProb);
  assert.strictEqual(blanks.refusalProb, M.DEFAULT_CONFIG.refusalProb);
  assert.strictEqual(blanks.waiverWindow, 2);
  assert.strictEqual(blanks.hesitationWeeks, 2);
});

check('publicView strips hidden facts and witness adds only the countersigned type', () => {
  const deed = M.buildDeed({ seed: 7 }, trace({ disguised: true, receiverStance: 'silent' }));
  const pub = M.publicView(deed, { seed: 7 }, false);
  assert.deepStrictEqual(Object.keys(pub).sort(), [
    'archiveCopyArr', 'consentArr', 'deedArr', 'label', 'noticeArr',
    'proposalArr', 'refusalArr', 'witnessed'
  ]);
  assert.strictEqual(pub.label, 'agency');
  assert.strictEqual(pub.witnessed, false);
  const witnessed = M.publicView(deed, { seed: 7 }, true);
  assert.strictEqual(witnessed.label, 'release');
  assert.strictEqual(witnessed.witnessed, true);
  for (const key of ['trueKind', 'isMistake', 'receiverStance', 'purpose', 'privatePurpose', 'ideal']) {
    assert.ok(!(key in pub), key + ' leaked without witness');
    assert.ok(!(key in witnessed), key + ' leaked with witness');
  }
});

check('release-copy baseline matches Deed typed_archive on hand traces', () => {
  const list = [
    trace({}),
    trace({ trueKind: 'agency', isMistake: false, event: 'death', noticeLag: 4 }),
    trace({ disguised: true, agentLoyal: true, receiverStance: 'silent' }),
    trace({ event: 'none', isMistake: false }),
    trace({ receiverStance: 'refuse', responseLag: 2 })
  ];
  list.forEach((custom, i) => {
    const raw = { seed: 20 + i, waiverWindow: 2, hesitationWeeks: 2, archiveLag: 2 };
    const actual = M.runDeed('release_copy', raw, custom);
    const deed = D.buildDeed(D.normalizeConfig(raw), custom);
    const expected = D.runDeed('typed_archive', raw, deed);
    assert.strictEqual(actual.delivered, expected.delivered, 'delivered ' + i);
    assert.strictEqual(actual.stopped, expected.stopped, 'stopped ' + i);
    assert.strictEqual(actual.execTick, expected.execTick, 'execTick ' + i);
    assert.strictEqual(actual.stoppedBy, expected.stoppedBy, 'stoppedBy ' + i);
    assert.strictEqual(actual.delayWeeks, expected.delayWeeks, 'delay ' + i);
    for (const k of ['archiveDeposits', 'archiveAttempts', 'archiveRecovered', 'archiveFailed']) {
      assert.strictEqual(actual[k], expected[k], k + ' ' + i);
    }
    account(actual);
  });
});

check('hand traces: consent reverses, refusal and silence do not', () => {
  const consent = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ receiverStance: 'consent', responseLag: 1 }));
  assert.strictEqual(consent.deed.proposalArr, 3);
  assert.strictEqual(consent.deed.consentArr, 4);
  assert.strictEqual(consent.release_copy.delivered, 1);
  assert.strictEqual(consent.release_copy.execTick, 4);
  for (const p of ['sender_waiver', 'mutual_waiver', 'silence_waiver', 'witness_mutual', 'hesitant_mutual', 'witness_hesitant']) {
    assert.strictEqual(consent[p].stopped, 1, p);
    assert.strictEqual(consent[p].baselineReleaseStops, 0, p);
    assert.strictEqual(consent[p].waiverStops, 1, p);
    assert.strictEqual(consent[p].consentPresentWaiverStops, 1, p);
    assert.strictEqual(consent[p].unconsentedWaiverStops, 0, p);
    account(consent[p]);
  }
  for (const p of MUTUAL_POLICIES) {
    assert.strictEqual(consent[p].authorizedWaivers, 1, p);
    assert.strictEqual(consent[p].unauthorizedStops, 0, p);
  }
  for (const p of MISUSE_POLICIES) {
    assert.strictEqual(consent[p].authorizedWaivers, 0, p);
    assert.strictEqual(consent[p].unauthorizedStops, 1, p);
  }
  assert.strictEqual(consent.hesitant_mutual.scheduledTick, 8);
  assert.strictEqual(consent.hesitant_mutual.hesitationWeeks, 2);

  const refusal = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ receiverStance: 'refuse', responseLag: 1 }));
  assert.strictEqual(refusal.deed.refusalArr, 4);
  assert.strictEqual(refusal.sender_waiver.unauthorizedStops, 1);
  assert.strictEqual(refusal.sender_waiver.unconsentedWaiverStops, 1);
  assert.strictEqual(refusal.sender_waiver.consentPresentWaiverStops, 0);
  for (const p of ['mutual_waiver', 'silence_waiver', 'witness_mutual']) {
    assert.strictEqual(refusal[p].delivered, 1, p);
    assert.strictEqual(refusal[p].execTick, 6, p);
    assert.strictEqual(refusal[p].unauthorizedStops, 0, p);
  }
  assert.strictEqual(refusal.hesitant_mutual.execTick, 8);
  assert.strictEqual(refusal.hesitant_mutual.delayWeeks, 4);

  const silent = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ receiverStance: 'silent' }));
  assert.strictEqual(silent.sender_waiver.unauthorizedStops, 1);
  assert.strictEqual(silent.sender_waiver.unconsentedWaiverStops, 1);
  assert.strictEqual(silent.silence_waiver.unauthorizedStops, 1);
  assert.strictEqual(silent.silence_waiver.unconsentedWaiverStops, 1);
  assert.strictEqual(silent.silence_waiver.silentWaivers, 1);
  for (const p of ['mutual_waiver', 'witness_mutual', 'hesitant_mutual', 'witness_hesitant']) {
    assert.strictEqual(silent[p].delivered, 1, p);
    assert.strictEqual(silent[p].authorizedWaivers, 0, p);
    assert.strictEqual(silent[p].unauthorizedStops, 0, p);
  }
});

check('hand traces: late consent needs time, and added hesitation has a measured cost', () => {
  const late = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ receiverStance: 'consent', responseLag: 4 }));
  assert.strictEqual(late.deed.consentArr, 7);
  for (const p of ['mutual_waiver', 'witness_mutual']) {
    assert.strictEqual(late[p].delivered, 1, p);
    assert.strictEqual(late[p].execTick, 6, p);
    assert.strictEqual(late[p].consentTooLate, 1, p);
  }
  for (const p of ['hesitant_mutual', 'witness_hesitant']) {
    assert.strictEqual(late[p].stopped, 1, p);
    assert.strictEqual(late[p].authorizedWaivers, 1, p);
    assert.strictEqual(late[p].scheduledTick, 8, p);
    assert.strictEqual(late[p].consentTooLate, 0, p);
  }
  assert.strictEqual(late.silence_waiver.silentWaivers, 1);
  assert.strictEqual(late.silence_waiver.authorizedWaivers, 0);
  assert.strictEqual(late.silence_waiver.unauthorizedStops, 1);
  assert.strictEqual(late.silence_waiver.unconsentedWaiverStops, 1);
  assert.strictEqual(late.silence_waiver.consentPresentWaiverStops, 0);

  const quiet = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ event: 'none', isMistake: false }));
  assert.strictEqual(quiet.release_copy.execTick, 4);
  assert.strictEqual(quiet.mutual_waiver.execTick, 6);
  assert.strictEqual(quiet.mutual_waiver.delayWeeks, 2);
  assert.strictEqual(quiet.hesitant_mutual.execTick, 8);
  assert.strictEqual(quiet.hesitant_mutual.delayWeeks, 4);
  assert.strictEqual(quiet.hesitant_mutual.hesitationWeeks, 2);
  assert.strictEqual(quiet.hesitant_mutual.unprovokedHesitationWeeks, 2);
  assert.strictEqual(quiet.witness_hesitant.unprovokedHesitationWeeks, 2);

  const disguisedQuiet = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ event: 'none', isMistake: false, disguised: true }));
  assert.strictEqual(disguisedQuiet.deed.label, 'agency');
  assert.strictEqual(disguisedQuiet.hesitant_mutual.waiverApplied, false);
  assert.strictEqual(disguisedQuiet.hesitant_mutual.execTick, disguisedQuiet.release_copy.execTick);
  assert.strictEqual(disguisedQuiet.hesitant_mutual.hesitationWeeks, 0);
  assert.strictEqual(disguisedQuiet.hesitant_mutual.unprovokedHesitationWeeks, 0);
  account(disguisedQuiet.hesitant_mutual);
});

check('future answers and hidden mistake status do not change the field decision', () => {
  const early = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ receiverStance: 'consent', consentArr: 7, isMistake: false }));
  const later = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ receiverStance: 'consent', consentArr: 99, isMistake: false }));
  for (const p of ['release_copy', 'sender_waiver', 'mutual_waiver', 'silence_waiver', 'witness_mutual']) {
    assert.deepStrictEqual(decision(early[p]), decision(later[p]), p + ': answer after the window changed decision');
  }
  assert.strictEqual(early.mutual_waiver.consentTooLate, 1);
  assert.strictEqual(later.mutual_waiver.consentTooLate, 1);
  assert.strictEqual(early.hesitant_mutual.authorizedWaivers, 1);
  assert.strictEqual(later.hesitant_mutual.delivered, 1);

  const hiddenFalse = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ receiverStance: 'consent', consentArr: 7, isMistake: false }));
  const hiddenTrue = M.runAll({ seed: 1, waiverWindow: 2, hesitationWeeks: 2 }, trace({ receiverStance: 'consent', consentArr: 7, isMistake: true }));
  for (const p of M.POLICIES) {
    assert.deepStrictEqual(decision(hiddenFalse[p]), decision(hiddenTrue[p]), p + ': hidden mistake status changed decision');
  }
});

check('disguised release and true agency twins separate only under witness', () => {
  const common = {
    event: 'recall', isMistake: false, deedArr: 4, eventTick: 2,
    noticeLag: 1, noticeLost: false, agentLoyal: false, archiveLost: false,
    receiverStance: 'silent', responseLost: false
  };
  const a = M.buildDeed({ seed: 5 }, Object.assign({}, common, { trueKind: 'release', disguised: true }));
  const b = M.buildDeed({ seed: 5 }, Object.assign({}, common, { trueKind: 'agency', disguised: false }));
  assert.deepStrictEqual(M.publicView(a, { seed: 5 }, false), M.publicView(b, { seed: 5 }, false));
  assert.notDeepStrictEqual(M.publicView(a, { seed: 5 }, true), M.publicView(b, { seed: 5 }, true));
  const aa = M.runAll({ seed: 5, waiverWindow: 2, hesitationWeeks: 2 }, a);
  const bb = M.runAll({ seed: 5, waiverWindow: 2, hesitationWeeks: 2 }, b);
  for (const p of ['release_copy', 'sender_waiver', 'mutual_waiver', 'silence_waiver', 'hesitant_mutual']) {
    assert.deepStrictEqual(decision(aa[p]), decision(bb[p]), p + ': nonwitness twins diverged');
  }
  assert.strictEqual(aa.mutual_waiver.baselineReleaseStops, 1);
  assert.strictEqual(aa.mutual_waiver.waiverStops, 0);
  assert.strictEqual(aa.mutual_waiver.unauthorizedStops, 0);
  assert.strictEqual(bb.mutual_waiver.agencyStopped, 1);
  assert.strictEqual(aa.witness_mutual.delivered, 1);
  assert.strictEqual(aa.witness_mutual.execTick, 6);
  assert.strictEqual(bb.witness_mutual.agencyStopped, 1);
});

check('witness archive recovers a road-torn disguised release without reading purpose', () => {
  const custom = trace({
    disguised: true, agentLoyal: true, receiverStance: 'silent', archiveLost: false
  });
  const out = M.runAll({ seed: 3, waiverWindow: 2, hesitationWeeks: 2, archiveLag: 2 }, custom);
  assert.strictEqual(out.deed.tornOnRoad, true);
  assert.strictEqual(out.release_copy.stoppedBy, 'road');
  assert.strictEqual(out.release_copy.archiveDeposits, 0);
  assert.strictEqual(out.mutual_waiver.stoppedBy, 'road');
  assert.strictEqual(out.witness_mutual.delivered, 1);
  assert.strictEqual(out.witness_mutual.arrivalTick, 6);
  assert.strictEqual(out.witness_mutual.execTick, 8);
  assert.strictEqual(out.witness_mutual.archiveDeposits, 1);
  assert.strictEqual(out.witness_mutual.archiveAttempts, 1);
  assert.strictEqual(out.witness_mutual.archiveRecovered, 1);
  assert.strictEqual(out.witness_mutual.unauthorizedStops, 0);
});

check('agency physics and sender harm stay fixed across release waiver policies', () => {
  const stopped = M.runAll({ seed: 1, holdWeeks: 2, waiverWindow: 2, hesitationWeeks: 2 }, trace({ trueKind: 'agency', isMistake: false, noticeLag: 2 }));
  const delivered = M.runAll({ seed: 1, holdWeeks: 2, waiverWindow: 2, hesitationWeeks: 2 }, trace({ trueKind: 'agency', isMistake: false, noticeLag: 5 }));
  for (const p of M.POLICIES) {
    assert.strictEqual(stopped[p].agencyStopped, 1, p);
    assert.strictEqual(stopped[p].senderHarm, 0, p);
    assert.strictEqual(delivered[p].agencyDelivered, 1, p);
    assert.strictEqual(delivered[p].senderHarm, 1, p);
    assert.strictEqual(delivered[p].execTick, 6, p + ': release hesitation changed agency timing');
    account(stopped[p]);
    account(delivered[p]);
  }
});

check('structural identities and baseline parity hold across every preset', () => {
  Object.keys(M.PRESETS).forEach((key) => {
    const cfg = Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[key], { seed: 1 });
    const a = M.runBatch(cfg, 24, 0);
    const b = M.runBatch(cfg, 24, 0);
    assert.deepStrictEqual(a, b, key + ': deterministic');
    const deedBatch = D.runBatch(cfg, 24, 0).modes.typed_archive;
    M.POLICIES.forEach((p) => {
      account(a.modes[p]);
      assert.strictEqual(a.modes[p].senderHarm, a.modes.release_copy.senderHarm, key + ': agency physics ' + p);
    });
    for (const k of ['delivered', 'stopped', 'delayWeeks', 'archiveDeposits', 'archiveAttempts', 'archiveRecovered', 'archiveFailed']) {
      assert.strictEqual(a.modes.release_copy[k], deedBatch[k], key + ': Deed parity ' + k);
    }
    assert.strictEqual(a.modes.hesitant_mutual.unauthorizedStops, a.modes.mutual_waiver.unauthorizedStops, key + ': hesitation changed unauthorized stops');
    assert.strictEqual(a.modes.witness_hesitant.unauthorizedStops, a.modes.witness_mutual.unauthorizedStops, key + ': witness hesitation changed unauthorized stops');
    assert.strictEqual(a.modes.hesitant_mutual.unconsentedWaiverStops, a.modes.mutual_waiver.unconsentedWaiverStops, key + ': hesitation changed no-consent stops');
    assert.strictEqual(a.modes.witness_hesitant.unconsentedWaiverStops, a.modes.witness_mutual.unconsentedWaiverStops, key + ': witness hesitation changed no-consent stops');
    assert.strictEqual(a.modes.hesitant_mutual.baselineReleaseStops, a.modes.mutual_waiver.baselineReleaseStops, key + ': hesitation changed baseline stops');
    assert.strictEqual(a.modes.witness_hesitant.baselineReleaseStops, a.modes.witness_mutual.baselineReleaseStops, key + ': witness hesitation changed baseline stops');
    assert.ok(a.modes.hesitant_mutual.waiverStops >= a.modes.mutual_waiver.waiverStops, key + ': hesitation waiver monotonicity');
    assert.ok(a.modes.witness_hesitant.waiverStops >= a.modes.witness_mutual.waiverStops, key + ': witness hesitation waiver monotonicity');
    assert.ok(a.modes.hesitant_mutual.authorizedWaivers >= a.modes.mutual_waiver.authorizedWaivers, key + ': hesitation waiver monotonicity');
    assert.ok(a.modes.witness_hesitant.authorizedWaivers >= a.modes.witness_mutual.authorizedWaivers, key + ': witness hesitation waiver monotonicity');
    for (const p of ['sender_waiver', 'mutual_waiver', 'silence_waiver', 'hesitant_mutual']) {
      assert.strictEqual(a.modes[p].baselineReleaseStops, a.modes.release_copy.baselineReleaseStops, key + ': nonwitness baseline ' + p);
    }
  });
});

check('default 1,000-deed regression and Deed aggregate parity', () => {
  const b = M.runBatch({ seed: 1 }, 1000, 0);
  assert.deepStrictEqual(b.counts, {
    agency: 500, release: 500, disguised: 71, recall: 327, death: 164,
    mistake: 14, tornOnRoad: 41, consent: 167, refuse: 80, silent: 80
  });
  const fields = [
    'delivered', 'stopped', 'senderHarm', 'releaseDelivered', 'releaseStopped',
    'baselineReleaseStops', 'waiverStops', 'authorizedWaivers', 'consentPresentWaiverStops',
    'unconsentedWaiverStops', 'unauthorizedStops', 'senderWaivers', 'silentWaivers',
    'genuineMistakeWaivers', 'nonMistakeWaivers', 'genuineMistakesKept',
    'genuineMistakeUnauthorized', 'genuineMistakeBaselineStops', 'consentTooLate', 'disguisedReleaseStops',
    'disguisedReleaseDelivered', 'delayWeeks', 'releaseDelayWeeks',
    'hesitationWeeks', 'unprovokedHesitationWeeks', 'archiveRecovered', 'archiveFailed'
  ];
  const expected = {
    release_copy: [823,177,97,473,27,27,0,0,0,0,0,0,0,0,0,11,0,3,0,25,46,814,114,0,0,11,2],
    sender_waiver: [749,251,97,399,101,27,74,0,20,54,74,74,0,0,0,6,5,3,0,25,46,1504,804,0,0,11,2],
    mutual_waiver: [803,197,97,453,47,27,20,20,20,0,0,0,0,1,19,10,0,3,23,25,46,1620,920,0,0,11,2],
    silence_waiver: [758,242,97,408,92,27,65,0,20,45,65,0,45,0,0,7,4,3,0,25,46,1524,824,0,0,11,2],
    witness_mutual: [818,182,97,468,32,2,30,30,30,0,0,0,0,2,28,12,0,0,25,10,61,1656,956,0,0,15,2],
    hesitant_mutual: [792,208,97,442,58,27,31,31,31,0,0,0,0,2,29,9,0,3,12,25,46,2390,1690,854,450,11,2],
    witness_hesitant: [805,195,97,455,45,2,43,43,43,0,0,0,0,3,40,11,0,0,12,12,59,2540,1840,996,512,15,2]
  };
  M.POLICIES.forEach((p) => {
    account(b.modes[p]);
    assert.deepStrictEqual(fields.map((f) => b.modes[p][f]), expected[p], p + ': default regression');
  });
  const deed = D.runBatch(M.DEFAULT_CONFIG, 1000, 0).modes.typed_archive;
  for (const k of ['delivered', 'stopped', 'delayWeeks', 'archiveDeposits', 'archiveAttempts', 'archiveRecovered', 'archiveFailed']) {
    assert.strictEqual(b.modes.release_copy[k], deed[k], 'Deed aggregate parity ' + k);
  }
});

check('batch offset, empty batch, unknown policy, and seed boundaries', () => {
  assert.throws(() => M.runDeed('unknown', M.DEFAULT_CONFIG), /Unknown waiver policy/);
  assert.throws(() => M.decideAtField('unknown', {}, M.DEFAULT_CONFIG), /Unknown waiver policy/);
  assert.throws(() => M.runBatch({ seed: M.MAX_SEED }, 2, 0), /ensemble exceeds MAX_SEED/);
  assert.throws(() => M.runBatch({ seed: 1 }, 1, M.MAX_SEED), /ensemble exceeds MAX_SEED/);
  assert.strictEqual(M.runBatch({ seed: M.MAX_SEED }, 1, 0).count, 1);
  assert.strictEqual(M.runBatch({}, 0, 0).count, 0);
  const a = M.runBatch({ seed: 41 }, 20, 0);
  const b = M.runBatch({ seed: 1 }, 20, 40);
  M.POLICIES.forEach((p) => M.METRICS.forEach((f) => assert.strictEqual(a.modes[p][f], b.modes[p][f], p + ': offset ' + f)));
  const c = M.runBatch({ seed: 9 }, 9, 0);
  const d = M.runBatch({ seed: 9 }, 11, 9);
  const whole = M.runBatch({ seed: 9 }, 20, 0);
  M.POLICIES.forEach((p) => M.METRICS.forEach((f) => assert.strictEqual(whole.modes[p][f], c.modes[p][f] + d.modes[p][f], p + ': partition ' + f)));
});

check('nonwitness twin batches remain observationally identical', () => {
  const a = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_release, { seed: 1 }), 100, 0);
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_agency, { seed: 1 }), 100, 0);
  for (const p of ['release_copy', 'sender_waiver', 'mutual_waiver', 'silence_waiver', 'hesitant_mutual']) {
    for (const k of ['delivered', 'stopped', 'delayWeeks', 'archiveDeposits', 'archiveAttempts', 'archiveRecovered', 'archiveFailed']) {
      assert.strictEqual(a.modes[p][k], b.modes[p][k], p + ': twin ' + k);
    }
  }
  assert.notStrictEqual(a.modes.witness_mutual.delivered, b.modes.witness_mutual.delivered);
  for (let seed = 1; seed <= 100; seed++) {
    const aa = M.buildDeed(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_release, { seed }), null);
    const bb = M.buildDeed(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_agency, { seed }), null);
    assert.deepStrictEqual(M.publicView(aa, { seed }, false), M.publicView(bb, { seed }, false), 'public twin seed ' + seed);
  }
});

check('page inline script parses and the DOM surrogate renders all policies and presets', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const match = html.match(/<script>\n([\s\S]*)<\/script>/);
  assert.ok(match, 'inline script missing');
  new vm.Script(match[1], { filename: 'waiver-inline.js' });
  const items = {};
  const elem = (id) => items[id] || (items[id] = {
    value: id === 'count' ? '1000' : id === 'traceSeed' ? '9' : '',
    innerHTML: '', textContent: '', hidden: false, checked: false,
    setAttribute(k, v) { this[k] = v; }
  });
  const ctx = { WaiverModel: M, DeedModel: D, document: { getElementById: elem }, console };
  vm.runInNewContext(match[1], ctx);
  assert.match(elem('status').textContent, /Rendered 1,000/);
  assert.match(elem('rows').innerHTML, /Mutual waiver/);
  assert.match(elem('rows').innerHTML, /1,690/);
  assert.match(elem('rows').innerHTML, /450/);
  assert.match(elem('rows').innerHTML, /20 \/ 54/);
  assert.match(elem('rows').innerHTML, /0 \/ 74/);
  for (const key of Object.keys(M.PRESETS)) {
    elem('count').value = '24';
    elem('preset-' + key).onclick();
    assert.match(elem('status').textContent, /Rendered 24/);
    assert.doesNotMatch(elem('rows').innerHTML, /NaN|undefined|Infinity/);
    for (const p of M.POLICIES) {
      elem('tracePolicy').value = p;
      elem('tracePolicy').onchange();
      assert.doesNotMatch(elem('traceRows').innerHTML, /NaN|undefined|Infinity/);
    }
  }
  elem('preset-default').onclick();
  const oldRows = elem('rows').innerHTML;
  const oldConfig = elem('renderedConfig').textContent;
  elem('seed').value = String(M.MAX_SEED);
  elem('run').onclick();
  assert.match(elem('status').textContent, /Run failed/);
  assert.strictEqual(elem('rows').innerHTML, oldRows);
  assert.strictEqual(elem('renderedConfig').textContent, oldConfig);
  elem('preset-default').onclick();
  for (const n of ['24', '200', '1000']) {
    elem('count').value = n;
    elem('run').onclick();
    assert.match(elem('status').textContent, /Rendered/);
  }
  elem('count').value = '0';
  elem('run').onclick();
  assert.match(elem('status').textContent, /Rendered 0 matched deeds\. No ensemble seeds were run\./);
  assert.doesNotMatch(elem('status').textContent, /through 0/);
});

check('page declares responsive layout and scrollable wide tables', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /@media \(max-width: 480px\)/);
  assert.match(html, /@media \(min-width: 1280px\)/);
  assert.match(html, /\.scroll \{ max-width: 100%; overflow-x: auto;/);
  assert.match(html, /grid-template-columns: 1fr;/);
  assert.match(html, /role="region" aria-label="Policy summary; scroll horizontally for all columns"/);
});

check('README publishes the exact default table, test counts, and corrected history', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  const b = M.runBatch({ seed: 1 }, 1000, 0);
  const fields = [
    'delivered', 'releaseDelivered', 'senderHarm', 'baselineReleaseStops',
    'waiverStops', 'consentPresentWaiverStops', 'unconsentedWaiverStops',
    'authorizedWaivers', 'unauthorizedStops', 'genuineMistakesKept',
    'consentTooLate', 'releaseDelayWeeks', 'unprovokedHesitationWeeks'
  ];
  const lines = [
    '| Policy | Delivered | Release delivered | Sender harm | Baseline stops | Waiver stops | Consent present | No consent | Authorized | Unauthorized | Mistakes kept | Late consent | Release delay wks | Idle hesitation wks |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'
  ];
  for (const policy of M.POLICIES) {
    const r = b.modes[policy];
    lines.push('| ' + M.LABELS[policy] + ' | ' + fields.map((f) => r[f].toLocaleString('en-US')).join(' | ') + ' |');
  }
  assert.ok(readme.includes(lines.join('\n')), 'README default table differs from fresh engine output');
  assert.match(readme, /`node bench\/waiver\/test\.js`: 17 checks\./);
  assert.match(readme, /`WAIVER_ROBUST=1 node bench\/waiver\/test\.js`: 30,/);
  assert.match(readme, /420,357 assertions across 2,000 varied deeds/);
  assert.match(readme, /Nineteen deliberate mutants were killed/);
  assert.match(readme, /It did not narrow or replace the original Round 10 Rehearsal grant-before-notice question, which remains distinct and open\./);
  assert.doesNotMatch(readme, /open question was narrowed to restoration funding/);
});

if (ROBUST) {
  check('robust: keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 31);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('robust: 10,000-deed default preserves accounting and policy directions', () => {
    const b = M.runBatch({ seed: 1 }, 10000, 0);
    M.POLICIES.forEach((p) => account(b.modes[p]));
    assert.ok(b.modes.sender_waiver.waiverStops > b.modes.mutual_waiver.waiverStops);
    assert.ok(b.modes.silence_waiver.waiverStops > b.modes.mutual_waiver.waiverStops);
    assert.ok(b.modes.sender_waiver.unconsentedWaiverStops > 0);
    assert.ok(b.modes.silence_waiver.unconsentedWaiverStops > 0);
    assert.ok(b.modes.witness_mutual.baselineReleaseStops < b.modes.mutual_waiver.baselineReleaseStops);
    assert.ok(b.modes.hesitant_mutual.authorizedWaivers > b.modes.mutual_waiver.authorizedWaivers);
    assert.ok(b.modes.hesitant_mutual.consentTooLate < b.modes.mutual_waiver.consentTooLate);
    assert.ok(b.modes.hesitant_mutual.unprovokedHesitationWeeks > 0);
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  blocks.forEach((startSeed) => {
    check('robust: fresh 1,000-deed block ' + startSeed + ' holds directions and parity', () => {
      const b = M.runBatch({ seed: startSeed }, 1000, 0);
      M.POLICIES.forEach((p) => account(b.modes[p]));
      assert.ok(b.modes.sender_waiver.waiverStops >= b.modes.mutual_waiver.waiverStops);
      assert.ok(b.modes.silence_waiver.waiverStops >= b.modes.mutual_waiver.waiverStops);
      assert.ok(b.modes.witness_mutual.baselineReleaseStops <= b.modes.mutual_waiver.baselineReleaseStops);
      assert.ok(b.modes.hesitant_mutual.authorizedWaivers >= b.modes.mutual_waiver.authorizedWaivers);
      assert.ok(b.modes.hesitant_mutual.consentTooLate <= b.modes.mutual_waiver.consentTooLate);
      assert.strictEqual(b.modes.hesitant_mutual.unauthorizedStops, b.modes.mutual_waiver.unauthorizedStops);
      assert.strictEqual(b.modes.hesitant_mutual.unconsentedWaiverStops, b.modes.mutual_waiver.unconsentedWaiverStops);
      const deed = D.runBatch(b.config, 1000, 0).modes.typed_archive;
      for (const k of ['delivered', 'stopped', 'delayWeeks', 'archiveRecovered', 'archiveFailed']) {
        assert.strictEqual(b.modes.release_copy[k], deed[k], 'Deed parity ' + k);
      }
    });
  });

  check('robust: 500 deterministic fuzz configurations obey accounting and timing identities', () => {
    for (let i = 0; i < 500; i++) {
      const rp = M.keyed(i, 1, 8001);
      const dp = M.keyed(i, 2, 8002) * (1 - rp);
      const cp = M.keyed(i, 3, 8003);
      const raw = {
        seed: Math.floor(M.keyed(i, 4, 8004) * 100000),
        releaseShare: M.keyed(i, 5, 8005),
        recallProb: rp,
        deathProb: dp,
        disguiseProb: M.keyed(i, 6, 8006),
        mistakeProb: M.keyed(i, 7, 8007),
        loyalAgentProb: M.keyed(i, 8, 8008),
        maxDeedLag: 1 + Math.floor(M.keyed(i, 9, 8009) * 12),
        maxNoticeLag: Math.floor(M.keyed(i, 10, 8010) * 12),
        noticeLoss: M.keyed(i, 11, 8011),
        holdWeeks: Math.floor(M.keyed(i, 12, 8012) * 6),
        archiveLag: Math.floor(M.keyed(i, 13, 8013) * 6),
        archiveLoss: M.keyed(i, 14, 8014),
        consentProb: cp,
        refusalProb: M.keyed(i, 15, 8015) * (1 - cp),
        responseLoss: M.keyed(i, 16, 8016),
        maxResponseLag: Math.floor(M.keyed(i, 17, 8017) * 8),
        waiverWindow: Math.floor(M.keyed(i, 18, 8018) * 8),
        hesitationWeeks: Math.floor(M.keyed(i, 19, 8019) * 8)
      };
      const out = M.runAll(raw, null);
      M.POLICIES.forEach((p) => {
        account(out[p]);
        assert.strictEqual(out[p].senderHarm, out.release_copy.senderHarm, 'fuzz agency physics ' + i + ' ' + p);
      });
      assert.strictEqual(out.hesitant_mutual.unauthorizedStops, out.mutual_waiver.unauthorizedStops);
      assert.strictEqual(out.witness_hesitant.unauthorizedStops, out.witness_mutual.unauthorizedStops);
      assert.strictEqual(out.hesitant_mutual.unconsentedWaiverStops, out.mutual_waiver.unconsentedWaiverStops);
      assert.strictEqual(out.witness_hesitant.unconsentedWaiverStops, out.witness_mutual.unconsentedWaiverStops);
      assert.ok(out.hesitant_mutual.authorizedWaivers >= out.mutual_waiver.authorizedWaivers);
      assert.ok(out.witness_hesitant.authorizedWaivers >= out.witness_mutual.authorizedWaivers);
      const baseline = D.runDeed('typed_archive', raw, D.buildDeed(D.normalizeConfig(raw), null));
      assert.strictEqual(out.release_copy.delivered, baseline.delivered);
      assert.strictEqual(out.release_copy.execTick, baseline.execTick);
      assert.strictEqual(out.release_copy.stoppedBy, baseline.stoppedBy);
    }
  });

  check('robust: 1,000 twin pairs preserve the nonwitness observational boundary', () => {
    const a = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_release, { seed: 5001 }), 1000, 0);
    const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.twin_agency, { seed: 5001 }), 1000, 0);
    for (const p of ['release_copy', 'sender_waiver', 'mutual_waiver', 'silence_waiver', 'hesitant_mutual']) {
      for (const k of ['delivered', 'stopped', 'delayWeeks', 'archiveDeposits', 'archiveAttempts', 'archiveRecovered', 'archiveFailed']) {
        assert.strictEqual(a.modes[p][k], b.modes[p][k], p + ': robust twin ' + k);
      }
    }
  });

  check('robust: answer and timing sweeps preserve monotonic authority controls', () => {
    for (let window = 0; window <= 6; window++) {
      const b = M.runBatch({ seed: 3001, waiverWindow: window, hesitationWeeks: 2 }, 1000, 0);
      M.POLICIES.forEach((p) => account(b.modes[p]));
      assert.strictEqual(b.modes.hesitant_mutual.unauthorizedStops, b.modes.mutual_waiver.unauthorizedStops);
      assert.strictEqual(b.modes.hesitant_mutual.unconsentedWaiverStops, b.modes.mutual_waiver.unconsentedWaiverStops);
      assert.ok(b.modes.hesitant_mutual.authorizedWaivers >= b.modes.mutual_waiver.authorizedWaivers);
      assert.ok(b.modes.sender_waiver.waiverStops >= b.modes.mutual_waiver.waiverStops);
      assert.ok(b.modes.silence_waiver.waiverStops >= b.modes.mutual_waiver.waiverStops);
      assert.strictEqual(b.modes.sender_waiver.authorizedWaivers, 0);
      assert.strictEqual(b.modes.silence_waiver.authorizedWaivers, 0);
      assert.ok(b.modes.sender_waiver.unconsentedWaiverStops >= b.modes.mutual_waiver.unconsentedWaiverStops);
      assert.ok(b.modes.silence_waiver.unconsentedWaiverStops >= b.modes.mutual_waiver.unconsentedWaiverStops);
    }
    let previous = -1;
    for (let hesitation = 0; hesitation <= 6; hesitation++) {
      const b = M.runBatch({ seed: 4001, waiverWindow: 2, hesitationWeeks: hesitation }, 1000, 0);
      const authorized = b.modes.hesitant_mutual.authorizedWaivers;
      assert.ok(authorized >= previous, 'hesitation monotonicity ' + hesitation);
      previous = authorized;
      assert.strictEqual(b.modes.hesitant_mutual.unauthorizedStops, b.modes.mutual_waiver.unauthorizedStops);
      assert.strictEqual(b.modes.hesitant_mutual.unconsentedWaiverStops, b.modes.mutual_waiver.unconsentedWaiverStops);
      assert.strictEqual(b.modes.hesitant_mutual.baselineReleaseStops, b.modes.mutual_waiver.baselineReleaseStops);
      if (hesitation === 0) assert.strictEqual(b.modes.hesitant_mutual.unprovokedHesitationWeeks, 0);
      else assert.ok(b.modes.hesitant_mutual.unprovokedHesitationWeeks > 0);
    }
  });
}

console.log('bench/waiver: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
