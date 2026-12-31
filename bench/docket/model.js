(function (globalScope) {
  'use strict';

  const MODES = [
    'no_docket',
    'docket_any',
    'docket_witness',
    'docket_timeout',
    'docket_house',
    'docket_delegate',
    'census_delegate'
  ];

  const HISTORIES = [
    'idle',
    'owed_silent',
    'house_releases',
    'delegate_releases',
    'witness_closes',
    'stranger_forges'
  ];

  const HISTORY_OPTIONS = ['mixed'].concat(HISTORIES);

  const HISTORY_LABELS = {
    idle: 'Idle (no promise)',
    owed_silent: 'Owed (silent)',
    house_releases: 'House releases',
    delegate_releases: 'Delegate releases',
    witness_closes: 'Witness closes',
    stranger_forges: 'Stranger forges'
  };

  const DOCKET_MODES = ['stipulated', 'mailed', 'receipt'];

  const DEFAULT_CONFIG = {
    seed: 1,
    ticks: 80,
    departTick: 12,
    releaseTick: 25,
    remindTick: 35,
    firstAsk: 10,
    askEvery: 10,
    retryGap: 4,
    timeoutTicks: 30,
    history: 'mixed',
    docketMode: 'stipulated',
    wireMinLag: 2,
    wireMaxLag: 6,
    lossRate: 0.15,
    houseRemind: false,
    allowDelegate: true
  };

  const PRESETS = {
    default: {
      label: 'Stipulated docket (default)',
      history: 'mixed',
      docketMode: 'stipulated',
      wireMinLag: 2,
      wireMaxLag: 6,
      lossRate: 0.15,
      firstAsk: 10,
      askEvery: 10,
      timeoutTicks: 30,
      releaseTick: 25,
      departTick: 12,
      retryGap: 4,
      houseRemind: false,
      allowDelegate: true
    },
    mailed: {
      label: 'Mailed (no receipt)',
      history: 'mixed',
      docketMode: 'mailed',
      wireMinLag: 2,
      wireMaxLag: 6,
      lossRate: 0.30,
      firstAsk: 10,
      askEvery: 10,
      timeoutTicks: 30,
      releaseTick: 25,
      departTick: 12,
      retryGap: 4,
      houseRemind: false,
      allowDelegate: true
    },
    receipt: {
      label: 'Receipt-retried',
      history: 'mixed',
      docketMode: 'receipt',
      wireMinLag: 2,
      wireMaxLag: 6,
      lossRate: 0.30,
      firstAsk: 10,
      askEvery: 10,
      timeoutTicks: 30,
      releaseTick: 25,
      departTick: 12,
      retryGap: 4,
      houseRemind: false,
      allowDelegate: true
    },
    remind: {
      label: 'Last to remember',
      history: 'mixed',
      docketMode: 'mailed',
      wireMinLag: 2,
      wireMaxLag: 6,
      lossRate: 0.40,
      firstAsk: 10,
      askEvery: 10,
      timeoutTicks: 30,
      releaseTick: 25,
      departTick: 12,
      retryGap: 4,
      houseRemind: true,
      allowDelegate: true
    },
    crossing: {
      label: 'Slow road (crossings)',
      history: 'mixed',
      docketMode: 'stipulated',
      wireMinLag: 8,
      wireMaxLag: 16,
      lossRate: 0.10,
      firstAsk: 6,
      askEvery: 6,
      timeoutTicks: 30,
      releaseTick: 25,
      departTick: 12,
      retryGap: 4,
      houseRemind: false,
      allowDelegate: true
    },
    lossy: {
      label: 'Heavy loss (50%)',
      history: 'mixed',
      docketMode: 'receipt',
      wireMinLag: 1,
      wireMaxLag: 4,
      lossRate: 0.50,
      firstAsk: 10,
      askEvery: 10,
      timeoutTicks: 30,
      releaseTick: 25,
      departTick: 12,
      retryGap: 4,
      houseRemind: false,
      allowDelegate: true
    },
    clear: {
      label: 'Clear instant wire',
      history: 'mixed',
      docketMode: 'stipulated',
      wireMinLag: 0,
      wireMaxLag: 0,
      lossRate: 0.0,
      firstAsk: 10,
      askEvery: 10,
      timeoutTicks: 30,
      releaseTick: 25,
      departTick: 12,
      retryGap: 4,
      houseRemind: false,
      allowDelegate: true
    },
    no_delegate: {
      label: 'No delegation norm',
      history: 'mixed',
      docketMode: 'stipulated',
      wireMinLag: 2,
      wireMaxLag: 6,
      lossRate: 0.15,
      firstAsk: 10,
      askEvery: 10,
      timeoutTicks: 30,
      releaseTick: 25,
      departTick: 12,
      retryGap: 4,
      houseRemind: false,
      allowDelegate: false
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

  function bool(val, fallback) {
    if (val === undefined || val === null) return fallback;
    return Boolean(val);
  }

  // Shared keyed hash (Heard / Rest / Ricochet / Resignation / Rebase / Standing), uniform on [0, 1).
  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const ticks = clamp(Math.floor(num(c.ticks, DEFAULT_CONFIG.ticks)), 5, 500);
    const departTick = clamp(Math.floor(num(c.departTick, DEFAULT_CONFIG.departTick)), 1, ticks);
    const releaseTick = clamp(Math.floor(num(c.releaseTick, DEFAULT_CONFIG.releaseTick)), 1, ticks);
    const remindTick = clamp(Math.floor(num(c.remindTick, DEFAULT_CONFIG.remindTick)), 1, ticks);
    const firstAsk = clamp(Math.floor(num(c.firstAsk, DEFAULT_CONFIG.firstAsk)), 1, 1000);
    const askEvery = clamp(Math.floor(num(c.askEvery, DEFAULT_CONFIG.askEvery)), 1, 500);
    const retryGap = clamp(Math.floor(num(c.retryGap, DEFAULT_CONFIG.retryGap)), 1, 200);
    const timeoutTicks = clamp(Math.floor(num(c.timeoutTicks, DEFAULT_CONFIG.timeoutTicks)), 1, 1000);
    const history = HISTORY_OPTIONS.indexOf(c.history) >= 0 ? c.history : DEFAULT_CONFIG.history;
    const docketMode = DOCKET_MODES.indexOf(c.docketMode) >= 0 ? c.docketMode : DEFAULT_CONFIG.docketMode;
    const wireMinLag = clamp(Math.floor(num(c.wireMinLag, DEFAULT_CONFIG.wireMinLag)), 0, 100);
    const wireMaxLag = clamp(Math.floor(num(c.wireMaxLag, DEFAULT_CONFIG.wireMaxLag)), wireMinLag, 100);
    const lossRate = clamp(num(c.lossRate, DEFAULT_CONFIG.lossRate), 0, 1);
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      ticks: ticks,
      departTick: departTick,
      releaseTick: releaseTick,
      remindTick: remindTick,
      firstAsk: firstAsk,
      askEvery: askEvery,
      retryGap: retryGap,
      timeoutTicks: timeoutTicks,
      history: history,
      docketMode: docketMode,
      wireMinLag: wireMinLag,
      wireMaxLag: wireMaxLag,
      lossRate: lossRate,
      houseRemind: bool(c.houseRemind, DEFAULT_CONFIG.houseRemind),
      allowDelegate: bool(c.allowDelegate, DEFAULT_CONFIG.allowDelegate)
    };
  }

  function pickHistory(p, custom) {
    if (custom && HISTORIES.indexOf(custom.history) >= 0) return custom.history;
    if (HISTORIES.indexOf(p.history) >= 0) return p.history;
    return HISTORIES[Math.floor(keyed(p.seed, 0, 11) * HISTORIES.length)];
  }

  function lookupCustom(obj, idx) {
    if (!obj) return undefined;
    if (Object.prototype.hasOwnProperty.call(obj, idx)) return obj[idx];
    return undefined;
  }

  function shouldDrop(p, custom, kind, idx, tagDrop) {
    if (custom) {
      let v;
      if (kind === 'release') v = custom.eventDrop;
      else if (kind === 'remind') v = custom.remindDrop;
      else if (kind === 'docket') v = lookupCustom(custom.docketDrops, idx);
      else if (kind === 'receipt') v = lookupCustom(custom.receiptDrops, idx);
      else if (kind === 'ask') v = lookupCustom(custom.askDrops, idx);
      else if (kind === 'reply') v = lookupCustom(custom.replyDrops, idx);
      if (v !== undefined) return Boolean(v);
    }
    if (p.lossRate <= 0) return false;
    if (p.lossRate >= 1) return true;
    return keyed(p.seed, idx, tagDrop) < p.lossRate;
  }

  function getLag(p, custom, kind, idx, tagLag) {
    if (custom) {
      let v;
      if (kind === 'release') v = custom.eventLag;
      else if (kind === 'remind') v = custom.remindLag;
      else if (kind === 'docket') v = lookupCustom(custom.docketLags, idx);
      else if (kind === 'receipt') v = lookupCustom(custom.receiptLags, idx);
      else if (kind === 'ask') v = lookupCustom(custom.askLags, idx);
      else if (kind === 'reply') v = lookupCustom(custom.replyLags, idx);
      if (v !== undefined) return Math.max(0, Math.floor(Number(v)));
    }
    if (p.wireMaxLag <= p.wireMinLag) return p.wireMinLag;
    return p.wireMinLag + Math.floor(keyed(p.seed, idx, tagLag) * (p.wireMaxLag - p.wireMinLag + 1));
  }

  function acceptsClosure(mode, signer) {
    if (mode === 'docket_any') return true;
    if (mode === 'docket_witness') {
      return signer === 'house' || signer === 'delegate' || signer === 'witness';
    }
    if (mode === 'docket_house') return signer === 'house';
    // no_docket, docket_timeout, docket_delegate, census_delegate
    return signer === 'house' || signer === 'delegate';
  }

  function isAuthorized(signer, allowDelegate) {
    if (signer === 'house') return true;
    if (signer === 'delegate') return Boolean(allowDelegate);
    return false;
  }

  function runStory(mode, raw, trace, custom) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown docket mode: ' + mode);
    }
    const p = normalizeConfig(raw);
    const keepTrace = trace === true;
    const history = pickHistory(p, custom);
    const hasPromise = history !== 'idle';
    const usesDocket = mode !== 'no_docket' && mode !== 'census_delegate';

    let truth = hasPromise ? 'owed' : 'idle';
    let houseState = hasPromise ? 'owed' : 'idle';
    let houseSigner = hasPromise ? 'house' : null;

    let hasDocket = false;
    let docketOpenedAt = null;
    let writerConfirmed = false;
    let docketAttempt = 0;
    let nextDocketRetry = 1;
    let docketRestoredByReminder = 0;

    if (usesDocket && hasPromise && p.docketMode === 'stipulated') {
      hasDocket = true;
      docketOpenedAt = 1;
      writerConfirmed = true;
    }

    let doorState = 'open';
    let closedAt = null;
    let closedBy = null;
    let closedPrematurely = false;
    let closedDespiteOwed = false;
    let seenOwedReply = false;
    let nextAskTick = p.firstAsk;

    let allLetters = 0;
    let droppedLetters = 0;
    let deliveredLetters = 0;

    let docketsSent = 0;
    let docketsDropped = 0;
    let docketsDelivered = 0;
    let receiptsSent = 0;
    let receiptsDropped = 0;
    let receiptsDelivered = 0;
    let lateReceipts = 0;

    let eventsSent = 0;
    let eventsDropped = 0;
    let remindersSent = 0;
    let remindersDropped = 0;
    let remindersDelivered = 0;

    let asksSent = 0;
    let asksDropped = 0;
    let asksIdleIgnored = 0;
    let asksWhenIdle = 0;
    let crossedAsks = 0;

    let repliesSent = 0;
    let repliesDropped = 0;
    let repliesReceived = 0;
    let staleOwedReplies = 0;
    let closuresRejected = 0;

    let queue = [];
    const series = keepTrace ? new Array(p.ticks) : null;
    let tickEvt = null;

    function send(kind, idx, tagDrop, tagLag, t, payload) {
      allLetters++;
      if (kind === 'docket') docketsSent++;
      else if (kind === 'receipt') receiptsSent++;
      else if (kind === 'release') eventsSent++;
      else if (kind === 'remind') remindersSent++;
      else if (kind === 'ask') asksSent++;
      else if (kind === 'reply') repliesSent++;

      if (shouldDrop(p, custom, kind, idx, tagDrop)) {
        droppedLetters++;
        if (kind === 'docket') docketsDropped++;
        else if (kind === 'receipt') receiptsDropped++;
        else if (kind === 'release') eventsDropped++;
        else if (kind === 'remind') remindersDropped++;
        else if (kind === 'ask') asksDropped++;
        else if (kind === 'reply') repliesDropped++;
        return false;
      }
      const lag = getLag(p, custom, kind, idx, tagLag);
      const msg = Object.assign({ kind: kind, sentAt: t, due: t + lag }, payload || {});
      queue.push(msg);
      return true;
    }

    function handleClosure(signer, t) {
      if (doorState === 'released') return;
      if (acceptsClosure(mode, signer)) {
        doorState = 'released';
        closedAt = t;
        closedBy = signer;
        if (truth === 'owed') closedPrematurely = true;
        tickEvt = 'close';
      } else {
        closuresRejected++;
        if (!tickEvt) tickEvt = 'reject';
      }
    }

    function handleMessage(m, t) {
      if (m.kind === 'docket') {
        docketsDelivered++;
        if (!hasDocket) {
          hasDocket = true;
          docketOpenedAt = t;
          if (!tickEvt) tickEvt = 'docket';
        }
        if (p.docketMode === 'receipt') {
          send('receipt', m.attempt, 41, 42, t, { attempt: m.attempt });
        }
        return;
      }
      if (m.kind === 'receipt') {
        receiptsDelivered++;
        if (t <= p.departTick) {
          writerConfirmed = true;
          if (!tickEvt) tickEvt = 'receipt';
        } else if (!writerConfirmed) {
          lateReceipts++;
        }
        return;
      }
      if (m.kind === 'release') {
        handleClosure(m.from, t);
        return;
      }
      if (m.kind === 'remind') {
        remindersDelivered++;
        if (usesDocket && !hasDocket) {
          hasDocket = true;
          docketOpenedAt = t;
          docketRestoredByReminder = 1;
          if (!tickEvt) tickEvt = 'remind';
        }
        return;
      }
      if (m.kind === 'ask') {
        if (!hasPromise) {
          asksIdleIgnored++;
          return;
        }
        send('reply', m.askTick, 61, 62, t, {
          status: houseState,
          from: houseSigner,
          asOf: t,
          askTick: m.askTick
        });
        return;
      }
      if (m.kind === 'reply') {
        repliesReceived++;
        if (m.status === 'released') {
          handleClosure(m.from, t);
        } else {
          seenOwedReply = true;
          if (truth === 'released') {
            staleOwedReplies++;
            if (!tickEvt) tickEvt = 'stale_reply';
          }
        }
      }
    }

    function flushDue(t) {
      let guard = 0;
      while (guard < 1000) {
        const due = [];
        const rest = [];
        for (let i = 0; i < queue.length; i++) {
          if (queue[i].due === t) due.push(queue[i]);
          else rest.push(queue[i]);
        }
        if (due.length === 0) break;
        queue = rest;
        for (let i = 0; i < due.length; i++) {
          deliveredLetters++;
          handleMessage(due[i], t);
        }
        guard++;
      }
    }

    for (let t = 1; t <= p.ticks; t++) {
      tickEvt = null;

      // 1. Deliver due messages from earlier ticks.
      flushDue(t);

      // 2. Writer sends or retries docket before departure.
      if (usesDocket && hasPromise && t <= p.departTick) {
        if (p.docketMode === 'mailed' && t === 1) {
          docketAttempt = 1;
          send('docket', 1, 31, 32, t, { attempt: 1 });
          flushDue(t);
        } else if (p.docketMode === 'receipt' && !writerConfirmed && t >= nextDocketRetry) {
          docketAttempt++;
          nextDocketRetry = t + p.retryGap;
          send('docket', docketAttempt, 31, 32, t, { attempt: docketAttempt });
          flushDue(t);
        }
      }

      // 3. Authored release or unauthorized closure event.
      if (t === p.releaseTick && hasPromise) {
        if (history === 'house_releases') {
          houseState = 'released';
          houseSigner = 'house';
          truth = 'released';
          send('release', 0, 21, 22, t, { from: 'house', signedAt: t });
          flushDue(t);
        } else if (history === 'delegate_releases') {
          if (p.allowDelegate) {
            houseState = 'released';
            houseSigner = 'delegate';
            truth = 'released';
          }
          send('release', 0, 21, 22, t, { from: 'delegate', signedAt: t });
          flushDue(t);
        } else if (history === 'witness_closes') {
          send('release', 0, 21, 22, t, { from: 'witness', signedAt: t });
          flushDue(t);
        } else if (history === 'stranger_forges') {
          send('release', 0, 21, 22, t, { from: 'stranger', signedAt: t });
          flushDue(t);
        }
      }

      // 4. Optional sealed reminder from the house ("last to remember").
      if (p.houseRemind && hasPromise && t === p.remindTick) {
        send('remind', 0, 71, 72, t, { sealed: true });
        flushDue(t);
      }

      // 5. Door inquiry (ask) when open and eligible.
      if (doorState === 'open' && t >= nextAskTick) {
        const canAsk = mode === 'census_delegate' || (usesDocket && hasDocket);
        if (canAsk) {
          nextAskTick = t + p.askEvery;
          if (!hasPromise) asksWhenIdle++;
          if (truth === 'released') crossedAsks++;
          if (!tickEvt) tickEvt = 'ask';
          send('ask', t, 51, 52, t, { askTick: t });
          flushDue(t);
        }
      }

      // 6. Keeper timeout (only for docket_timeout).
      if (
        mode === 'docket_timeout' &&
        doorState === 'open' &&
        hasDocket &&
        docketOpenedAt !== null &&
        t >= docketOpenedAt + p.timeoutTicks
      ) {
        doorState = 'released';
        closedAt = t;
        closedBy = 'keeper_timeout';
        if (truth === 'owed') closedPrematurely = true;
        if (seenOwedReply) closedDespiteOwed = true;
        tickEvt = 'timeout_close';
      }

      if (keepTrace) {
        series[t - 1] = {
          tick: t,
          truth: truth,
          docketState: !usesDocket
            ? 'none'
            : (writerConfirmed ? 'confirmed' : (hasDocket ? 'held' : 'missing')),
          doorState: doorState === 'released'
            ? (isAuthorized(closedBy, p.allowDelegate) && truth === 'released'
              ? 'released_ok'
              : (truth === 'released' ? 'released_lucky' : 'released_bad'))
            : (hasDocket || seenOwedReply ? 'open_known' : 'open_blank'),
          event: tickEvt
        };
      }
    }

    let docketsInFlight = 0;
    let receiptsInFlight = 0;
    let asksInFlight = 0;
    let repliesInFlight = 0;
    for (let i = 0; i < queue.length; i++) {
      const k = queue[i].kind;
      if (k === 'docket') docketsInFlight++;
      else if (k === 'receipt') receiptsInFlight++;
      else if (k === 'ask') asksInFlight++;
      else if (k === 'reply') repliesInFlight++;
    }
    const inFlightLetters = queue.length;

    const knowsQuestion = hasDocket || seenOwedReply;
    const authorizedClose = doorState === 'released' && isAuthorized(closedBy, p.allowDelegate);

    let keptOwed = 0;
    let settledReleased = 0;
    let falseRelease = 0;
    let luckyRelease = 0;
    let unresolvedReleased = 0;
    let untrackedOwed = 0;
    let idleCorrect = 0;

    if (truth === 'idle') {
      idleCorrect = 1;
    } else if (truth === 'owed') {
      if (doorState === 'released') falseRelease = 1;
      else if (knowsQuestion) keptOwed = 1;
      else untrackedOwed = 1;
    } else {
      if (doorState === 'released' && authorizedClose) settledReleased = 1;
      else if (doorState === 'released') luckyRelease = 1;
      else unresolvedReleased = 1;
    }

    const accurate = keptOwed + settledReleased + idleCorrect;

    return {
      mode: mode,
      config: p,
      history: history,
      hasPromise: hasPromise,
      usesDocket: usesDocket,
      truth: truth,
      hasDocket: hasDocket,
      docketOpenedAt: docketOpenedAt,
      writerConfirmed: writerConfirmed,
      docketRestoredByReminder: docketRestoredByReminder,
      doorState: doorState,
      closedAt: closedAt,
      closedBy: closedBy,
      closedPrematurely: closedPrematurely,
      closedDespiteOwed: closedDespiteOwed,
      seenOwedReply: seenOwedReply,
      keptOwed: keptOwed,
      settledReleased: settledReleased,
      falseRelease: falseRelease,
      luckyRelease: luckyRelease,
      unresolvedReleased: unresolvedReleased,
      untrackedOwed: untrackedOwed,
      idleCorrect: idleCorrect,
      accurate: accurate,
      allLetters: allLetters,
      droppedLetters: droppedLetters,
      deliveredLetters: deliveredLetters,
      inFlightLetters: inFlightLetters,
      docketsSent: docketsSent,
      docketsDropped: docketsDropped,
      docketsDelivered: docketsDelivered,
      docketsInFlight: docketsInFlight,
      receiptsSent: receiptsSent,
      receiptsDropped: receiptsDropped,
      receiptsDelivered: receiptsDelivered,
      receiptsInFlight: receiptsInFlight,
      lateReceipts: lateReceipts,
      eventsSent: eventsSent,
      eventsDropped: eventsDropped,
      remindersSent: remindersSent,
      remindersDropped: remindersDropped,
      remindersDelivered: remindersDelivered,
      asksSent: asksSent,
      asksDropped: asksDropped,
      asksIdleIgnored: asksIdleIgnored,
      asksWhenIdle: asksWhenIdle,
      asksInFlight: asksInFlight,
      crossedAsks: crossedAsks,
      repliesSent: repliesSent,
      repliesDropped: repliesDropped,
      repliesReceived: repliesReceived,
      repliesInFlight: repliesInFlight,
      staleOwedReplies: staleOwedReplies,
      closuresRejected: closuresRejected,
      series: series
    };
  }

  function runAll(raw, trace, custom) {
    const p = normalizeConfig(raw);
    const out = { config: p };
    MODES.forEach(function (m) {
      out[m] = runStory(m, p, trace === true, custom);
    });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    const histCounts = {};
    HISTORIES.forEach(function (h) { histCounts[h] = 0; });

    MODES.forEach(function (m) {
      agg[m] = {
        mode: m,
        count: n,
        promises: 0,
        accurate: 0,
        keptOwed: 0,
        settledReleased: 0,
        falseRelease: 0,
        luckyRelease: 0,
        unresolvedReleased: 0,
        untrackedOwed: 0,
        idleCorrect: 0,
        docketDeliveredStories: 0,
        writerConfirmedStories: 0,
        docketRestoredByReminder: 0,
        closedDespiteOwed: 0,
        asksSent: 0,
        asksWhenIdle: 0,
        crossedAsks: 0,
        staleOwedReplies: 0,
        closuresRejected: 0,
        lateReceipts: 0,
        allLetters: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      const h = pickHistory(c, null);
      histCounts[h]++;
      MODES.forEach(function (m) {
        const r = runStory(m, c, false, null);
        const a = agg[m];
        if (r.hasPromise) a.promises++;
        a.accurate += r.accurate;
        a.keptOwed += r.keptOwed;
        a.settledReleased += r.settledReleased;
        a.falseRelease += r.falseRelease;
        a.luckyRelease += r.luckyRelease;
        a.unresolvedReleased += r.unresolvedReleased;
        a.untrackedOwed += r.untrackedOwed;
        a.idleCorrect += r.idleCorrect;
        if (r.hasDocket) a.docketDeliveredStories++;
        if (r.writerConfirmed) a.writerConfirmedStories++;
        a.docketRestoredByReminder += r.docketRestoredByReminder;
        if (r.closedDespiteOwed) a.closedDespiteOwed++;
        a.asksSent += r.asksSent;
        a.asksWhenIdle += r.asksWhenIdle;
        a.crossedAsks += r.crossedAsks;
        a.staleOwedReplies += r.staleOwedReplies;
        a.closuresRejected += r.closuresRejected;
        a.lateReceipts += r.lateReceipts;
        a.allLetters += r.allLetters;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      a.pctAccurate = (100 * a.accurate) / n;
      a.pctFalse = (100 * a.falseRelease) / n;
      a.pctLucky = (100 * a.luckyRelease) / n;
      a.pctUnresolved = (100 * a.unresolvedReleased) / n;
      a.pctUntracked = (100 * a.untrackedOwed) / n;
    });

    return { config: p, count: n, histCounts: histCounts, modes: agg };
  }

  function runMatrix(raw, perHistory) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(perHistory, 24)));
    const matrix = {};
    HISTORIES.forEach(function (h) {
      const b = runBatch(Object.assign({}, p, { history: h }), n);
      matrix[h] = {};
      MODES.forEach(function (m) {
        matrix[h][m] = b.modes[m].pctAccurate;
      });
    });
    return { perHistory: n, matrix: matrix };
  }

  const api = {
    MODES: MODES,
    HISTORIES: HISTORIES,
    HISTORY_OPTIONS: HISTORY_OPTIONS,
    HISTORY_LABELS: HISTORY_LABELS,
    DOCKET_MODES: DOCKET_MODES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: keyed,
    normalizeConfig: normalizeConfig,
    isAuthorized: isAuthorized,
    acceptsClosure: acceptsClosure,
    runStory: runStory,
    runAll: runAll,
    runBatch: runBatch,
    runMatrix: runMatrix
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.DocketModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);