(function (globalScope) {
  'use strict';

  // The cadence bench: one petitioner, one ticket author, and two independent
  // choices. The petitioner keeps a fixed clock or carries a learned wait across
  // invitations. The author announces an ordinary closure or pays to publish a
  // truthful `absent` notice for the current lease.
  //
  // This is a small one-way instrument, not a numerical replica of bench/notice/.
  // Cargo uses the canon masses and receiver floor. Requests, answers, cargo,
  // upkeep, withdrawal, and absence publication all require full funding.

  const GAIN = 0.030;
  const LOSS = 0.022;
  const DRAW = 0.004;
  const CARGO_MASS = 6;
  const CARGO_DRAW = DRAW * CARGO_MASS;
  const CARGO_LAT = 12;
  const MAX_STORE = 0.95;
  const FLOOR = LOSS / (GAIN + LOSS); // 11/26
  const DEAD_THRESHOLD = 0.05;
  const DRAINED_THRESHOLD = 0.35;
  const SPLIT_THRESHOLD = 0.40;

  const MODES = ['fixed', 'backoff', 'absent', 'declared'];

  const DEFAULT_CONFIG = {
    seed: 27,
    ticks: 400,
    startA: 0.55,
    startB: 0.35,
    fallowA: 0.62,
    fallowB: 0.62,
    fallowRate: 0.012,
    biasA: 0,
    biasB: -0.08,
    offerEveryA: 6,
    canPetitionA: true,
    petitionEvery: 12,
    maxCadence: 96,
    revisableB: 1,
    withdrawRate: 0.06,
    announceWithdraw: true,
    reqCost: 0.006,
    ansCost: 0.004,
    withdrawCost: 0.002,
    absenceCost: 0.002,
    upkeepCost: 0.0005,
    errBound: 0.05,
    carrierLag: 5
  };

  const PRESETS = {
    crossing: {
      label: 'Mid-water crossing',
      startA: 0.55,
      startB: 0.35,
      biasB: -0.08,
      petitionEvery: 12,
      withdrawRate: 0.06,
      announceWithdraw: true,
      withdrawCost: 0.002,
      absenceCost: 0.002,
      upkeepCost: 0.0005,
      carrierLag: 5
    },
    silent: {
      label: 'Ordinary closure is silent',
      startA: 0.55,
      startB: 0.35,
      biasB: -0.08,
      petitionEvery: 12,
      withdrawRate: 0.06,
      announceWithdraw: false,
      withdrawCost: 0.002,
      absenceCost: 0.002,
      upkeepCost: 0.0005,
      carrierLag: 5
    },
    upkeep: {
      label: 'Thin ground, costly notice',
      startA: 0.25,
      startB: 0.14,
      fallowA: 0.35,
      fallowB: 0.35,
      biasB: -0.18,
      petitionEvery: 20,
      maxCadence: 160,
      withdrawRate: 0.04,
      announceWithdraw: true,
      withdrawCost: 0.008,
      absenceCost: 0.008,
      upkeepCost: 0.003,
      carrierLag: 4
    },
    steadfast: {
      label: 'Steadfast absence control',
      startA: 0.55,
      startB: 0.35,
      biasB: -0.18,
      revisableB: 0,
      withdrawRate: 0,
      petitionEvery: 12,
      carrierLag: 5
    },
    instant: {
      label: 'Instant carrier control',
      startA: 0.55,
      startB: 0.35,
      biasB: -0.08,
      petitionEvery: 12,
      withdrawRate: 0.06,
      announceWithdraw: true,
      carrierLag: 0
    }
  };

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function bool(value, fallback) {
    if (value === undefined || value === null) return fallback;
    return Boolean(value);
  }

  function hash01(seed, tick, tag) {
    let h = ((seed | 0) ^ 0x9e3779b9) >>> 0;
    h = Math.imul(h ^ (tick >>> 0), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (tag >>> 0), 0xc2b2ae35) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f) >>> 0;
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const petitionEvery = clamp(Math.floor(num(c.petitionEvery, DEFAULT_CONFIG.petitionEvery)), 0, 120);
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      ticks: clamp(Math.floor(num(c.ticks, DEFAULT_CONFIG.ticks)), 10, 2000),
      startA: clamp(num(c.startA, DEFAULT_CONFIG.startA), 0, MAX_STORE),
      startB: clamp(num(c.startB, DEFAULT_CONFIG.startB), 0, MAX_STORE),
      fallowA: clamp(num(c.fallowA, DEFAULT_CONFIG.fallowA), 0, MAX_STORE),
      fallowB: clamp(num(c.fallowB, DEFAULT_CONFIG.fallowB), 0, MAX_STORE),
      fallowRate: clamp(num(c.fallowRate, DEFAULT_CONFIG.fallowRate), 0, 1),
      biasA: clamp(num(c.biasA, DEFAULT_CONFIG.biasA), -1, 1),
      biasB: clamp(num(c.biasB, DEFAULT_CONFIG.biasB), -1, 1),
      offerEveryA: clamp(Math.floor(num(c.offerEveryA, DEFAULT_CONFIG.offerEveryA)), 0, 60),
      canPetitionA: bool(c.canPetitionA, DEFAULT_CONFIG.canPetitionA),
      petitionEvery: petitionEvery,
      maxCadence: clamp(Math.floor(num(c.maxCadence, DEFAULT_CONFIG.maxCadence)), Math.max(1, petitionEvery), 1000),
      revisableB: clamp(num(c.revisableB, DEFAULT_CONFIG.revisableB), 0, 1),
      withdrawRate: clamp(num(c.withdrawRate, DEFAULT_CONFIG.withdrawRate), 0, 1),
      announceWithdraw: bool(c.announceWithdraw, DEFAULT_CONFIG.announceWithdraw),
      reqCost: clamp(num(c.reqCost, DEFAULT_CONFIG.reqCost), 0, 0.5),
      ansCost: clamp(num(c.ansCost, DEFAULT_CONFIG.ansCost), 0, 0.5),
      withdrawCost: clamp(num(c.withdrawCost, DEFAULT_CONFIG.withdrawCost), 0, 0.5),
      absenceCost: clamp(num(c.absenceCost, DEFAULT_CONFIG.absenceCost), 0, 0.5),
      upkeepCost: clamp(num(c.upkeepCost, DEFAULT_CONFIG.upkeepCost), 0, 0.2),
      errBound: clamp(num(c.errBound, DEFAULT_CONFIG.errBound), 0, 0.5),
      carrierLag: clamp(Math.floor(num(c.carrierLag, DEFAULT_CONFIG.carrierLag)), 0, 60)
    };
  }

  function ticksToFloor(est, target, rate) {
    if (est >= FLOOR) return 0;
    if (target <= FLOOR || rate <= 0) return Infinity;
    if (rate >= 1) return 1;
    const ratio = (target - FLOOR) / (target - est);
    return Math.max(1, Math.ceil(Math.log(ratio) / Math.log(1 - rate)));
  }

  function expectedReceiverDelta(store, mass) {
    const m = mass === undefined ? CARGO_MASS : mass;
    return (store * GAIN - (1 - store) * LOSS) * m;
  }

  function policyFlags(mode, cfg) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown mode: ' + mode);
    return {
      lag: cfg.carrierLag,
      adaptive: mode === 'backoff' || mode === 'declared',
      publishAbsence: mode === 'absent' || mode === 'declared'
    };
  }

  function ownReading(shore) {
    return clamp(shore.store + shore.bias, 0, 1);
  }

  function doorState(shore) {
    if (!shore.lease) return 'open';
    if (!shore.lease.ticket) return 'absent';
    return shore.lease.ticket.state;
  }

  function makePetitioner(cfg) {
    return {
      id: 0,
      canPetition: cfg.canPetitionA,
      store: cfg.startA,
      fallowTarget: cfg.fallowA,
      bias: cfg.biasA,
      peerView: {
        leaseId: 0,
        ticketId: 0,
        leaseClosed: true,
        state: 'open',
        pendingReqLeaseId: 0,
        pendingReqTicketId: 0
      },
      cadenceEvery: cfg.petitionEvery,
      nextPetitionTick: cfg.petitionEvery,
      cadenceBackoffs: 0,
      cadenceResets: 0,
      cadenceCarries: 0,
      lastCadenceReason: 'start',
      cargoSown: 0,
      cargoRooted: 0,
      cargoRotted: 0,
      cargoDrawPaid: 0,
      unfundedOffers: 0,
      reqsSent: 0,
      reqsUnfunded: 0,
      reqsAnswered: 0,
      reqsCrossed: 0,
      reqsHitSilent: 0,
      reqsHitLapsed: 0,
      reqsMissedExpired: 0,
      reqsMissedClosed: 0,
      reqCostPaid: 0,
      sum50: 0
    };
  }

  function makeAuthor(cfg) {
    return {
      id: 1,
      store: cfg.startB,
      fallowTarget: cfg.fallowB,
      bias: cfg.biasB,
      lease: null,
      nextLeaseId: 0,
      nosIssued: 0,
      nosSteadfast: 0,
      ticketsOpened: 0,
      ticketsSpent: 0,
      ticketsExpired: 0,
      ticketsWithdrawn: 0,
      ticketsLapsed: 0,
      withdrawalsAnnounced: 0,
      withdrawalsSilent: 0,
      withdrawalsUnfunded: 0,
      absencesPublished: 0,
      absencesUnfunded: 0,
      answersGiven: 0,
      answersUnfunded: 0,
      appealsOpened: 0,
      appealsAmended: 0,
      upkeepTicks: 0,
      upkeepPaid: 0,
      withdrawCostPaid: 0,
      absenceCostPaid: 0,
      ansCostPaid: 0,
      liveTicketTicks: 0,
      sum50: 0
    };
  }

  function runWorld(mode, rawCfg, recordSeries) {
    const cfg = normalizeConfig(rawCfg);
    const flags = policyFlags(mode, cfg);
    const keepSeries = recordSeries !== false;
    const A = makePetitioner(cfg);
    const B = makeAuthor(cfg);
    const shores = [A, B];
    const cargoQueue = [];
    const noticeQueue = [];
    const requestQueue = [];
    const win50 = Math.min(50, cfg.ticks);
    const start50 = cfg.ticks - win50 + 1;
    const series = keepSeries ? [] : null;
    let tickEvt = null;
    let tickKnock = false;

    // All waits start when the notice arrives, not when B dispatched it. Closure
    // evidence doubles the wait. A new invitation or lease end carries that wait
    // into the next lease instead of erasing it. Only an answer resets the wait,
    // because permission was actually granted. Withdrawn and absent have the same
    // suppression and cadence semantics in this revision.
    function adaptCadence(p, kind, arrivalTick) {
      if (!flags.adaptive || p.id !== 0 || cfg.petitionEvery <= 0) return;
      if (kind === 'spent') {
        if (p.cadenceEvery !== cfg.petitionEvery) p.cadenceResets++;
        p.cadenceEvery = cfg.petitionEvery;
        p.nextPetitionTick = arrivalTick + cfg.petitionEvery;
        p.lastCadenceReason = kind;
      } else if (kind === 'open' || kind === 'lease_end') {
        if (p.cadenceEvery > cfg.petitionEvery) p.cadenceCarries++;
        p.nextPetitionTick = arrivalTick + p.cadenceEvery;
        p.lastCadenceReason = kind;
      } else if (kind === 'closed' || kind === 'withdrawn' || kind === 'absent' || kind === 'unfunded' || kind === 'absent_crossed') {
        p.cadenceEvery = Math.min(cfg.maxCadence, Math.max(cfg.petitionEvery, p.cadenceEvery * 2));
        p.nextPetitionTick = arrivalTick + p.cadenceEvery;
        p.cadenceBackoffs++;
        p.lastCadenceReason = kind;
      }
    }

    function perceivedState(kind) {
      if (kind === 'open') return 'live';
      if (kind === 'absent_crossed') return 'absent';
      return kind;
    }

    function applyNotice(n) {
      const p = shores[n.to];
      const v = p.peerView;
      if (n.leaseId < v.leaseId) return;

      if (n.leaseId > v.leaseId) {
        v.leaseId = n.leaseId;
        v.ticketId = n.ticketId;
        v.leaseClosed = n.kind === 'lease_end';
        v.state = n.kind === 'lease_end' ? 'open' : perceivedState(n.kind);
        v.pendingReqLeaseId = 0;
        v.pendingReqTicketId = 0;
        if (tickEvt) tickEvt[p.id] = 'notice-' + n.kind;
        adaptCadence(p, n.kind, n.due);
        return;
      }

      if (v.leaseClosed) return;

      if (n.kind === 'lease_end') {
        v.leaseClosed = true;
        v.state = 'open';
        v.pendingReqLeaseId = 0;
        v.pendingReqTicketId = 0;
        if (tickEvt) tickEvt[p.id] = 'notice-' + n.kind;
        adaptCadence(p, n.kind, n.due);
        return;
      }

      if (n.ticketId > v.ticketId) {
        v.ticketId = n.ticketId;
        v.state = perceivedState(n.kind);
        if (tickEvt) tickEvt[p.id] = 'notice-' + n.kind;
        adaptCadence(p, n.kind, n.due);
        return;
      }

      if (n.ticketId === v.ticketId) {
        if (n.kind !== 'open') v.state = perceivedState(n.kind);
        if (n.kind === 'spent' || n.kind === 'closed' || n.kind === 'unfunded' || n.kind === 'absent_crossed') {
          if (v.pendingReqLeaseId === n.leaseId && v.pendingReqTicketId === n.ticketId) {
            v.pendingReqLeaseId = 0;
            v.pendingReqTicketId = 0;
          }
        }
        if (tickEvt) tickEvt[p.id] = 'notice-' + n.kind;
        adaptCadence(p, n.kind, n.due);
      }
    }

    function emitNotice(toId, fromId, leaseId, ticketId, kind, tick) {
      const n = { to: toId, from: fromId, leaseId: leaseId, ticketId: ticketId, kind: kind, tick: tick, due: tick + flags.lag };
      if (flags.lag === 0) applyNotice(n);
      else noticeQueue.push(n);
    }

    // Request outcomes below are events at B on the request's arrival tick. A's
    // event band changes only when a notice is actually delivered to A.
    function handleRequest(req, tick) {
      const r = shores[req.to];
      const p = shores[req.from];

      if (!r.lease || r.lease.id !== req.leaseId || tick > r.lease.until) {
        p.reqsMissedExpired++;
        if (tickEvt) tickEvt[r.id] = 'missed-expired';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }
      if (!r.lease.ticket || r.lease.ticket.id !== req.ticketId) {
        p.reqsMissedClosed++;
        if (tickEvt) tickEvt[r.id] = 'missed-closed';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }

      const t = r.lease.ticket;
      if (t.state === 'withdrawn') {
        if (t.announced) p.reqsCrossed++;
        else p.reqsHitSilent++;
        if (tickEvt) tickEvt[r.id] = t.announced ? 'crossed' : 'silent';
        const responseKind = t.absent ? (t.announced ? 'absent_crossed' : 'absent') : 'closed';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, responseKind, tick);
        return;
      }
      if (t.state === 'lapsed') {
        p.reqsHitLapsed++;
        if (tickEvt) tickEvt[r.id] = 'hit-lapsed';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }
      if (t.state !== 'live') {
        p.reqsMissedClosed++;
        if (tickEvt) tickEvt[r.id] = 'missed-closed';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }

      if (r.store < cfg.ansCost) {
        t.state = 'unfunded';
        r.answersUnfunded++;
        if (tickEvt) tickEvt[r.id] = 'unfunded';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'unfunded', tick);
        return;
      }

      r.store = clamp(r.store - cfg.ansCost, 0, MAX_STORE);
      r.ansCostPaid += cfg.ansCost;
      r.answersGiven++;
      p.reqsAnswered++;
      if (tickEvt) tickEvt[r.id] = 'answered';
      t.state = 'spent';
      r.ticketsSpent++;

      const noise = (hash01(cfg.seed, tick, 42) * 2 - 1) * cfg.errBound;
      const obs = clamp(r.store + noise, 0, MAX_STORE);
      const lowerBound = clamp(obs - cfg.errBound, 0, MAX_STORE);
      const needed = ticksToFloor(lowerBound, r.fallowTarget, cfg.fallowRate);

      if (needed === 0) {
        r.lease = null;
        r.appealsOpened++;
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'lease_end', tick);
      } else {
        r.lease.until = needed === Infinity ? Infinity : tick + needed;
        r.appealsAmended++;
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'spent', tick);
      }
    }

    function emitRequest(toId, fromId, leaseId, ticketId, tick) {
      const req = { to: toId, from: fromId, leaseId: leaseId, ticketId: ticketId, due: tick + flags.lag };
      if (flags.lag === 0) handleRequest(req, tick);
      else requestQueue.push(req);
    }

    function ordinaryWithdrawal(tick) {
      const t = B.lease.ticket;
      if (cfg.announceWithdraw) {
        if (B.store >= cfg.withdrawCost) {
          B.store = clamp(B.store - cfg.withdrawCost, 0, MAX_STORE);
          B.withdrawCostPaid += cfg.withdrawCost;
          B.withdrawalsAnnounced++;
          t.announced = true;
          emitNotice(A.id, B.id, B.lease.id, t.id, 'withdrawn', tick);
        } else {
          B.withdrawalsUnfunded++;
        }
      } else {
        B.withdrawalsSilent++;
      }
    }

    function withdrawTicket(tick) {
      const t = B.lease.ticket;
      t.state = 'withdrawn';
      t.announced = false;
      t.absent = false;
      B.ticketsWithdrawn++;
      if (tickEvt) tickEvt[B.id] = 'withdrawn';

      if (flags.publishAbsence && B.store >= cfg.absenceCost) {
        B.store = clamp(B.store - cfg.absenceCost, 0, MAX_STORE);
        B.absenceCostPaid += cfg.absenceCost;
        B.absencesPublished++;
        B.withdrawalsAnnounced++;
        t.announced = true;
        t.absent = true;
        emitNotice(A.id, B.id, B.lease.id, t.id, 'absent', tick);
        return;
      }

      if (flags.publishAbsence) B.absencesUnfunded++;
      ordinaryWithdrawal(tick);
    }

    function attemptPetition(tick) {
      const v = A.peerView;
      const inFlightSame = v.pendingReqLeaseId === v.leaseId && v.pendingReqTicketId === v.ticketId;
      if (v.state !== 'live' || inFlightSame) return;
      if (A.store < cfg.reqCost) {
        A.reqsUnfunded++;
        return;
      }
      A.store = clamp(A.store - cfg.reqCost, 0, MAX_STORE);
      A.reqCostPaid += cfg.reqCost;
      A.reqsSent++;
      v.pendingReqLeaseId = v.leaseId;
      v.pendingReqTicketId = v.ticketId;
      tickKnock = true;
      emitRequest(B.id, A.id, v.leaseId, v.ticketId, tick);
    }

    for (let tick = 1; tick <= cfg.ticks; tick++) {
      const prevA = A.store;
      const prevB = B.store;
      if (keepSeries) tickEvt = [null, null];
      tickKnock = false;

      // 1. Deliver due cargo.
      let w = 0;
      for (let i = 0; i < cargoQueue.length; i++) {
        const c = cargoQueue[i];
        if (c.due === tick) {
          if (c.rooted) {
            B.store = clamp(B.store + GAIN * CARGO_MASS, 0, MAX_STORE);
            A.cargoRooted++;
          } else {
            B.store = clamp(B.store - LOSS * CARGO_MASS, 0, MAX_STORE);
            A.cargoRotted++;
          }
        } else {
          cargoQueue[w++] = c;
        }
      }
      cargoQueue.length = w;

      // 2. Deliver due notices.
      w = 0;
      for (let i = 0; i < noticeQueue.length; i++) {
        const n = noticeQueue[i];
        if (n.due === tick) applyNotice(n);
        else noticeQueue[w++] = n;
      }
      noticeQueue.length = w;

      // 3. Expire elapsed refusal leases.
      if (B.lease && tick > B.lease.until) {
        const tid = B.lease.ticket ? B.lease.ticket.id : 0;
        if (B.lease.ticket && B.lease.ticket.state === 'live') {
          B.lease.ticket.state = 'expired';
          B.ticketsExpired++;
        }
        emitNotice(A.id, B.id, B.lease.id, tid, 'lease_end', tick);
        B.lease = null;
      }

      // 4. Deliver due appeal requests.
      w = 0;
      for (let i = 0; i < requestQueue.length; i++) {
        const req = requestQueue[i];
        if (req.due === tick) handleRequest(req, tick);
        else requestQueue[w++] = req;
      }
      requestQueue.length = w;

      // 5. Upkeep and withdrawal of the author's live ticket.
      if (B.lease && B.lease.ticket && B.lease.ticket.state === 'live') {
        const t = B.lease.ticket;
        if (cfg.upkeepCost > 0) {
          if (B.store < cfg.upkeepCost) {
            t.state = 'lapsed';
            B.ticketsLapsed++;
            if (tickEvt) tickEvt[B.id] = 'lapsed';
          } else {
            B.store = clamp(B.store - cfg.upkeepCost, 0, MAX_STORE);
            B.upkeepPaid += cfg.upkeepCost;
            B.upkeepTicks++;
          }
        }
        if (t.state === 'live' && cfg.withdrawRate > 0 && hash01(cfg.seed, tick, 22) < cfg.withdrawRate) {
          withdrawTicket(tick);
        }
      }

      // 6. The petitioner's fixed or learned clock. A due adaptive petition fires
      // on the first tick at or after its schedule, so a long carrier lag cannot
      // strand it in the past. Suppression still prevents a knock on a closed door.
      if (A.canPetition && cfg.petitionEvery > 0) {
        if (flags.adaptive) {
          if (tick >= A.nextPetitionTick) {
            A.nextPetitionTick = tick + A.cadenceEvery;
            attemptPetition(tick);
          }
        } else if (tick % cfg.petitionEvery === 0) {
          attemptPetition(tick);
        }
      }

      // 7. A's cargo offering. B never offers in this one-way instrument.
      if (cfg.offerEveryA > 0 && tick % cfg.offerEveryA === 0 && !B.lease) {
        if (A.store < CARGO_DRAW) {
          A.unfundedOffers++;
        } else {
          const reading = ownReading(B);
          if (reading < FLOOR) {
            const dur = ticksToFloor(reading, B.fallowTarget, cfg.fallowRate);
            const rev = cfg.revisableB >= 1 ? true :
              (cfg.revisableB <= 0 ? false : hash01(cfg.seed, tick, 32) < cfg.revisableB);
            const lid = ++B.nextLeaseId;
            B.nosIssued++;
            B.lease = {
              id: lid,
              until: dur === Infinity ? Infinity : tick + dur,
              revisable: rev,
              ticket: rev ? { id: 1, state: 'live', openedAt: tick, announced: false, absent: false } : null
            };
            if (rev) {
              B.ticketsOpened++;
              emitNotice(A.id, B.id, lid, 1, 'open', tick);
            } else {
              B.nosSteadfast++;
              emitNotice(A.id, B.id, lid, 0, 'absent', tick);
            }
          } else {
            A.store = clamp(A.store - CARGO_DRAW, 0, MAX_STORE);
            A.cargoDrawPaid += CARGO_DRAW;
            A.cargoSown++;
            const rooted = hash01(cfg.seed, tick, 11) < B.store;
            cargoQueue.push({ rooted: rooted, due: tick + CARGO_LAT });
          }
        }
      }

      // 8. Fallow relaxation and tail accumulators.
      A.store = clamp(A.store + cfg.fallowRate * (A.fallowTarget - A.store), 0, MAX_STORE);
      B.store = clamp(B.store + cfg.fallowRate * (B.fallowTarget - B.store), 0, MAX_STORE);
      if (B.lease && B.lease.ticket && B.lease.ticket.state === 'live') B.liveTicketTicks++;
      if (tick >= start50) {
        A.sum50 += A.store;
        B.sum50 += B.store;
      }

      if (keepSeries) {
        series.push({
          tick: tick,
          storeA: A.store,
          storeB: B.store,
          deltaA: A.store - FLOOR,
          deltaB: B.store - FLOOR,
          rateA: A.store - prevA,
          rateB: B.store - prevB,
          doorB: doorState(B),
          viewAofB: A.peerView.state,
          cadenceEvery: A.cadenceEvery,
          nextPetitionTick: A.nextPetitionTick,
          knockA: tickKnock,
          evtA: tickEvt[0],
          evtB: tickEvt[1]
        });
      }
    }

    const inFlightCargo = cargoQueue.length;
    const inFlightReqs = requestQueue.length;
    const final50A = A.sum50 / win50;
    const final50B = B.sum50 / win50;
    const diff50 = final50A - final50B;
    const liveNow = B.lease && B.lease.ticket && B.lease.ticket.state === 'live' ? 1 : 0;

    const a = {
      finalStore: A.store,
      final50: final50A,
      ready: A.store >= FLOOR,
      dead: A.store < DEAD_THRESHOLD,
      finalView: A.peerView.state,
      cadenceEvery: A.cadenceEvery,
      cadenceBackoffs: A.cadenceBackoffs,
      cadenceResets: A.cadenceResets,
      cadenceCarries: A.cadenceCarries,
      lastCadenceReason: A.lastCadenceReason,
      cargoSown: A.cargoSown,
      cargoRooted: A.cargoRooted,
      cargoRotted: A.cargoRotted,
      cargoInFlight: inFlightCargo,
      cargoDrawPaid: A.cargoDrawPaid,
      unfundedOffers: A.unfundedOffers,
      reqsSent: A.reqsSent,
      reqsInFlight: inFlightReqs,
      reqsUnfunded: A.reqsUnfunded,
      reqsAnswered: A.reqsAnswered,
      reqsCrossed: A.reqsCrossed,
      reqsHitSilent: A.reqsHitSilent,
      reqsHitLapsed: A.reqsHitLapsed,
      reqsMissedExpired: A.reqsMissedExpired,
      reqsMissedClosed: A.reqsMissedClosed,
      reqCostPaid: A.reqCostPaid
    };

    const b = {
      finalStore: B.store,
      final50: final50B,
      ready: B.store >= FLOOR,
      dead: B.store < DEAD_THRESHOLD,
      finalDoor: doorState(B),
      liveNow: liveNow,
      nosIssued: B.nosIssued,
      nosSteadfast: B.nosSteadfast,
      ticketsOpened: B.ticketsOpened,
      ticketsSpent: B.ticketsSpent,
      ticketsExpired: B.ticketsExpired,
      ticketsWithdrawn: B.ticketsWithdrawn,
      ticketsLapsed: B.ticketsLapsed,
      withdrawalsAnnounced: B.withdrawalsAnnounced,
      withdrawalsSilent: B.withdrawalsSilent,
      withdrawalsUnfunded: B.withdrawalsUnfunded,
      absencesPublished: B.absencesPublished,
      absencesUnfunded: B.absencesUnfunded,
      answersGiven: B.answersGiven,
      answersUnfunded: B.answersUnfunded,
      appealsOpened: B.appealsOpened,
      appealsAmended: B.appealsAmended,
      upkeepTicks: B.upkeepTicks,
      liveTicketTicks: B.liveTicketTicks,
      upkeepPaid: B.upkeepPaid,
      withdrawCostPaid: B.withdrawCostPaid,
      absenceCostPaid: B.absenceCostPaid,
      ansCostPaid: B.ansCostPaid,
      noticeCostPaid: B.upkeepPaid + B.withdrawCostPaid + B.absenceCostPaid
    };

    return {
      mode: mode,
      config: cfg,
      flags: flags,
      series: series,
      A: a,
      B: b,
      pair: {
        final50A: final50A,
        final50B: final50B,
        meanFinal50: (final50A + final50B) / 2,
        split: Math.abs(diff50) > SPLIT_THRESHOLD,
        splitAHigh: diff50 > SPLIT_THRESHOLD,
        splitBHigh: diff50 < -SPLIT_THRESHOLD,
        drained: final50A < DRAINED_THRESHOLD || final50B < DRAINED_THRESHOLD,
        bothReady: a.ready && b.ready,
        deadCount: (a.dead ? 1 : 0) + (b.dead ? 1 : 0),
        cargoRooted: A.cargoRooted,
        reqsSent: A.reqsSent,
        reqsAnswered: A.reqsAnswered,
        reqsCrossed: A.reqsCrossed,
        reqsHitSilent: A.reqsHitSilent,
        reqsHitLapsed: A.reqsHitLapsed,
        reqCostPaid: A.reqCostPaid,
        noticeCostPaid: b.noticeCostPaid,
        ansCostPaid: B.ansCostPaid,
        absencesPublished: B.absencesPublished,
        absencesUnfunded: B.absencesUnfunded,
        answersGiven: B.answersGiven,
        answersUnfunded: B.answersUnfunded,
        cadenceBackoffs: A.cadenceBackoffs,
        cadenceResets: A.cadenceResets,
        cadenceCarries: A.cadenceCarries
      }
    };
  }

  function runAll(rawCfg) {
    const cfg = normalizeConfig(rawCfg);
    const out = { config: cfg };
    MODES.forEach(function (mode) {
      out[mode] = runWorld(mode, cfg, true);
    });
    return out;
  }

  function runBatch(rawCfg, count) {
    const cfg = normalizeConfig(rawCfg);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    MODES.forEach(function (mode) {
      agg[mode] = {
        mode: mode,
        count: n,
        bothReady: 0,
        split: 0,
        drained: 0,
        deadPairs: 0,
        sumFinal50A: 0,
        sumFinal50B: 0,
        cargoSown: 0,
        cargoRooted: 0,
        cargoRotted: 0,
        cargoInFlight: 0,
        reqsSent: 0,
        reqsInFlight: 0,
        reqsUnfunded: 0,
        reqsCrossed: 0,
        reqsHitSilent: 0,
        reqsHitLapsed: 0,
        reqsMissedExpired: 0,
        reqsMissedClosed: 0,
        reqCostPaid: 0,
        noticeCostPaid: 0,
        ansCostPaid: 0,
        absencesPublished: 0,
        absencesUnfunded: 0,
        answersGiven: 0,
        answersUnfunded: 0,
        cadenceBackoffs: 0,
        cadenceResets: 0,
        cadenceCarries: 0,
        unfundedOffers: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, cfg, { seed: cfg.seed + i * 7 });
      MODES.forEach(function (mode) {
        const world = runWorld(mode, c, false);
        const p = world.pair;
        const a = agg[mode];
        if (p.bothReady) a.bothReady++;
        if (p.split) a.split++;
        if (p.drained) a.drained++;
        if (p.deadCount > 0) a.deadPairs++;
        a.sumFinal50A += p.final50A;
        a.sumFinal50B += p.final50B;
        a.cargoSown += world.A.cargoSown;
        a.cargoRooted += p.cargoRooted;
        a.cargoRotted += world.A.cargoRotted;
        a.cargoInFlight += world.A.cargoInFlight;
        a.reqsSent += p.reqsSent;
        a.reqsInFlight += world.A.reqsInFlight;
        a.reqsUnfunded += world.A.reqsUnfunded;
        a.reqsCrossed += p.reqsCrossed;
        a.reqsHitSilent += p.reqsHitSilent;
        a.reqsHitLapsed += p.reqsHitLapsed;
        a.reqsMissedExpired += world.A.reqsMissedExpired;
        a.reqsMissedClosed += world.A.reqsMissedClosed;
        a.reqCostPaid += p.reqCostPaid;
        a.noticeCostPaid += p.noticeCostPaid;
        a.ansCostPaid += p.ansCostPaid;
        a.absencesPublished += p.absencesPublished;
        a.absencesUnfunded += p.absencesUnfunded;
        a.answersGiven += p.answersGiven;
        a.answersUnfunded += world.B.answersUnfunded;
        a.cadenceBackoffs += p.cadenceBackoffs;
        a.cadenceResets += p.cadenceResets;
        a.cadenceCarries += p.cadenceCarries;
        a.unfundedOffers += world.A.unfundedOffers;
      });
    }

    MODES.forEach(function (mode) {
      const a = agg[mode];
      a.avgFinal50A = a.sumFinal50A / n;
      a.avgFinal50B = a.sumFinal50B / n;
      a.avgFinal50 = (a.sumFinal50A + a.sumFinal50B) / (2 * n);
      a.avgSown = a.cargoSown / n;
      a.avgRooted = a.cargoRooted / n;
      a.avgRotted = a.cargoRotted / n;
      a.avgCargoInFlight = a.cargoInFlight / n;
      a.avgReqs = a.reqsSent / n;
      a.avgReqsInFlight = a.reqsInFlight / n;
      a.avgReqsUnfunded = a.reqsUnfunded / n;
      a.avgCrossed = a.reqsCrossed / n;
      a.avgSilent = a.reqsHitSilent / n;
      a.avgHitLapsed = a.reqsHitLapsed / n;
      a.avgMissedExpired = a.reqsMissedExpired / n;
      a.avgMissedClosed = a.reqsMissedClosed / n;
      a.avgReqCost = a.reqCostPaid / n;
      a.avgNoticeCost = a.noticeCostPaid / n;
      a.avgAnsCost = a.ansCostPaid / n;
      a.avgAbsences = a.absencesPublished / n;
      a.avgAnswers = a.answersGiven / n;
      a.avgAnswersUnfunded = a.answersUnfunded / n;
      a.avgBackoffs = a.cadenceBackoffs / n;
      a.avgResets = a.cadenceResets / n;
      a.avgCarries = a.cadenceCarries / n;
      a.avgUnfundedOffers = a.unfundedOffers / n;
    });

    return { config: cfg, count: n, seedStep: 7, modes: agg };
  }

  const api = {
    GAIN: GAIN,
    LOSS: LOSS,
    DRAW: DRAW,
    CARGO_MASS: CARGO_MASS,
    CARGO_DRAW: CARGO_DRAW,
    CARGO_LAT: CARGO_LAT,
    MAX_STORE: MAX_STORE,
    FLOOR: FLOOR,
    DEAD_THRESHOLD: DEAD_THRESHOLD,
    DRAINED_THRESHOLD: DRAINED_THRESHOLD,
    SPLIT_THRESHOLD: SPLIT_THRESHOLD,
    MODES: MODES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    hash01: hash01,
    normalizeConfig: normalizeConfig,
    ticksToFloor: ticksToFloor,
    expectedReceiverDelta: expectedReceiverDelta,
    policyFlags: policyFlags,
    runWorld: runWorld,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalScope.CadenceModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
