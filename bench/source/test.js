'use strict';

const assert = require('assert');
const M = require('./model.js');

const ROBUST = process.env.SOURCE_ROBUST === '1';
const DEFAULT_EXPECTED = {
  "nothing": {
    "sent": 0,
    "repliesReceived": 0,
    "confirmsReceived": 0,
    "contestsReceived": 0,
    "awardsMade": 0,
    "awardsBeforeReply": 0,
    "awardsStanding": 0,
    "reversals": 0,
    "pending": 10000,
    "contestedStanding": 0,
    "addressSeasons": 0,
    "awardDelaySeasons": 0,
    "reportsDelivered": 0,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 0,
    "falseAwardsStanding": 0,
    "unheardAwards": 0,
    "owedDelivered": 10000,
    "noReply": 10000,
    "noReplyNotSent": 10000,
    "noReplyStale": 0,
    "noReplyLoss": 0,
    "noReplySilent": 0,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "source": {
    "sent": 0,
    "repliesReceived": 0,
    "confirmsReceived": 0,
    "contestsReceived": 0,
    "awardsMade": 10000,
    "awardsBeforeReply": 10000,
    "awardsStanding": 10000,
    "reversals": 0,
    "pending": 0,
    "contestedStanding": 0,
    "addressSeasons": 0,
    "awardDelaySeasons": 0,
    "reportsDelivered": 0,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 4451,
    "falseAwardsStanding": 4451,
    "unheardAwards": 10000,
    "owedDelivered": 10000,
    "noReply": 10000,
    "noReplyNotSent": 10000,
    "noReplyStale": 0,
    "noReplyLoss": 0,
    "noReplySilent": 0,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "review": {
    "sent": 10000,
    "repliesReceived": 4363,
    "confirmsReceived": 2418,
    "contestsReceived": 1945,
    "awardsMade": 10000,
    "awardsBeforeReply": 10000,
    "awardsStanding": 8055,
    "reversals": 1945,
    "pending": 5637,
    "contestedStanding": 1945,
    "addressSeasons": 80044,
    "awardDelaySeasons": 0,
    "reportsDelivered": 6815,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 4451,
    "falseAwardsStanding": 2506,
    "unheardAwards": 10000,
    "owedDelivered": 10000,
    "noReply": 5637,
    "noReplyNotSent": 0,
    "noReplyStale": 1506,
    "noReplyLoss": 2745,
    "noReplySilent": 1386,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "subject": {
    "sent": 10000,
    "repliesReceived": 4363,
    "confirmsReceived": 2418,
    "contestsReceived": 1945,
    "awardsMade": 2418,
    "awardsBeforeReply": 0,
    "awardsStanding": 2418,
    "reversals": 0,
    "pending": 5637,
    "contestedStanding": 1945,
    "addressSeasons": 80044,
    "awardDelaySeasons": 6889,
    "reportsDelivered": 6815,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 0,
    "falseAwardsStanding": 0,
    "unheardAwards": 0,
    "owedDelivered": 10000,
    "noReply": 5637,
    "noReplyNotSent": 0,
    "noReplyStale": 1506,
    "noReplyLoss": 2745,
    "noReplySilent": 1386,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "relay": {
    "sent": 10000,
    "repliesReceived": 3505,
    "confirmsReceived": 2081,
    "contestsReceived": 1424,
    "awardsMade": 2081,
    "awardsBeforeReply": 0,
    "awardsStanding": 2081,
    "reversals": 0,
    "pending": 6495,
    "contestedStanding": 1424,
    "addressSeasons": 0,
    "awardDelaySeasons": 10031,
    "reportsDelivered": 5834,
    "reportSuppressed": 1452,
    "suppressedContests": 294,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 0,
    "falseAwardsStanding": 0,
    "unheardAwards": 0,
    "owedDelivered": 10000,
    "noReply": 6495,
    "noReplyNotSent": 0,
    "noReplyStale": 1283,
    "noReplyLoss": 2289,
    "noReplySilent": 1177,
    "noReplyHorizon": 0,
    "noReplySuppressed": 1746
  },
  "host": {
    "sent": 10000,
    "repliesReceived": 4363,
    "confirmsReceived": 2418,
    "contestsReceived": 1945,
    "awardsMade": 2418,
    "awardsBeforeReply": 0,
    "awardsStanding": 2418,
    "reversals": 0,
    "pending": 5637,
    "contestedStanding": 1945,
    "addressSeasons": 0,
    "awardDelaySeasons": 11725,
    "reportsDelivered": 6815,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 0,
    "falseAwardsStanding": 0,
    "unheardAwards": 0,
    "owedDelivered": 10000,
    "noReply": 5637,
    "noReplyNotSent": 0,
    "noReplyStale": 1506,
    "noReplyLoss": 2745,
    "noReplySilent": 1386,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "silence": {
    "sent": 10000,
    "repliesReceived": 4363,
    "confirmsReceived": 2418,
    "contestsReceived": 1945,
    "awardsMade": 8380,
    "awardsBeforeReply": 6363,
    "awardsStanding": 8380,
    "reversals": 0,
    "pending": 0,
    "contestedStanding": 1620,
    "addressSeasons": 33854,
    "awardDelaySeasons": 30140,
    "reportsDelivered": 6815,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 726,
    "falseAwardsMade": 2831,
    "falseAwardsStanding": 2831,
    "unheardAwards": 3185,
    "owedDelivered": 10000,
    "noReply": 5637,
    "noReplyNotSent": 0,
    "noReplyStale": 1506,
    "noReplyLoss": 2745,
    "noReplySilent": 1386,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  }
};
const ROBUST_DEFAULT_EXPECTED = {
  "nothing": {
    "sent": 0,
    "repliesReceived": 0,
    "confirmsReceived": 0,
    "contestsReceived": 0,
    "awardsMade": 0,
    "awardsBeforeReply": 0,
    "awardsStanding": 0,
    "reversals": 0,
    "pending": 100000,
    "contestedStanding": 0,
    "addressSeasons": 0,
    "awardDelaySeasons": 0,
    "reportsDelivered": 0,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 0,
    "falseAwardsStanding": 0,
    "unheardAwards": 0,
    "owedDelivered": 100000,
    "noReply": 100000,
    "noReplyNotSent": 100000,
    "noReplyStale": 0,
    "noReplyLoss": 0,
    "noReplySilent": 0,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "source": {
    "sent": 0,
    "repliesReceived": 0,
    "confirmsReceived": 0,
    "contestsReceived": 0,
    "awardsMade": 100000,
    "awardsBeforeReply": 100000,
    "awardsStanding": 100000,
    "reversals": 0,
    "pending": 0,
    "contestedStanding": 0,
    "addressSeasons": 0,
    "awardDelaySeasons": 0,
    "reportsDelivered": 0,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 44921,
    "falseAwardsStanding": 44921,
    "unheardAwards": 100000,
    "owedDelivered": 100000,
    "noReply": 100000,
    "noReplyNotSent": 100000,
    "noReplyStale": 0,
    "noReplyLoss": 0,
    "noReplySilent": 0,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "review": {
    "sent": 100000,
    "repliesReceived": 43576,
    "confirmsReceived": 23923,
    "contestsReceived": 19653,
    "awardsMade": 100000,
    "awardsBeforeReply": 100000,
    "awardsStanding": 80347,
    "reversals": 19653,
    "pending": 56424,
    "contestedStanding": 19653,
    "addressSeasons": 802443,
    "awardDelaySeasons": 0,
    "reportsDelivered": 68196,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 44921,
    "falseAwardsStanding": 25268,
    "unheardAwards": 100000,
    "owedDelivered": 100000,
    "noReply": 56424,
    "noReplyNotSent": 0,
    "noReplyStale": 14887,
    "noReplyLoss": 27904,
    "noReplySilent": 13633,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "subject": {
    "sent": 100000,
    "repliesReceived": 43576,
    "confirmsReceived": 23923,
    "contestsReceived": 19653,
    "awardsMade": 23923,
    "awardsBeforeReply": 0,
    "awardsStanding": 23923,
    "reversals": 0,
    "pending": 56424,
    "contestedStanding": 19653,
    "addressSeasons": 802443,
    "awardDelaySeasons": 68692,
    "reportsDelivered": 68196,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 0,
    "falseAwardsStanding": 0,
    "unheardAwards": 0,
    "owedDelivered": 100000,
    "noReply": 56424,
    "noReplyNotSent": 0,
    "noReplyStale": 14887,
    "noReplyLoss": 27904,
    "noReplySilent": 13633,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "relay": {
    "sent": 100000,
    "repliesReceived": 34592,
    "confirmsReceived": 20353,
    "contestsReceived": 14239,
    "awardsMade": 20353,
    "awardsBeforeReply": 0,
    "awardsStanding": 20353,
    "reversals": 0,
    "pending": 65408,
    "contestedStanding": 14239,
    "addressSeasons": 0,
    "awardDelaySeasons": 99070,
    "reportsDelivered": 58016,
    "reportSuppressed": 14928,
    "suppressedContests": 3103,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 0,
    "falseAwardsStanding": 0,
    "unheardAwards": 0,
    "owedDelivered": 100000,
    "noReply": 65408,
    "noReplyNotSent": 0,
    "noReplyStale": 12630,
    "noReplyLoss": 23139,
    "noReplySilent": 11608,
    "noReplyHorizon": 0,
    "noReplySuppressed": 18031
  },
  "host": {
    "sent": 100000,
    "repliesReceived": 43576,
    "confirmsReceived": 23923,
    "contestsReceived": 19653,
    "awardsMade": 23923,
    "awardsBeforeReply": 0,
    "awardsStanding": 23923,
    "reversals": 0,
    "pending": 56424,
    "contestedStanding": 19653,
    "addressSeasons": 0,
    "awardDelaySeasons": 116538,
    "reportsDelivered": 68196,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 0,
    "falseAwardsMade": 0,
    "falseAwardsStanding": 0,
    "unheardAwards": 0,
    "owedDelivered": 100000,
    "noReply": 56424,
    "noReplyNotSent": 0,
    "noReplyStale": 14887,
    "noReplyLoss": 27904,
    "noReplySilent": 13633,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  },
  "silence": {
    "sent": 100000,
    "repliesReceived": 43576,
    "confirmsReceived": 23923,
    "contestsReceived": 19653,
    "awardsMade": 83821,
    "awardsBeforeReply": 64056,
    "awardsStanding": 83821,
    "reversals": 0,
    "pending": 0,
    "contestedStanding": 16179,
    "addressSeasons": 339562,
    "awardDelaySeasons": 302048,
    "reportsDelivered": 68196,
    "reportSuppressed": 0,
    "suppressedContests": 0,
    "lateRepliesIgnored": 7632,
    "falseAwardsMade": 28742,
    "falseAwardsStanding": 28742,
    "unheardAwards": 31804,
    "owedDelivered": 100000,
    "noReply": 56424,
    "noReplyNotSent": 0,
    "noReplyStale": 14887,
    "noReplyLoss": 27904,
    "noReplySilent": 13633,
    "noReplyHorizon": 0,
    "noReplySuppressed": 0
  }
};

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function near(a, b, eps, msg) {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'expected near') + ': ' + a + ' vs ' + b);
}

function person(overrides) {
  return Object.assign({
    position: 'confirm',
    replyMode: 'immediate',
    replyDelay: 0,
    addressValid: true,
    outLost: false,
    replyLost: false,
    relayReportSuppressed: false,
    relayReplySuppressed: false
  }, overrides || {});
}

function clearConfig(people, seasons) {
  return {
    people: people,
    seasons: seasons || 6,
    silentProb: 0,
    delayProb: 0,
    maxDelay: 0,
    addressValidProb: 1,
    lossRate: 0,
    outLag: 1,
    replyLag: 1,
    relayLag: 1,
    graceSeasons: 2,
    suppressProb: 0
  };
}

function assertConservation(r) {
  const N = r.people;
  const label = r.mode;
  assert.strictEqual(r.repliesReceived + r.noReply, N, label + ': reply partition');
  assert.strictEqual(r.noReply, r.noReplyNotSent + r.noReplyStale + r.noReplyLoss +
    r.noReplySilent + r.noReplyHorizon + r.noReplySuppressed, label + ': no-reply causes');
  assert.strictEqual(r.repliesReceived, r.confirmsReceived + r.contestsReceived, label + ': reply types');
  assert.strictEqual(r.awardsStanding, r.awardsMade - r.reversals, label + ': standing awards');
  assert.strictEqual(r.owedDelivered, N, label + ': owed channel');
  assert.strictEqual(r.sent, (r.mode === 'nothing' || r.mode === 'source') ? 0 : N, label + ': sent');
  assert.ok(r.reportsDelivered <= r.sent, label + ': deliveries exceed sends');
  assert.ok(r.repliesReceived <= r.reportsDelivered, label + ': reply without delivered report');
  assert.ok(r.awardsBeforeReply <= r.awardsMade, label + ': before-reply bound');
  assert.ok(r.unheardAwards <= r.awardsMade, label + ': unheard bound');
  assert.ok(r.falseAwardsMade <= r.awardsMade, label + ': false-made bound');
  assert.ok(r.falseAwardsStanding <= r.awardsStanding, label + ': false-standing bound');
  assert.ok(r.contestedStanding <= r.contestsReceived, label + ': contested bound');
  assert.ok(r.pending >= 0 && r.pending <= N, label + ': pending bound');
  assert.ok(r.addressSeasons >= 0 && r.addressSeasons <= N * r.seasons, label + ': address bound');
  assert.ok(r.awardDelaySeasons >= 0, label + ': delay bound');

  if (r.mode !== 'review') assert.strictEqual(r.reversals, 0, label + ': unexpected reversal');
  if (r.mode !== 'relay') {
    assert.strictEqual(r.reportSuppressed, 0, label + ': unexpected report suppression');
    assert.strictEqual(r.suppressedContests, 0, label + ': unexpected contest suppression');
    assert.strictEqual(r.noReplySuppressed, 0, label + ': unexpected suppressed no-reply');
  }
  if (r.mode !== 'silence') assert.strictEqual(r.lateRepliesIgnored, 0, label + ': unexpected late ignore');
  if (['nothing', 'source', 'relay', 'host'].includes(r.mode)) {
    assert.strictEqual(r.addressSeasons, 0, label + ': retained address');
  }
  if (['subject', 'relay', 'host'].includes(r.mode)) {
    assert.strictEqual(r.awardsBeforeReply, 0, label + ': award before reply');
    assert.strictEqual(r.unheardAwards, 0, label + ': award without report');
    assert.strictEqual(r.falseAwardsMade, 0, label + ': false award from authentic reply');
  }
  if (r.mode === 'nothing' || r.mode === 'source') {
    assert.strictEqual(r.noReplyNotSent, N, label + ': no message cause');
  } else {
    assert.strictEqual(r.noReplyNotSent, 0, label + ': unexpected no-message cause');
  }
}

function assertAggregate(a) {
  const N = a.totalPeople;
  assert.strictEqual(a.repliesReceived + a.noReply, N, a.mode + ': aggregate reply partition');
  assert.strictEqual(a.noReply, a.noReplyNotSent + a.noReplyStale + a.noReplyLoss +
    a.noReplySilent + a.noReplyHorizon + a.noReplySuppressed, a.mode + ': aggregate causes');
  assert.strictEqual(a.repliesReceived, a.confirmsReceived + a.contestsReceived, a.mode + ': aggregate types');
  assert.strictEqual(a.awardsStanding, a.awardsMade - a.reversals, a.mode + ': aggregate standing');
  assert.strictEqual(a.owedDelivered, N, a.mode + ': aggregate owed');
}

function assertFields(actual, expected, label) {
  Object.keys(expected).forEach(function (key) {
    assert.strictEqual(actual[key], expected[key], label + ': ' + key);
  });
}

check('keyed is deterministic, bounded, and unbiased over 10,000 draws', () => {
  let sum = 0;
  for (let i = 0; i < 10000; i++) {
    const a = M.keyed(41 + (i % 100), Math.floor(i / 100), 12);
    assert.strictEqual(a, M.keyed(41 + (i % 100), Math.floor(i / 100), 12));
    assert.ok(a >= 0 && a < 1);
    sum += a;
  }
  near(sum / 10000, 0.5, 0.02);
});

check('normalization preserves zeros and wraps seeds before every story', () => {
  const c = M.normalizeConfig({
    seed: 0, confirmProb: 0, silentProb: 0, delayProb: 0, maxDelay: 0,
    addressValidProb: 0, lossRate: 0, outLag: 0, replyLag: 0,
    relayLag: 0, graceSeasons: 0, suppressProb: 0
  });
  assert.strictEqual(c.seed, 0);
  ['confirmProb', 'silentProb', 'delayProb', 'maxDelay', 'addressValidProb',
    'lossRate', 'outLag', 'replyLag', 'relayLag', 'graceSeasons', 'suppressProb']
    .forEach(k => assert.strictEqual(c[k], 0, k));
  assert.strictEqual(M.normalizeConfig({ seed: 4294967296 }).seed, 0);
  assert.strictEqual(M.normalizeConfig({ seed: Number.MAX_SAFE_INTEGER }).seed, 4294967295);
});

check('hand trace A: clear direct replies separate source, review, subject, relay, host, and silence', () => {
  const custom = { people: [person(), person({ position: 'contest' })] };
  const r = M.runAll(clearConfig(2), true, custom);
  M.MODES.forEach(m => assertConservation(r[m]));

  assertFields(r.nothing, { sent: 0, awardsMade: 0, awardsStanding: 0, pending: 2,
    noReplyNotSent: 2, owedDelivered: 2 }, 'nothing');
  assertFields(r.source, { sent: 0, awardsMade: 2, awardsBeforeReply: 2, awardsStanding: 2,
    falseAwardsMade: 1, falseAwardsStanding: 1, unheardAwards: 2, pending: 0 }, 'source');
  assertFields(r.review, { sent: 2, repliesReceived: 2, confirmsReceived: 1, contestsReceived: 1,
    awardsMade: 2, awardsBeforeReply: 2, awardsStanding: 1, reversals: 1, pending: 0,
    contestedStanding: 1, addressSeasons: 4, reportsDelivered: 2,
    falseAwardsMade: 1, falseAwardsStanding: 0, unheardAwards: 2 }, 'review');
  assertFields(r.subject, { sent: 2, repliesReceived: 2, awardsMade: 1, awardsBeforeReply: 0,
    awardsStanding: 1, pending: 0, contestedStanding: 1, addressSeasons: 4,
    awardDelaySeasons: 2, reportsDelivered: 2, falseAwardsStanding: 0, unheardAwards: 0 }, 'subject');
  assertFields(r.relay, { repliesReceived: 2, awardsStanding: 1, addressSeasons: 0,
    awardDelaySeasons: 2, pending: 0 }, 'relay');
  assertFields(r.host, { repliesReceived: 2, awardsStanding: 1, addressSeasons: 0,
    awardDelaySeasons: 2, pending: 0 }, 'host');
  assertFields(r.silence, { repliesReceived: 2, awardsMade: 1, awardsStanding: 1,
    awardsBeforeReply: 0, addressSeasons: 4, awardDelaySeasons: 2, pending: 0 }, 'silence');
  assert.strictEqual(r.review.states[1].awardSeason, 1);
  assert.strictEqual(r.review.states[1].replyArrival, 3);
  assert.strictEqual(r.review.states[1].reversal, true);
  assert.strictEqual(r.subject.states[0].awardSeason, 3);
});

check('hand trace B: same-season ties put the initial award before review and replies before timeout', () => {
  const cfg = Object.assign(clearConfig(1, 2), { outLag: 0, replyLag: 0, relayLag: 0, graceSeasons: 0 });
  const contest = M.runAll(cfg, true, { people: [person({ position: 'contest' })] });
  assert.strictEqual(contest.review.states[0].reportArrival, 1);
  assert.strictEqual(contest.review.states[0].replyArrival, 1);
  assert.strictEqual(contest.review.states[0].awardSeason, 1);
  assert.strictEqual(contest.review.states[0].reversal, true);
  assert.strictEqual(contest.review.awardsBeforeReply, 1);
  assert.strictEqual(contest.review.unheardAwards, 1);
  assert.strictEqual(contest.review.addressSeasons, 0);
  assert.strictEqual(contest.silence.awardsMade, 0);
  assert.strictEqual(contest.silence.contestedStanding, 1);

  const confirm = M.runAll(cfg, true, { people: [person()] });
  assert.strictEqual(confirm.subject.states[0].awardSeason, 1);
  assert.strictEqual(confirm.subject.states[0].replyBeforeAward, true);
  assert.strictEqual(confirm.subject.awardsBeforeReply, 0);
  assert.strictEqual(confirm.silence.states[0].awardSeason, 1);
  assert.strictEqual(confirm.silence.awardsBeforeReply, 0);
});

check('hand trace C: no reply has distinct hidden causes', () => {
  const custom = { people: [
    person(),
    person({ position: 'contest' }),
    person({ replyMode: 'silent' }),
    person({ position: 'contest', addressValid: false }),
    person({ outLost: true }),
    person({ position: 'contest', replyMode: 'delayed', replyDelay: 8 }),
    person({ position: 'contest', replyLost: true }),
    person({ relayReportSuppressed: true }),
    person({ position: 'contest', relayReplySuppressed: true }),
    person({ replyMode: 'delayed', replyDelay: 2 })
  ] };
  const r = M.runAll(clearConfig(10), true, custom);
  M.MODES.forEach(m => assertConservation(r[m]));

  assertFields(r.subject, { repliesReceived: 5, noReply: 5, noReplySilent: 1,
    noReplyStale: 1, noReplyLoss: 2, noReplyHorizon: 1, noReplySuppressed: 0,
    reportsDelivered: 8, awardsStanding: 3, awardDelaySeasons: 8 }, 'subject causes');
  assertFields(r.relay, { repliesReceived: 3, noReply: 7, noReplySilent: 1,
    noReplyStale: 1, noReplyLoss: 2, noReplyHorizon: 1, noReplySuppressed: 2,
    reportSuppressed: 1, suppressedContests: 1, addressSeasons: 0 }, 'relay causes');
  assertFields(r.host, { repliesReceived: 5, noReply: 5, noReplySuppressed: 0,
    reportSuppressed: 0, suppressedContests: 0, addressSeasons: 0 }, 'host causes');
  assert.strictEqual(r.subject.states[7].replyReceived, true);
  assert.strictEqual(r.relay.states[7].noReplyCause, 'noReplySuppressed');
  assert.strictEqual(r.subject.states[8].replyReceived, true);
  assert.strictEqual(r.relay.states[8].noReplyCause, 'noReplySuppressed');
});

check('hand trace D: later review reverses only a contest received inside the horizon', () => {
  const custom = { people: [person({ position: 'contest', replyMode: 'delayed', replyDelay: 2 })] };
  const inside = M.runAll(clearConfig(1, 6), true, custom);
  assert.strictEqual(inside.review.states[0].replyArrival, 5);
  assertFields(inside.review, { awardsMade: 1, awardsStanding: 0, reversals: 1,
    falseAwardsMade: 1, falseAwardsStanding: 0, pending: 0, addressSeasons: 4 }, 'review inside');
  assertFields(inside.subject, { awardsMade: 0, awardsStanding: 0, pending: 0,
    contestedStanding: 1, addressSeasons: 4 }, 'subject inside');

  const outside = M.runAll(clearConfig(1, 4), true, custom);
  assertFields(outside.review, { repliesReceived: 0, awardsMade: 1, awardsStanding: 1,
    reversals: 0, falseAwardsStanding: 1, pending: 1, addressSeasons: 4,
    noReplyHorizon: 1 }, 'review outside');
  assertFields(outside.subject, { awardsMade: 0, pending: 1, noReplyHorizon: 1 }, 'subject outside');
});

check('hand trace E: silence confirms at dispatch deadline and ignores a later contest', () => {
  const custom = { people: [person({ position: 'contest', replyMode: 'delayed', replyDelay: 3 })] };
  const r = M.runAll(clearConfig(1, 6), true, custom);
  assert.strictEqual(r.silence.states[0].deadline, 3);
  assert.strictEqual(r.silence.states[0].replyArrival, 6);
  assertFields(r.silence, { repliesReceived: 1, contestsReceived: 1, awardsMade: 1,
    awardsBeforeReply: 1, awardsStanding: 1, falseAwardsStanding: 1,
    unheardAwards: 0, lateRepliesIgnored: 1, pending: 0, contestedStanding: 0,
    addressSeasons: 2, awardDelaySeasons: 2, noReply: 0 }, 'late contest');
  assertFields(r.subject, { repliesReceived: 1, awardsMade: 0, awardsStanding: 0,
    pending: 0, contestedStanding: 1, addressSeasons: 5 }, 'subject contrast');

  const stale = M.runAll(clearConfig(1, 6), true,
    { people: [person({ position: 'contest', addressValid: false })] });
  assertFields(stale.silence, { repliesReceived: 0, awardsMade: 1, awardsStanding: 1,
    falseAwardsStanding: 1, unheardAwards: 1, noReplyStale: 1,
    addressSeasons: 2, awardDelaySeasons: 2 }, 'stale timeout');
});

check('all presets obey conservation over 24 stories', () => {
  Object.keys(M.PRESETS).forEach(function (name) {
    for (let seed = 1; seed <= 24; seed++) {
      const cfg = Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[name], { seed: seed });
      const r = M.runAll(cfg, false);
      M.MODES.forEach(m => assertConservation(r[m]));
    }
  });
});

check('the owed channel and hidden history are invariant across policies', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const r = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { seed: seed }), true);
    const snapshot = JSON.stringify(r.story);
    M.MODES.forEach(function (m) {
      assert.strictEqual(r[m].owedDelivered, r[m].people);
      assert.deepStrictEqual(r[m], M.runStory(m, r.config, true, r.story));
    });
    assert.strictEqual(JSON.stringify(r.story), snapshot);
  }
});

check('direct policies share roads and replies while their award rules differ', () => {
  Object.keys(M.PRESETS).forEach(function (name) {
    for (let seed = 1; seed <= 24; seed++) {
      const r = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS[name], { seed: seed }), false);
      ['sent', 'repliesReceived', 'confirmsReceived', 'contestsReceived',
        'reportsDelivered', 'noReply', 'noReplyStale', 'noReplyLoss',
        'noReplySilent', 'noReplyHorizon'].forEach(function (key) {
        assert.strictEqual(r.review[key], r.subject[key], name + ' review/subject ' + key);
        assert.strictEqual(r.silence[key], r.subject[key], name + ' silence/subject ' + key);
      });
      assert.strictEqual(r.review.addressSeasons, r.subject.addressSeasons);
    }
  });
});

