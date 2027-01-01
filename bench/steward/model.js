/* The steward bench: the one who finds is the one who holds; holding is not deciding.
   Built directly on top of bench/source/model.js so Source's roster and keyed hash
   reproduce bit-for-bit. Compares six matched policies when a discoverer learns of
   a perishable harm or at-risk thing before the person who understands can be reached. */
(function (globalScope) {
  'use strict';

  const SourceModel = (typeof module !== 'undefined' && module.exports)
    ? require('../source/model.js')
    : globalScope.SourceModel;

  if (!SourceModel) {
    throw new Error('SourceModel must be loaded before StewardModel');
  }

  const MODES = [
    'bystander',
    'wait',
    'source',
    'hold',
    'decide',
    'pass'
  ];

  const LABELS = {
    bystander: 'Do nothing (bystander)',
    wait: 'Ask and wait (no hold)',
    source: 'Source decides (Ziba)',
    hold: 'Hold and tell',
    decide: 'Decide for them',
    pass: 'Pass it along (unprepared)'
  };

  const DEFAULT_CONFIG = Object.assign({}, SourceModel.DEFAULT_CONFIG, {
    perishProb: 0.60,
    maxDecay: 4,
    protectableProb: 0.85,
    holdExtension: 5,
    boardCheckProb: 0.35,
    boardLag: 2,
    misreadProb: 0.10,
    guessAccuracy: 0.70,
    handoffLag: 1,
    unpreparedAccuracy: 0.50
  });

  const PRESETS = {
    default: {
      label: 'Mixed (default)',
      perishProb: 0.60,
      maxDecay: 4,
      protectableProb: 0.85,
      holdExtension: 5,
      boardCheckProb: 0.35,
      boardLag: 2,
      misreadProb: 0.10,
      guessAccuracy: 0.70,
      handoffLag: 1,
      unpreparedAccuracy: 0.50,
      lossRate: 0.20,
      silentProb: 0.20,
      delayProb: 0.35,
      maxDelay: 4,
      addressValidProb: 0.85,
      outLag: 1,
      replyLag: 1
    },
    fast_decay: {
      label: 'Fast decay (season 2)',
      perishProb: 0.90,
      maxDecay: 2,
      protectableProb: 0.85,
      holdExtension: 5,
      boardCheckProb: 0.35,
      boardLag: 2,
      misreadProb: 0.10,
      guessAccuracy: 0.70,
      handoffLag: 1,
      unpreparedAccuracy: 0.50,
      lossRate: 0.20,
      silentProb: 0.20,
      delayProb: 0.35,
      maxDelay: 4,
      addressValidProb: 0.85,
      outLag: 1,
      replyLag: 1
    },
    no_protection: {
      label: 'No protective hold',
      perishProb: 0.60,
      maxDecay: 4,
      protectableProb: 0.00,
      holdExtension: 5,
      boardCheckProb: 0.35,
      boardLag: 2,
      misreadProb: 0.10,
      guessAccuracy: 0.70,
      handoffLag: 1,
      unpreparedAccuracy: 0.50,
      lossRate: 0.20,
      silentProb: 0.20,
      delayProb: 0.35,
      maxDelay: 4,
      addressValidProb: 0.85,
      outLag: 1,
      replyLag: 1
    },
    high_misread: {
      label: 'Misread accounts (40%)',
      perishProb: 0.60,
      maxDecay: 4,
      protectableProb: 0.85,
      holdExtension: 5,
      boardCheckProb: 0.35,
      boardLag: 2,
      misreadProb: 0.40,
      guessAccuracy: 0.70,
      handoffLag: 1,
      unpreparedAccuracy: 0.50,
      lossRate: 0.20,
      silentProb: 0.20,
      delayProb: 0.35,
      maxDelay: 4,
      addressValidProb: 0.85,
      outLag: 1,
      replyLag: 1
    },
    clear_account: {
      label: 'Clear account (0% misread)',
      perishProb: 0.60,
      maxDecay: 4,
      protectableProb: 0.85,
      holdExtension: 5,
      boardCheckProb: 0.35,
      boardLag: 2,
      misreadProb: 0.00,
      guessAccuracy: 0.70,
      handoffLag: 1,
      unpreparedAccuracy: 0.50,
      lossRate: 0.20,
      silentProb: 0.20,
      delayProb: 0.35,
      maxDelay: 4,
      addressValidProb: 0.85,
      outLag: 1,
      replyLag: 1
    },
    durable: {
      label: 'Durable (no decay)',
      perishProb: 0.00,
      maxDecay: 4,
      protectableProb: 0.85,
      holdExtension: 5,
      boardCheckProb: 0.35,
      boardLag: 2,
      misreadProb: 0.10,
      guessAccuracy: 0.70,
      handoffLag: 1,
      unpreparedAccuracy: 0.50,
      lossRate: 0.20,
      silentProb: 0.20,
      delayProb: 0.35,
      maxDelay: 4,
      addressValidProb: 0.85,
      outLag: 1,
      replyLag: 1
    },
    slow_road: {
      label: 'Slow road (lag 3)',
      perishProb: 0.60,
      maxDecay: 4,
      protectableProb: 0.85,
      holdExtension: 5,
      boardCheckProb: 0.35,
      boardLag: 3,
      misreadProb: 0.10,
      guessAccuracy: 0.70,
      handoffLag: 2,
      unpreparedAccuracy: 0.50,
      lossRate: 0.20,
      silentProb: 0.20,
      delayProb: 0.35,
      maxDelay: 4,
      addressValidProb: 0.85,
      outLag: 3,
      replyLag: 3
    }
  };

  const SUM_FIELDS = [
    'irreversibleHarm',
    'wrongfulClosure',
    'decidedByPerson',
    'decidedRightly',
    'stillOpen',
    'understandingDelivered',
    'timeBoughtSeasons',
    'timeBoughtUsed',
    'savedByHold',
    'savedRight',
    'savedMisread',
    'stewardHoldSeasons',
    'stewardDurableSeasons',
    'subjectDelaySeasons',
    'harmUnprotectable',
    'harmHoldExpired',
    'reachedViaBoardOnly',
    'boardOnlyTimely',
    'boardOnlyDecided',
    'owedDelivered'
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

  function rollProb(prob, seed, tick, tag) {
    if (prob <= 0) return false;
    if (prob >= 1) return true;
    return SourceModel.keyed(seed, tick, tag) < prob;
  }

  function normalizeConfig(raw) {
    const base = SourceModel.normalizeConfig(raw);
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    return Object.assign({}, base, {
      perishProb: clamp(num(c.perishProb, DEFAULT_CONFIG.perishProb), 0, 1),
      maxDecay: clamp(Math.floor(num(c.maxDecay, DEFAULT_CONFIG.maxDecay)), 2, 20),
      protectableProb: clamp(num(c.protectableProb, DEFAULT_CONFIG.protectableProb), 0, 1),
      holdExtension: clamp(Math.floor(num(c.holdExtension, DEFAULT_CONFIG.holdExtension)), 0, 20),
      boardCheckProb: clamp(num(c.boardCheckProb, DEFAULT_CONFIG.boardCheckProb), 0, 1),
      boardLag: clamp(Math.floor(num(c.boardLag, DEFAULT_CONFIG.boardLag)), 0, 10),
      misreadProb: clamp(num(c.misreadProb, DEFAULT_CONFIG.misreadProb), 0, 1),
      guessAccuracy: clamp(num(c.guessAccuracy, DEFAULT_CONFIG.guessAccuracy), 0, 1),
      handoffLag: clamp(Math.floor(num(c.handoffLag, DEFAULT_CONFIG.handoffLag)), 0, 10),
      unpreparedAccuracy: clamp(num(c.unpreparedAccuracy, DEFAULT_CONFIG.unpreparedAccuracy), 0, 1)
    });
  }

  function buildStory(p, custom) {
    const src = SourceModel.buildStory(p, custom);
    const N = src.people;
    const roster = new Array(N);

    for (let i = 0; i < N; i++) {
      const sp = src.roster[i];
      const cp = custom && custom.people && custom.people[i] ? custom.people[i] : null;
      const perishable = cp && hasOwn(cp, 'perishable')
        ? Boolean(cp.perishable)
        : rollProb(p.perishProb, p.seed, i, 31);

      let decaySeason = null;
      if (cp && hasOwn(cp, 'decaySeason')) {
        decaySeason = cp.decaySeason === null ? null : Math.max(2, Math.floor(num(cp.decaySeason, 2)));
      } else if (perishable) {
        const span = Math.max(1, p.maxDecay - 1);
        decaySeason = 2 + Math.floor(SourceModel.keyed(p.seed, i, 32) * span);
      }

      const protectable = cp && hasOwn(cp, 'protectable')
        ? Boolean(cp.protectable)
        : rollProb(p.protectableProb, p.seed, i, 33);

      const checksBoard = cp && hasOwn(cp, 'checksBoard')
        ? Boolean(cp.checksBoard)
        : rollProb(p.boardCheckProb, p.seed, i, 34);

      const accountMisread = cp && hasOwn(cp, 'accountMisread')
        ? Boolean(cp.accountMisread)
        : rollProb(p.misreadProb, p.seed, i, 35);

      const discovererGuessRight = cp && hasOwn(cp, 'discovererGuessRight')
        ? Boolean(cp.discovererGuessRight)
        : rollProb(p.guessAccuracy, p.seed, i, 36);

      const unpreparedGuessRight = cp && hasOwn(cp, 'unpreparedGuessRight')
        ? Boolean(cp.unpreparedGuessRight)
        : rollProb(p.unpreparedAccuracy, p.seed, i, 37);

      roster[i] = Object.assign({}, sp, {
        perishable: decaySeason !== null,
        decaySeason: decaySeason,
        protectable: protectable,
        checksBoard: checksBoard,
        accountMisread: accountMisread,
        discovererGuessRight: discovererGuessRight,
        unpreparedGuessRight: unpreparedGuessRight
      });
    }

    return { people: N, seasons: p.seasons, roster: roster, sourceStory: src, isStewardStory: true };
  }

  function directChannel(person, p) {
    let accountArrival = null;
    if (person.addressValid && !person.outLost && 1 + p.outLag <= p.seasons) {
      accountArrival = 1 + p.outLag;
    }
    let replySend = null;
    let replyArrival = null;
    let replyReceived = false;
    if (accountArrival !== null && person.replyMode !== 'silent') {
      replySend = accountArrival + person.replyDelay;
      const arr = replySend + p.replyLag;
      if (arr <= p.seasons && !person.replyLost) {
        replyArrival = arr;
        replyReceived = true;
      }
    }
    return {
      directArrival: accountArrival,
      boardArrival: null,
      accountArrival: accountArrival,
      viaBoardOnly: false,
      replySend: replySend,
      replyArrival: replyArrival,
      replyReceived: replyReceived
    };
  }

  function holdChannel(person, p) {
    const directArrival = (person.addressValid && !person.outLost && 1 + p.outLag <= p.seasons)
      ? 1 + p.outLag
      : null;
    const boardArrival = (person.checksBoard && 1 + p.boardLag <= p.seasons)
      ? 1 + p.boardLag
      : null;

    let accountArrival = null;
    if (directArrival !== null && boardArrival !== null) {
      accountArrival = Math.min(directArrival, boardArrival);
    } else if (directArrival !== null) {
      accountArrival = directArrival;
    } else if (boardArrival !== null) {
      accountArrival = boardArrival;
    }

    const viaBoardOnly = directArrival === null && boardArrival !== null;
    let replySend = null;
    let replyArrival = null;
    let replyReceived = false;
    if (accountArrival !== null && person.replyMode !== 'silent') {
      replySend = accountArrival + person.replyDelay;
      const arr = replySend + p.replyLag;
      if (arr <= p.seasons && !person.replyLost) {
        replyArrival = arr;
        replyReceived = true;
      }
    }
    return {
      directArrival: directArrival,
      boardArrival: boardArrival,
      accountArrival: accountArrival,
      viaBoardOnly: viaBoardOnly,
      replySend: replySend,
      replyArrival: replyArrival,
      replyReceived: replyReceived
    };
  }

  function runStory(mode, raw, trace, customOrStory) {
    if (!MODES.includes(mode)) throw new Error('Unknown steward mode: ' + mode);
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const story = customOrStory && customOrStory.isStewardStory
      ? customOrStory
      : buildStory(p, customOrStory);
    const N = story.people;
    const S = story.seasons;
    const out = { mode: mode, config: p, people: N, seasons: S };
    SUM_FIELDS.forEach(function (k) { out[k] = 0; });
    const states = new Array(N);

    for (let i = 0; i < N; i++) {
      const person = story.roster[i];
      let irreversibleHarm = false;
      let wrongfulClosure = false;
      let decidedByPerson = false;
      let decidedRightly = false;
      let stillOpen = false;
      let understandingDelivered = false;
      let timeBoughtSeasons = 0;
      let timeBoughtUsed = 0;
      let savedByHold = false;
      let savedRight = false;
      let savedMisread = false;
      let stewardHoldSeasons = 0;
      let stewardDurableSeasons = 0;
      let subjectDelaySeasons = 0;
      let harmUnprotectable = false;
      let harmHoldExpired = false;
      let reachedViaBoardOnly = false;
      let boardOnlyTimely = false;
      let boardOnlyDecided = false;
      let closeSeason = null;
      let effectiveDecay = person.decaySeason;
      let ch = {
        directArrival: null,
        boardArrival: null,
        accountArrival: null,
        viaBoardOnly: false,
        replySend: null,
        replyArrival: null,
        replyReceived: false
      };

      if (mode === 'bystander') {
        if (person.decaySeason !== null && person.decaySeason <= S) {
          irreversibleHarm = true;
          if (!person.protectable) harmUnprotectable = true;
          closeSeason = person.decaySeason;
          subjectDelaySeasons = person.decaySeason - 1;
        } else {
          stillOpen = true;
          subjectDelaySeasons = S - 1;
        }
      } else if (mode === 'wait') {
        ch = directChannel(person, p);
        const perishedBeforeReply = person.decaySeason !== null &&
          person.decaySeason <= S &&
          (!ch.replyReceived || ch.replyArrival > person.decaySeason);

        const inTimeToDecide = ch.accountArrival !== null &&
          ch.accountArrival + p.replyLag <= S &&
          (person.decaySeason === null || ch.accountArrival + p.replyLag <= person.decaySeason);
        if (perishedBeforeReply) {
          irreversibleHarm = true;
          closeSeason = person.decaySeason;
          subjectDelaySeasons = person.decaySeason - 1;
          understandingDelivered = inTimeToDecide;
        } else if (ch.replyReceived) {
          decidedByPerson = true;
          decidedRightly = true;
          understandingDelivered = inTimeToDecide;
          closeSeason = ch.replyArrival;
          subjectDelaySeasons = ch.replyArrival - 1;
        } else {
          stillOpen = true;
          subjectDelaySeasons = S - 1;
          understandingDelivered = inTimeToDecide;
        }
      } else if (mode === 'source') {
        // Source acts immediately at season 1 for its own gain ('confirm'), subject to the same unprotectable-decay rule.
        closeSeason = 1;
        if (person.decaySeason !== null && !person.protectable && person.decaySeason <= S) {
          irreversibleHarm = true;
          harmUnprotectable = true;
          closeSeason = person.decaySeason;
          subjectDelaySeasons = person.decaySeason - 1;
        } else if (person.position === 'contest') {
          wrongfulClosure = true;
        } else {
          decidedRightly = true;
        }
      } else if (mode === 'decide') {
        // Discoverer acts irreversibly at season 1 on their own guess, closing the question.
        closeSeason = 1;
        if (person.decaySeason !== null && !person.protectable && person.decaySeason <= S) {
          // Even an irreversible intervention cannot stop an unprotectable harm.
          irreversibleHarm = true;
          harmUnprotectable = true;
          closeSeason = person.decaySeason;
          subjectDelaySeasons = person.decaySeason - 1;
        } else if (person.discovererGuessRight) {
          decidedRightly = true;
        } else {
          wrongfulClosure = true;
        }
      } else if (mode === 'hold') {
        ch = holdChannel(person, p);
        reachedViaBoardOnly = ch.viaBoardOnly;
        if (person.decaySeason !== null && person.protectable) {
          effectiveDecay = person.decaySeason + p.holdExtension;
          timeBoughtSeasons = Math.max(0, Math.min(effectiveDecay, S) - person.decaySeason);
        } else {
          effectiveDecay = person.decaySeason;
        }

        const perishedBeforeReply = effectiveDecay !== null &&
          effectiveDecay <= S &&
          (!ch.replyReceived || ch.replyArrival > effectiveDecay);

        const inTimeToDecide = ch.accountArrival !== null &&
          ch.accountArrival + p.replyLag <= S &&
          (effectiveDecay === null || ch.accountArrival + p.replyLag <= effectiveDecay) &&
          !person.accountMisread;
        boardOnlyTimely = ch.viaBoardOnly && inTimeToDecide;
        if (perishedBeforeReply) {
          irreversibleHarm = true;
          closeSeason = effectiveDecay;
          if (!person.protectable) {
            harmUnprotectable = true;
            subjectDelaySeasons = effectiveDecay - 1;
          } else {
            harmHoldExpired = true;
            stewardHoldSeasons = effectiveDecay - 1;
            timeBoughtUsed = Math.max(0, Math.min(effectiveDecay, S) - person.decaySeason);
          }
          understandingDelivered = inTimeToDecide;
        } else if (ch.replyReceived) {
          decidedByPerson = true;
          boardOnlyDecided = ch.viaBoardOnly;
          closeSeason = ch.replyArrival;
          if (person.protectable || person.decaySeason === null) {
            stewardHoldSeasons = ch.replyArrival - 1;
            if (person.decaySeason === null) stewardDurableSeasons = stewardHoldSeasons;
          } else {
            subjectDelaySeasons = ch.replyArrival - 1;
          }
          if (person.decaySeason !== null && person.protectable) {
            timeBoughtUsed = Math.max(0, Math.min(ch.replyArrival, S) - person.decaySeason);
            if (ch.replyArrival > person.decaySeason) {
              savedByHold = true;
              if (person.accountMisread) savedMisread = true;
              else savedRight = true;
            }
          }
          if (person.accountMisread) {
            wrongfulClosure = true;
            understandingDelivered = false;
          } else {
            decidedRightly = true;
            understandingDelivered = inTimeToDecide;
          }
        } else {
          stillOpen = true;
          if (person.protectable || person.decaySeason === null) {
            stewardHoldSeasons = S - 1;
            if (person.decaySeason === null) stewardDurableSeasons = stewardHoldSeasons;
          } else {
            subjectDelaySeasons = S - 1;
          }
          if (person.decaySeason !== null && person.protectable) {
            timeBoughtUsed = Math.max(0, S - person.decaySeason);
          }
          understandingDelivered = inTimeToDecide;
        }
      } else if (mode === 'pass') {
        // Unprepared handoff (Chimham): passed to a third party at season 1, landing at 1 + handoffLag.
        const handoffSeason = 1 + p.handoffLag;
        if (person.decaySeason !== null && person.decaySeason <= S &&
            (handoffSeason > S || person.decaySeason < handoffSeason || !person.protectable)) {
          irreversibleHarm = true;
          if (!person.protectable) harmUnprotectable = true;
          closeSeason = person.decaySeason;
          subjectDelaySeasons = person.decaySeason - 1;
        } else if (handoffSeason <= S) {
          closeSeason = handoffSeason;
          subjectDelaySeasons = handoffSeason - 1;
          if (person.unpreparedGuessRight) {
            decidedRightly = true;
          } else {
            wrongfulClosure = true;
          }
        } else {
          stillOpen = true;
          subjectDelaySeasons = S - 1;
        }
      }

      const vals = {
        irreversibleHarm: irreversibleHarm ? 1 : 0,
        wrongfulClosure: wrongfulClosure ? 1 : 0,
        decidedByPerson: decidedByPerson ? 1 : 0,
        decidedRightly: decidedRightly ? 1 : 0,
        stillOpen: stillOpen ? 1 : 0,
        understandingDelivered: understandingDelivered ? 1 : 0,
        timeBoughtSeasons: timeBoughtSeasons,
        timeBoughtUsed: timeBoughtUsed,
        savedByHold: savedByHold ? 1 : 0,
        savedRight: savedRight ? 1 : 0,
        savedMisread: savedMisread ? 1 : 0,
        stewardHoldSeasons: stewardHoldSeasons,
        stewardDurableSeasons: stewardDurableSeasons,
        subjectDelaySeasons: subjectDelaySeasons,
        harmUnprotectable: harmUnprotectable ? 1 : 0,
        harmHoldExpired: harmHoldExpired ? 1 : 0,
        reachedViaBoardOnly: reachedViaBoardOnly ? 1 : 0,
        boardOnlyTimely: boardOnlyTimely ? 1 : 0,
        boardOnlyDecided: boardOnlyDecided ? 1 : 0,
        owedDelivered: 1
      };
      SUM_FIELDS.forEach(function (k) { out[k] += vals[k]; });

      states[i] = Object.assign({
        id: i,
        position: person.position,
        replyMode: person.replyMode,
        replyDelay: person.replyDelay,
        addressValid: person.addressValid,
        perishable: person.perishable,
        decaySeason: person.decaySeason,
        effectiveDecay: effectiveDecay,
        protectable: person.protectable,
        checksBoard: person.checksBoard,
        accountMisread: person.accountMisread,
        directArrival: ch.directArrival,
        boardArrival: ch.boardArrival,
        accountArrival: ch.accountArrival,
        replySend: ch.replySend,
        replyArrival: ch.replyArrival,
        replyReceived: ch.replyReceived,
        closeSeason: closeSeason
      }, vals);
    }

    out.states = keepTrace ? states : null;
    return out;
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const story = buildStory(p, custom);
    const out = { config: p, story: story };
    MODES.forEach(function (m) { out[m] = runStory(m, p, trace === true, story); });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = clamp(Math.floor(num(count, 1000)), 1, 100000);
    const agg = {};
    MODES.forEach(function (m) {
      agg[m] = { mode: m, count: n, totalPeople: 0 };
      SUM_FIELDS.forEach(function (k) { agg[m][k] = 0; });
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: (p.seed + i) >>> 0 });
      const story = buildStory(c, null);
      MODES.forEach(function (m) {
        const r = runStory(m, c, false, story);
        const a = agg[m];
        a.totalPeople += r.people;
        SUM_FIELDS.forEach(function (k) { a[k] += r[k]; });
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
    SourceModel: SourceModel,
    keyed: SourceModel.keyed,
    normalizeConfig: normalizeConfig,
    buildStory: buildStory,
    runStory: runStory,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.StewardModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
