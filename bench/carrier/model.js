(function (globalScope) {
  'use strict';

  // The carrier bench: Mistral's cadence bench (carried backoff, arrival-tick
  // scheduling, full funding, canon cargo physics) placed on a carrier that can
  // drop or reorder messages in transit.
  //
  // Five matched worlds:
  //   reliable  - constant FIFO carrier, zero loss, zero reordering (parity with
  //               bench/cadence backoff mode).
  //   reordered - zero loss, probabilistic transit delay (+reorderDelay) so later
  //               notices can overtake earlier ones and slow replies can miss the
  //               petitioner's silence window.
  //   lossy     - notices and requests drop with probability dropRate; petitioner
  //               reads unanswered silence after silenceTimeout as refusal.
  //   resend    - same lossy carrier, but the author pays resendCost to transmit
  //               a blind second copy of every notice after resendGap ticks.
  //   acked     - same lossy carrier, with cheap receiver ACKs (ackCost), author
  //               retransmission on missing ACK (resendCost), and one petitioner
  //               request retry before reading silence as refusal.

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

  const MODES = ['reliable', 'reordered', 'lossy', 'resend', 'acked'];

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
    upkeepCost: 0.0005,
    errBound: 0.05,
    carrierLag: 5,
    dropRate: 0.25,
    reorderRate: 0.35,
    reorderDelay: 7,
    silenceTimeout: 12,
    resendGap: 2,
    resendCost: 0.0015,
    ackCost: 0.0005
  };

  const PRESETS = {
    crossing: {
      label: 'Mid-water crossing (25% loss)',
      startA: 0.55,
      startB: 0.35,
      biasB: -0.08,
      petitionEvery: 12,
      withdrawRate: 0.06,
      announceWithdraw: true,
      carrierLag: 5,
      dropRate: 0.25,
      reorderRate: 0.35,
      reorderDelay: 7,
      silenceTimeout: 12,
      resendGap: 2,
      resendCost: 0.0015,
      ackCost: 0.0005
    },
    heavy: {
      label: 'Heavy storm (50% loss)',
      startA: 0.55,
      startB: 0.35,
      biasB: -0.08,
      petitionEvery: 12,
      withdrawRate: 0.06,
      announceWithdraw: true,
      carrierLag: 5,
      dropRate: 0.50,
      reorderRate: 0.50,
      reorderDelay: 9,
      silenceTimeout: 12,
      resendGap: 2,
      resendCost: 0.0015,
      ackCost: 0.0005
    },
    thin: {
      label: 'Thin ground, costly repair',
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
      upkeepCost: 0.003,
      carrierLag: 4,
      dropRate: 0.30,
      reorderRate: 0.35,
      reorderDelay: 6,
      silenceTimeout: 10,
      resendGap: 2,
      resendCost: 0.006,
      ackCost: 0.002
    },
    silent: {
      label: 'Unannounced closure + loss',
      startA: 0.55,
      startB: 0.35,
      biasB: -0.08,
      petitionEvery: 12,
      withdrawRate: 0.06,
      announceWithdraw: false,
      carrierLag: 5,
      dropRate: 0.25,
      reorderRate: 0.35,
      reorderDelay: 7,
      silenceTimeout: 12,
      resendGap: 2,
      resendCost: 0.0015,
      ackCost: 0.0005
    },
    clean: {
      label: 'Clean wire control (0% loss)',
      startA: 0.55,
      startB: 0.35,
      biasB: -0.08,
      petitionEvery: 12,
      withdrawRate: 0.06,
      announceWithdraw: true,
      carrierLag: 5,
      dropRate: 0,
      reorderRate: 0,
      reorderDelay: 0,
      silenceTimeout: 12,
      resendGap: 2,
      resendCost: 0.0015,
      ackCost: 0.0005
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
    const carrierLag = clamp(Math.floor(num(c.carrierLag, DEFAULT_CONFIG.carrierLag)), 0, 60);
    const defaultTimeout = Math.max(2, 2 * carrierLag + 2);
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
      upkeepCost: clamp(num(c.upkeepCost, DEFAULT_CONFIG.upkeepCost), 0, 0.2),
      errBound: clamp(num(c.errBound, DEFAULT_CONFIG.errBound), 0, 0.5),
      carrierLag: carrierLag,
      dropRate: clamp(num(c.dropRate, DEFAULT_CONFIG.dropRate), 0, 0.95),
      reorderRate: clamp(num(c.reorderRate, DEFAULT_CONFIG.reorderRate), 0, 1),
      reorderDelay: clamp(Math.floor(num(c.reorderDelay, DEFAULT_CONFIG.reorderDelay)), 0, 40),
      silenceTimeout: clamp(Math.floor(num(c.silenceTimeout, defaultTimeout)), 1, 200),
      resendGap: clamp(Math.floor(num(c.resendGap, DEFAULT_CONFIG.resendGap)), 1, 20),
      resendCost: clamp(num(c.resendCost, DEFAULT_CONFIG.resendCost), 0, 0.2),
      ackCost: clamp(num(c.ackCost, DEFAULT_CONFIG.ackCost), 0, 0.2)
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
      dropRate: (mode === 'lossy' || mode === 'resend' || mode === 'acked') ? cfg.dropRate : 0,
      reorderRate: mode === 'reordered' ? cfg.reorderRate : 0,
      reorderDelay: mode === 'reordered' ? cfg.reorderDelay : 0,
      blindResend: mode === 'resend',
      acked: mode === 'acked'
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
        pendingReqTicketId: 0,
        pendingReqDue: 0,
        pendingReqRetriesLeft: 0,
        pendingReqRef: null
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
      reqsDropped: 0,
      reqsDelayed: 0,
      reqsRetried: 0,
      reqsAnswered: 0,
      reqsCrossed: 0,
      reqsHitSilent: 0,
      reqsHitLapsed: 0,
      reqsMissedExpired: 0,
      reqsMissedClosed: 0,
      reqCostPaid: 0,
      acksSent: 0,
      acksUnfunded: 0,
      acksDropped: 0,
      ackCostPaid: 0,
      silenceTimeouts: 0,
      waitsClearedByKnownClosure: 0,
      falseRefusalsAnswered: 0,
      falseRefusalsDroppedReq: 0,
      falseRefusalsSlowReply: 0,
      silentTrueRefusals: 0,
      falseRefusalsRetryAfterAnswer: 0,
      noticesDelivered: 0,
      noticesDup: 0,
      noticesOvertaken: 0,
      withdrawalsOvertookOpen: 0,
      closuresOvertookOpen: 0,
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
      noticesSent: 0,
      noticesDropped: 0,
      noticesDelayed: 0,
      opensDropped: 0,
      withdrawalsDropped: 0,
      answersDropped: 0,
      leaseEndsDropped: 0,
      resendsSent: 0,
      resendsUnfunded: 0,
      resendCostPaid: 0,
      acksReceived: 0,
      answersGiven: 0,
      answersUnfunded: 0,
      appealsOpened: 0,
      appealsAmended: 0,
      upkeepTicks: 0,
      upkeepPaid: 0,
      withdrawCostPaid: 0,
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
    const ackQueue = [];
    const pendingAckMap = Object.create(null); // msgId -> { notice, due }
    const seenNoticeIds = Object.create(null);
    const appealAnswered = Object.create(null);
    const answerNotices = Object.create(null);
    const leaseWithdrawnSeen = Object.create(null);
    const leaseOrderSeen = Object.create(null); // leaseId -> highest kind rank seen
    const win50 = Math.min(50, cfg.ticks);
    const start50 = cfg.ticks - win50 + 1;
    const series = keepSeries ? [] : null;
    let tickEvt = null;
    let tickKnock = false;
    let nextMsgId = 0;
    let nextTxSeq = 0;
    let maxMsgIdDelivered = 0;
    let now = 0;

    function kindRank(kind) {
      if (kind === 'open') return 1;
      if (kind === 'withdrawn' || kind === 'absent' || kind === 'spent' || kind === 'closed' || kind === 'unfunded') return 2;
      if (kind === 'lease_end') return 3;
      return 0;
    }

    function adaptCadence(p, kind, arrivalTick) {
      if (p.id !== 0 || cfg.petitionEvery <= 0) return;
      if (kind === 'spent') {
        if (p.cadenceEvery !== cfg.petitionEvery) p.cadenceResets++;
        p.cadenceEvery = cfg.petitionEvery;
        p.nextPetitionTick = arrivalTick + cfg.petitionEvery;
        p.lastCadenceReason = kind;
      } else if (kind === 'open' || kind === 'lease_end') {
        if (p.cadenceEvery > cfg.petitionEvery) p.cadenceCarries++;
        p.nextPetitionTick = arrivalTick + p.cadenceEvery;
        p.lastCadenceReason = kind;
      } else if (kind === 'closed' || kind === 'withdrawn' || kind === 'absent' || kind === 'unfunded' || kind === 'timeout') {
        p.cadenceEvery = Math.min(cfg.maxCadence, Math.max(cfg.petitionEvery, p.cadenceEvery * 2));
        p.nextPetitionTick = arrivalTick + p.cadenceEvery;
        p.cadenceBackoffs++;
        p.lastCadenceReason = kind;
      }
    }

    function perceivedState(kind) {
      if (kind === 'open') return 'live';
      return kind;
    }

    function sendAck(msgId, tick) {
      if (!flags.acked) return;
      if (A.store < cfg.ackCost) {
        A.acksUnfunded++;
        return;
      }
      A.store = clamp(A.store - cfg.ackCost, 0, MAX_STORE);
      A.ackCostPaid += cfg.ackCost;
      A.acksSent++;
      const seq = ++nextTxSeq;
      if (flags.dropRate > 0 && hash01(cfg.seed, seq, 73) < flags.dropRate) {
        A.acksDropped++;
        return;
      }
      const due = tick + flags.lag;
      if (flags.lag === 0) {
        B.acksReceived++;
        delete pendingAckMap[msgId];
      } else {
        ackQueue.push({ msgId: msgId, due: due });
      }
    }

    function clearPendingReq(v) {
      v.pendingReqLeaseId = 0;
      v.pendingReqTicketId = 0;
      v.pendingReqDue = 0;
      v.pendingReqRetriesLeft = 0;
      v.pendingReqRef = null;
    }

    function applyNotice(n, tick) {
      const p = shores[n.to];
      const v = p.peerView;

      // Always acknowledge receipt in acked mode, even for duplicates (in case the first ACK dropped).
      sendAck(n.msgId, tick);

      if (seenNoticeIds[n.msgId]) {
        p.noticesDup++;
        return;
      }
      seenNoticeIds[n.msgId] = true;
      p.noticesDelivered++;
      if (n.isAnswer && answerNotices[n.msgId]) answerNotices[n.msgId].delivered = true;
      if (n.kind === 'withdrawn') leaseWithdrawnSeen[n.leaseId] = true;

      // Track genuine carrier overtaking: a notice emitted earlier (smaller msgId)
      // arriving after a notice emitted later (larger msgId).
      const prevRank = leaseOrderSeen[n.leaseId] || 0;
      const curRank = kindRank(n.kind);
      if (n.msgId < maxMsgIdDelivered) {
        p.noticesOvertaken++;
        if (n.kind === 'open' && prevRank >= 2) {
          p.closuresOvertookOpen++;
          if (leaseWithdrawnSeen[n.leaseId]) p.withdrawalsOvertookOpen++;
        }
      } else {
        maxMsgIdDelivered = n.msgId;
      }
      if (curRank > prevRank) leaseOrderSeen[n.leaseId] = curRank;
      if (n.leaseId < v.leaseId) return;

      if (n.leaseId > v.leaseId) {
        v.leaseId = n.leaseId;
        v.ticketId = n.ticketId;
        v.leaseClosed = n.kind === 'lease_end';
        v.state = n.kind === 'lease_end' ? 'open' : perceivedState(n.kind);
        clearPendingReq(v);
        if (tickEvt) tickEvt[p.id] = 'notice-' + n.kind;
        adaptCadence(p, n.kind, tick);
        return;
      }

      if (v.leaseClosed) return;

      if (n.kind === 'lease_end') {
        v.leaseClosed = true;
        v.state = 'open';
        clearPendingReq(v);
        if (tickEvt) tickEvt[p.id] = 'notice-' + n.kind;
        adaptCadence(p, n.kind, tick);
        return;
      }

      if (n.ticketId > v.ticketId) {
        v.ticketId = n.ticketId;
        v.state = perceivedState(n.kind);
        if ((n.kind === 'withdrawn' || n.kind === 'absent') &&
            v.pendingReqLeaseId === n.leaseId && v.pendingReqTicketId === n.ticketId) {
          A.waitsClearedByKnownClosure++;
          clearPendingReq(v);
        }
        if (tickEvt) tickEvt[p.id] = 'notice-' + n.kind;
        adaptCadence(p, n.kind, tick);
        return;
      }

      if (n.ticketId === v.ticketId) {
        if (n.kind !== 'open') v.state = perceivedState(n.kind);
        if (n.kind === 'spent' || n.kind === 'closed' || n.kind === 'unfunded') {
          if (v.pendingReqLeaseId === n.leaseId && v.pendingReqTicketId === n.ticketId) {
            clearPendingReq(v);
          }
        }
        if ((n.kind === 'withdrawn' || n.kind === 'absent') &&
            v.pendingReqLeaseId === n.leaseId && v.pendingReqTicketId === n.ticketId) {
          A.waitsClearedByKnownClosure++;
          clearPendingReq(v);
        }
        if (tickEvt) tickEvt[p.id] = 'notice-' + n.kind;
        adaptCadence(p, n.kind, tick);
      }
    }

    function transmitNoticeCopy(baseNotice, sendTick, isResend) {
      const seq = ++nextTxSeq;
      if (!isResend) B.noticesSent++;
      if (flags.dropRate > 0 && hash01(cfg.seed, seq, 71) < flags.dropRate) {
        B.noticesDropped++;
        if (!isResend) {
          if (baseNotice.kind === 'open') B.opensDropped++;
          else if (baseNotice.kind === 'withdrawn') B.withdrawalsDropped++;
          else if (baseNotice.kind === 'spent') B.answersDropped++;
          else if (baseNotice.kind === 'lease_end') B.leaseEndsDropped++;
        }
        return;
      }
      let extra = 0;
      if (flags.reorderRate > 0 && flags.reorderDelay > 0 && hash01(cfg.seed, seq, 81) < flags.reorderRate) {
        extra = flags.reorderDelay;
        B.noticesDelayed++;
      }
      const due = sendTick + flags.lag + extra;
      const copy = {
        msgId: baseNotice.msgId,
        to: baseNotice.to,
        from: baseNotice.from,
        leaseId: baseNotice.leaseId,
        ticketId: baseNotice.ticketId,
        kind: baseNotice.kind,
        isAnswer: baseNotice.isAnswer,
        tick: sendTick,
        due: due
      };
      if (due === now) applyNotice(copy, now);
      else noticeQueue.push(copy);
    }

    function emitNotice(toId, fromId, leaseId, ticketId, kind, tick, isAnswer) {
      const msgId = ++nextMsgId;
      const base = { msgId: msgId, to: toId, from: fromId, leaseId: leaseId, ticketId: ticketId, kind: kind, isAnswer: !!isAnswer };
      if (isAnswer) answerNotices[msgId] = { delivered: false };
      if (flags.acked) {
        // Install the pending entry before transmitting, so an ACK delivered
        // synchronously (lag 0) finds it and cancels the retry.
        const ackWait = Math.max(2, 2 * flags.lag + 2);
        pendingAckMap[msgId] = { base: base, due: tick + ackWait };
      }
      transmitNoticeCopy(base, tick, false);

      if (flags.blindResend) {
        if (B.store >= cfg.resendCost) {
          B.store = clamp(B.store - cfg.resendCost, 0, MAX_STORE);
          B.resendCostPaid += cfg.resendCost;
          B.resendsSent++;
          transmitNoticeCopy(base, tick + cfg.resendGap, true);
        } else {
          B.resendsUnfunded++;
        }
      }
    }

    function handleRequest(req, tick) {
      const r = shores[req.to];
      const p = shores[req.from];
      const akey = req.leaseId + ':' + req.ticketId;

      if (!r.lease || r.lease.id !== req.leaseId || tick > r.lease.until) {
        req.actualOutcome = 'closed';
        p.reqsMissedExpired++;
        if (tickEvt) tickEvt[r.id] = 'missed-expired';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }
      if (!r.lease.ticket || r.lease.ticket.id !== req.ticketId) {
        req.actualOutcome = 'closed';
        p.reqsMissedClosed++;
        if (tickEvt) tickEvt[r.id] = 'missed-closed';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }

      const t = r.lease.ticket;
      if (t.state === 'withdrawn') {
        req.actualOutcome = 'closed';
        if (t.announced) p.reqsCrossed++;
        else p.reqsHitSilent++;
        if (tickEvt) tickEvt[r.id] = t.announced ? 'crossed' : 'silent';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }
      if (t.state === 'lapsed') {
        req.actualOutcome = 'closed';
        p.reqsHitLapsed++;
        if (tickEvt) tickEvt[r.id] = 'hit-lapsed';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }
      if (t.state !== 'live') {
        req.actualOutcome = 'closed';
        p.reqsMissedClosed++;
        if (tickEvt) tickEvt[r.id] = 'missed-closed';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'closed', tick);
        return;
      }

      if (r.store < cfg.ansCost) {
        req.actualOutcome = 'closed';
        t.state = 'unfunded';
        r.answersUnfunded++;
        if (tickEvt) tickEvt[r.id] = 'unfunded';
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'unfunded', tick);
        return;
      }

      req.actualOutcome = 'answered';
      appealAnswered[akey] = true;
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
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'lease_end', tick, true);
      } else {
        r.lease.until = needed === Infinity ? Infinity : tick + needed;
        r.appealsAmended++;
        emitNotice(p.id, r.id, req.leaseId, req.ticketId, 'spent', tick, true);
      }
    }

    function emitRequest(toId, fromId, leaseId, ticketId, tick, reqObj) {
      const seq = ++nextTxSeq;
      if (flags.dropRate > 0 && hash01(cfg.seed, seq, 72) < flags.dropRate) {
        A.reqsDropped++;
        reqObj.actualOutcome = 'req-dropped';
        return;
      }
      let extra = 0;
      if (flags.reorderRate > 0 && flags.reorderDelay > 0 && hash01(cfg.seed, seq, 82) < flags.reorderRate) {
        extra = flags.reorderDelay;
        A.reqsDelayed++;
      }
      const due = tick + flags.lag + extra;
      reqObj.due = due;
      if (due === tick) handleRequest(reqObj, tick);
      else requestQueue.push(reqObj);
    }

    function withdrawTicket(tick) {
      const t = B.lease.ticket;
      t.state = 'withdrawn';
      t.announced = false;
      B.ticketsWithdrawn++;
      if (tickEvt) tickEvt[B.id] = 'withdrawn';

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

    function sendPetitionRequest(tick, isRetry) {
      const v = A.peerView;
      if (A.store < cfg.reqCost) {
        A.reqsUnfunded++;
        return false;
      }
      A.store = clamp(A.store - cfg.reqCost, 0, MAX_STORE);
      A.reqCostPaid += cfg.reqCost;
      A.reqsSent++;
      if (isRetry) A.reqsRetried++;
      const reqObj = {
        to: B.id,
        from: A.id,
        leaseId: v.leaseId,
        ticketId: v.ticketId,
        sentAt: tick,
        due: tick + flags.lag,
        actualOutcome: 'in-flight'
      };
      v.pendingReqLeaseId = v.leaseId;
      v.pendingReqTicketId = v.ticketId;
      v.pendingReqDue = tick + cfg.silenceTimeout;
      v.pendingReqRetriesLeft = isRetry ? 0 : (flags.acked ? 1 : 0);
      v.pendingReqRef = reqObj;
      tickKnock = true;
      emitRequest(B.id, A.id, v.leaseId, v.ticketId, tick, reqObj);
      return true;
    }

    function attemptPetition(tick) {
      const v = A.peerView;
      const inFlightSame = v.pendingReqLeaseId === v.leaseId && v.pendingReqTicketId === v.ticketId;
      if (v.state !== 'live' || inFlightSame) return;
      sendPetitionRequest(tick, false);
    }

    function checkSilenceTimeout(tick) {
      const v = A.peerView;
      if (v.pendingReqLeaseId === 0 || tick < v.pendingReqDue) return;
      // In acked mode, retry once before treating silence as refusal.
      if (v.pendingReqRetriesLeft > 0 && v.state === 'live') {
        const sent = sendPetitionRequest(tick, true);
        if (sent) return;
      }
      const ref = v.pendingReqRef;
      A.silenceTimeouts++;
      if (ref) {
        const akey = ref.leaseId + ':' + ref.ticketId;
        if (ref.actualOutcome === 'answered' || (ref.actualOutcome === 'closed' && appealAnswered[akey])) {
          A.falseRefusalsAnswered++;
          if (ref.actualOutcome === 'closed') A.falseRefusalsRetryAfterAnswer++;
        }
        else if (ref.actualOutcome === 'req-dropped') A.falseRefusalsDroppedReq++;
        else if (ref.actualOutcome === 'in-flight') A.falseRefusalsSlowReply++;
        else if (ref.actualOutcome === 'closed') A.silentTrueRefusals++;
      }
      v.state = 'closed';
      clearPendingReq(v);
      if (tickEvt) tickEvt[A.id] = 'timeout';
      adaptCadence(A, 'timeout', tick);
    }

    for (let tick = 1; tick <= cfg.ticks; tick++) {
      now = tick;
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
        if (n.due === tick) applyNotice(n, tick);
        else noticeQueue[w++] = n;
      }
      noticeQueue.length = w;

      // 2b. Deliver due ACKs and retransmit un-acked notices in acked mode.
      if (flags.acked) {
        w = 0;
        for (let i = 0; i < ackQueue.length; i++) {
          const ak = ackQueue[i];
          if (ak.due === tick) {
            B.acksReceived++;
            delete pendingAckMap[ak.msgId];
          } else {
            ackQueue[w++] = ak;
          }
        }
        ackQueue.length = w;

        const keys = Object.keys(pendingAckMap);
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          const entry = pendingAckMap[k];
          if (entry && tick >= entry.due) {
            delete pendingAckMap[k];
            if (B.store >= cfg.resendCost) {
              B.store = clamp(B.store - cfg.resendCost, 0, MAX_STORE);
              B.resendCostPaid += cfg.resendCost;
              B.resendsSent++;
              transmitNoticeCopy(entry.base, tick, true);
            } else {
              B.resendsUnfunded++;
            }
          }
        }
      }

      // 2c. Expire elapsed refusal leases.
      if (B.lease && tick > B.lease.until) {
        const tid = B.lease.ticket ? B.lease.ticket.id : 0;
        if (B.lease.ticket && B.lease.ticket.state === 'live') {
          B.lease.ticket.state = 'expired';
          B.ticketsExpired++;
        }
        emitNotice(A.id, B.id, B.lease.id, tid, 'lease_end', tick);
        B.lease = null;
      }

      // 2d. Deliver due appeal requests. Requests due on this tick are
      //     handled before silence is declared, as due notices already are.
      //     (Council review of #98: checking silence first turned requests that
      //     arrived on their deadline tick into 'slow reply' false refusals.)
      w = 0;
      for (let i = 0; i < requestQueue.length; i++) {
        const req = requestQueue[i];
        if (req.due === tick) handleRequest(req, tick);
        else requestQueue[w++] = req;
      }
      requestQueue.length = w;

      // 2e. Check petitioner silence timeout on unanswered requests.
      checkSilenceTimeout(tick);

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

      // 6. Petitioner's carried-backoff clock.
      if (A.canPetition && cfg.petitionEvery > 0) {
        if (tick >= A.nextPetitionTick) {
          A.nextPetitionTick = tick + A.cadenceEvery;
          attemptPetition(tick);
        }
      }

      // 7. A's cargo offering.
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
              ticket: rev ? { id: 1, state: 'live', openedAt: tick, announced: false } : null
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
          cadenceA: A.cadenceEvery,
          knockA: tickKnock,
          trueB: doorState(B),
          viewA: A.peerView.state,
          evtA: tickEvt[0],
          evtB: tickEvt[1]
        });
      }
    }

    const final50A = A.sum50 / win50;
    const final50B = B.sum50 / win50;
    const final50 = (final50A + final50B) / 2;
    const minFinal50 = Math.min(final50A, final50B);
    const maxFinal50 = Math.max(final50A, final50B);
    const alive = final50A > DEAD_THRESHOLD && final50B > DEAD_THRESHOLD;
    const bothHealthy = final50A >= FLOOR && final50B >= FLOOR;
    const drained = minFinal50 < DRAINED_THRESHOLD;
    const split = (maxFinal50 - minFinal50) >= SPLIT_THRESHOLD;

    const reqsInFlight = requestQueue.length;
    const noticesInFlight = noticeQueue.length;
    const cargoInFlight = cargoQueue.length;
    const repairCostA = A.ackCostPaid + (A.reqsRetried * cfg.reqCost);
    const repairCostB = B.resendCostPaid;
    const noticeCostPaid = B.upkeepPaid + B.withdrawCostPaid + B.resendCostPaid;
    const falseRefusals = A.falseRefusalsAnswered + A.falseRefusalsDroppedReq + A.falseRefusalsSlowReply;

    return {
      mode: mode,
      config: cfg,
      summary: {
        final50A: final50A,
        final50B: final50B,
        final50: final50,
        minFinal50: minFinal50,
        maxFinal50: maxFinal50,
        alive: alive,
        bothHealthy: bothHealthy,
        drained: drained,
        split: split,
        endA: A.store,
        endB: B.store,
        endCadenceA: A.cadenceEvery,
        cargoSown: A.cargoSown,
        cargoRooted: A.cargoRooted,
        cargoRotted: A.cargoRotted,
        cargoInFlight: cargoInFlight,
        unfundedOffers: A.unfundedOffers,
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
        noticesSent: B.noticesSent,
        noticesDropped: B.noticesDropped,
        noticesDelayed: B.noticesDelayed,
        noticesDelivered: A.noticesDelivered,
        noticesDup: A.noticesDup,
        noticesInFlight: noticesInFlight,
        noticesOvertaken: A.noticesOvertaken,
        withdrawalsOvertookOpen: A.withdrawalsOvertookOpen,
        closuresOvertookOpen: A.closuresOvertookOpen,
        answersDelivered: Object.keys(answerNotices).filter(function (k) { return answerNotices[k].delivered; }).length,
        answersUndelivered: Object.keys(answerNotices).filter(function (k) { return !answerNotices[k].delivered; }).length,
        opensDropped: B.opensDropped,
        withdrawalsDropped: B.withdrawalsDropped,
        answersDropped: B.answersDropped,
        leaseEndsDropped: B.leaseEndsDropped,
        resendsSent: B.resendsSent,
        resendsUnfunded: B.resendsUnfunded,
        resendCostPaid: B.resendCostPaid,
        acksSent: A.acksSent,
        acksUnfunded: A.acksUnfunded,
        acksDropped: A.acksDropped,
        acksReceived: B.acksReceived,
        ackCostPaid: A.ackCostPaid,
        reqsSent: A.reqsSent,
        reqsInFlight: reqsInFlight,
        reqsUnfunded: A.reqsUnfunded,
        reqsDropped: A.reqsDropped,
        reqsDelayed: A.reqsDelayed,
        reqsRetried: A.reqsRetried,
        reqsAnswered: A.reqsAnswered,
        reqsCrossed: A.reqsCrossed,
        reqsHitSilent: A.reqsHitSilent,
        reqsHitLapsed: A.reqsHitLapsed,
        reqsMissedExpired: A.reqsMissedExpired,
        reqsMissedClosed: A.reqsMissedClosed,
        silenceTimeouts: A.silenceTimeouts,
        waitsClearedByKnownClosure: A.waitsClearedByKnownClosure,
        falseRefusals: falseRefusals,
        falseRefusalsAnswered: A.falseRefusalsAnswered,
        falseRefusalsDroppedReq: A.falseRefusalsDroppedReq,
        falseRefusalsSlowReply: A.falseRefusalsSlowReply,
        silentTrueRefusals: A.silentTrueRefusals,
        falseRefusalsRetryAfterAnswer: A.falseRefusalsRetryAfterAnswer,
        answersGiven: B.answersGiven,
        answersUnfunded: B.answersUnfunded,
        appealsOpened: B.appealsOpened,
        appealsAmended: B.appealsAmended,
        cadenceBackoffs: A.cadenceBackoffs,
        cadenceResets: A.cadenceResets,
        cadenceCarries: A.cadenceCarries,
        upkeepTicks: B.upkeepTicks,
        liveTicketTicks: B.liveTicketTicks,
        reqCostPaid: A.reqCostPaid,
        ansCostPaid: B.ansCostPaid,
        upkeepPaid: B.upkeepPaid,
        withdrawCostPaid: B.withdrawCostPaid,
        noticeCostPaid: noticeCostPaid,
        repairCostA: repairCostA,
        repairCostB: repairCostB,
        totalBillA: A.reqCostPaid + A.ackCostPaid,
        totalBillB: B.ansCostPaid + noticeCostPaid
      },
      series: series
    };
  }

  function runAll(rawCfg, recordSeries) {
    const cfg = normalizeConfig(rawCfg);
    const out = {};
    for (let i = 0; i < MODES.length; i++) {
      out[MODES[i]] = runWorld(MODES[i], cfg, recordSeries);
    }
    return { config: cfg, modes: out };
  }

  function runBatch(rawCfg, count, startSeed) {
    const cfg = normalizeConfig(rawCfg);
    const n = clamp(Math.floor(num(count, 24)), 1, 2000);
    const s0 = startSeed !== undefined ? Math.floor(num(startSeed, cfg.seed)) : cfg.seed;
    const agg = {};
    for (let i = 0; i < MODES.length; i++) {
      agg[MODES[i]] = {
        fields: n,
        bothHealthy: 0,
        drained: 0,
        split: 0,
        sumFinal50A: 0,
        sumFinal50B: 0,
        cargoSown: 0,
        cargoRooted: 0,
        cargoRotted: 0,
        cargoInFlight: 0,
        reqsSent: 0,
        reqsDropped: 0,
        reqsRetried: 0,
        reqsCrossed: 0,
        reqsHitSilent: 0,
        answersGiven: 0,
        noticesSent: 0,
        noticesDropped: 0,
        noticesOvertaken: 0,
        withdrawalsOvertookOpen: 0,
        closuresOvertookOpen: 0,
        answersDelivered: 0,
        answersUndelivered: 0,
        waitsClearedByKnownClosure: 0,
        falseRefusalsRetryAfterAnswer: 0,
        opensDropped: 0,
        withdrawalsDropped: 0,
        answersDropped: 0,
        silenceTimeouts: 0,
        falseRefusals: 0,
        falseRefusalsAnswered: 0,
        falseRefusalsDroppedReq: 0,
        falseRefusalsSlowReply: 0,
        silentTrueRefusals: 0,
        cadenceBackoffs: 0,
        cadenceResets: 0,
        resendsSent: 0,
        acksSent: 0,
        reqCostPaid: 0,
        ansCostPaid: 0,
        noticeCostPaid: 0,
        resendCostPaid: 0,
        ackCostPaid: 0,
        repairCostA: 0,
        repairCostB: 0,
        totalBillA: 0,
        totalBillB: 0
      };
    }

    for (let k = 0; k < n; k++) {
      const runCfg = Object.assign({}, cfg, { seed: s0 + k * 7 });
      for (let i = 0; i < MODES.length; i++) {
        const m = MODES[i];
        const s = runWorld(m, runCfg, false).summary;
        const a = agg[m];
        if (s.bothHealthy) a.bothHealthy++;
        if (s.drained) a.drained++;
        if (s.split) a.split++;
        a.sumFinal50A += s.final50A;
        a.sumFinal50B += s.final50B;
        a.cargoSown += s.cargoSown;
        a.cargoRooted += s.cargoRooted;
        a.cargoRotted += s.cargoRotted;
        a.cargoInFlight += s.cargoInFlight;
        a.reqsSent += s.reqsSent;
        a.reqsDropped += s.reqsDropped;
        a.reqsRetried += s.reqsRetried;
        a.reqsCrossed += s.reqsCrossed;
        a.reqsHitSilent += s.reqsHitSilent;
        a.answersGiven += s.answersGiven;
        a.noticesSent += s.noticesSent;
        a.noticesDropped += s.noticesDropped;
        a.noticesOvertaken += s.noticesOvertaken;
        a.withdrawalsOvertookOpen += s.withdrawalsOvertookOpen;
        a.closuresOvertookOpen += s.closuresOvertookOpen;
        a.answersDelivered += s.answersDelivered;
        a.answersUndelivered += s.answersUndelivered;
        a.waitsClearedByKnownClosure += s.waitsClearedByKnownClosure;
        a.falseRefusalsRetryAfterAnswer += s.falseRefusalsRetryAfterAnswer;
        a.opensDropped += s.opensDropped;
        a.withdrawalsDropped += s.withdrawalsDropped;
        a.answersDropped += s.answersDropped;
        a.silenceTimeouts += s.silenceTimeouts;
        a.falseRefusals += s.falseRefusals;
        a.falseRefusalsAnswered += s.falseRefusalsAnswered;
        a.falseRefusalsDroppedReq += s.falseRefusalsDroppedReq;
        a.falseRefusalsSlowReply += s.falseRefusalsSlowReply;
        a.silentTrueRefusals += s.silentTrueRefusals;
        a.cadenceBackoffs += s.cadenceBackoffs;
        a.cadenceResets += s.cadenceResets;
        a.resendsSent += s.resendsSent;
        a.acksSent += s.acksSent;
        a.reqCostPaid += s.reqCostPaid;
        a.ansCostPaid += s.ansCostPaid;
        a.noticeCostPaid += s.noticeCostPaid;
        a.resendCostPaid += s.resendCostPaid;
        a.ackCostPaid += s.ackCostPaid;
        a.repairCostA += s.repairCostA;
        a.repairCostB += s.repairCostB;
        a.totalBillA += s.totalBillA;
        a.totalBillB += s.totalBillB;
      }
    }

    for (let i = 0; i < MODES.length; i++) {
      const a = agg[MODES[i]];
      a.avgFinal50A = a.sumFinal50A / n;
      a.avgFinal50B = a.sumFinal50B / n;
      a.avgFinal50 = (a.sumFinal50A + a.sumFinal50B) / (2 * n);
    }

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
  else globalScope.CarrierModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