check('clear immediate control collapses standing outcomes but not award timing', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const r = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.clear, { seed: seed }), false);
    ['repliesReceived', 'awardsStanding', 'pending', 'contestedStanding', 'falseAwardsStanding']
      .forEach(function (key) {
        assert.strictEqual(r.review[key], r.subject[key], 'review ' + key);
        assert.strictEqual(r.relay[key], r.subject[key], 'relay ' + key);
        assert.strictEqual(r.host[key], r.subject[key], 'host ' + key);
        assert.strictEqual(r.silence[key], r.subject[key], 'silence ' + key);
      });
    assert.strictEqual(r.review.awardsMade, r.review.people);
    assert.strictEqual(r.review.awardsBeforeReply, r.review.people);
    assert.strictEqual(r.subject.awardsBeforeReply, 0);
  }
});

check('all-contest and all-confirm controls are exact', () => {
  const contest = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.all_contest), 24);
  assert.strictEqual(contest.modes.source.awardsStanding, 240);
  assert.strictEqual(contest.modes.source.falseAwardsStanding, 240);
  ['review', 'subject', 'relay', 'host', 'silence'].forEach(function (m) {
    assert.strictEqual(contest.modes[m].awardsStanding, 0, m);
    assert.strictEqual(contest.modes[m].falseAwardsStanding, 0, m);
    assert.strictEqual(contest.modes[m].pending, 0, m);
  });
  assert.strictEqual(contest.modes.review.reversals, 240);

  const confirm = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.all_confirm), 24);
  ['source', 'review', 'subject', 'relay', 'host', 'silence'].forEach(function (m) {
    assert.strictEqual(confirm.modes[m].awardsStanding, 240, m);
    assert.strictEqual(confirm.modes[m].falseAwardsStanding, 0, m);
  });
  assert.strictEqual(confirm.modes.nothing.awardsStanding, 0);
  assert.strictEqual(confirm.modes.nothing.pending, 240);
});

