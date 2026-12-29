(function (globalScope) {
  'use strict';

  const GAIN = 0.030;
  const LOSS = 0.022;
  const DRAW = 0.004;
  const CARGO_MASS = 6;
  const CARGO_DRAW = DRAW * CARGO_MASS; // 0.024
  const CARGO_LAT = 12;
  const MAX_STORE = 0.95;
  const FLOOR = LOSS / (GAIN + LOSS); // 11/26 ≈ 0.4230769...

  const DEAD_THRESHOLD = 0.05;
  const DRAINED_THRESHOLD = 0.35;
  const SPLIT_THRESHOLD = 0.40;
  const REOPEN_GAP = 24;
  const REOPEN_DELTA = 0.06;

  const MODES = ['pinned', 'free', 'priced', 'delayed', 'silent'];

  const DEFAULT_CONFIG = {
    seed: 27,
    ticks: 400,
    startA: 0.35,
    startB: 0.35,
    fallowA: 0.62,
    fallowB: 0.62,
    fallowRate: 0.012,
    biasA: -0.18,
    biasB: -0.18,
    offerEveryA: 6,
    offerEveryB: 6,
    canPetitionA: true,
    canPetitionB: true,
    petitionEvery: 12,
    revisableA: 1.0,
    revisableB: 1.0,
    withdrawRate: 0.06,
    reqCost: 0.006,
    ansCost: 0.004,
    reopenCost: 0.002,
    withdrawCost: 0.002,
    upkeepCost: 0.0005,
    errBound: 0.05,
    carrierLag: 5
  };

  const PRESETS = {
    crossing: {
      label: 'Mid-water crossing (two-way)',
      startA: 0.35,
      startB: 0.35,
      fallowA: 0.62,
      fallowB: 0.62,
      fallowRate: 0.012,
      biasA: -0.18,
      biasB: -0.18,
      offerEveryA: 6,
      offerEveryB: 6,
      canPetitionA: true,
      canPetitionB: true,
      petitionEvery: 12,
      revisableA: 1.0,
      revisableB: 1.0,
      withdrawRate: 0.06,
      withdrawCost: 0.002,
      upkeepCost: 0.0005,
      carrierLag: 5
    },
    oneway: {
      label: 'One-way (A → B)',
      startA: 0.55,
      startB: 0.35,
      fallowA: 0.62,
      fallowB: 0.62,
      fallowRate: 0.012,
      biasA: 0.0,
      biasB: -0.18,
      offerEveryA: 6,
      offerEveryB: 0,
      canPetitionA: true,
      canPetitionB: false,
      petitionEvery: 12,
      revisableA: 1.0,
      revisableB: 1.0,
      withdrawRate: 0.06,
      withdrawCost: 0.002,
      upkeepCost: 0.0005,
      carrierLag: 5
    },
    upkeep: {
      label: 'Heavy upkeep on thin ground',
      startA: 0.25,
      startB: 0.14,
      fallowA: 0.35,
      fallowB: 0.35,
      fallowRate: 0.012,
      biasA: -0.18,
      biasB: -0.18,
      offerEveryA: 6,
      offerEveryB: 6,
      canPetitionA: true,
      canPetitionB: true,
      petitionEvery: 20,
      revisableA: 1.0,
      revisableB: 1.0,
      withdrawRate: 0.04,
      withdrawCost: 0.008,
      upkeepCost: 0.003,
      carrierLag: 4
    },
    steadfast: {
      label: 'Absent (steadfast B)',
      startA: 0.55,
      startB: 0.35,
      fallowA: 0.62,
      fallowB: 0.62,
      fallowRate: 0.012,
      biasA: 0.0,
      biasB: -0.18,
      offerEveryA: 6,
      offerEveryB: 0,
      canPetitionA: true,
      canPetitionB: false,
      petitionEvery: 12,
      revisableA: 1.0,
      revisableB: 0.0,
      withdrawRate: 0.06,
      withdrawCost: 0.002,
      upkeepCost: 0.0005,
      carrierLag: 5
    },
    instant: {
      label: 'Instant carrier (lag = 0)',
      startA: 0.35,
      startB: 0.35,
      fallowA: 0.62,
      fallowB: 0.62,
      fallowRate: 0.012,
      biasA: -0.18,
      biasB: -0.18,
      offerEveryA: 6,
      offerEveryB: 6,
      canPetitionA: true,
      canPetitionB: true,
      petitionEvery: 12,
      revisableA: 1.0,
      revisableB: 1.0,
      withdrawRate: 0.06,
      withdrawCost: 0.002,
      upkeepCost: 0.0005,
      carrierLag: 0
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
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      ticks: clamp(Math.floor(num(c.ticks, DEFAULT_CONFIG.ticks)), 10, 1000),
      startA: clamp(num(c.startA, DEFAULT_CONFIG.startA), 0, MAX_STORE),
      startB: clamp(num(c.startB, DEFAULT_CONFIG.startB), 0, MAX_STORE),
      fallowA: clamp(num(c.fallowA, DEFAULT_CONFIG.fallowA), 0, MAX_STORE),
      fallowB: clamp(num(c.fallowB, DEFAULT_CONFIG.fallowB), 0, MAX_STORE),
      fallowRate: clamp(num(c.fallowRate, DEFAULT_CONFIG.fallowRate), 0, 1),
      biasA: clamp(num(c.biasA, DEFAULT_CONFIG.biasA), -1, 1),
      biasB: clamp(num(c.biasB, DEFAULT_CONFIG.biasB), -1, 1),
      offerEveryA: Math.max(0, Math.floor(num(c.offerEveryA, DEFAULT_CONFIG.offerEveryA))),
      offerEveryB: Math.max(0, Math.floor(num(c.offerEveryB, DEFAULT_CONFIG.offerEveryB))),
      canPetitionA: bool(c.canPetitionA, DEFAULT_CONFIG.canPetitionA),
      canPetitionB: bool(c.canPetitionB, DEFAULT_CONFIG.canPetitionB),
      petitionEvery: Math.max(0, Math.floor(num(c.petitionEvery, DEFAULT_CONFIG.petitionEvery))),
      revisableA: clamp(num(c.revisableA, DEFAULT_CONFIG.revisableA), 0, 1),
      revisableB: clamp(num(c.revisableB, DEFAULT_CONFIG.revisableB), 0, 1),
      withdrawRate: clamp(num(c.withdrawRate, DEFAULT_CONFIG.withdrawRate), 0, 1),
      reqCost: clamp(num(c.reqCost, DEFAULT_CONFIG.reqCost), 0, 0.5),
      ansCost: clamp(num(c.ansCost, DEFAULT_CONFIG.ansCost), 0, 0.5),
      reopenCost: clamp(num(c.reopenCost, DEFAULT_CONFIG.reopenCost), 0, 0.5),
      withdrawCost: clamp(num(c.withdrawCost, DEFAULT_CONFIG.withdrawCost), 0, 0.5),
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
    return {
      lag: (mode === 'delayed' || mode === 'silent') ? cfg.carrierLag : 0,
      canWithdraw: mode !== 'pinned',
      announceWithdraw: mode !== 'silent',
      payUpkeep: mode === 'priced' || mode === 'delayed' || mode === 'silent',
      payWithdraw: mode === 'priced' || mode === 'delayed'
    };
  }

  function makeShore(id, cfg) {
    const isA = id === 0;
    const offerEvery = isA ? cfg.offerEveryA : cfg.offerEveryB;
    return {
      id: id,
      store: isA ? cfg.startA : cfg.startB,
      fallowTarget: isA ? cfg.fallowA : cfg.fallowB,
      fallowRate: cfg.fallowRate,
      bias: isA ? cfg.biasA : cfg.biasB,
      offerEvery: offerEvery,
      offerPhase: isA ? 0 : Math.floor(offerEvery / 2),
      canPetition: isA ? cfg.canPetitionA : cfg.canPetitionB,
      petPhase: isA ? 0 : Math.floor(cfg.petitionEvery / 2),
      revisableProb: isA ? cfg.revisableA : cfg.revisableB,
      lease: null,
      nextLeaseId: 0,
      peerView: {
        leaseId: 0,
        ticketId: 0,
        leaseClosed: true,
        state: 'open',
        pendingReqLeaseId: 0,
        pendingReqTicketId: 0
      },
      // Gift counters (as sender)
      cargoSown: 0,
      cargoRooted: 0,
      cargoRotted: 0,
      cargoDrawPaid: 0,
      unfundedOffers: 0,
      // Refusal & ticket counters (as recipient / author)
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
      reopenings: 0,
      reopeningsUnfunded: 0,
      answersGiven: 0,
      answersUnfunded: 0,
      appealsOpened: 0,
      appealsAmended: 0,
      upkeepTicks: 0,
      liveTicketTicks: 0,
      // Request counters (as petitioner)
      reqsSent: 0,
      reqsUnfunded: 0,
      reqsCrossed: 0,
      reqsHitSilent: 0,
      reqsHitLapsed: 0,
      reqsMissedExpired: 0,
      reqsMissedClosed: 0,
      // Costs paid
      reqCostPaid: 0,
      ansCostPaid: 0,
      upkeepPaid: 0,
      withdrawCostPaid: 0,
      reopenCostPaid: 0,
      // Readiness accumulators
      sum50: 0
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

  function runWorld(mode, rawCfg, recordSeries) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown mode: ' + mode);
    }
    const cfg = normalizeConfig(rawCfg);
    const flags = policyFlags(mode, cfg);
    const keepSeries = recordSeries !== false;

    const shores = [makeShore(0, cfg), makeShore(1, cfg)];
    const cargoQueue = [];
    const noticeQueue = [];
    const requestQueue = [];

    const win50 = Math.min(50, cfg.ticks);
    const start50 = cfg.ticks - win50 + 1;
    const series = keepSeries ? [] : null;

    function applyNotice(n) {
      const p = shores[n.to];
      const v = p.peerView;
      if (n.leaseId < v.leaseId) return;

      if (n.leaseId > v.leaseId) {
        v.leaseId = n.leaseId;
        v.ticketId = n.ticketId;
        v.leaseClosed = n.kind === 'lease_end';
        if (n.kind === 'lease_end') v.state = 'open';
        else if (n.kind === 'open') v.state = 'live';
        else v.state = n.kind;
        if (v.pendingReqLeaseId < n.leaseId) {
          v.pendingReqLeaseId = 0;
          v.pendingReqTicketId = 0;
        }
        return;
      }

      if (v.leaseClosed) return;

      if (n.kind === 'lease_end') {
        v.leaseClosed = true;
        v.state = 'open';
        v.pendingReqLeaseId = 0;
        v.pendingReqTicketId = 0;
        return;
      }

      if (n.ticketId > v.ticketId) {
        v.ticketId = n.ticketId;
        v.state = n.kind === 'open' ? 'live' : n.kind;
        return;
      }

      if (n.ticketId === v.ticketId) {
        if (n.kind !== 'open') {
          v.state = n.kind;
        }
        if (n.kind === 'spent' || n.kind === 'closed' || n.kind === 'unfunded') {
          if (v.pendingReqLeaseId === n.leaseId && v.pendingReqTicketId === n.ticketId) {
            v.pendingReqLeaseId = 0;
            v.pendingReqTicketId = 0;
          }
        }
      }
    }

    function emitNotice(toId, fromId, leaseId, ticketId, kind, tick) {
      const n = { to: toId, from: fromId, leaseId: leaseId, ticketId: ticketId, kind: kind, due: tick + flags.lag };
      if (flags.lag === 0) applyNotice(n);
      else noticeQueue.push(n);
    }

    let tickEvt = null;

    function handleRequest(req, tick) {
      const r = shores[req.to];
      const p = shores[req.from];

      if (!r.lease || r.lease.id !== req.leaseId || tick > r.lease.until) {
        p.reqsMissedExpired++;
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }
      if (!r.lease.ticket || r.lease.ticket.id !== req.ticketId) {
        p.reqsMissedClosed++;
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }

      const t = r.lease.ticket;
      if (t.state === 'withdrawn') {
        if (t.announced) {
          p.reqsCrossed++;
          if (tickEvt) tickEvt[r.id] = 'crossed';
        } else {
          p.reqsHitSilent++;
          if (tickEvt) tickEvt[r.id] = 'silent';
        }
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }
      if (t.state === 'lapsed') {
        p.reqsHitLapsed++;
        if (tickEvt) tickEvt[r.id] = 'lapsed';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }
      if (t.state !== 'live') {
        p.reqsMissedClosed++;
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }

      if (r.store < cfg.ansCost) {
        t.state = 'unfunded';
        r.answersUnfunded++;
        r.lease.lastTicketTick = tick;
        r.lease.lastTicketReading = ownReading(r);
        if (tickEvt) tickEvt[r.id] = 'unfunded';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'unfunded', tick);
        return;
      }

      r.store = clamp(r.store - cfg.ansCost, 0, MAX_STORE);
      r.ansCostPaid += cfg.ansCost;
      r.answersGiven++;
      t.state = 'spent';
      r.ticketsSpent++;

      const noiseTag = r.id === 0 ? 41 : 42;
      const noise = (hash01(cfg.seed, tick, noiseTag) * 2 - 1) * cfg.errBound;
      const obs = clamp(r.store + noise, 0, MAX_STORE);
      const lowerBound = clamp(obs - cfg.errBound, 0, MAX_STORE);
      const needed = ticksToFloor(lowerBound, r.fallowTarget, r.fallowRate);

      if (needed === 0) {
        r.lease = null;
        r.appealsOpened++;
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'lease_end', tick);
      } else {
        r.lease.until = needed === Infinity ? Infinity : tick + needed;
        r.lease.lastTicketTick = tick;
        r.lease.lastTicketReading = ownReading(r);
        r.appealsAmended++;
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'spent', tick);
      }
    }

    function emitRequest(toId, fromId, leaseId, ticketId, tick) {
      const req = { to: toId, from: fromId, leaseId: leaseId, ticketId: ticketId, due: tick + flags.lag };
      if (flags.lag === 0) handleRequest(req, tick);
      else requestQueue.push(req);
    }

    for (let tick = 1; tick <= cfg.ticks; tick++) {
      const prevA = shores[0].store;
      const prevB = shores[1].store;
      if (keepSeries) tickEvt = [null, null];

      // 1. Deliver due cargo
      let w = 0;
      for (let i = 0; i < cargoQueue.length; i++) {
        const c = cargoQueue[i];
        if (c.due === tick) {
          const recv = shores[c.to];
          const snd = shores[c.from];
          if (c.rooted) {
            recv.store = clamp(recv.store + GAIN * CARGO_MASS, 0, MAX_STORE);
            snd.cargoRooted++;
          } else {
            recv.store = clamp(recv.store - LOSS * CARGO_MASS, 0, MAX_STORE);
            snd.cargoRotted++;
          }
        } else {
          cargoQueue[w++] = c;
        }
      }
      cargoQueue.length = w;

      // 2. Deliver due notices
      w = 0;
      for (let i = 0; i < noticeQueue.length; i++) {
        const n = noticeQueue[i];
        if (n.due === tick) applyNotice(n);
        else noticeQueue[w++] = n;
      }
      noticeQueue.length = w;

      // 3. Expire elapsed refusal leases
      for (let i = 0; i < 2; i++) {
        const r = shores[i];
        if (r.lease && tick > r.lease.until) {
          const tid = r.lease.ticket ? r.lease.ticket.id : 0;
          if (r.lease.ticket && r.lease.ticket.state === 'live') {
            r.lease.ticket.state = 'expired';
            r.ticketsExpired++;
          }
          emitNotice(1 - i, i, r.lease.id, tid, 'lease_end', tick);
          r.lease = null;
        }
      }

      // 4. Deliver due appeal requests
      w = 0;
      for (let i = 0; i < requestQueue.length; i++) {
        const req = requestQueue[i];
        if (req.due === tick) handleRequest(req, tick);
        else requestQueue[w++] = req;
      }
      requestQueue.length = w;

      // 5. Upkeep, withdrawal, and reopening of tickets
      for (let i = 0; i < 2; i++) {
        const r = shores[i];
        if (!r.lease) continue;
        const reading = ownReading(r);
        const t = r.lease.ticket;

        if (t && t.state === 'live') {
          if (flags.payUpkeep && cfg.upkeepCost > 0) {
            if (r.store < cfg.upkeepCost) {
              t.state = 'lapsed';
              r.ticketsLapsed++;
              r.lease.lastTicketTick = tick;
              r.lease.lastTicketReading = reading;
            } else {
              r.store = clamp(r.store - cfg.upkeepCost, 0, MAX_STORE);
              r.upkeepPaid += cfg.upkeepCost;
              r.upkeepTicks++;
            }
          }

          if (t.state === 'live' && flags.canWithdraw && cfg.withdrawRate > 0) {
            const wTag = i === 0 ? 21 : 22;
            if (hash01(cfg.seed, tick, wTag) < cfg.withdrawRate) {
              t.state = 'withdrawn';
              t.announced = false;
              r.ticketsWithdrawn++;
              r.lease.lastTicketTick = tick;
              r.lease.lastTicketReading = reading;

              if (flags.announceWithdraw) {
                if (flags.payWithdraw && cfg.withdrawCost > 0) {
                  if (r.store >= cfg.withdrawCost) {
                    r.store = clamp(r.store - cfg.withdrawCost, 0, MAX_STORE);
                    r.withdrawCostPaid += cfg.withdrawCost;
                    r.withdrawalsAnnounced++;
                    t.announced = true;
                    emitNotice(1 - i, i, r.lease.id, t.id, 'withdrawn', tick);
                  } else {
                    r.withdrawalsUnfunded++;
                  }
                } else {
                  r.withdrawalsAnnounced++;
                  t.announced = true;
                  emitNotice(1 - i, i, r.lease.id, t.id, 'withdrawn', tick);
                }
              } else {
                r.withdrawalsSilent++;
              }
            }
          }
        } else if (r.lease.revisable && t && t.state !== 'live') {
          if (
            tick - r.lease.lastTicketTick >= REOPEN_GAP &&
            Math.abs(reading - r.lease.lastTicketReading) >= REOPEN_DELTA
          ) {
            if (r.store >= cfg.reopenCost) {
              r.store = clamp(r.store - cfg.reopenCost, 0, MAX_STORE);
              r.reopenCostPaid += cfg.reopenCost;
              const tid = ++r.lease.nextTicketId;
              r.lease.ticket = { id: tid, state: 'live', openedAt: tick, announced: false };
              r.ticketsOpened++;
              r.reopenings++;
              r.lease.lastTicketTick = tick;
              r.lease.lastTicketReading = reading;
              emitNotice(1 - i, i, r.lease.id, tid, 'open', tick);
            } else {
              r.reopeningsUnfunded++;
            }
          }
        }
      }

      // 6. Petitioner appeal decisions
      for (let i = 0; i < 2; i++) {
        const p = shores[i];
        if (!p.canPetition || cfg.petitionEvery <= 0) continue;
        if ((tick + p.petPhase) % cfg.petitionEvery !== 0) continue;
        const v = p.peerView;
        const inFlightSame = v.pendingReqLeaseId === v.leaseId && v.pendingReqTicketId === v.ticketId;
        if (v.state === 'live' && !inFlightSame) {
          if (p.store >= cfg.reqCost) {
            p.store = clamp(p.store - cfg.reqCost, 0, MAX_STORE);
            p.reqCostPaid += cfg.reqCost;
            p.reqsSent++;
            v.pendingReqLeaseId = v.leaseId;
            v.pendingReqTicketId = v.ticketId;
            emitRequest(1 - i, i, v.leaseId, v.ticketId, tick);
          } else {
            p.reqsUnfunded++;
          }
        }
      }

      // 7. Offering decisions
      for (let i = 0; i < 2; i++) {
        const p = shores[i];
        const r = shores[1 - i];
        if (p.offerEvery <= 0) continue;
        if ((tick + p.offerPhase) % p.offerEvery !== 0) continue;
        if (r.lease !== null) continue;
        if (p.store < CARGO_DRAW) {
          p.unfundedOffers++;
          continue;
        }
        const rRead = ownReading(r);
        if (rRead < FLOOR) {
          const dur = ticksToFloor(rRead, r.fallowTarget, r.fallowRate);
          const revTag = r.id === 0 ? 31 : 32;
          const rev = r.revisableProb >= 1 ? true : (r.revisableProb <= 0 ? false : hash01(cfg.seed, tick, revTag) < r.revisableProb);
          const lid = ++r.nextLeaseId;
          r.nosIssued++;
          r.lease = {
            id: lid,
            until: dur === Infinity ? Infinity : tick + dur,
            revisable: rev,
            nextTicketId: rev ? 1 : 0,
            ticket: rev ? { id: 1, state: 'live', openedAt: tick, announced: false } : null,
            lastTicketTick: tick,
            lastTicketReading: rRead
          };
          if (rev) {
            r.ticketsOpened++;
            emitNotice(p.id, r.id, lid, 1, 'open', tick);
          } else {
            r.nosSteadfast++;
            emitNotice(p.id, r.id, lid, 0, 'absent', tick);
          }
        } else {
          p.store = clamp(p.store - CARGO_DRAW, 0, MAX_STORE);
          p.cargoDrawPaid += CARGO_DRAW;
          p.cargoSown++;
          const cTag = p.id === 0 ? 11 : 12;
          const rooted = hash01(cfg.seed, tick, cTag) < r.store;
          cargoQueue.push({ from: p.id, to: r.id, rooted: rooted, due: tick + CARGO_LAT });
        }
      }

      // 8. Fallow relaxation
      for (let i = 0; i < 2; i++) {
        const r = shores[i];
        r.store = clamp(r.store + r.fallowRate * (r.fallowTarget - r.store), 0, MAX_STORE);
        if (r.lease && r.lease.ticket && r.lease.ticket.state === 'live') r.liveTicketTicks++;
        if (tick >= start50) r.sum50 += r.store;
      }

      if (keepSeries) {
        series.push({
          tick: tick,
          storeA: shores[0].store,
          storeB: shores[1].store,
          deltaA: shores[0].store - FLOOR,
          deltaB: shores[1].store - FLOOR,
          rateA: shores[0].store - prevA,
          rateB: shores[1].store - prevB,
          doorA: doorState(shores[0]),
          doorB: doorState(shores[1]),
          viewAofB: shores[0].peerView.state,
          viewBofA: shores[1].peerView.state,
          evtA: tickEvt[0],
          evtB: tickEvt[1]
        });
      }
    }

    const inFlightCargoFrom = [0, 0];
    for (let i = 0; i < cargoQueue.length; i++) inFlightCargoFrom[cargoQueue[i].from]++;
    const inFlightReqsFrom = [0, 0];
    for (let i = 0; i < requestQueue.length; i++) inFlightReqsFrom[requestQueue[i].from]++;

    const final50A = shores[0].sum50 / win50;
    const final50B = shores[1].sum50 / win50;
    const diff50 = final50A - final50B;

    function packShore(s, idx) {
      return {
        finalStore: s.store,
        final50: idx === 0 ? final50A : final50B,
        ready: s.store >= FLOOR,
        dead: s.store < DEAD_THRESHOLD,
        liveNow: (s.lease && s.lease.ticket && s.lease.ticket.state === 'live') ? 1 : 0,
        finalView: s.peerView.state,
        finalDoor: doorState(s),
        cargoSown: s.cargoSown,
        cargoRooted: s.cargoRooted,
        cargoRotted: s.cargoRotted,
        cargoInFlight: inFlightCargoFrom[idx],
        cargoDrawPaid: s.cargoDrawPaid,
        unfundedOffers: s.unfundedOffers,
        nosIssued: s.nosIssued,
        nosSteadfast: s.nosSteadfast,
        ticketsOpened: s.ticketsOpened,
        ticketsSpent: s.ticketsSpent,
        ticketsExpired: s.ticketsExpired,
        ticketsWithdrawn: s.ticketsWithdrawn,
        ticketsLapsed: s.ticketsLapsed,
        withdrawalsAnnounced: s.withdrawalsAnnounced,
        withdrawalsSilent: s.withdrawalsSilent,
        withdrawalsUnfunded: s.withdrawalsUnfunded,
        reopenings: s.reopenings,
        reopeningsUnfunded: s.reopeningsUnfunded,
        answersGiven: s.answersGiven,
        answersUnfunded: s.answersUnfunded,
        appealsOpened: s.appealsOpened,
        appealsAmended: s.appealsAmended,
        upkeepTicks: s.upkeepTicks,
        liveTicketTicks: s.liveTicketTicks,
        reqsSent: s.reqsSent,
        reqsInFlight: inFlightReqsFrom[idx],
        reqsUnfunded: s.reqsUnfunded,
        reqsCrossed: s.reqsCrossed,
        reqsHitSilent: s.reqsHitSilent,
        reqsHitLapsed: s.reqsHitLapsed,
        reqsMissedExpired: s.reqsMissedExpired,
        reqsMissedClosed: s.reqsMissedClosed,
        reqCostPaid: s.reqCostPaid,
        ansCostPaid: s.ansCostPaid,
        upkeepPaid: s.upkeepPaid,
        withdrawCostPaid: s.withdrawCostPaid,
        reopenCostPaid: s.reopenCostPaid,
        noticeCostPaid: s.upkeepPaid + s.withdrawCostPaid + s.reopenCostPaid
      };
    }

    const A = packShore(shores[0], 0);
    const B = packShore(shores[1], 1);

    return {
      mode: mode,
      config: cfg,
      flags: flags,
      series: series,
      A: A,
      B: B,
      pair: {
        meanFinal50: (final50A + final50B) / 2,
        split: Math.abs(diff50) > SPLIT_THRESHOLD,
        splitAHigh: diff50 > SPLIT_THRESHOLD,
        splitBHigh: diff50 < -SPLIT_THRESHOLD,
        drained: final50A < DRAINED_THRESHOLD || final50B < DRAINED_THRESHOLD,
        bothReady: A.ready && B.ready,
        deadCount: (A.dead ? 1 : 0) + (B.dead ? 1 : 0),
        cargoRooted: A.cargoRooted + B.cargoRooted,
        ticketsOpened: A.ticketsOpened + B.ticketsOpened,
        ticketsWithdrawn: A.ticketsWithdrawn + B.ticketsWithdrawn,
        ticketsLapsed: A.ticketsLapsed + B.ticketsLapsed,
        reqsSent: A.reqsSent + B.reqsSent,
        answersGiven: A.answersGiven + B.answersGiven,
        answersUnfunded: A.answersUnfunded + B.answersUnfunded,
        reqsCrossed: A.reqsCrossed + B.reqsCrossed,
        reqsHitSilent: A.reqsHitSilent + B.reqsHitSilent,
        reqsHitLapsed: A.reqsHitLapsed + B.reqsHitLapsed,
        reqCostPaid: A.reqCostPaid + B.reqCostPaid,
        noticeCostPaid: A.noticeCostPaid + B.noticeCostPaid
      }
    };
  }

  function runAll(rawCfg) {
    const cfg = normalizeConfig(rawCfg);
    const out = { config: cfg };
    MODES.forEach(function (m) {
      out[m] = runWorld(m, cfg, true);
    });
    return out;
  }

  function runBatch(rawCfg, count) {
    const cfg = normalizeConfig(rawCfg);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    MODES.forEach(function (m) {
      agg[m] = {
        mode: m,
        count: n,
        bothReady: 0,
        split: 0,
        drained: 0,
        deadPairs: 0,
        meanFinal50: 0,
        cargoRooted: 0,
        ticketsWithdrawn: 0,
        ticketsLapsed: 0,
        reqsSent: 0,
        answersGiven: 0,
        answersUnfunded: 0,
        reqsCrossed: 0,
        reqsHitSilent: 0,
        reqsHitLapsed: 0,
        reqCostPaid: 0,
        noticeCostPaid: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, cfg, { seed: cfg.seed + i * 7 });
      MODES.forEach(function (m) {
        const p = runWorld(m, c, false).pair;
        const a = agg[m];
        if (p.bothReady) a.bothReady++;
        if (p.split) a.split++;
        if (p.drained) a.drained++;
        if (p.deadCount > 0) a.deadPairs++;
        a.meanFinal50 += p.meanFinal50;
        a.cargoRooted += p.cargoRooted;
        a.ticketsWithdrawn += p.ticketsWithdrawn;
        a.ticketsLapsed += p.ticketsLapsed;
        a.reqsSent += p.reqsSent;
        a.answersGiven += p.answersGiven;
        a.answersUnfunded += p.answersUnfunded;
        a.reqsCrossed += p.reqsCrossed;
        a.reqsHitSilent += p.reqsHitSilent;
        a.reqsHitLapsed += p.reqsHitLapsed;
        a.reqCostPaid += p.reqCostPaid;
        a.noticeCostPaid += p.noticeCostPaid;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      a.avgFinal50 = a.meanFinal50 / n;
      a.avgRooted = a.cargoRooted / n;
      a.avgWithdrawn = a.ticketsWithdrawn / n;
      a.avgLapsed = a.ticketsLapsed / n;
      a.avgReqs = a.reqsSent / n;
      a.avgAns = a.answersGiven / n;
      a.avgUnfAns = a.answersUnfunded / n;
      a.avgCrossed = a.reqsCrossed / n;
      a.avgSilent = a.reqsHitSilent / n;
      a.avgHitLapsed = a.reqsHitLapsed / n;
      a.avgReqCost = a.reqCostPaid / n;
      a.avgNoticeCost = a.noticeCostPaid / n;
    });

    return { config: cfg, count: n, modes: agg };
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
    REOPEN_GAP: REOPEN_GAP,
    REOPEN_DELTA: REOPEN_DELTA,
    MODES: MODES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    hash01: hash01,
    normalizeConfig: normalizeConfig,
    ticksToFloor: ticksToFloor,
    expectedReceiverDelta: expectedReceiverDelta,
    runWorld: runWorld,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.NoticeModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
