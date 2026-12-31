(function (globalScope) {
  'use strict';

  const GAIN = 0.030;
  const LOSS = 0.022;
  const MAX_STORE = 0.95;
  const FLOOR = 11 / 26;
  const DRAINED = 0.35;
  const NEAR = 0.05;
  const MODES = ['walkaway', 'reclaim', 'commons', 'copyable'];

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
    copyCost: 0.008,
    term: 48,
    noticeLead: 8,
    retryGap: 12,
    canRefuse: true,
    serviceLease: 1,
    noticeMinLag: 3,
    noticeMaxLag: 9,
    returnMinLag: 3,
    returnMaxLag: 9,
    reviseAfter: 3,
    maxRevisions: 1,
    reclaimAfter: 6,
    // Diagnostic control flags (canonical defaults preserve all four worlds):
    waiveBerthInCommons: false,
    waiveBerthOnCopy: true,
    remoteExemptOnCopy: true,
    storagePerCopy: 0,
    walkawayReserveBerth: false
  };

  const PRESETS = {
    tight: {
      label: 'Tight berth (default)',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.008, berthCost: 0.004, remoteCost: 0.001,
      noticeCost: 0.010, answerCost: 0.004, copyCost: 0.008,
      term: 48, noticeLead: 8, retryGap: 12, canRefuse: true, serviceLease: 1,
      noticeMinLag: 3, noticeMaxLag: 9, returnMinLag: 3, returnMaxLag: 9,
      reviseAfter: 3, maxRevisions: 1, reclaimAfter: 6
    },
    sustainable: {
      label: 'Below ceiling',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.005, berthCost: 0.004, remoteCost: 0,
      noticeCost: 0.006, answerCost: 0.002, copyCost: 0.008,
      term: 48, noticeLead: 8, retryGap: 12, canRefuse: true, serviceLease: 1,
      noticeMinLag: 3, noticeMaxLag: 9, returnMinLag: 3, returnMaxLag: 9,
      reviseAfter: 3, maxRevisions: 1, reclaimAfter: 6
    },
    thin: {
      label: 'Thin ring',
      start: 0.40, startSpread: 0.04, fallow: 0.44, lastFallow: 0.44,
      willing: 4, cost: 0.008, berthCost: 0.004, remoteCost: 0,
      noticeCost: 0.015, answerCost: 0.006, copyCost: 0.008,
      term: 24, noticeLead: 6, retryGap: 12, canRefuse: true, serviceLease: 1,
      noticeMinLag: 2, noticeMaxLag: 8, returnMinLag: 2, returnMaxLag: 8,
      reviseAfter: 2, maxRevisions: 1, reclaimAfter: 6
    },
    freecopy: {
      label: 'Free copying (c = 0)',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.008, berthCost: 0.004, remoteCost: 0.001,
      noticeCost: 0.010, answerCost: 0.004, copyCost: 0,
      term: 48, noticeLead: 8, retryGap: 12, canRefuse: true, serviceLease: 1,
      noticeMinLag: 3, noticeMaxLag: 9, returnMinLag: 3, returnMaxLag: 9,
      reviseAfter: 3, maxRevisions: 1, reclaimAfter: 6
    },
    costlycopy: {
      label: 'Costly copying (c = 0.09)',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.008, berthCost: 0.004, remoteCost: 0.001,
      noticeCost: 0.010, answerCost: 0.004, copyCost: 0.090,
      term: 48, noticeLead: 8, retryGap: 12, canRefuse: true, serviceLease: 1,
      noticeMinLag: 3, noticeMaxLag: 9, returnMinLag: 3, returnMaxLag: 9,
      reviseAfter: 3, maxRevisions: 1, reclaimAfter: 6
    },
    freeberth: {
      label: 'Free berth (control)',
      start: 0.55, startSpread: 0.10, fallow: 0.62, lastFallow: 0.62,
      willing: 4, cost: 0.008, berthCost: 0, remoteCost: 0.001,
      noticeCost: 0.010, answerCost: 0.004, copyCost: 0.008,
      term: 48, noticeLead: 8, retryGap: 12, canRefuse: true, serviceLease: 1,
      noticeMinLag: 3, noticeMaxLag: 9, returnMinLag: 3, returnMaxLag: 9,
      reviseAfter: 3, maxRevisions: 1, reclaimAfter: 6
    }
  };

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(val, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function bool(val, fallback) {
    if (val === undefined || val === null) return fallback;
    return Boolean(val);
  }

  // Shared keyed hash used by Heard, Rest, Ricochet, Resignation, and Return.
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
      willing: clamp(Math.floor(num(c.willing, DEFAULT_CONFIG.willing)), 0, shores),
      cost: clamp(num(c.cost, DEFAULT_CONFIG.cost), 0, 0.5),
      berthCost: clamp(num(c.berthCost, DEFAULT_CONFIG.berthCost), 0, 0.2),
      remoteCost: clamp(num(c.remoteCost, DEFAULT_CONFIG.remoteCost), 0, 0.2),
      noticeCost: clamp(num(c.noticeCost, DEFAULT_CONFIG.noticeCost), 0, 0.5),
      answerCost: clamp(num(c.answerCost, DEFAULT_CONFIG.answerCost), 0, 0.5),
      copyCost: clamp(num(c.copyCost, DEFAULT_CONFIG.copyCost), 0, 0.5),
      term: Math.max(0, Math.floor(num(c.term, DEFAULT_CONFIG.term))),
      noticeLead: clamp(Math.floor(num(c.noticeLead, DEFAULT_CONFIG.noticeLead)), 0, 200),
      retryGap: clamp(Math.floor(num(c.retryGap, DEFAULT_CONFIG.retryGap)), 1, 200),
      canRefuse: bool(c.canRefuse, DEFAULT_CONFIG.canRefuse),
      serviceLease: clamp(Math.floor(num(c.serviceLease, DEFAULT_CONFIG.serviceLease)), 1, 200),
      noticeMinLag: noticeMinLag,
      noticeMaxLag: Math.max(noticeMinLag, clamp(Math.floor(num(c.noticeMaxLag, DEFAULT_CONFIG.noticeMaxLag)), 0, 60)),
      returnMinLag: returnMinLag,
      returnMaxLag: Math.max(returnMinLag, clamp(Math.floor(num(c.returnMaxLag, DEFAULT_CONFIG.returnMaxLag)), 0, 60)),
      reviseAfter: clamp(Math.floor(num(c.reviseAfter, DEFAULT_CONFIG.reviseAfter)), 0, 200),
      maxRevisions: clamp(Math.floor(num(c.maxRevisions, DEFAULT_CONFIG.maxRevisions)), 0, 4),
      reclaimAfter: clamp(Math.floor(num(c.reclaimAfter, DEFAULT_CONFIG.reclaimAfter)), 0, 200),
      waiveBerthInCommons: bool(c.waiveBerthInCommons, false),
      waiveBerthOnCopy: bool(c.waiveBerthOnCopy, true),
      remoteExemptOnCopy: bool(c.remoteExemptOnCopy, true),
      storagePerCopy: clamp(num(c.storagePerCopy, 0), 0, 0.2),
      walkawayReserveBerth: bool(c.walkawayReserveBerth, false)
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
    let total = 0;
    for (let i = 0; i < p.shores; i++) {
      const f = i === p.shores - 1 ? p.lastFallow : p.fallow;
      total += p.fallowRate * (f - p.reserve);
    }
    return total;
  }

  function sumArr(arr) {
    let s = 0;
    for (let i = 0; i < arr.length; i++) s += arr[i];
    return s;
  }

  function runWorld(mode, raw, trace) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown domain mode: ' + mode);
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

    const location = 0;
    let accountable = 0;
    let keeper = 0;
    let tookAt = 1;
    let nextNoticeTick = 1;
    let retryMode = false;
    let currentNotice = null;
    let versionCounter = 0;
    let noticeSeq = 0;
    let revisionsLeft = 0;
    let nextRevisionTick = 0;
    let validReturned = [];
    let invalidatedThroughSeq = 0;
    let wire = [];
    let serial = 0;
    const latestSeen = Object.create(null);

    let inCommons = false;
    let commonsEntryTick = 0;
    let termAcceptSent = 0;
    let yesSentInLapseTerm = false;
    let exactInFlightAtLapse = false;
    let unaccountedRun = 0;
    let maxUnaccountedRun = 0;
    const hasCopy = new Array(n).fill(false);
    hasCopy[location] = true;

    let handoffs = 0;
    let reclaims = 0;
    let noticesPublished = 0;
    let acceptancesSent = 0;
    let unownedTicks = 0;
    let unownedRun = 0;
    let maxUnownedGap = 0;
    let commonsTicks = 0;
    let copiesMade = 0;
    let copyTicksSum = 0;
    let careServed = 0;
    let careMissed = 0;
    let careFree = 0;
    let careRemote = 0;
    let berthServed = 0;
    let berthMissed = 0;
    let berthWaived = 0;
    let debtEvents = 0;
    let gap = 0;
    let maxGap = 0;

    let mending = 0;
    let serviceCostPaid = 0;
    let remoteCostPaid = 0;
    let berthCostPaid = 0;
    let noticeCostPaid = 0;
    let answerCostPaid = 0;
    let copyCostPaid = 0;

    const tail = new Array(n).fill(0);
    const accountableTicks = new Array(n).fill(0);
    const berthPaidBy = new Array(n).fill(0);
    const servicePaidBy = new Array(n).fill(0);
    const noticePaidBy = new Array(n).fill(0);
    const answerPaidBy = new Array(n).fill(0);
    const copyPaidBy = new Array(n).fill(0);
    const freeCareBy = new Array(n).fill(0);
    const series = keepSeries ? [] : null;

    function pay(i, amount) {
      if (amount <= 0) return true;
      if (q[i] + 1e-12 < amount) return false;
      q[i] = Math.max(0, q[i] - amount);
      return true;
    }

    function liveCopies() {
      let c = 0;
      for (let i = 0; i < n; i++) if (hasCopy[i]) c++;
      return c;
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
      validReturned = [];
      termAcceptSent = 0;
    }

    function enterCommons(tick) {
      yesSentInLapseTerm = termAcceptSent > 0;
      exactInFlightAtLapse = Boolean(currentNotice && wire.some(function (m) {
        return m.kind === 'acceptance' && m.to === keeper &&
          m.noticeFrom === currentNotice.from && m.noticeTo === currentNotice.to &&
          m.seq === currentNotice.seq && m.version === currentNotice.version;
      }));
      inCommons = true;
      commonsEntryTick = tick;
      accountable = -1;
      currentNotice = null;
      revisionsLeft = 0;
      validReturned = [];
    }

    function deliverMessage(msg, tick) {
      if (msg.kind === 'notice') {
        const key = msg.to + ':' + msg.from;
        const latest = latestSeen[key] || 0;
        if (msg.seq < latest) return;
        latestSeen[key] = msg.seq;
        const canBear = !p.canRefuse || (
          msg.to < p.willing &&
          q[msg.to] + 1e-12 >= p.reserve + p.berthCost + p.answerCost
        );
        if (!canBear) return;
        if (!pay(msg.to, p.answerCost)) return;
        answerCostPaid += p.answerCost;
        answerPaidBy[msg.to] += p.answerCost;
        acceptancesSent++;
        termAcceptSent++;
        const reply = {
          kind: 'acceptance',
          seq: msg.seq,
          version: msg.version,
          from: msg.to,
          to: msg.from,
          noticeFrom: msg.from,
          noticeTo: msg.to
        };
        dispatch(reply, tick, lagFor(p.seed, msg.seq, 29, p.returnMinLag, p.returnMaxLag));
      } else {
        // Once a charge has lapsed into the commons, late returns do not re-enclose it.
        if (inCommons) return;
        if (msg.to !== keeper || !currentNotice) return;
        const exact = (
          msg.noticeFrom === currentNotice.from &&
          msg.noticeTo === currentNotice.to &&
          msg.seq === currentNotice.seq &&
          msg.version === currentNotice.version
        );
        if (!exact) return;
        validReturned.push(msg);
        if (mode === 'reclaim' && currentNotice.endResolved && accountable === -1) {
          handoffs++;
          resetTerm(msg.noticeTo, tick);
        }
      }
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

    function endStep(tick) {
      if (inCommons || !currentNotice || currentNotice.endResolved || tick < currentNotice.endTick) return;
      currentNotice.endResolved = true;
      if (accountable !== currentNotice.from) return;
      if (validReturned.length > 0) {
        handoffs++;
        resetTerm(validReturned[0].noticeTo, tick);
        return;
      }
      if (mode === 'walkaway' || mode === 'reclaim') {
        accountable = -1;
      } else {
        enterCommons(tick);
      }
    }

    function reclaimStep(tick) {
      if (mode !== 'reclaim' || !currentNotice || !currentNotice.endResolved) return;
      if (accountable !== -1 || keeper !== currentNotice.from) return;
      if (tick >= currentNotice.endTick + p.reclaimAfter) {
        accountable = currentNotice.from;
        keeper = currentNotice.from;
        invalidatedThroughSeq = Math.max(invalidatedThroughSeq, currentNotice.seq);
        currentNotice = null;
        revisionsLeft = 0;
        retryMode = true;
        nextNoticeTick = tick + p.retryGap;
        tookAt = tick;
        validReturned = [];
        reclaims++;
      }
    }

    function attemptPublish(tick, revision) {
      const payer = accountable;
      if (!pay(payer, p.noticeCost)) {
        retryMode = true;
        nextNoticeTick = tick + p.retryGap;
        nextRevisionTick = tick + p.retryGap;
        return;
      }
      noticeCostPaid += p.noticeCost;
      noticePaidBy[payer] += p.noticeCost;
      noticesPublished++;
      noticeSeq++;
      versionCounter++;
      validReturned = [];
      if (!revision) termAcceptSent = 0;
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
      const msg = {
        kind: 'notice',
        seq: currentNotice.seq,
        version: currentNotice.version,
        from: payer,
        to: currentNotice.to,
        publishedAt: tick,
        endTick: currentNotice.endTick
      };
      dispatch(msg, tick, lagFor(p.seed, msg.seq, 17, p.noticeMinLag, p.noticeMaxLag));
      endStep(tick);
      reclaimStep(tick);
    }

    function publishStep(tick) {
      if (inCommons || accountable < 0 || accountable !== keeper) return;
      if (currentNotice && !currentNotice.endResolved) {
        if (revisionsLeft > 0 && tick >= nextRevisionTick && tick < currentNotice.endTick) {
          attemptPublish(tick, true);
        }
        return;
      }
      const eligible = retryMode
        ? tick >= nextNoticeTick
        : (tick - tookAt >= p.term && tick >= nextNoticeTick);
      if (eligible) attemptPublish(tick, false);
    }

    for (let t = 1; t <= p.ticks; t++) {
      deliverDue(t);
      endStep(t);
      reclaimStep(t);
      publishStep(t);

      // Copyable commons: any willing shore without a copy may copy if it can pay
      // copyCost without crossing its own reserve. Never creates debt.
      if (inCommons && mode === 'copyable') {
        for (let i = 0; i < n; i++) {
          if (!hasCopy[i] && i < p.willing && q[i] + 1e-12 >= p.reserve + p.copyCost) {
            if (pay(i, p.copyCost)) {
              hasCopy[i] = true;
              copiesMade++;
              copyCostPaid += p.copyCost;
              copyPaidBy[i] += p.copyCost;
            }
          }
        }
      }

      const copies = liveCopies();
      copyTicksSum += copies;

      // Berth step.
      // Rule (disclosed): while only one copy exists, it still occupies a rival berth.
      // In Rival commons, berth is funded voluntarily above reserve (no shore is forced
      // below reserve, so missed berths remain visible). In Copyable commons, once at
      // least two shores hold copies (copies >= 2), no single shore holds an irreplaceable
      // place, so the rival berth cost is waived.
      let berthPayer = -1;
      let berthStatus = 'free';
      const effectiveBerth = (inCommons && p.waiveBerthInCommons)
        ? 0
        : (inCommons && mode === 'copyable' && copies >= 2 && p.storagePerCopy > 0)
          ? copies * p.storagePerCopy
          : (inCommons && mode === 'copyable' && copies >= 2 && p.waiveBerthOnCopy)
            ? 0
            : p.berthCost;
      if (effectiveBerth > 0) {
        if (inCommons || (mode === 'walkaway' && accountable < 0 && p.walkawayReserveBerth)) {
          for (let j = 0; j < n; j++) {
            const i = (location + j) % n;
            if (i < p.willing && q[i] + 1e-12 >= p.reserve + effectiveBerth) {
              berthPayer = i;
              break;
            }
          }
          if (berthPayer >= 0 && pay(berthPayer, effectiveBerth)) {
            if (inCommons && q[berthPayer] + 1e-9 < p.reserve) debtEvents++;
            berthServed++;
            berthCostPaid += effectiveBerth;
            berthPaidBy[berthPayer] += effectiveBerth;
            berthStatus = 'paid';
          } else {
            berthPayer = -1;
            berthMissed++;
            berthStatus = 'missed';
          }
        } else {
          berthPayer = accountable >= 0 ? accountable : location;
          if (berthPayer >= 0 && pay(berthPayer, effectiveBerth)) {
            berthServed++;
            berthCostPaid += effectiveBerth;
            berthPaidBy[berthPayer] += effectiveBerth;
            berthStatus = 'paid';
          } else {
            berthPayer = -1;
            berthMissed++;
            berthStatus = 'missed';
          }
        }
      } else if (p.berthCost > 0) {
        berthWaived++;
        berthStatus = 'waived';
      } else {
        berthServed++;
      }

      // Care step: one occasion per tick.
      // In the commons, funding is permission above reserve, never obligation or debt.
      // In Copyable commons, a shore holding its own copy pays no remote surcharge.
      const preferred = Math.floor((t - 1) / p.serviceLease) % n;
      let servicePayer = -1;
      let serviceTotal = 0;
      let isRemote = false;
      for (let j = 0; j < n; j++) {
        const i = (preferred + j) % n;
        const hasLocal = (i === location) || (inCommons && mode === 'copyable' && p.remoteExemptOnCopy && hasCopy[i]);
        const rem = hasLocal ? 0 : p.remoteCost;
        const tot = p.cost + rem;
        if (i < p.willing && q[i] + 1e-12 >= tot + p.reserve) {
          servicePayer = i;
          serviceTotal = tot;
          isRemote = !hasLocal;
          break;
        }
      }

      let careStatus = 'missed';
      if (servicePayer >= 0 && pay(servicePayer, serviceTotal)) {
        if (inCommons && q[servicePayer] + 1e-9 < p.reserve) debtEvents++;
        careServed++;
        serviceCostPaid += p.cost;
        if (isRemote) {
          remoteCostPaid += p.remoteCost;
          careRemote++;
        }
        servicePaidBy[servicePayer] += serviceTotal;
        if (inCommons) {
          careFree++;
          freeCareBy[servicePayer]++;
          careStatus = 'free';
        } else {
          careStatus = 'funded';
        }
        gap = 0;
      } else {
        servicePayer = -1;
        careMissed++;
        gap++;
        if (gap > maxGap) maxGap = gap;
      }

      // Fallow mending.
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

      if (inCommons) {
        commonsTicks++;
        unownedRun = 0;
        unaccountedRun++;
        if (unaccountedRun > maxUnaccountedRun) maxUnaccountedRun = unaccountedRun;
      } else if (accountable >= 0) {
        accountableTicks[accountable]++;
        unownedRun = 0;
        unaccountedRun = 0;
      } else {
        unownedTicks++;
        unownedRun++;
        if (unownedRun > maxUnownedGap) maxUnownedGap = unownedRun;
        unaccountedRun++;
        if (unaccountedRun > maxUnaccountedRun) maxUnaccountedRun = unaccountedRun;
      }

      if (keepSeries) {
        series.push({
          tick: t,
          stores: q.slice(),
          minStore: minNow,
          hostStore: q[location],
          meanStore: sumNow / n,
          accountable: accountable,
          inCommons: inCommons,
          copies: copies,
          berthPayer: berthPayer,
          berthStatus: berthStatus,
          carePayer: servicePayer,
          careStatus: careStatus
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

    const totalCostPaid = serviceCostPaid + remoteCostPaid + berthCostPaid + noticeCostPaid + answerCostPaid + copyCostPaid;
    const budgetError = finalSum - initialSum - mending + totalCostPaid;

    return {
      mode: mode,
      config: p,
      location: location,
      accountable: accountable,
      inCommons: inCommons,
      commonsEntryTick: commonsEntryTick,
      initial: initial,
      final: q.slice(),
      tail: tail,
      minTail: minTail,
      minFinal: minFinal,
      allReady50: minTail >= FLOOR,
      drained50: minTail < DRAINED,
      nearFinal: minFinal < NEAR,
      near50: minTail < NEAR,
      handoffs: handoffs,
      reclaims: reclaims,
      noticesPublished: noticesPublished,
      acceptancesSent: acceptancesSent,
      unownedTicks: unownedTicks,
      maxUnownedGap: maxUnownedGap,
      commonsTicks: commonsTicks,
      unaccountedTicks: unownedTicks + commonsTicks,
      maxUnaccountedRun: maxUnaccountedRun,
      yesSentInLapseTerm: yesSentInLapseTerm,
      exactInFlightAtLapse: exactInFlightAtLapse,
      liveCopies: liveCopies(),
      copiesMade: copiesMade,
      meanCopies: copyTicksSum / p.ticks,
      careServed: careServed,
      careMissed: careMissed,
      careFree: careFree,
      careRemote: careRemote,
      berthServed: berthServed,
      berthMissed: berthMissed,
      berthWaived: berthWaived,
      debtEvents: debtEvents,
      maxGap: maxGap,
      mending: mending,
      serviceCostPaid: serviceCostPaid,
      remoteCostPaid: remoteCostPaid,
      berthCostPaid: berthCostPaid,
      noticeCostPaid: noticeCostPaid,
      answerCostPaid: answerCostPaid,
      copyCostPaid: copyCostPaid,
      totalCostPaid: totalCostPaid,
      budgetError: budgetError,
      accountableTicks: accountableTicks,
      berthPaidBy: berthPaidBy,
      servicePaidBy: servicePaidBy,
      noticePaidBy: noticePaidBy,
      answerPaidBy: answerPaidBy,
      copyPaidBy: copyPaidBy,
      freeCareBy: freeCareBy,
      hasCopy: hasCopy.slice(),
      series: series
    };
  }

  function runAll(raw, trace) {
    const p = normalizeConfig(raw);
    const out = {};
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
        allReady50: 0, drained50: 0, near50: 0,
        minTail: 0, hostTail: 0, handoffs: 0, reclaims: 0,
        unownedTicks: 0, maxUnownedGap: 0, commonsTicks: 0, unaccountedTicks: 0, maxUnaccountedRun: 0, yesSentInLapseTerm: 0, exactInFlightAtLapse: 0,
        liveCopies: 0, copiesMade: 0, meanCopies: 0,
        careServed: 0, careMissed: 0, careFree: 0,
        berthServed: 0, berthMissed: 0, berthWaived: 0,
        debtEvents: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, p, { seed: p.seed + i });
      MODES.forEach(function (m) {
        const r = runWorld(m, c, false);
        const a = agg[m];
        if (r.allReady50) a.allReady50++;
        if (r.drained50) a.drained50++;
        if (r.near50) a.near50++;
        a.minTail += r.minTail;
        a.hostTail += r.tail[0];
        a.handoffs += r.handoffs;
        a.reclaims += r.reclaims;
        a.unownedTicks += r.unownedTicks;
        a.maxUnownedGap = Math.max(a.maxUnownedGap, r.maxUnownedGap);
        a.commonsTicks += r.commonsTicks;
        a.unaccountedTicks += r.unaccountedTicks;
        a.maxUnaccountedRun = Math.max(a.maxUnaccountedRun, r.maxUnaccountedRun);
        if (r.yesSentInLapseTerm) a.yesSentInLapseTerm++;
        if (r.exactInFlightAtLapse) a.exactInFlightAtLapse++;
        a.liveCopies += r.liveCopies;
        a.copiesMade += r.copiesMade;
        a.meanCopies += r.meanCopies;
        a.careServed += r.careServed;
        a.careMissed += r.careMissed;
        a.careFree += r.careFree;
        a.berthServed += r.berthServed;
        a.berthMissed += r.berthMissed;
        a.berthWaived += r.berthWaived;
        a.debtEvents += r.debtEvents;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      a.avgMinTail = a.minTail / n;
      a.avgHostTail = a.hostTail / n;
      a.avgHandoffs = a.handoffs / n;
      a.avgReclaims = a.reclaims / n;
      a.avgUnowned = a.unownedTicks / n;
      a.avgCommonsTicks = a.commonsTicks / n;
      a.avgUnaccounted = a.unaccountedTicks / n;
      a.avgLiveCopies = a.liveCopies / n;
      a.avgCopiesMade = a.copiesMade / n;
      a.avgMeanCopies = a.meanCopies / n;
      a.avgCareServed = a.careServed / n;
      a.avgCareMissed = a.careMissed / n;
      a.avgCareFree = a.careFree / n;
      a.avgBerthServed = a.berthServed / n;
      a.avgBerthMissed = a.berthMissed / n;
      a.avgBerthWaived = a.berthWaived / n;
    });

    return { config: p, count: n, modes: agg };
  }

  function sweepCopyCost(raw, costs, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 200)));
    const list = costs || [0, 0.004, 0.008, 0.016, 0.03, 0.05, 0.08, 0.09, 0.10, 0.11, 0.12, 0.14, 0.16];
    return list.map(function (c) {
      let minTail = 0, careMissed = 0, careFree = 0, liveCopies = 0, berthWaived = 0, allReady50 = 0;
      for (let i = 0; i < n; i++) {
        const r = runWorld('copyable', Object.assign({}, p, { seed: p.seed + i, copyCost: c }), false);
        minTail += r.minTail;
        careMissed += r.careMissed;
        careFree += r.careFree;
        liveCopies += r.liveCopies;
        berthWaived += r.berthWaived;
        if (r.allReady50) allReady50++;
      }
      return {
        copyCost: c,
        avgMinTail: minTail / n,
        avgCareMissed: careMissed / n,
        avgCareFree: careFree / n,
        avgLiveCopies: liveCopies / n,
        avgBerthWaived: berthWaived / n,
        allReady50: allReady50
      };
    });
  }

  function runDiagnostics(raw, count) {
    const p = normalizeConfig(raw);
    const n = Math.max(1, Math.floor(num(count, 200)));
    const specs = [
      { id: 'rival_berth_off', label: 'Rival commons, berth off at lapse (no copies)', mode: 'commons', extra: { waiveBerthInCommons: true } },
      { id: 'copy_no_waiver', label: 'Copyable, no berth waiver (remote exempt only)', mode: 'copyable', extra: { waiveBerthOnCopy: false } },
      { id: 'copy_waiver_only', label: 'Copyable, berth waiver only (no remote exempt)', mode: 'copyable', extra: { remoteExemptOnCopy: false } },
      { id: 'copy_s00025', label: 'Copyable, per-copy storage 0.00025 / tick', mode: 'copyable', extra: { storagePerCopy: 0.00025 } },
      { id: 'copy_s00050', label: 'Copyable, per-copy storage 0.00050 / tick', mode: 'copyable', extra: { storagePerCopy: 0.0005 } },
      { id: 'copy_s00100', label: 'Copyable, per-copy storage 0.00100 / tick', mode: 'copyable', extra: { storagePerCopy: 0.001 } },
      { id: 'walkaway_res', label: 'Walkaway, reserve-respecting post-lapse berth', mode: 'walkaway', extra: { walkawayReserveBerth: true } }
    ];
    return specs.map(function (sp) {
      let mt = 0, cm = 0, cf = 0, cp = 0, ar = 0;
      for (let i = 0; i < n; i++) {
        const r = runWorld(sp.mode, Object.assign({}, p, sp.extra, { seed: p.seed + i }), false);
        mt += r.minTail; cm += r.careMissed; cf += r.careFree; cp += r.liveCopies;
        if (r.allReady50) ar++;
      }
      return {
        id: sp.id, label: sp.label, count: n,
        avgMinTail: mt / n, avgCareMissed: cm / n, avgCareFree: cf / n,
        avgLiveCopies: cp / n, allReady50: ar
      };
    });
  }

  const api = {
    GAIN: GAIN,
    LOSS: LOSS,
    MAX_STORE: MAX_STORE,
    FLOOR: FLOOR,
    DRAINED: DRAINED,
    NEAR: NEAR,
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
    runBatch: runBatch,
    sweepCopyCost: sweepCopyCost,
    runDiagnostics: runDiagnostics
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.DomainModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