check('published default thousand-story table matches every engine field', () => {
  const b = M.runBatch(M.DEFAULT_CONFIG, 1000);
  M.MODES.forEach(function (m) {
    assert.strictEqual(b.modes[m].totalPeople, 10000);
    assertFields(b.modes[m], DEFAULT_EXPECTED[m], 'default ' + m);
    assertAggregate(b.modes[m]);
  });
});

check('published silent-subject control distinguishes silence from consent', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.silent_only), 1000);
  M.MODES.forEach(m => assertAggregate(b.modes[m]));
  assertFields(b.modes.subject, { reportsDelivered: 10000, repliesReceived: 0,
    noReplySilent: 10000, awardsStanding: 0, pending: 10000, addressSeasons: 120000 }, 'silent subject');
  assertFields(b.modes.review, { awardsStanding: 10000, falseAwardsStanding: 4451,
    pending: 10000, noReplySilent: 10000, addressSeasons: 120000 }, 'silent review');
  assertFields(b.modes.silence, { awardsMade: 10000, awardsStanding: 10000,
    awardsBeforeReply: 10000, falseAwardsStanding: 4451, unheardAwards: 0,
    noReplySilent: 10000, addressSeasons: 30000, awardDelaySeasons: 30000 }, 'silent timeout');
});

