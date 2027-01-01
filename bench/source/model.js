/* The source bench: the source is not the subject.
   An interested go-between supplies an address and a report. Seven matched
   policies separate the source's report, the subject's reply, and the award.
   The owed restoration uses a separate lossless channel in every policy. */
(function (globalScope) {
  'use strict';

  const MODES = [
    'nothing',
    'source',
    'review',
    'subject',
    'relay',
    'host',
    'silence'
  ];

  const LABELS = {
    nothing: 'No action',
    source: 'Source decides',
    review: 'Act, then review',
    subject: 'Hear first',
    relay: 'Interested relay',
    host: 'Independent host',
    silence: 'Silence confirms'
  };

  const DEFAULT_CONFIG = {
    seed: 1,
    people: 10,
    seasons: 12,
    confirmProb: 0.55,
    silentProb: 0.20,
    delayProb: 0.35,
    maxDelay: 4,
    addressValidProb: 0.85,
    lossRate: 0.20,
    outLag: 1,
    replyLag: 1,
    relayLag: 2,
    graceSeasons: 4,
    suppressProb: 0.15
  };

  const PRESETS = {
    default: {
      label: 'Mixed (default)',
      confirmProb: 0.55,
      silentProb: 0.20,
      delayProb: 0.35,
      maxDelay: 4,
      addressValidProb: 0.85,
      lossRate: 0.20,
      outLag: 1,
      replyLag: 1,
      relayLag: 2,
      graceSeasons: 4,
      suppressProb: 0.15
    },
    clear: {
      label: 'Clear and immediate',
      confirmProb: 0.55,
      silentProb: 0.00,
      delayProb: 0.00,
      maxDelay: 0,
      addressValidProb: 1.00,
      lossRate: 0.00,
      outLag: 0,
      replyLag: 0,
      relayLag: 0,
      graceSeasons: 2,
      suppressProb: 0.00
    },
    silent_only: {
      label: 'Silent subjects only',
      confirmProb: 0.55,
      silentProb: 1.00,
      delayProb: 0.00,
      maxDelay: 4,
      addressValidProb: 1.00,
      lossRate: 0.00,
      outLag: 1,
      replyLag: 1,
      relayLag: 1,
      graceSeasons: 3,
      suppressProb: 0.00
    },
    stale_only: {
      label: 'Stale addresses only',
      confirmProb: 0.55,
      silentProb: 0.00,
      delayProb: 0.00,
      maxDelay: 4,
      addressValidProb: 0.00,
      lossRate: 0.00,
      outLag: 1,
      replyLag: 1,
      relayLag: 1,
      graceSeasons: 3,
      suppressProb: 0.00
    },
    delayed: {
      label: 'Delayed replies',
      confirmProb: 0.55,
      silentProb: 0.00,
      delayProb: 1.00,
      maxDelay: 8,
      addressValidProb: 0.95,
      lossRate: 0.10,
      outLag: 1,
      replyLag: 1,
      relayLag: 2,
      graceSeasons: 4,
      suppressProb: 0.15
    },
    interested: {
      label: 'Highly interested relay',
      confirmProb: 0.55,
      silentProb: 0.20,
      delayProb: 0.35,
      maxDelay: 4,
      addressValidProb: 0.85,
      lossRate: 0.20,
      outLag: 1,
      replyLag: 1,
      relayLag: 2,
      graceSeasons: 4,
      suppressProb: 0.65
    },
    all_contest: {
      label: 'All contest, clear road',
      confirmProb: 0.00,
      silentProb: 0.00,
      delayProb: 0.00,
      maxDelay: 0,
      addressValidProb: 1.00,
      lossRate: 0.00,
      outLag: 0,
      replyLag: 0,
      relayLag: 0,
      graceSeasons: 2,
      suppressProb: 0.00
    },
    all_confirm: {
      label: 'All confirm, clear road',
      confirmProb: 1.00,
      silentProb: 0.00,
      delayProb: 0.00,
      maxDelay: 0,
      addressValidProb: 1.00,
      lossRate: 0.00,
      outLag: 0,
      replyLag: 0,
      relayLag: 0,
      graceSeasons: 2,
      suppressProb: 0.00
    }
  };

  const SUM_FIELDS = [
    'sent',
    'repliesReceived',
    'confirmsReceived',
    'contestsReceived',
    'awardsMade',
    'awardsBeforeReply',
    'awardsStanding',
    'reversals',
    'pending',
    'contestedStanding',
    'addressSeasons',
    'awardDelaySeasons',
    'reportsDelivered',
    'reportSuppressed',
    'suppressedContests',
    'lateRepliesIgnored',
    'falseAwardsMade',
    'falseAwardsStanding',
    'unheardAwards',
    'owedDelivered',
    'noReply',
    'noReplyNotSent',
    'noReplyStale',
    'noReplyLoss',
    'noReplySilent',
    'noReplyHorizon',
    'noReplySuppressed'
  ];

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function rollProb(prob, seed, tick, tag) {
    if (prob <= 0) return false;
    if (prob >= 1) return true;
    return keyed(seed, tick, tag) < prob;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)) >>> 0,
      people: clamp(Math.floor(num(c.people, DEFAULT_CONFIG.people)), 1, 50),
      seasons: clamp(Math.floor(num(c.seasons, DEFAULT_CONFIG.seasons)), 1, 40),
      confirmProb: clamp(num(c.confirmProb, DEFAULT_CONFIG.confirmProb), 0, 1),
      silentProb: clamp(num(c.silentProb, DEFAULT_CONFIG.silentProb), 0, 1),
      delayProb: clamp(num(c.delayProb, DEFAULT_CONFIG.delayProb), 0, 1),
      maxDelay: clamp(Math.floor(num(c.maxDelay, DEFAULT_CONFIG.maxDelay)), 0, 20),
      addressValidProb: clamp(num(c.addressValidProb, DEFAULT_CONFIG.addressValidProb), 0, 1),
      lossRate: clamp(num(c.lossRate, DEFAULT_CONFIG.lossRate), 0, 1),
      outLag: clamp(Math.floor(num(c.outLag, DEFAULT_CONFIG.outLag)), 0, 10),
      replyLag: clamp(Math.floor(num(c.replyLag, DEFAULT_CONFIG.replyLag)), 0, 10),
      relayLag: clamp(Math.floor(num(c.relayLag, DEFAULT_CONFIG.relayLag)), 0, 10),
      graceSeasons: clamp(Math.floor(num(c.graceSeasons, DEFAULT_CONFIG.graceSeasons)), 0, 20),
      suppressProb: clamp(num(c.suppressProb, DEFAULT_CONFIG.suppressProb), 0, 1)
    };
  }

  function buildStory(p, custom) {
    const N = custom && Array.isArray(custom.people) ? custom.people.length : p.people;
    const roster = new Array(N);

    for (let i = 0; i < N; i++) {
      const cp = custom && custom.people && custom.people[i] ? custom.people[i] : null;
      const position = cp && hasOwn(cp, 'position')
        ? (cp.position === 'confirm' ? 'confirm' : 'contest')
        : (rollProb(p.confirmProb, p.seed, i, 11) ? 'confirm' : 'contest');

      let replyMode;
      if (cp && hasOwn(cp, 'replyMode')) {
        replyMode = ['immediate', 'delayed', 'silent'].includes(cp.replyMode) ? cp.replyMode : 'immediate';
      } else if (rollProb(p.silentProb, p.seed, i, 12)) {
        replyMode = 'silent';
      } else if (rollProb(p.delayProb, p.seed, i, 13)) {
        replyMode = 'delayed';
      } else {
        replyMode = 'immediate';
      }

      let replyDelay = 0;
      if (cp && hasOwn(cp, 'replyDelay')) {
        replyDelay = Math.max(0, Math.floor(num(cp.replyDelay, 0)));
      } else if (replyMode === 'delayed' && p.maxDelay > 0) {
        replyDelay = 1 + Math.floor(keyed(p.seed, i, 14) * p.maxDelay);
      }

      const addressValid = cp && hasOwn(cp, 'addressValid')
        ? Boolean(cp.addressValid)
        : rollProb(p.addressValidProb, p.seed, i, 15);
      const roadTick = i * 100 + 1;
      const outLost = cp && hasOwn(cp, 'outLost')
        ? Boolean(cp.outLost)
        : rollProb(p.lossRate, p.seed, roadTick, 21);
      const replyLost = cp && hasOwn(cp, 'replyLost')
        ? Boolean(cp.replyLost)
        : rollProb(p.lossRate, p.seed, roadTick, 22);
      const relayReportSuppressed = cp && hasOwn(cp, 'relayReportSuppressed')
        ? Boolean(cp.relayReportSuppressed)
        : rollProb(p.suppressProb, p.seed, roadTick, 23);
      const relayReplySuppressed = cp && hasOwn(cp, 'relayReplySuppressed')
        ? Boolean(cp.relayReplySuppressed)
        : rollProb(p.suppressProb, p.seed, roadTick, 24);

      roster[i] = {
        id: i,
        position: position,
        replyMode: replyMode,
        replyDelay: replyDelay,
        addressValid: addressValid,
        outLost: outLost,
        replyLost: replyLost,
        relayReportSuppressed: relayReportSuppressed,
        relayReplySuppressed: relayReplySuppressed
      };
    }

    return { people: N, seasons: p.seasons, roster: roster, isStory: true };
  }

  function emptyChannel() {
    return {
      reportArrival: null,
      reportDelivered: false,
      replySend: null,
      replyArrival: null,
      replyReceived: false,
      replySuppressed: false
    };
  }

  function channelFor(person, p, carrier) {
    const ch = emptyChannel();
    if (carrier === 'direct' || carrier === 'relay' || carrier === 'host') {
      const relayed = carrier === 'relay' || carrier === 'host';
      const suppressed = carrier === 'relay' && person.relayReportSuppressed;
      const lag = relayed ? p.relayLag : p.outLag;
      if (!suppressed && person.addressValid && !person.outLost) {
        ch.reportArrival = 1 + lag;
        ch.reportDelivered = ch.reportArrival <= p.seasons;
      }

      if (ch.reportDelivered && person.replyMode !== 'silent') {
        ch.replySend = ch.reportArrival + person.replyDelay;
        const replyLag = relayed ? p.relayLag : p.replyLag;
        ch.replyArrival = ch.replySend + replyLag;
        ch.replySuppressed = carrier === 'relay' && person.position === 'contest' && person.relayReplySuppressed;
        ch.replyReceived = ch.replyArrival <= p.seasons && !person.replyLost && !ch.replySuppressed;
      }
    }
    return ch;
  }

  function noReplyCause(mode, person, ch, seasons) {
    if (ch.replyReceived) return null;
    if (mode === 'nothing' || mode === 'source') return 'noReplyNotSent';
    if (mode === 'relay' && person.relayReportSuppressed) return 'noReplySuppressed';
    if (!person.addressValid) return 'noReplyStale';
    if (person.outLost) return 'noReplyLoss';
    if (ch.reportArrival === null) return 'noReplyLoss';
    if (!ch.reportDelivered) return 'noReplyHorizon';
    if (person.replyMode === 'silent') return 'noReplySilent';
    if (mode === 'relay' && person.position === 'contest' && person.relayReplySuppressed &&
        ch.replySend !== null && ch.replySend <= seasons) {
      return 'noReplySuppressed';
    }
    if (person.replyLost) return 'noReplyLoss';
    return 'noReplyHorizon';
  }

  function runStory(mode, raw, trace, customOrStory) {
    if (!MODES.includes(mode)) throw new Error('Unknown source mode: ' + mode);
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const story = customOrStory && customOrStory.isStory
      ? customOrStory
      : buildStory(p, customOrStory);
    const N = story.people;
    const S = story.seasons;
    const out = {
      mode: mode,
      config: p,
      people: N,
      seasons: S
    };
    SUM_FIELDS.forEach(function (key) { out[key] = 0; });
    const states = new Array(N);

    for (let i = 0; i < N; i++) {
      const person = story.roster[i];
      const sends = mode !== 'nothing' && mode !== 'source';
      const carrier = mode === 'relay' || mode === 'host'
        ? mode
        : (sends ? 'direct' : 'none');
      const ch = sends ? channelFor(person, p, carrier) : emptyChannel();
      const deadline = 1 + p.graceSeasons;
      let awardMade = false;
      let awardSeason = null;
      let standingAward = false;
      let reversal = false;
      let pending = false;
      let replyBeforeAward = false;
      let reportBeforeAward = false;
      let dropSeason = 1;
      let lateReplyIgnored = false;

      if (mode === 'nothing') {
        pending = true;
      } else if (mode === 'source') {
        awardMade = true;
        awardSeason = 1;
        standingAward = true;
      } else if (mode === 'review') {
        awardMade = true;
        awardSeason = 1;
        standingAward = true;
        dropSeason = null;
        if (ch.replyReceived) {
          pending = false;
          dropSeason = ch.replyArrival;
          if (person.position === 'contest') {
            standingAward = false;
            reversal = true;
          }
        } else {
          pending = true;
        }
      } else if (mode === 'subject' || mode === 'relay' || mode === 'host') {
        dropSeason = mode === 'subject' ? null : 1;
        if (ch.replyReceived) {
          pending = false;
          if (mode === 'subject') dropSeason = ch.replyArrival;
          if (person.position === 'confirm') {
            awardMade = true;
            awardSeason = ch.replyArrival;
            standingAward = true;
            replyBeforeAward = true;
            reportBeforeAward = true;
          }
        } else {
          pending = true;
        }
      } else if (mode === 'silence') {
        dropSeason = null;
        const replyByDeadline = ch.replyReceived && ch.replyArrival <= deadline;
        if (replyByDeadline) {
          pending = false;
          dropSeason = ch.replyArrival;
          if (person.position === 'confirm') {
            awardMade = true;
            awardSeason = ch.replyArrival;
            standingAward = true;
            replyBeforeAward = true;
            reportBeforeAward = true;
          }
        } else if (deadline <= S) {
          awardMade = true;
          awardSeason = deadline;
          standingAward = true;
          pending = false;
          dropSeason = deadline;
          reportBeforeAward = ch.reportDelivered && ch.reportArrival <= deadline;
          lateReplyIgnored = ch.replyReceived && ch.replyArrival > deadline;
        } else {
          pending = true;
        }
      }

      const cause = noReplyCause(mode, person, ch, S);
      const replyReceived = ch.replyReceived;
      const reportSuppressed = mode === 'relay' && person.relayReportSuppressed;
      const suppressedContest = mode === 'relay' && ch.reportDelivered &&
        person.position === 'contest' && person.replyMode !== 'silent' &&
        person.relayReplySuppressed && ch.replySend !== null && ch.replySend <= S;
      const awardsBeforeReply = awardMade && !replyBeforeAward ? 1 : 0;
      const unheardAward = awardMade && !reportBeforeAward ? 1 : 0;
      let addressSeasons = 0;
      if (mode === 'review' || mode === 'subject' || mode === 'silence') {
        addressSeasons = dropSeason === null ? S : clamp(dropSeason - 1, 0, S);
      }

      const values = {
        sent: sends ? 1 : 0,
        repliesReceived: replyReceived ? 1 : 0,
        confirmsReceived: replyReceived && person.position === 'confirm' ? 1 : 0,
        contestsReceived: replyReceived && person.position === 'contest' ? 1 : 0,
        awardsMade: awardMade ? 1 : 0,
        awardsBeforeReply: awardsBeforeReply,
        awardsStanding: standingAward ? 1 : 0,
        reversals: reversal ? 1 : 0,
        pending: pending ? 1 : 0,
        contestedStanding: replyReceived && person.position === 'contest' && !standingAward ? 1 : 0,
        addressSeasons: addressSeasons,
        awardDelaySeasons: awardMade ? awardSeason - 1 : 0,
        reportsDelivered: ch.reportDelivered ? 1 : 0,
        reportSuppressed: reportSuppressed ? 1 : 0,
        suppressedContests: suppressedContest ? 1 : 0,
        lateRepliesIgnored: lateReplyIgnored ? 1 : 0,
        falseAwardsMade: awardMade && person.position === 'contest' ? 1 : 0,
        falseAwardsStanding: standingAward && person.position === 'contest' ? 1 : 0,
        unheardAwards: unheardAward,
        owedDelivered: 1,
        noReply: cause === null ? 0 : 1
      };
      SUM_FIELDS.forEach(function (key) {
        if (key.indexOf('noReply') === 0 && key !== 'noReply') {
          out[key] += cause === key ? 1 : 0;
        } else {
          out[key] += values[key] || 0;
        }
      });

      states[i] = {
        id: i,
        position: person.position,
        replyMode: person.replyMode,
        replyDelay: person.replyDelay,
        addressValid: person.addressValid,
        outLost: person.outLost,
        replyLost: person.replyLost,
        relayReportSuppressed: person.relayReportSuppressed,
        relayReplySuppressed: person.relayReplySuppressed,
        reportArrival: ch.reportArrival,
        reportDelivered: ch.reportDelivered,
        replySend: ch.replySend,
        replyArrival: ch.replyArrival,
        replyReceived: replyReceived,
        replySuppressed: ch.replySuppressed,
        noReplyCause: cause,
        awardMade: awardMade,
        awardSeason: awardSeason,
        standingAward: standingAward,
        reversal: reversal,
        pending: pending,
        replyBeforeAward: replyBeforeAward,
        reportBeforeAward: reportBeforeAward,
        dropSeason: dropSeason,
        lateReplyIgnored: lateReplyIgnored,
        deadline: mode === 'silence' ? deadline : null
      };
    }

    out.states = keepTrace ? states : null;
    return out;
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const story = buildStory(p, custom);
    const out = { config: p, story: story };
    MODES.forEach(function (mode) {
      out[mode] = runStory(mode, p, trace === true, story);
    });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = clamp(Math.floor(num(count, 200)), 1, 100000);
    const agg = {};
    MODES.forEach(function (mode) {
      agg[mode] = { mode: mode, count: n, totalPeople: 0 };
      SUM_FIELDS.forEach(function (key) { agg[mode][key] = 0; });
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: (p.seed + i) >>> 0 });
      const story = buildStory(c, null);
      MODES.forEach(function (mode) {
        const r = runStory(mode, c, false, story);
        const a = agg[mode];
        a.totalPeople += r.people;
        SUM_FIELDS.forEach(function (key) { a[key] += r[key]; });
      });
    }

    return { config: p, count: n, modes: agg };
  }

  const api = {
    MODES: MODES,
    LABELS: LABELS,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    SUM_FIELDS: SUM_FIELDS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    buildStory: buildStory,
    runStory: runStory,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.SourceModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
