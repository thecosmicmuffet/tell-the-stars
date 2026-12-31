(function (globalScope) {
  'use strict';

  const MODES = [
    'bundled',
    'chase',
    'unbundled',
    'once',
    'wayback_once',
    'wayback'
  ];

  const DEFAULT_CONFIG = {
    seed: 1,
    people: 10,
    seasons: 12,
    maxAttempts: 4,
    retryEvery: 2,
    welcomeProb: 0.50,
    depProb: 0.40,
    delayProb: 0.40,
    maxDelay: 6,
    lossRate: 0.20,
    silentDeclineProb: 0.30
  };

  const PRESETS = {
    default: {
      label: 'Mixed (default)',
      welcomeProb: 0.50,
      depProb: 0.40,
      delayProb: 0.40,
      maxDelay: 6,
      lossRate: 0.20,
      silentDeclineProb: 0.30,
      maxAttempts: 4,
      retryEvery: 2
    },
    independent: {
      label: 'Independent, explicit no',
      welcomeProb: 0.30,
      depProb: 0.00,
      delayProb: 0.40,
      maxDelay: 6,
      lossRate: 0.20,
      silentDeclineProb: 0.00,
      maxAttempts: 4,
      retryEvery: 2
    },
    high_dep: {
      label: 'High dependence (80% yes)',
      welcomeProb: 0.20,
      depProb: 0.75,
      delayProb: 0.00,
      maxDelay: 6,
      lossRate: 0.20,
      silentDeclineProb: 0.30,
      maxAttempts: 4,
      retryEvery: 2
    },
    free_twin: {
      label: 'Independent twin (80% yes)',
      welcomeProb: 0.80,
      depProb: 0.00,
      delayProb: 0.00,
      maxDelay: 6,
      lossRate: 0.20,
      silentDeclineProb: 0.30,
      maxAttempts: 4,
      retryEvery: 2
    },
    delayed: {
      label: 'Late readiness',
      welcomeProb: 0.70,
      depProb: 0.30,
      delayProb: 0.80,
      maxDelay: 8,
      lossRate: 0.15,
      silentDeclineProb: 0.20,
      maxAttempts: 4,
      retryEvery: 2
    },
    silent_no: {
      label: 'Silent declines only',
      welcomeProb: 0.40,
      depProb: 0.30,
      delayProb: 0.40,
      maxDelay: 6,
      lossRate: 0.20,
      silentDeclineProb: 1.00,
      maxAttempts: 4,
      retryEvery: 2
    },
    clear: {
      label: 'Clear wire (0% loss)',
      welcomeProb: 0.50,
      depProb: 0.40,
      delayProb: 0.40,
      maxDelay: 6,
      lossRate: 0.00,
      silentDeclineProb: 0.00,
      maxAttempts: 4,
      retryEvery: 2
    }
  };

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(val, fallback) {
    if (val === undefined || val === null || val === '') return fallback;
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  // Shared keyed hash (Heard / Rest / Ricochet / Resignation / Rebase / Standing / Docket / Retention), uniform on [0, 1).
  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function rollProb(prob, seed, idx, tag) {
    if (prob <= 0) return false;
    if (prob >= 1) return true;
    return keyed(seed, idx, tag) < prob;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const people = clamp(Math.floor(num(c.people, DEFAULT_CONFIG.people)), 1, 50);
    const seasons = clamp(Math.floor(num(c.seasons, DEFAULT_CONFIG.seasons)), 1, 50);
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      people: people,
      seasons: seasons,
      maxAttempts: clamp(Math.floor(num(c.maxAttempts, DEFAULT_CONFIG.maxAttempts)), 1, 20),
      retryEvery: clamp(Math.floor(num(c.retryEvery, DEFAULT_CONFIG.retryEvery)), 1, 20),
      welcomeProb: clamp(num(c.welcomeProb, DEFAULT_CONFIG.welcomeProb), 0, 1),
      depProb: clamp(num(c.depProb, DEFAULT_CONFIG.depProb), 0, 1),
      delayProb: clamp(num(c.delayProb, DEFAULT_CONFIG.delayProb), 0, 1),
      maxDelay: clamp(Math.floor(num(c.maxDelay, DEFAULT_CONFIG.maxDelay)), 0, 40),
      lossRate: clamp(num(c.lossRate, DEFAULT_CONFIG.lossRate), 0, 1),
      silentDeclineProb: clamp(num(c.silentDeclineProb, DEFAULT_CONFIG.silentDeclineProb), 0, 1)
    };
  }

  function buildStory(p, custom) {
    const N = custom && Array.isArray(custom.people) ? custom.people.length : p.people;
    const S = p.seasons;
    const roster = new Array(N);

    for (let i = 0; i < N; i++) {
      const cp = custom && custom.people && custom.people[i] ? custom.people[i] : null;
      const welcome = cp && hasOwn(cp, 'welcome')
        ? Boolean(cp.welcome)
        : rollProb(p.welcomeProb, p.seed, i, 11);
      const dependent = cp && hasOwn(cp, 'dependent')
        ? Boolean(cp.dependent)
        : rollProb(p.depProb, p.seed, i, 12);

      let readyOffset = 0;
      if (cp && hasOwn(cp, 'readyOffset')) {
        readyOffset = Math.max(0, Math.floor(Number(cp.readyOffset)));
      } else if (welcome && p.maxDelay > 0 && rollProb(p.delayProb, p.seed, i, 13)) {
        readyOffset = 1 + Math.floor(keyed(p.seed, i, 14) * p.maxDelay);
      }
      const readySeason = welcome ? 1 + readyOffset : Infinity;

      const silentDecline = cp && hasOwn(cp, 'silentDecline')
        ? Boolean(cp.silentDecline)
        : rollProb(p.silentDeclineProb, p.seed, i, 15);

      const outLost = new Array(p.maxAttempts + 1).fill(false);
      for (let a = 1; a <= p.maxAttempts; a++) {
        if (cp && cp.outDrops && hasOwn(cp.outDrops, a)) {
          outLost[a] = Boolean(cp.outDrops[a]);
        } else {
          outLost[a] = rollProb(p.lossRate, p.seed, i * 100 + a, 21);
        }
      }

      const returnLost = cp && hasOwn(cp, 'returnDrop')
        ? Boolean(cp.returnDrop)
        : rollProb(p.lossRate, p.seed, i * 100 + 1, 31);

      roster[i] = {
        id: i,
        welcome: welcome,
        dependent: dependent,
        readyOffset: readyOffset,
        readySeason: readySeason,
        silentDecline: silentDecline,
        outLost: outLost,
        returnLost: returnLost
      };
    }

    return { people: N, seasons: S, roster: roster, isStory: true };
  }

  function runStory(mode, raw, trace, customOrStory) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown parting mode: ' + mode);
    }
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const story = (customOrStory && customOrStory.isStory)
      ? customOrStory
      : buildStory(p, customOrStory);

    const N = story.people;
    const S = story.seasons;
    const isBundled = mode === 'bundled';
    const chaseNo = mode === 'chase';
    const hasWayback = mode === 'wayback_once' || mode === 'wayback';
    const cap = (mode === 'once' || mode === 'wayback_once') ? 1 : p.maxAttempts;

    const states = new Array(N);
    for (let i = 0; i < N; i++) {
      states[i] = {
        holdsAddress: true,
        attemptsSent: 0,
        nextAttemptSeason: 1,
        deliveredEver: false,
        holdsCard: false,
        returnCardUsed: false,
        owedCollected: !isBundled,
        accepted: false,
        acceptKind: null,
        acceptedVia: null,
        acceptedAt: null,
        pressuredEarly: false,
        explicitNoSeen: false,
        explicitNoAt: null,
        everDeclined: false,
        postDeclineYes: false
      };
    }

    let attemptsSent = 0;
    let outboundLost = 0;
    let unansweredSent = 0;
    let explicitDeclines = 0;
    let silentDeclines = 0;
    let chaseKnocks = 0;
    let returnAttempts = 0;
    let returnDropped = 0;
    let retainedAddrSeasons = 0;
    let peakRetained = 0;

    const heldSeries = keepTrace ? new Array(S) : null;
    const grid = keepTrace ? new Array(N) : null;
    if (keepTrace) {
      for (let i = 0; i < N; i++) {
        const person = story.roster[i];
        grid[i] = {
          welcome: person.welcome,
          dependent: person.dependent,
          readySeason: person.readySeason,
          silentDecline: person.silentDecline,
          cells: new Array(S).fill('done')
        };
      }
    }

    for (let t = 1; t <= S; t++) {
      // 1. Outbound invitations (push from door).
      for (let i = 0; i < N; i++) {
        const st = states[i];
        const person = story.roster[i];
        if (!st.holdsAddress || t < st.nextAttemptSeason || st.attemptsSent >= cap) continue;

        const isChase = st.explicitNoSeen;
        st.attemptsSent++;
        attemptsSent++;
        if (isChase) chaseKnocks++;
        st.nextAttemptSeason = t + p.retryEvery;

        if (person.outLost[st.attemptsSent]) {
          outboundLost++;
          unansweredSent++;
          if (st.attemptsSent >= cap) st.holdsAddress = false;
          if (keepTrace) grid[i].cells[t - 1] = 'lost';
        } else {
          st.deliveredEver = true;
          if (hasWayback) st.holdsCard = true;

          const wantsNow = person.welcome && t >= person.readySeason;
          const forcedNow = isBundled && person.dependent && !wantsNow;

          if (wantsNow || forcedNow) {
            st.accepted = true;
            st.acceptKind = wantsNow ? 'free' : 'pressured';
            st.acceptedVia = 'invite';
            st.acceptedAt = t;
            if (forcedNow && person.welcome) st.pressuredEarly = true;
            if (isBundled) st.owedCollected = true;
            if (st.everDeclined) st.postDeclineYes = true;
            st.holdsAddress = false;
            if (keepTrace) grid[i].cells[t - 1] = wantsNow ? 'free_yes' : 'pressured_yes';
          } else {
            st.everDeclined = true;
            if (person.silentDecline) {
              silentDeclines++;
              unansweredSent++;
              if (st.attemptsSent >= cap) st.holdsAddress = false;
              if (keepTrace) grid[i].cells[t - 1] = 'silent_no';
            } else {
              explicitDeclines++;
              if (!st.explicitNoSeen) {
                st.explicitNoSeen = true;
                st.explicitNoAt = t;
              }
              if (!chaseNo || st.attemptsSent >= cap) {
                st.holdsAddress = false;
              }
              if (keepTrace) grid[i].cells[t - 1] = isChase ? 'chase_no' : 'explicit_no';
            }
          }
        }
      }

      // 2. Way back (pull from recipient using the door's own address).
      for (let i = 0; i < N; i++) {
        const st = states[i];
        const person = story.roster[i];
        if (st.accepted || !st.holdsCard || st.returnCardUsed) continue;
        if (!person.welcome || t < person.readySeason) continue;

        st.returnCardUsed = true;
        returnAttempts++;
        if (!person.returnLost) {
          st.accepted = true;
          st.acceptKind = 'free';
          st.acceptedVia = 'wayback';
          st.acceptedAt = t;
          if (st.everDeclined) st.postDeclineYes = true;
          st.holdsAddress = false;
          if (keepTrace) grid[i].cells[t - 1] = 'wayback_yes';
        } else {
          returnDropped++;
          if (keepTrace) grid[i].cells[t - 1] = 'wayback_lost';
        }
      }

      // 3. End-of-season retained address count and idle cell shading.
      let heldNow = 0;
      for (let i = 0; i < N; i++) {
        const st = states[i];
        if (st.holdsAddress) {
          heldNow++;
          if (keepTrace && grid[i].cells[t - 1] === 'done') {
            grid[i].cells[t - 1] = 'held_wait';
          }
        }
      }
      retainedAddrSeasons += heldNow;
      if (heldNow > peakRetained) peakRetained = heldNow;
      if (keepTrace) heldSeries[t - 1] = heldNow;
    }

    let freeYes = 0;
    let pressuredYes = 0;
    let pressuredEarly = 0;
    let pressuredUnwelcome = 0;
    let yesViaInvite = 0;
    let yesViaWayback = 0;
    let declinedUnwelcome = 0;
    let declinedDeferred = 0;
    let neverReached = 0;
    let owedCollected = 0;
    let owedForfeited = 0;
    let explicitNoPeople = 0;
    let postDeclineYes = 0;

    for (let i = 0; i < N; i++) {
      const st = states[i];
      const person = story.roster[i];
      if (st.explicitNoSeen) explicitNoPeople++;
      if (st.postDeclineYes) postDeclineYes++;
      if (st.owedCollected) owedCollected++;
      else owedForfeited++;

      if (st.accepted) {
        if (st.acceptKind === 'free') freeYes++;
        else {
          pressuredYes++;
          if (st.pressuredEarly) pressuredEarly++;
          else pressuredUnwelcome++;
        }
        if (st.acceptedVia === 'invite') yesViaInvite++;
        else yesViaWayback++;
      } else if (st.deliveredEver) {
        if (person.welcome) declinedDeferred++;
        else declinedUnwelcome++;
      } else {
        neverReached++;
      }
    }

    const obsYes = freeYes + pressuredYes;

    return {
      mode: mode,
      config: p,
      people: N,
      seasons: S,
      attemptsSent: attemptsSent,
      outboundLost: outboundLost,
      unansweredSent: unansweredSent,
      obsYes: obsYes,
      yesViaInvite: yesViaInvite,
      yesViaWayback: yesViaWayback,
      explicitDeclines: explicitDeclines,
      explicitNoPeople: explicitNoPeople,
      silentDeclines: silentDeclines,
      chaseKnocks: chaseKnocks,
      returnAttempts: returnAttempts,
      returnDropped: returnDropped,
      retainedAddrSeasons: retainedAddrSeasons,
      peakRetained: peakRetained,
      freeYes: freeYes,
      pressuredYes: pressuredYes,
      pressuredEarly: pressuredEarly,
      pressuredUnwelcome: pressuredUnwelcome,
      postDeclineYes: postDeclineYes,
      declinedUnwelcome: declinedUnwelcome,
      declinedDeferred: declinedDeferred,
      neverReached: neverReached,
      owedCollected: owedCollected,
      owedForfeited: owedForfeited,
      states: keepTrace ? states : null,
      heldSeries: heldSeries,
      grid: grid
    };
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const story = buildStory(p, custom);
    const out = { config: p, story: story };
    MODES.forEach(function (m) {
      out[m] = runStory(m, p, trace === true, story);
    });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    MODES.forEach(function (m) {
      agg[m] = {
        mode: m,
        count: n,
        totalPeople: 0,
        attemptsSent: 0,
        outboundLost: 0,
        unansweredSent: 0,
        obsYes: 0,
        yesViaInvite: 0,
        yesViaWayback: 0,
        explicitDeclines: 0,
        explicitNoPeople: 0,
        silentDeclines: 0,
        chaseKnocks: 0,
        returnAttempts: 0,
        returnDropped: 0,
        retainedAddrSeasons: 0,
        peakRetained: 0,
        freeYes: 0,
        pressuredYes: 0,
        pressuredEarly: 0,
        pressuredUnwelcome: 0,
        postDeclineYes: 0,
        declinedUnwelcome: 0,
        declinedDeferred: 0,
        neverReached: 0,
        owedCollected: 0,
        owedForfeited: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      const story = buildStory(c, null);
      MODES.forEach(function (m) {
        const r = runStory(m, c, false, story);
        const a = agg[m];
        a.totalPeople += r.people;
        a.attemptsSent += r.attemptsSent;
        a.outboundLost += r.outboundLost;
        a.unansweredSent += r.unansweredSent;
        a.obsYes += r.obsYes;
        a.yesViaInvite += r.yesViaInvite;
        a.yesViaWayback += r.yesViaWayback;
        a.explicitDeclines += r.explicitDeclines;
        a.explicitNoPeople += r.explicitNoPeople;
        a.silentDeclines += r.silentDeclines;
        a.chaseKnocks += r.chaseKnocks;
        a.returnAttempts += r.returnAttempts;
        a.returnDropped += r.returnDropped;
        a.retainedAddrSeasons += r.retainedAddrSeasons;
        if (r.peakRetained > a.peakRetained) a.peakRetained = r.peakRetained;
        a.freeYes += r.freeYes;
        a.pressuredYes += r.pressuredYes;
        a.pressuredEarly += r.pressuredEarly;
        a.pressuredUnwelcome += r.pressuredUnwelcome;
        a.postDeclineYes += r.postDeclineYes;
        a.declinedUnwelcome += r.declinedUnwelcome;
        a.declinedDeferred += r.declinedDeferred;
        a.neverReached += r.neverReached;
        a.owedCollected += r.owedCollected;
        a.owedForfeited += r.owedForfeited;
      });
    }

    return { config: p, count: n, modes: agg };
  }

  const api = {
    MODES: MODES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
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
    globalScope.PartingModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