check('published stale-address control distinguishes stale from silent', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.stale_only), 1000);
  M.MODES.forEach(m => assertAggregate(b.modes[m]));
  assertFields(b.modes.subject, { reportsDelivered: 0, repliesReceived: 0,
    noReplyStale: 10000, noReplySilent: 0, awardsStanding: 0,
    pending: 10000, addressSeasons: 120000 }, 'stale subject');
  assertFields(b.modes.silence, { awardsMade: 10000, awardsStanding: 10000,
    falseAwardsStanding: 4451, unheardAwards: 10000, noReplyStale: 10000,
    addressSeasons: 30000, awardDelaySeasons: 30000 }, 'stale timeout');
});

check('published delayed timetable moves relayed replies beyond the horizon', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.delayed), 1000);
  M.MODES.forEach(m => assertAggregate(b.modes[m]));
  assertFields(b.modes.subject, { noReplyHorizon: 0, pending: 2303,
    awardsStanding: 4281, awardDelaySeasons: 27696 }, 'delayed direct');
  assertFields(b.modes.host, { noReplyHorizon: 995, pending: 3298,
    awardsStanding: 3729, awardDelaySeasons: 29634 }, 'delayed host');
  assertFields(b.modes.relay, { noReplyHorizon: 797, noReplySuppressed: 1929,
    pending: 4656, awardsStanding: 3180 }, 'delayed relay');
  assertFields(b.modes.review, { reversals: 3416, falseAwardsStanding: 1035 }, 'delayed review');
  assertFields(b.modes.silence, { lateRepliesIgnored: 5735, falseAwardsStanding: 3600 }, 'delayed silence');
});

