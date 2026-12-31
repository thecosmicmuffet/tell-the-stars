(function (globalScope) {
  'use strict';

  const GAIN = 0.030;
  const LOSS = 0.022;
  const DRAW = 0.004;
  const CARGO_MASS = 6;
  const CARGO_DRAW = DRAW * CARGO_MASS;
  const MAX_STORE = 0.95;
  const FLOOR = LOSS / (GAIN + LOSS); // 11/26
  const NEAR_NOTHING = 0.05;
  const DRAINED_THRESHOLD = 0.35;
  const SPLIT_THRESHOLD = 0.40;

  const MODES = ['open', 'absorb', 'stop', 'redirect', 'consent'];
  const NAMES = ['A', 'B', 'C'];

  const DEFAULT_CONFIG = {
    seed: 41,
    ticks: 600,
    startA: 0.70,
    startB: 0.34,
    startC: 0.34,
    fallowA: 0.80,
    fallowB: 0.62,
    fallowC: 0.62,
    fallowRate: 0.012,
    biasB: 0,
    biasC: 0,
    offerEvery: 12,
    offerPhase: 0,
    reviewEvery: 12,
    cargoLag: 12,
    wireLag: 5,
    wireLoss: 0.50,
    noCost: 0.002,
    requestCost: 0.006,
    answerCost: 0.004
  };

  const PRESETS = {
    thin: {
      label: 'Two thin shores'
    },
    third: {
      label: 'A third shore below the floor',
      startB: 0.55,
      startC: 0.30,
      fallowC: 0.40,
      biasB: -0.15
    },
    stocked: {
      label: 'Well stocked',
      startA: 0.80,
      startB: 0.70,
      startC: 0.70,
      fallowA: 0.80,
      fallowB: 0.70,
      fallowC: 0.70
    },
    dark: {
      label: 'Dark wire (100% loss)',
      wireLoss: 1
    },
    clear: {
      label: 'Clear wire (0% loss)',
      wireLoss: 0
    },
    slow: {
      label: 'Slow giving (every 24)',
      offerEvery: 24
    }
  };

  const COUNTER_FIELDS = [
    'cargoSown', 'cargoRooted', 'cargoRotted', 'cargoReceived',
    'cargoToB', 'cargoToC', 'redirectedGifts', 'giftsWhileRefused',
    'closedLandings', 'heldNo', 'heldConsent', 'unfundedOffers',
    'recordsAuthored', 'refusalsAuthored', 'clearsAuthored',
    'recordsSent', 'recordsDropped', 'recordsUnfunded',
    'recordsReceived', 'recordsApplied', 'recordsStale', 'recordsExpired',
    'requestsSent', 'requestsDropped', 'requestsUnfunded', 'requestsReceived',
    'repliesReceived', 'grantedReplies', 'refusedReplies', 'lateReplies',
    'staleReplies', 'staleGrantedReplies', 'staleRefusedReplies',
    'consentAccepted', 'consentRefused', 'timeouts',
    'answersSent', 'answersDropped', 'answersUnfunded', 'consentGranted',
    'cargoDrawPaid', 'noPaid', 'requestPaid', 'answerPaid', 'sum50'
  ];

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function num(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function hash01(seed, tick, tag) {
    let h = ((seed | 0) ^ 0x9e3779b9) >>> 0;
    h = Math.imul(h ^ (tick >>> 0), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (tag >>> 0), 0xc2b2ae35) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f) >>> 0;
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  function sameConsentBinding(data, req) {
    return !!(data && req && data.id === req.id &&
      data.offerSeq === req.offerSeq && data.bVersion === req.bVersion &&
      data.mass === req.mass);
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const offerEvery = Math.max(0, Math.floor(num(c.offerEvery, DEFAULT_CONFIG.offerEvery)));
    return {
      seed: Math.floor(num(c.seed, DEFAULT_CONFIG.seed)),
      ticks: clamp(Math.floor(num(c.ticks, DEFAULT_CONFIG.ticks)), 10, 1200),
      startA: clamp(num(c.startA, DEFAULT_CONFIG.startA), 0, MAX_STORE),
      startB: clamp(num(c.startB, DEFAULT_CONFIG.startB), 0, MAX_STORE),
      startC: clamp(num(c.startC, DEFAULT_CONFIG.startC), 0, MAX_STORE),
      fallowA: clamp(num(c.fallowA, DEFAULT_CONFIG.fallowA), 0, MAX_STORE),
      fallowB: clamp(num(c.fallowB, DEFAULT_CONFIG.fallowB), 0, MAX_STORE),
      fallowC: clamp(num(c.fallowC, DEFAULT_CONFIG.fallowC), 0, MAX_STORE),
      fallowRate: clamp(num(c.fallowRate, DEFAULT_CONFIG.fallowRate), 0, 1),
      biasB: clamp(num(c.biasB, DEFAULT_CONFIG.biasB), -1, 1),
      biasC: clamp(num(c.biasC, DEFAULT_CONFIG.biasC), -1, 1),
      offerEvery: offerEvery,
      offerPhase: offerEvery > 0 ? clamp(Math.floor(num(c.offerPhase, 0)), 0, offerEvery - 1) : 0,
      reviewEvery: Math.max(0, Math.floor(num(c.reviewEvery, DEFAULT_CONFIG.reviewEvery))),
      cargoLag: clamp(Math.floor(num(c.cargoLag, DEFAULT_CONFIG.cargoLag)), 1, 60),
      wireLag: clamp(Math.floor(num(c.wireLag, DEFAULT_CONFIG.wireLag)), 1, 60),
      wireLoss: clamp(num(c.wireLoss, DEFAULT_CONFIG.wireLoss), 0, 1),
      noCost: clamp(num(c.noCost, DEFAULT_CONFIG.noCost), 0, 0.5),
      requestCost: clamp(num(c.requestCost, DEFAULT_CONFIG.requestCost), 0, 0.5),
      answerCost: clamp(num(c.answerCost, DEFAULT_CONFIG.answerCost), 0, 0.5)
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

  function makeShore(id, cfg) {
    const name = NAMES[id];
    const s = {
      id: id,
      name: name,
      store: cfg['start' + name],
      fallowTarget: cfg['fallow' + name],
      bias: id === 0 ? 0 : cfg['bias' + name],
      ownV: 0,
      ownActive: false,
      ownUntil: 0,
      nextReview: 1,
      knownV: 0,
      heardActive: false,
      heardUntil: 0,
      heardAddress: null,
      offerSeq: 0,
      nextRequestId: 0,
      pending: null
    };
    COUNTER_FIELDS.forEach(function (k) { s[k] = 0; });
    return s;
  }

  function ownReading(s) {
    return clamp(s.store + s.bias, 0, 1);
  }

  function runWorld(mode, rawCfg, recordSeries) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown mode: ' + mode);
    const cfg = normalizeConfig(rawCfg);
    const keepSeries = recordSeries !== false;
    const shores = [makeShore(0, cfg), makeShore(1, cfg), makeShore(2, cfg)];
    const A = shores[0];
    const B = shores[1];
    const C = shores[2];
    const cargoQueue = [];
    const wireQueue = [];
    const requests = {};
    const win50 = Math.min(50, cfg.ticks);
    const start50 = cfg.ticks - win50 + 1;
    const series = keepSeries ? [] : null;
    let tickEvt = null;
    let offerLabel = '';

    function note(id, text) {
      if (tickEvt) tickEvt[id].push(text);
    }

    function pay(s, amount, field) {
      if (amount <= 0) return true;
      if (s.store + 1e-12 < amount) return false;
      s.store = Math.max(0, s.store - amount);
      s[field] += amount;
      return true;
    }

    function wireDelivered(tick, tag) {
      return hash01(cfg.seed, tick, tag) >= cfg.wireLoss;
    }

    function knownNoActive(tick) {
      return A.heardActive && (A.heardUntil === Infinity || tick < A.heardUntil);
    }

    function viewLabel(tick) {
      if (knownNoActive(tick)) return A.heardAddress === 2 ? 'no_to_c' : 'known_no';
      if (A.knownV === 0) return 'unknown';
      if (A.heardActive) return 'expired';
      return 'clear';
    }

    function sendRecord(tick) {
      if (!pay(B, cfg.noCost, 'noPaid')) {
        B.recordsUnfunded++;
        note(1, 'record_unfunded');
        return;
      }
      B.recordsSent++;
      const msg = {
        kind: 'record', from: 1, to: 0, due: tick + cfg.wireLag,
        data: {
          version: B.ownV,
          active: B.ownActive,
          until: B.ownUntil,
          asOf: tick,
          address: (mode === 'redirect' || mode === 'consent') ? 2 : null
        }
      };
      if (wireDelivered(tick, 21)) wireQueue.push(msg);
      else {
        B.recordsDropped++;
        note(1, 'record_lost');
      }
    }

    function reviewB(tick) {
      if (B.ownActive && B.ownUntil !== Infinity && tick >= B.ownUntil) {
        B.ownActive = false;
      }
      if (cfg.reviewEvery <= 0 || tick < B.nextReview) return;
      B.nextReview = tick + cfg.reviewEvery;
      const reading = ownReading(B);
      const shouldRefuse = reading < FLOOR;
      let until = B.ownUntil;
      let author = false;

      if (shouldRefuse && !B.ownActive) {
        const dur = ticksToFloor(reading, B.fallowTarget, cfg.fallowRate);
        until = dur === Infinity ? Infinity : tick + dur;
        author = true;
      } else if (!shouldRefuse && B.ownActive) {
        until = tick - 1;
        author = true;
      } else if (shouldRefuse && B.ownActive) {
        const dur = ticksToFloor(reading, B.fallowTarget, cfg.fallowRate);
        const proposed = dur === Infinity ? Infinity : tick + dur;
        if (proposed > until) {
          until = proposed;
          author = true;
        }
      }

      if (!author) return;
      B.ownActive = shouldRefuse;
      B.ownUntil = until;
      B.ownV++;
      B.recordsAuthored++;
      if (shouldRefuse) B.refusalsAuthored++;
      else B.clearsAuthored++;
      note(1, shouldRefuse ? 'authored_no_v' + B.ownV : 'authored_clear_v' + B.ownV);
      if (mode !== 'open') sendRecord(tick);
    }

    function handleRecord(msg, tick) {
      const d = msg.data;
      A.recordsReceived++;
      if (d.version <= A.knownV) {
        A.recordsStale++;
        note(0, 'stale_record');
        return;
      }
      A.knownV = d.version;
      A.heardActive = d.active;
      A.heardUntil = d.until;
      A.heardAddress = d.active ? d.address : null;
      A.recordsApplied++;
      if (d.active && d.until !== Infinity && tick >= d.until) A.recordsExpired++;
      note(0, d.active ? 'heard_no_v' + d.version : 'heard_clear_v' + d.version);
    }

    function dispatchCargo(offerSeq, to, tick, reason) {
      if (!pay(A, CARGO_DRAW, 'cargoDrawPaid')) {
        A.unfundedOffers++;
        note(0, 'gift_unfunded');
        return false;
      }
      A.cargoSown++;
      if (to === 1) A.cargoToB++;
      else {
        A.cargoToC++;
        if (reason === 'address') A.redirectedGifts++;
      }
      cargoQueue.push({ from: 0, to: to, offerSeq: offerSeq, due: tick + cfg.cargoLag, reason: reason });
      note(0, 'gift_' + NAMES[to] + '_v' + offerSeq);
      return true;
    }

    function sendRequest(tick) {
      if (A.pending) return;
      if (!pay(A, cfg.requestCost, 'requestPaid')) {
        A.requestsUnfunded++;
        note(0, 'request_unfunded');
        return;
      }
      const req = {
        id: ++A.nextRequestId,
        offerSeq: A.offerSeq,
        bVersion: A.knownV,
        mass: CARGO_MASS,
        at: tick,
        deadline: tick + 2 * cfg.wireLag + 2,
        timedOut: false,
        resolved: false
      };
      requests[req.id] = req;
      A.pending = req;
      A.requestsSent++;
      const msg = {
        kind: 'request', from: 0, to: 2, due: tick + cfg.wireLag,
        data: {
          id: req.id, offerSeq: req.offerSeq, bVersion: req.bVersion,
          mass: CARGO_MASS
        }
      };
      if (wireDelivered(tick, 30)) wireQueue.push(msg);
      else {
        A.requestsDropped++;
        note(0, 'request_lost_' + req.id);
      }
      note(0, 'ask_c_' + req.id);
    }

    function handleRequest(msg, tick) {
      C.requestsReceived++;
      const d = msg.data;
      const id = d.id;
      const binding = '_gift_' + d.offerSeq + '_b_v' + d.bVersion;
      note(2, 'request_' + id + binding + '_mass_' + d.mass);
      if (!pay(C, cfg.answerCost, 'answerPaid')) {
        C.answersUnfunded++;
        note(2, 'answer_unfunded_' + id);
        return;
      }
      const granted = ownReading(C) >= FLOOR;
      C.answersSent++;
      if (granted) C.consentGranted++;
      else C.consentRefused++;
      const reply = {
        kind: 'reply', from: 2, to: 0, due: tick + cfg.wireLag,
        data: {
          id: id, offerSeq: d.offerSeq, bVersion: d.bVersion,
          mass: d.mass, granted: granted, asOf: tick
        }
      };
      if (wireDelivered(tick, 31)) wireQueue.push(reply);
      else {
        C.answersDropped++;
        note(2, 'answer_lost_' + id);
      }
      note(2, (granted ? 'grant_' : 'refuse_') + id + binding);
    }

    function handleReply(msg, tick) {
      const d = msg.data;
      const req = requests[d.id];
      A.repliesReceived++;
      if (d.granted) A.grantedReplies++;
      else A.refusedReplies++;
      if (!req) {
        note(0, 'orphan_reply_' + d.id);
        return;
      }
      if (req.timedOut) {
        A.lateReplies++;
        note(0, 'late_reply_' + d.id);
        return;
      }
      if (req.resolved) return;
      req.resolved = true;
      if (A.pending === req) A.pending = null;

      // Release reads only A's latest received record, never B's private state.
      // Exact-version choice: even a renewed no requires a fresh answer from C.
      if (!sameConsentBinding(d, req) || A.knownV !== req.bVersion ||
          !knownNoActive(tick) || A.heardAddress !== 2) {
        A.staleReplies++;
        if (d.granted) A.staleGrantedReplies++;
        else A.staleRefusedReplies++;
        note(0, 'stale_reply_' + d.id);
        return;
      }
      if (!d.granted) {
        A.consentRefused++;
        note(0, 'c_refused_' + d.id);
        return;
      }
      A.consentAccepted++;
      note(0, 'c_granted_' + d.id);
      dispatchCargo(req.offerSeq, 2, tick, 'consent');
    }

    function deliverDue(tick, kinds) {
      let w = 0;
      for (let i = 0; i < wireQueue.length; i++) {
        const m = wireQueue[i];
        if (m.due === tick && kinds.indexOf(m.kind) !== -1) {
          if (m.kind === 'record') handleRecord(m, tick);
          else if (m.kind === 'request') handleRequest(m, tick);
          else handleReply(m, tick);
        } else {
          wireQueue[w++] = m;
        }
      }
      wireQueue.length = w;
    }

    function offer(tick) {
      offerLabel = '';
      if (cfg.offerEvery <= 0 || (tick + cfg.offerPhase) % cfg.offerEvery !== 0) return;
      A.offerSeq++;
      const active = knownNoActive(tick);

      if (mode === 'stop' && active) {
        A.heldNo++;
        offerLabel = 'held_no';
        note(0, 'held_no');
        return;
      }
      if (mode === 'redirect' && active) {
        if (A.heardAddress === 2) {
          offerLabel = 'to_c';
          dispatchCargo(A.offerSeq, 2, tick, 'address');
        } else {
          A.heldNo++;
          offerLabel = 'held_no';
        }
        return;
      }
      if (mode === 'consent' && active) {
        A.heldConsent++;
        if (A.heardAddress !== 2) {
          offerLabel = 'held_no';
          note(0, 'held_no');
        } else if (A.pending) {
          offerLabel = 'waiting_c';
          note(0, 'waiting_c');
        } else {
          offerLabel = 'ask_c';
          sendRequest(tick);
        }
        return;
      }

      offerLabel = 'to_b';
      dispatchCargo(A.offerSeq, 1, tick, mode);
    }

    for (let tick = 1; tick <= cfg.ticks; tick++) {
      const prev = [A.store, B.store, C.store];
      if (keepSeries) tickEvt = [[], [], []];

      // 1. Cargo lands before words and decisions. Rooting uses the receiver's
      // actual store at landing, not the store when the gift was sent.
      let w = 0;
      for (let i = 0; i < cargoQueue.length; i++) {
        const c = cargoQueue[i];
        if (c.due === tick) {
          const R = shores[c.to];
          const closed = ownReading(R) < FLOOR;
          if (closed) R.closedLandings++;
          // Cargo lands before reviewB. A no ends at its expiry tick, so a
          // landing at tick === B.ownUntil is not counted as refused.
          if (c.to === 1 && B.ownActive &&
              (B.ownUntil === Infinity || tick < B.ownUntil)) A.giftsWhileRefused++;
          const rooted = hash01(cfg.seed, tick, 10 + c.to) < R.store;
          R.cargoReceived++;
          if (rooted) {
            R.store = clamp(R.store + GAIN * CARGO_MASS, 0, MAX_STORE);
            R.cargoRooted++;
            A.cargoRooted++;
          } else {
            R.store = clamp(R.store - LOSS * CARGO_MASS, 0, MAX_STORE);
            R.cargoRotted++;
            A.cargoRotted++;
          }
          note(c.to, rooted ? 'rooted_' + c.offerSeq : 'rotted_' + c.offerSeq);
        } else {
          cargoQueue[w++] = c;
        }
      }
      cargoQueue.length = w;

      // 2. Refusal records arrive before new offering decisions.
      deliverDue(tick, ['record']);

      // 3. B reviews its own reading. Natural expiry needs no new word; an
      // early clearance or an extended date does.
      reviewB(tick);

      // 4. A makes its scheduled offering decision.
      offer(tick);

      // 5. Requests and replies arrive after the offering decision. An accepted
      // reply can release that request's one cargo, never a standing lease.
      deliverDue(tick, ['request', 'reply']);

      // 6. Silence is not consent. A late reply cannot release cargo.
      if (A.pending && tick >= A.pending.deadline) {
        const req = A.pending;
        req.timedOut = true;
        req.resolved = true;
        A.pending = null;
        A.timeouts++;
        note(0, 'timeout_' + req.id);
      }

      // 7. Fallow relaxation and tail state.
      for (let i = 0; i < 3; i++) {
        const s = shores[i];
        s.store = clamp(s.store + cfg.fallowRate * (s.fallowTarget - s.store), 0, MAX_STORE);
        if (tick >= start50) s.sum50 += s.store;
      }

      if (keepSeries) {
        series.push({
          tick: tick,
          storeA: A.store,
          storeB: B.store,
          storeC: C.store,
          deltaA: A.store - FLOOR,
          deltaB: B.store - FLOOR,
          deltaC: C.store - FLOOR,
          rateA: A.store - prev[0],
          rateB: B.store - prev[1],
          rateC: C.store - prev[2],
          readingB: ownReading(B),
          readingC: ownReading(C),
          authorB: B.ownActive ? 'refusing' : 'open',
          viewA: viewLabel(tick),
          offerA: offerLabel,
          pendingA: A.pending ? A.pending.id : 0,
          evtA: tickEvt[0].join(';'),
          evtB: tickEvt[1].join(';'),
          evtC: tickEvt[2].join(';')
        });
      }
    }

    const final50 = [A.sum50 / win50, B.sum50 / win50, C.sum50 / win50];
    const inFlight = { cargo: 0, toB: 0, toC: 0, records: 0, requests: 0, replies: 0 };
    cargoQueue.forEach(function (c) {
      inFlight.cargo++;
      if (c.to === 1) inFlight.toB++;
      else inFlight.toC++;
    });
    wireQueue.forEach(function (m) {
      if (m.kind === 'record') inFlight.records++;
      else if (m.kind === 'request') inFlight.requests++;
      else inFlight.replies++;
    });

    function pack(s, idx) {
      const out = {
        finalStore: s.store,
        final50: final50[idx],
        ready: s.store >= FLOOR,
        nearNothingFinal: s.store < NEAR_NOTHING,
        nearNothing50: final50[idx] < NEAR_NOTHING,
        ownV: s.ownV,
        ownActive: s.ownActive,
        ownUntil: s.ownUntil,
        knownV: s.knownV,
        heardActive: s.heardActive,
        heardUntil: s.heardUntil,
        heardAddress: s.heardAddress,
        pendingNow: s.pending ? s.pending.id : 0
      };
      COUNTER_FIELDS.forEach(function (k) { out[k] = s[k]; });
      return out;
    }

    const pa = pack(A, 0);
    const pb = pack(B, 1);
    const pc = pack(C, 2);
    pa.cargoInFlight = inFlight.cargo;
    pa.cargoInFlightToB = inFlight.toB;
    pa.cargoInFlightToC = inFlight.toC;
    pa.requestsInFlight = inFlight.requests;
    pa.repliesInFlight = inFlight.replies;
    pb.recordsInFlight = inFlight.records;

    const all = [pa, pb, pc];
    const tailValues = final50;
    const trio = {
      meanFinal50: (final50[0] + final50[1] + final50[2]) / 3,
      allReadyFinal: all.every(function (s) { return s.ready; }),
      allReady50: all.every(function (s) { return s.final50 >= FLOOR; }),
      nearNothingFinal: all.some(function (s) { return s.nearNothingFinal; }),
      nearNothing50: all.some(function (s) { return s.nearNothing50; }),
      drained50: tailValues.some(function (v) { return v < DRAINED_THRESHOLD; }),
      split50: Math.max.apply(null, tailValues) - Math.min.apply(null, tailValues) > SPLIT_THRESHOLD,
      cargoSown: pa.cargoSown,
      cargoRooted: pa.cargoRooted,
      cargoRotted: pa.cargoRotted,
      cargoToB: pa.cargoToB,
      cargoToC: pa.cargoToC,
      redirectedGifts: pa.redirectedGifts,
      giftsWhileRefused: pa.giftsWhileRefused,
      closedLandings: pb.closedLandings + pc.closedLandings,
      heldNo: pa.heldNo,
      heldConsent: pa.heldConsent,
      recordsSent: pb.recordsSent,
      recordsDropped: pb.recordsDropped,
      requestsSent: pa.requestsSent,
      requestsDropped: pa.requestsDropped,
      answersSent: pc.answersSent,
      answersDropped: pc.answersDropped,
      consentGranted: pc.consentGranted,
      consentRefused: pc.consentRefused,
      consentAccepted: pa.consentAccepted,
      timeouts: pa.timeouts,
      lateReplies: pa.lateReplies,
      staleReplies: pa.staleReplies,
      staleGrantedReplies: pa.staleGrantedReplies,
      staleRefusedReplies: pa.staleRefusedReplies,
      costA: pa.cargoDrawPaid + pa.requestPaid,
      costB: pb.noPaid,
      costC: pc.answerPaid,
      coordPaid: pa.requestPaid + pb.noPaid + pc.answerPaid,
      totalPaid: pa.cargoDrawPaid + pa.requestPaid + pb.noPaid + pc.answerPaid
    };

    return { mode: mode, config: cfg, series: series, A: pa, B: pb, C: pc, trio: trio };
  }

  function runAll(rawCfg) {
    const cfg = normalizeConfig(rawCfg);
    const out = { config: cfg };
    MODES.forEach(function (m) { out[m] = runWorld(m, cfg, true); });
    return out;
  }

  const AGG_FIELDS = [
    'allReadyFinal', 'allReady50', 'nearNothingFinal', 'nearNothing50',
    'drained50', 'split50', 'cargoSown', 'cargoRooted', 'cargoRotted',
    'cargoToB', 'cargoToC', 'redirectedGifts', 'giftsWhileRefused',
    'closedLandings', 'heldNo', 'heldConsent', 'recordsSent', 'recordsDropped',
    'requestsSent', 'requestsDropped', 'answersSent', 'answersDropped',
    'consentGranted', 'consentRefused', 'consentAccepted', 'timeouts',
    'lateReplies', 'staleReplies', 'staleGrantedReplies', 'staleRefusedReplies',
    'costA', 'costB', 'costC', 'coordPaid', 'totalPaid'
  ];

  function runBatch(rawCfg, count) {
    const cfg = normalizeConfig(rawCfg);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    MODES.forEach(function (m) {
      const a = { mode: m, count: n, sumA50: 0, sumB50: 0, sumC50: 0, sumMean50: 0 };
      AGG_FIELDS.forEach(function (k) { a[k] = 0; });
      agg[m] = a;
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, cfg, { seed: cfg.seed + i });
      MODES.forEach(function (m) {
        const r = runWorld(m, c, false);
        const a = agg[m];
        AGG_FIELDS.forEach(function (k) {
          const v = r.trio[k];
          a[k] += typeof v === 'boolean' ? (v ? 1 : 0) : v;
        });
        a.sumA50 += r.A.final50;
        a.sumB50 += r.B.final50;
        a.sumC50 += r.C.final50;
        a.sumMean50 += r.trio.meanFinal50;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      a.avgA50 = a.sumA50 / n;
      a.avgB50 = a.sumB50 / n;
      a.avgC50 = a.sumC50 / n;
      a.avgMean50 = a.sumMean50 / n;
    });
    return { config: cfg, count: n, modes: agg };
  }

  const api = {
    GAIN: GAIN,
    LOSS: LOSS,
    DRAW: DRAW,
    CARGO_MASS: CARGO_MASS,
    CARGO_DRAW: CARGO_DRAW,
    MAX_STORE: MAX_STORE,
    FLOOR: FLOOR,
    NEAR_NOTHING: NEAR_NOTHING,
    DRAINED_THRESHOLD: DRAINED_THRESHOLD,
    SPLIT_THRESHOLD: SPLIT_THRESHOLD,
    MODES: MODES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    hash01: hash01,
    sameConsentBinding: sameConsentBinding,
    normalizeConfig: normalizeConfig,
    ticksToFloor: ticksToFloor,
    expectedReceiverDelta: expectedReceiverDelta,
    runWorld: runWorld,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalScope.AddressModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
