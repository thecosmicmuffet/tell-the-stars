(function (globalScope) {
  'use strict';

  // The return bench: one stationary charge, versioned resignation notices,
  // and acceptances that must travel back to the keeper. Actual accountability
  // is an accounting ledger, not a claim about what either shore knows.

  const GAIN = 0.030;
  const LOSS = 0.022;
  const MAX_STORE = 0.95;
  const FLOOR = LOSS / (GAIN + LOSS); // 11/26 ≈ 0.4230769...
  const NEAR = 0.05;
  const DRAINED = 0.35;

  const MODES = ['bound', 'dated', 'any', 'current', 'reclaim'];

  const DEFAULT_CONFIG = {
    seed: 41,
    ticks: 600,
    shores: 4,
    start: 0.55,
    startSpread: 0.10,
    fallow: 0.62,
    lastFallow: 0.62,
    fallowRate: 0.012,
    reserve: FLOOR,
    willing: 4,
    cost: 0.008,
    berthCost: 0.004,
    remoteCost: 0.001,
    noticeCost: 0.010,
    answerCost: 0.004,
    term: 48,
    noticeLead: 8,
    retryGap: 12,
    resignBelow: 1.0,
    canRefuse: true,
    serviceLease: 1,
    noticeMinLag: 3,
    noticeMaxLag: 9,
    returnMinLag: 3,
    returnMaxLag: 9,
    reviseAfter: 3,
    maxRevisions: 1,
    reclaimAfter: 6,
    maxHandoffs: 0
  };

  const PRESETS = {
    tight: {
      label: 'Tight berth (default)',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.008, berthCost: 0.004, remoteCost: 0.001,
      noticeCost: 0.010, answerCost: 0.004, term: 48, noticeLead: 8,
      retryGap: 12, resignBelow: 1.0, canRefuse: true, serviceLease: 1,
      noticeMinLag: 3, noticeMaxLag: 9, returnMinLag: 3, returnMaxLag: 9,
      reviseAfter: 3, maxRevisions: 1, reclaimAfter: 6
    },
    sustainable: {
      label: 'Below ceiling',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.005, berthCost: 0.004, remoteCost: 0.0,
      noticeCost: 0.006, answerCost: 0.002, term: 48, noticeLead: 8,
      retryGap: 12, resignBelow: 1.0, canRefuse: true, serviceLease: 1,
      noticeMinLag: 3, noticeMaxLag: 9, returnMinLag: 3, returnMaxLag: 9,
      reviseAfter: 3, maxRevisions: 1, reclaimAfter: 6
    },
    freeberth: {
      label: 'Free berth (sensitivity)',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.008, berthCost: 0.0, remoteCost: 0.001,
      noticeCost: 0.010, answerCost: 0.004, term: 48, noticeLead: 8,
      retryGap: 12, resignBelow: 1.0, canRefuse: true, serviceLease: 1,
      noticeMinLag: 3, noticeMaxLag: 9, returnMinLag: 3, returnMaxLag: 9,
      reviseAfter: 3, maxRevisions: 1, reclaimAfter: 6
    },
    thin: {
      label: 'Thin ring (refusals)',
      start: 0.40, startSpread: 0.04, fallow: 0.44, lastFallow: 0.44,
      willing: 4, cost: 0.008, berthCost: 0.004, remoteCost: 0.0,
      noticeCost: 0.015, answerCost: 0.006, term: 24, noticeLead: 6,
      retryGap: 12, resignBelow: 1.0, canRefuse: true, serviceLease: 1,
      noticeMinLag: 2, noticeMaxLag: 8, returnMinLag: 2, returnMaxLag: 8,
      reviseAfter: 2, maxRevisions: 1, reclaimAfter: 6
    },
    slow: {
      label: 'Slow return',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.008, berthCost: 0.004, remoteCost: 0.001,
      noticeCost: 0.010, answerCost: 0.004, term: 48, noticeLead: 6,
      retryGap: 12, resignBelow: 1.0, canRefuse: true, serviceLease: 1,
      noticeMinLag: 4, noticeMaxLag: 10, returnMinLag: 8, returnMaxLag: 16,
      reviseAfter: 2, maxRevisions: 1, reclaimAfter: 8
    },
    freewords: {
      label: 'Free words',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.008, berthCost: 0.004, remoteCost: 0.001,
      noticeCost: 0.0, answerCost: 0.0, term: 48, noticeLead: 8,
      retryGap: 12, resignBelow: 1.0, canRefuse: true, serviceLease: 1,
      noticeMinLag: 3, noticeMaxLag: 9, returnMinLag: 3, returnMaxLag: 9,
      reviseAfter: 3, maxRevisions: 1, reclaimAfter: 6
    },
    instant: {
      label: 'Instant coordination',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.008, berthCost: 0.004, remoteCost: 0.001,
      noticeCost: 0.010, answerCost: 0.004, term: 48, noticeLead: 0,
      retryGap: 12, resignBelow: 1.0, canRefuse: true, serviceLease: 1,
      noticeMinLag: 0, noticeMaxLag: 0, returnMinLag: 0, returnMaxLag: 0,
      reviseAfter: 0, maxRevisions: 0, reclaimAfter: 0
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

  // Shared keyed hash used by Resignation, Heard, Rest, Ricochet, and Return.
  // PR 109's disclosed bias belonged to Address's hash01, not this function.
  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function lagFor(seed, noticeSeq, tag, minLag, maxLag) {
    const lo = Math.max(0, Math.floor(minLag));
    const hi = Math.max(lo, Math.floor(maxLag));
    return lo + Math.floor(keyed(seed, noticeSeq, tag) * (hi - lo + 1));
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const shores = clamp(Math.floor(num(c.shores, DEFAULT_CONFIG.shores)), 3, 6);
    const noticeMinLag = clamp(Math.floor(num(c.noticeMinLag, DEFAULT_CONFIG.noticeMinLag)), 0, 60);
    const returnMinLag = clamp(Math.floor(num(c.returnMinLag, DEFAULT_CONFIG.returnMinLag)), 0, 60);
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      ticks: clamp(Math.floor(num(c.ticks, DEFAULT_CONFIG.ticks)), 10, 1200),
      shores: shores,
      start: clamp(num(c.start, DEFAULT_CONFIG.start), 0, MAX_STORE),
      startSpread: clamp(num(c.startSpread, DEFAULT_CONFIG.startSpread), 0, 0.5),
      fallow: clamp(num(c.fallow, DEFAULT_CONFIG.fallow), 0, MAX_STORE),
      lastFallow: clamp(num(c.lastFallow, DEFAULT_CONFIG.lastFallow), 0, MAX_STORE),
      fallowRate: clamp(num(c.fallowRate, DEFAULT_CONFIG.fallowRate), 0, 1),
      reserve: clamp(num(c.reserve, DEFAULT_CONFIG.reserve), 0, MAX_STORE),
      willing: clamp(Math.floor(num(c.willing, shores)), 0, shores),
      cost: clamp(num(c.cost, DEFAULT_CONFIG.cost), 0, 0.5),
      berthCost: clamp(num(c.berthCost, DEFAULT_CONFIG.berthCost), 0, 0.2),
      remoteCost: clamp(num(c.remoteCost, DEFAULT_CONFIG.remoteCost), 0, 0.2),
      noticeCost: clamp(num(c.noticeCost, DEFAULT_CONFIG.noticeCost), 0, 0.5),
      answerCost: clamp(num(c.answerCost, DEFAULT_CONFIG.answerCost), 0, 0.5),
      term: Math.max(0, Math.floor(num(c.term, DEFAULT_CONFIG.term))),
      noticeLead: clamp(Math.floor(num(c.noticeLead, DEFAULT_CONFIG.noticeLead)), 0, 200),
      retryGap: clamp(Math.floor(num(c.retryGap, DEFAULT_CONFIG.retryGap)), 1, 200),
      resignBelow: clamp(num(c.resignBelow, DEFAULT_CONFIG.resignBelow), 0, 1),
      canRefuse: bool(c.canRefuse, DEFAULT_CONFIG.canRefuse),
      serviceLease: clamp(Math.floor(num(c.serviceLease, DEFAULT_CONFIG.serviceLease)), 1, 200),
      noticeMinLag: noticeMinLag,
      noticeMaxLag: Math.max(noticeMinLag, clamp(Math.floor(num(c.noticeMaxLag, DEFAULT_CONFIG.noticeMaxLag)), 0, 60)),
      returnMinLag: returnMinLag,
      returnMaxLag: Math.max(returnMinLag, clamp(Math.floor(num(c.returnMaxLag, DEFAULT_CONFIG.returnMaxLag)), 0, 60)),
      reviseAfter: clamp(Math.floor(num(c.reviseAfter, DEFAULT_CONFIG.reviseAfter)), 0, 200),
      maxRevisions: clamp(Math.floor(num(c.maxRevisions, DEFAULT_CONFIG.maxRevisions)), 0, 4),
      reclaimAfter: clamp(Math.floor(num(c.reclaimAfter, DEFAULT_CONFIG.reclaimAfter)), 0, 200),
      maxHandoffs: clamp(Math.floor(num(c.maxHandoffs, DEFAULT_CONFIG.maxHandoffs)), 0, 100)
    };
  }

  function starts(p) {
    const q = new Array(p.shores);
    for (let i = 0; i < p.shores; i++) {
      const jitter = p.startSpread > 0 ? (keyed(p.seed, i, 1) * 2 - 1) * p.startSpread : 0;
      q[i] = clamp(p.start + jitter, 0, MAX_STORE);
    }
    return q;
  }

  function ringCeiling(raw) {
    const p = normalizeConfig(raw);
    let sum = 0;
    for (let i = 0; i < p.shores; i++) {
      const f = i === p.shores - 1 ? p.lastFallow : p.fallow;
      sum += p.fallowRate * (f - p.reserve);
    }
    return sum;
  }

  function sumArr(a) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i];
    return s;
  }

  function runWorld(mode, raw, trace) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown return mode: ' + mode);
    }
    const p = normalizeConfig(raw);
    const n = p.shores;
    const win = Math.min(50, p.ticks);
    const startWin = p.ticks - win + 1;
    const keepSeries = trace === true;

    const q = starts(p);
    const initial = q.slice();
    const fallow = new Array(n);
    for (let i = 0; i < n; i++) fallow[i] = i === n - 1 ? p.lastFallow : p.fallow;

    const location = 0; // Physical relocation is deliberately not in this bench.
    let accountable = 0;
    let keeper = 0; // Last accountable keeper, retained while the ledger is unowned.
    let tookAt = 1;
    let nextNoticeTick = 1;
    let retryMode = false;
    let currentNotice = null;
    let versionCounter = 0;
    let noticeSeq = 0;
    let revisionsLeft = 0;
    let nextRevisionTick = 0;
    let overstaying = false;
    let returnedForTerm = [];
    let validReturnedForTerm = [];
    let invalidatedThroughSeq = 0;

    let wire = [];
    let serial = 0;
    const latestSeen = Object.create(null);

    let noticeAttempts = 0;
    let noticesPublished = 0;
    let noticesUnfunded = 0;
    let noticesReceived = 0;
    let staleNotices = 0;
    let revisions = 0;
    let acceptanceAttempts = 0;
    let acceptancesSent = 0;
    let acceptancesUnfunded = 0;
    let acceptancesReturned = 0;
    let candidateRefusals = 0;
    let staleReturns = 0;
    let orphanReturns = 0;
    let lateAfterReclaim = 0;
    let handoffs = 0;
    let staleHandoffs = 0;
    let reclaims = 0;
    let unownedEpisodes = 0;
    let unownedTicks = 0;
    let unownedRun = 0;
    let maxUnownedGap = 0;
    let overstayTicks = 0;
    let noticePendingTicks = 0;
    let crossingTicks = 0;
    let crossingEvents = 0;
    let wasCrossing = false;

    let berthServed = 0;
    let berthMissed = 0;
    let careServed = 0;
    let careMissed = 0;
    let careRemote = 0;
    let gap = 0;
    let maxGap = 0;

    let mending = 0;
    let serviceCostPaid = 0;
    let remoteCostPaid = 0;
    let berthCostPaid = 0;
    let noticeCostPaid = 0;
    let answerCostPaid = 0;

    const accountableTicks = new Array(n).fill(0);
    const berthPaidBy = new Array(n).fill(0);
    const servicePaidBy = new Array(n).fill(0);
    const noticePaidBy = new Array(n).fill(0);
    const answerPaidBy = new Array(n).fill(0);
    const tail = new Array(n).fill(0);

    const series = keepSeries ? [] : null;
    const events = keepSeries ? [] : null;
    let currentTick = 0;
    let tickEventKinds = [];

    function logEvent(kind, data) {
      tickEventKinds.push(kind);
      if (events) {
        events.push(Object.assign({ tick: currentTick, kind: kind }, data || {}));
      }
    }

    function pay(i, amount) {
      if (amount <= 0) return true;
      if (i < 0 || q[i] + 1e-12 < amount) return false;
      q[i] = Math.max(0, q[i] - amount);
      return true;
    }

    function inFlight(kind) {
      let count = 0;
      for (let i = 0; i < wire.length; i++) {
        if (!kind || wire[i].kind === kind) count++;
      }
      return count;
    }

    function hasCrossing() {
      for (let i = 0; i < wire.length; i++) {
        const a = wire[i];
        if (a.kind !== 'acceptance') continue;
        for (let j = 0; j < wire.length; j++) {
          const b = wire[j];
          if (b.kind === 'notice' && b.from === a.to && b.to === a.from) return true;
        }
      }
      return false;
    }

    function resetTerm(nextKeeper, tick) {
      accountable = nextKeeper;
      keeper = nextKeeper;
      tookAt = tick;
      nextNoticeTick = tick + p.term;
      retryMode = false;
      currentNotice = null;
      versionCounter = 0;
      revisionsLeft = 0;
      overstaying = false;
      returnedForTerm = [];
      validReturnedForTerm = [];
    }

    function transfer(msg, tick, cause) {
      const stale = !exactBinding(msg);
      const former = msg.noticeFrom;
      const nextKeeper = msg.noticeTo;
      if (stale) staleHandoffs++;
      handoffs++;
      logEvent('handoff', {
        seq: msg.seq, version: msg.version, from: former, to: nextKeeper,
        cause: cause, stale: stale, careMissed: careMissed, berthMissed: berthMissed
      });
      resetTerm(nextKeeper, tick);
    }

    function releaseAtEnd(tick) {
      if (accountable !== -1) unownedEpisodes++;
      accountable = -1;
      overstaying = false;
      logEvent('release', {
        seq: currentNotice.seq, version: currentNotice.version,
        from: currentNotice.from, to: currentNotice.to
      });
    }

    function reclaim(tick) {
      const rec = currentNotice;
      accountable = rec.from;
      keeper = rec.from;
      invalidatedThroughSeq = Math.max(invalidatedThroughSeq, rec.seq);
      currentNotice = null;
      revisionsLeft = 0;
      overstaying = false;
      retryMode = true;
      nextNoticeTick = tick + p.retryGap;
      tookAt = tick;
      returnedForTerm = [];
      validReturnedForTerm = [];
      reclaims++;
      logEvent('reclaim', { seq: rec.seq, version: rec.version, from: rec.from, to: rec.to });
    }

    function deliverMessage(msg, tick) {
      if (msg.kind === 'notice') handleNotice(msg, tick);
      else handleAcceptance(msg, tick);
    }

    function dispatch(msg, tick, lag) {
      msg.serial = ++serial;
      msg.due = tick + lag;
      if (msg.due === tick) deliverMessage(msg, tick);
      else wire.push(msg);
    }

    function deliverDue(tick) {
      const due = [];
      const staying = [];
      for (let i = 0; i < wire.length; i++) {
        if (wire[i].due <= tick) due.push(wire[i]);
        else staying.push(wire[i]);
      }
      wire = staying;
      due.sort(function (a, b) { return a.due - b.due || a.serial - b.serial; });
      for (let i = 0; i < due.length; i++) deliverMessage(due[i], tick);
    }

    function handleNotice(msg, tick) {
      noticesReceived++;
      const key = msg.to + ':' + msg.from;
      const latest = latestSeen[key] || 0;
      if (msg.seq < latest) {
        staleNotices++;
        logEvent('stale_notice', { seq: msg.seq, version: msg.version, from: msg.from, to: msg.to });
        return;
      }
      latestSeen[key] = msg.seq;
      logEvent('notice_received', { seq: msg.seq, version: msg.version, from: msg.from, to: msg.to });

      const canBear = !p.canRefuse || (
        msg.to < p.willing &&
        q[msg.to] + 1e-12 >= p.reserve + p.berthCost + p.answerCost
      );
      if (!canBear) {
        // Refusal is a local diagnostic only. No refusal word is sent back.
        candidateRefusals++;
        logEvent('refusal', { seq: msg.seq, version: msg.version, from: msg.from, to: msg.to });
        return;
      }

      acceptanceAttempts++;
      if (!pay(msg.to, p.answerCost)) {
        acceptancesUnfunded++;
        logEvent('unfunded_acceptance', { seq: msg.seq, version: msg.version, from: msg.from, to: msg.to });
        return;
      }
      answerCostPaid += p.answerCost;
      answerPaidBy[msg.to] += p.answerCost;
      acceptancesSent++;
      const reply = {
        kind: 'acceptance', seq: msg.seq, version: msg.version,
        from: msg.from, to: msg.to, sentAt: tick
      };
      // The reply is addressed back to the notice author. From the wire's
      // perspective its routing fields remain author -> successor, while its
      // direction is successor -> author.
      reply.from = msg.to;
      reply.to = msg.from;
      reply.noticeFrom = msg.from;
      reply.noticeTo = msg.to;
      const lag = lagFor(p.seed, msg.seq, 29, p.returnMinLag, p.returnMaxLag);
      logEvent('acceptance_sent', {
        seq: msg.seq, version: msg.version, from: reply.from, to: reply.to, lag: lag
      });
      dispatch(reply, tick, lag);
    }

    function sameRoute(msg) {
      return !!currentNotice && msg.noticeFrom === currentNotice.from && msg.noticeTo === currentNotice.to;
    }

    function exactBinding(msg) {
      return sameRoute(msg) && msg.seq === currentNotice.seq && msg.version === currentNotice.version;
    }

    function handleAcceptance(msg, tick) {
      acceptancesReturned++;
      const route = sameRoute(msg);
      const exact = route && exactBinding(msg);
      const fromKeeper = msg.to === keeper;
      logEvent('acceptance_returned', {
        seq: msg.seq, version: msg.version, from: msg.from, to: msg.to,
        noticeFrom: msg.noticeFrom, noticeTo: msg.noticeTo,
        route: route, exact: exact
      });

      if (!fromKeeper || !route) {
        orphanReturns++;
        // Diagnostic only: this global watermark can also cover a sequence
        // from an earlier term that ended in a successful handoff. The page
        // therefore labels this as orphaned at/below the reclaim watermark,
        // not as proof that this return belonged to the reclaimed term.
        if (msg.seq <= invalidatedThroughSeq) lateAfterReclaim++;
        logEvent('orphan_return', { seq: msg.seq, version: msg.version, from: msg.from, to: msg.to });
        return;
      }

      if (!exact) {
        staleReturns++;
        logEvent('stale_return', { seq: msg.seq, version: msg.version, from: msg.from, to: msg.to });
      }

      if (mode === 'any') {
        transfer(msg, tick, 'any_return');
        return;
      }

      if (mode === 'dated') {
        returnedForTerm.push(msg);
        if (currentNotice.endResolved && accountable === -1) transfer(msg, tick, 'late_any_return');
        return;
      }

      if (mode === 'current') {
        if (exact) transfer(msg, tick, 'current_return');
        return;
      }

      if (mode === 'reclaim' && exact) {
        validReturnedForTerm.push(msg);
        if (currentNotice.endResolved && accountable === -1) transfer(msg, tick, 'current_return');
      }
    }

    function attemptPublish(tick, revision) {
      noticeAttempts++;
      const payer = accountable;
      if (!pay(payer, p.noticeCost)) {
        noticesUnfunded++;
        retryMode = true;
        nextNoticeTick = tick + p.retryGap;
        nextRevisionTick = tick + p.retryGap;
        logEvent('unfunded_notice', { from: payer, to: (payer + 1) % n });
        return;
      }

      noticeCostPaid += p.noticeCost;
      noticePaidBy[payer] += p.noticeCost;
      noticesPublished++;
      noticeSeq++;
      versionCounter++;
      if (!revision) {
        returnedForTerm = [];
        validReturnedForTerm = [];
      } else {
        // A revision invalidates every earlier acceptance for Current and
        // Reclaim. Dated keeps returnedForTerm deliberately: that world is
        // the counterexample which accepts any returned version. This bench
        // changes only endTick; route, successor, and prices are unchanged.
        // Term-changing revisions are left for a later turn.
        validReturnedForTerm = [];
      }
      currentNotice = {
        seq: noticeSeq,
        version: versionCounter,
        from: payer,
        to: (payer + 1) % n,
        publishedAt: tick,
        endTick: tick + p.noticeLead,
        endResolved: false
      };
      revisionsLeft = revision ? revisionsLeft - 1 : p.maxRevisions;
      nextRevisionTick = tick + p.reviseAfter;
      retryMode = false;
      if (revision) revisions++;
      logEvent(revision ? 'revision' : 'notice', {
        seq: currentNotice.seq, version: currentNotice.version,
        from: payer, to: currentNotice.to, endTick: currentNotice.endTick
      });
      const msg = {
        kind: 'notice', seq: currentNotice.seq, version: currentNotice.version,
        from: payer, to: currentNotice.to, publishedAt: tick, endTick: currentNotice.endTick
      };
      const lag = lagFor(p.seed, msg.seq, 17, p.noticeMinLag, p.noticeMaxLag);
      dispatch(msg, tick, lag);
      // A zero-lead notice ends on its publication tick. Immediate wire
      // delivery may already have transferred it, in which case this is a no-op.
      endStep(tick);
      reclaimStep(tick);
    }

    function publishStep(tick) {
      // After an unanswered Dated release, accountable < 0 stops further
      // publication. Its largest unowned gap can therefore run to the horizon.
      if (mode === 'bound' || accountable < 0 || accountable !== keeper) return;
      if (p.maxHandoffs > 0 && handoffs >= p.maxHandoffs) return;
      if (currentNotice && !currentNotice.endResolved) {
        if (revisionsLeft > 0 && tick >= nextRevisionTick && tick < currentNotice.endTick) {
          attemptPublish(tick, true);
        }
        return;
      }
      const eligible = retryMode
        ? tick >= nextNoticeTick
        : (tick - tookAt >= p.term && tick >= nextNoticeTick);
      if (eligible && q[accountable] <= p.resignBelow + 1e-12) {
        attemptPublish(tick, false);
      }
    }

    function endStep(tick) {
      if (!currentNotice || currentNotice.endResolved || tick < currentNotice.endTick) return;
      currentNotice.endResolved = true;
      if (mode === 'dated' || mode === 'reclaim') {
        if (accountable !== currentNotice.from) return;
        const returned = mode === 'dated' ? returnedForTerm : validReturnedForTerm;
        if (returned.length > 0) {
          transfer(returned[0], tick, 'end_return');
        } else {
          releaseAtEnd(tick);
        }
      } else if (mode === 'any' || mode === 'current') {
        overstaying = true;
        retryMode = true;
        nextNoticeTick = tick + p.retryGap;
        logEvent('overstay', {
          seq: currentNotice.seq, version: currentNotice.version,
          from: currentNotice.from, to: currentNotice.to
        });
      }
    }

    function reclaimStep(tick) {
      if (mode !== 'reclaim' || !currentNotice || !currentNotice.endResolved) return;
      if (accountable !== -1 || keeper !== currentNotice.from) return;
      if (tick >= currentNotice.endTick + p.reclaimAfter) reclaim(tick);
    }

    for (let t = 1; t <= p.ticks; t++) {
      currentTick = t;
      tickEventKinds = [];
      const prevHost = q[location];
      const prevMean = sumArr(q) / n;

      // Event order: due wire messages, end dates, reclaim deadlines, new or
      // revised notices, berth, funded care, fallow mending, then bookkeeping.
      deliverDue(t);
      endStep(t);
      reclaimStep(t);
      publishStep(t);

      // Berth cost follows actual accountability. An unowned charge falls back
      // to its stationary host, as in Resignation's Walkaway world.
      let berthPayer = -1;
      let berthStatus = 'free';
      if (p.berthCost > 0) {
        berthPayer = accountable >= 0 ? accountable : location;
        if (berthPayer >= 0 && pay(berthPayer, p.berthCost)) {
          berthServed++;
          berthCostPaid += p.berthCost;
          berthPaidBy[berthPayer] += p.berthCost;
          berthStatus = 'paid';
        } else {
          berthPayer = -1;
          berthMissed++;
          berthStatus = 'missed';
        }
      } else {
        berthServed++;
      }

      // One funded care occasion. Funding is not an independent observation
      // that care arrived, and it is not evidence of accountability.
      const preferred = Math.floor((t - 1) / p.serviceLease) % n;
      let servicePayer = -1;
      let serviceTotal = 0;
      let isRemote = false;
      for (let j = 0; j < n; j++) {
        const i = (preferred + j) % n;
        const rem = i !== location ? p.remoteCost : 0;
        const tot = p.cost + rem;
        if (i < p.willing && q[i] + 1e-12 >= tot + p.reserve) {
          servicePayer = i;
          serviceTotal = tot;
          isRemote = i !== location;
          break;
        }
      }

      let careStatus = 'missed';
      if (servicePayer >= 0 && pay(servicePayer, serviceTotal)) {
        careServed++;
        serviceCostPaid += p.cost;
        if (isRemote) {
          remoteCostPaid += p.remoteCost;
          careRemote++;
        }
        servicePaidBy[servicePayer] += serviceTotal;
        careStatus = 'funded';
        gap = 0;
      } else {
        servicePayer = -1;
        careMissed++;
        gap++;
        if (gap > maxGap) maxGap = gap;
      }

      let minNow = MAX_STORE;
      let sumNow = 0;
      for (let i = 0; i < n; i++) {
        const old = q[i];
        q[i] = clamp(old + p.fallowRate * (fallow[i] - old), 0, MAX_STORE);
        mending += q[i] - old;
        if (q[i] < minNow) minNow = q[i];
        sumNow += q[i];
        if (t >= startWin) tail[i] += q[i] / win;
      }

      if (accountable >= 0) {
        accountableTicks[accountable]++;
        unownedRun = 0;
        if (overstaying) overstayTicks++;
      } else {
        unownedTicks++;
        unownedRun++;
        if (unownedRun > maxUnownedGap) maxUnownedGap = unownedRun;
      }
      if (currentNotice && !currentNotice.endResolved && accountable >= 0) noticePendingTicks++;

      const crossing = hasCrossing();
      if (crossing) {
        crossingTicks++;
        if (!wasCrossing) crossingEvents++;
      }
      wasCrossing = crossing;

      if (keepSeries) {
        series.push({
          tick: t,
          stores: q.slice(),
          minStore: minNow,
          hostStore: q[location],
          meanStore: sumNow / n,
          rateHost: q[location] - prevHost,
          rateMean: sumNow / n - prevMean,
          location: location,
          accountable: accountable,
          keeper: keeper,
          berthPayer: berthPayer,
          berthStatus: berthStatus,
          careStatus: careStatus,
          pending: currentNotice !== null && !currentNotice.endResolved,
          noticeSeq: currentNotice ? currentNotice.seq : 0,
          noticeVersion: currentNotice ? currentNotice.version : 0,
          noticeEndTick: currentNotice ? currentNotice.endTick : 0,
          endResolved: currentNotice ? currentNotice.endResolved : false,
          overstaying: overstaying,
          crossing: crossing,
          noticesInFlight: inFlight('notice'),
          acceptancesInFlight: inFlight('acceptance'),
          event: tickEventKinds.join(',')
        });
      }
    }

    const initialSum = sumArr(initial);
    const finalSum = sumArr(q);
    let minTail = tail[0];
    let minFinal = q[0];
    for (let i = 1; i < n; i++) {
      if (tail[i] < minTail) minTail = tail[i];
      if (q[i] < minFinal) minFinal = q[i];
    }

    const totalCostPaid = serviceCostPaid + remoteCostPaid + berthCostPaid + noticeCostPaid + answerCostPaid;
    const budgetError = finalSum - initialSum - mending + totalCostPaid;

    return {
      mode: mode,
      config: p,
      location: location,
      accountable: accountable,
      keeper: keeper,
      initial: initial,
      final: q.slice(),
      tail: tail,
      minTail: minTail,
      minFinal: minFinal,
      allReady50: minTail >= FLOOR,
      drained50: minTail < DRAINED,
      nearFinal: minFinal < NEAR,
      near50: minTail < NEAR,
      noticeAttempts: noticeAttempts,
      noticesPublished: noticesPublished,
      noticesUnfunded: noticesUnfunded,
      noticesReceived: noticesReceived,
      noticesInFlight: inFlight('notice'),
      staleNotices: staleNotices,
      revisions: revisions,
      acceptanceAttempts: acceptanceAttempts,
      acceptancesSent: acceptancesSent,
      acceptancesUnfunded: acceptancesUnfunded,
      acceptancesReturned: acceptancesReturned,
      acceptancesInFlight: inFlight('acceptance'),
      candidateRefusals: candidateRefusals,
      staleReturns: staleReturns,
      orphanReturns: orphanReturns,
      lateAfterReclaim: lateAfterReclaim,
      handoffs: handoffs,
      staleHandoffs: staleHandoffs,
      reclaims: reclaims,
      unownedEpisodes: unownedEpisodes,
      unownedTicks: unownedTicks,
      maxUnownedGap: maxUnownedGap,
      overstayTicks: overstayTicks,
      noticePendingTicks: noticePendingTicks,
      crossingTicks: crossingTicks,
      crossingEvents: crossingEvents,
      berthServed: berthServed,
      berthMissed: berthMissed,
      careServed: careServed,
      careMissed: careMissed,
      careRemote: careRemote,
      maxGap: maxGap,
      mending: mending,
      serviceCostPaid: serviceCostPaid,
      remoteCostPaid: remoteCostPaid,
      berthCostPaid: berthCostPaid,
      noticeCostPaid: noticeCostPaid,
      answerCostPaid: answerCostPaid,
      totalCostPaid: totalCostPaid,
      budgetError: budgetError,
      accountableTicks: accountableTicks,
      berthPaidBy: berthPaidBy,
      servicePaidBy: servicePaidBy,
      noticePaidBy: noticePaidBy,
      answerPaidBy: answerPaidBy,
      pendingAtEnd: currentNotice !== null,
      series: series,
      events: events
    };
  }

  function runAll(raw, trace) {
    const p = normalizeConfig(raw);
    const out = { config: p };
    MODES.forEach(function (m) {
      out[m] = runWorld(m, p, trace === true);
    });
    return out;
  }

  function runBatch(raw, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    MODES.forEach(function (m) {
      agg[m] = {
        mode: m, count: n,
        allReady50: 0, drained50: 0, nearFinal: 0, near50: 0,
        minTail: 0, hostTail: 0, handoffs: 0, staleHandoffs: 0,
        noticesPublished: 0, noticesUnfunded: 0, acceptancesSent: 0,
        acceptancesUnfunded: 0, acceptancesReturned: 0, candidateRefusals: 0,
        staleReturns: 0, orphanReturns: 0, lateAfterReclaim: 0,
        reclaims: 0, unownedEpisodes: 0, unownedTicks: 0,
        maxUnownedGap: 0, maxUnownedGapSum: 0, overstayTicks: 0,
        crossingTicks: 0, crossingEvents: 0, careMissed: 0, berthMissed: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      MODES.forEach(function (m) {
        const r = runWorld(m, c, false);
        const a = agg[m];
        if (r.allReady50) a.allReady50++;
        if (r.drained50) a.drained50++;
        if (r.nearFinal) a.nearFinal++;
        if (r.near50) a.near50++;
        a.minTail += r.minTail;
        a.hostTail += r.tail[0];
        a.handoffs += r.handoffs;
        a.staleHandoffs += r.staleHandoffs;
        a.noticesPublished += r.noticesPublished;
        a.noticesUnfunded += r.noticesUnfunded;
        a.acceptancesSent += r.acceptancesSent;
        a.acceptancesUnfunded += r.acceptancesUnfunded;
        a.acceptancesReturned += r.acceptancesReturned;
        a.candidateRefusals += r.candidateRefusals;
        a.staleReturns += r.staleReturns;
        a.orphanReturns += r.orphanReturns;
        a.lateAfterReclaim += r.lateAfterReclaim;
        a.reclaims += r.reclaims;
        a.unownedEpisodes += r.unownedEpisodes;
        a.unownedTicks += r.unownedTicks;
        a.maxUnownedGap = Math.max(a.maxUnownedGap, r.maxUnownedGap);
        a.maxUnownedGapSum += r.maxUnownedGap;
        a.overstayTicks += r.overstayTicks;
        a.crossingTicks += r.crossingTicks;
        a.crossingEvents += r.crossingEvents;
        a.careMissed += r.careMissed;
        a.berthMissed += r.berthMissed;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      a.avgMinTail = a.minTail / n;
      a.avgHostTail = a.hostTail / n;
      a.avgHandoffs = a.handoffs / n;
      a.avgStaleHandoffs = a.staleHandoffs / n;
      a.avgNotices = a.noticesPublished / n;
      a.avgUnfundedNotice = a.noticesUnfunded / n;
      a.avgAcceptances = a.acceptancesSent / n;
      a.avgUnfundedAcceptance = a.acceptancesUnfunded / n;
      a.avgReturned = a.acceptancesReturned / n;
      a.avgRefusals = a.candidateRefusals / n;
      a.avgStaleReturns = a.staleReturns / n;
      a.avgOrphanReturns = a.orphanReturns / n;
      a.avgLateAfterReclaim = a.lateAfterReclaim / n;
      a.avgReclaims = a.reclaims / n;
      a.avgUnownedEpisodes = a.unownedEpisodes / n;
      a.avgUnowned = a.unownedTicks / n;
      a.avgMaxUnownedGap = a.maxUnownedGapSum / n;
      a.avgOverstay = a.overstayTicks / n;
      a.avgCrossingTicks = a.crossingTicks / n;
      a.avgCrossingEvents = a.crossingEvents / n;
      a.avgCareMissed = a.careMissed / n;
      a.avgBerthMissed = a.berthMissed / n;
    });

    return { config: p, count: n, modes: agg };
  }

  const api = {
    GAIN: GAIN,
    LOSS: LOSS,
    MAX_STORE: MAX_STORE,
    FLOOR: FLOOR,
    NEAR: NEAR,
    DRAINED: DRAINED,
    MODES: MODES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    keyed: keyed,
    lagFor: lagFor,
    normalizeConfig: normalizeConfig,
    starts: starts,
    ringCeiling: ringCeiling,
    runWorld: runWorld,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.ReturnModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