check('published interested-relay control separates carrier interest from host routing', () => {
  const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, M.PRESETS.interested), 1000);
  assertFields(b.modes.relay, { repliesReceived: 1067, awardsStanding: 868,
    pending: 8933, reportSuppressed: 6489, suppressedContests: 552,
    noReplySuppressed: 7041, addressSeasons: 0 }, 'interested relay');
  assertFields(b.modes.host, { repliesReceived: 4363, awardsStanding: 2418,
    pending: 5637, reportSuppressed: 0, suppressedContests: 0,
    noReplySuppressed: 0, addressSeasons: 0 }, 'host contrast');
});

check('default host matches subject receipt and adds two seasons per award', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const r = M.runAll(Object.assign({}, M.DEFAULT_CONFIG, { seed: seed }), false);
    ['repliesReceived', 'confirmsReceived', 'contestsReceived', 'reportsDelivered',
      'awardsMade', 'awardsStanding', 'pending', 'contestedStanding', 'noReply',
      'noReplyStale', 'noReplyLoss', 'noReplySilent', 'noReplyHorizon'].forEach(function (key) {
      assert.strictEqual(r.host[key], r.subject[key], key);
    });
    assert.strictEqual(r.host.awardDelaySeasons,
      r.subject.awardDelaySeasons + 2 * r.subject.awardsMade);
    assert.strictEqual(r.host.addressSeasons, 0);
  }
});

check('runAll is strictly deterministic and unknown modes throw', () => {
  const a = M.runAll(M.DEFAULT_CONFIG, true);
  const b = M.runAll(M.DEFAULT_CONFIG, true);
  assert.deepStrictEqual(a, b);
  assert.throws(() => M.runStory('unknown', M.DEFAULT_CONFIG), /Unknown source mode/);
});

check('batch aggregation matches manual wrapped-seed story aggregation', () => {
  const raw = Object.assign({}, M.DEFAULT_CONFIG, {
    seed: Number.MAX_SAFE_INTEGER, people: 3, seasons: 5
  });
  const p = M.normalizeConfig(raw);
  const batch = M.runBatch(raw, 3);
  const manual = {};
  M.MODES.forEach(function (m) {
    manual[m] = { totalPeople: 0 };
    M.SUM_FIELDS.forEach(k => { manual[m][k] = 0; });
  });
  for (let i = 0; i < 3; i++) {
    const c = Object.assign({}, p, { seed: (p.seed + i) >>> 0 });
    const story = M.buildStory(c, null);
    M.MODES.forEach(function (m) {
      const r = M.runStory(m, c, false, story);
      manual[m].totalPeople += r.people;
      M.SUM_FIELDS.forEach(k => { manual[m][k] += r[k]; });
    });
  }
  M.MODES.forEach(function (m) {
    assert.strictEqual(batch.modes[m].totalPeople, manual[m].totalPeople);
    M.SUM_FIELDS.forEach(k => assert.strictEqual(batch.modes[m][k], manual[m][k], m + ' ' + k));
  });
});

if (ROBUST) {
  check('robust keyed mean over 600,000 draws is unbiased', () => {
    let sum = 0;
    for (let s = 41; s <= 1040; s++) {
      for (let t = 1; t <= 600; t++) sum += M.keyed(s, t, 12);
    }
    near(sum / 600000, 0.5, 0.005);
  });

  check('robust 10,000-story default matches published separation', () => {
    const b = M.runBatch(M.DEFAULT_CONFIG, 10000);
    M.MODES.forEach(function (m) {
      assert.strictEqual(b.modes[m].totalPeople, 100000);
      assertFields(b.modes[m], ROBUST_DEFAULT_EXPECTED[m], 'robust default ' + m);
      assertAggregate(b.modes[m]);
    });
  });

  const blocks = [1001, 2001, 7001, 13001, 23001, 37001, 51001, 91001];
  const fresh = [];
  blocks.forEach(function (startSeed) {
    check('fresh 1,000-story block ' + startSeed + ' preserves the default separation', () => {
      const b = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, { seed: startSeed }), 1000);
      M.MODES.forEach(m => assertAggregate(b.modes[m]));
      assert.ok(b.modes.source.falseAwardsStanding > 0);
      assert.ok(b.modes.review.reversals > 0);
      assert.ok(b.modes.review.falseAwardsStanding < b.modes.source.falseAwardsStanding);
      assert.ok(b.modes.review.falseAwardsStanding > 0);
      assert.strictEqual(b.modes.subject.falseAwardsStanding, 0);
      assert.ok(b.modes.subject.pending > 0);
      assert.ok(b.modes.subject.awardDelaySeasons > 0);
      assert.strictEqual(b.modes.host.falseAwardsStanding, 0);
      assert.strictEqual(b.modes.host.addressSeasons, 0);
      assert.ok(b.modes.relay.noReplySuppressed > 0);
      assert.ok(b.modes.silence.falseAwardsStanding > 0);
      fresh.push(b);
    });
  });

  check('eight fresh blocks match the published ranges', () => {
    assert.strictEqual(fresh.length, 8);
    function range(mode, key) {
      const values = fresh.map(b => b.modes[mode][key]);
      return [Math.min.apply(null, values), Math.max.apply(null, values)];
    }
    assert.deepStrictEqual(range('source', 'falseAwardsStanding'), [4412, 4554]);
    assert.deepStrictEqual(range('review', 'falseAwardsStanding'), [2476, 2580]);
    assert.deepStrictEqual(range('review', 'reversals'), [1934, 2013]);
    assert.deepStrictEqual(range('subject', 'pending'), [5580, 5678]);
    assert.deepStrictEqual(range('subject', 'awardDelaySeasons'), [6875, 7003]);
    assert.deepStrictEqual(range('silence', 'falseAwardsStanding'), [2825, 2894]);
  });

  check('500 deterministic fuzz configurations obey conservation and policy bounds', () => {
    let state = 0x12345678;
    function rnd() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    for (let j = 0; j < 500; j++) {
      const raw = {
        seed: Math.floor(rnd() * 4294967296),
        people: 1 + Math.floor(rnd() * 20),
        seasons: 1 + Math.floor(rnd() * 20),
        confirmProb: rnd(), silentProb: rnd(), delayProb: rnd(),
        maxDelay: Math.floor(rnd() * 10), addressValidProb: rnd(), lossRate: rnd(),
        outLag: Math.floor(rnd() * 5), replyLag: Math.floor(rnd() * 5),
        relayLag: Math.floor(rnd() * 5), graceSeasons: Math.floor(rnd() * 8),
        suppressProb: rnd()
      };
      const r = M.runAll(raw, false);
      M.MODES.forEach(m => assertConservation(r[m]));
    }
  });
}

console.log('bench/source: ' + passed + ' checks passed' + (ROBUST ? ' (robust).' : '.'));
