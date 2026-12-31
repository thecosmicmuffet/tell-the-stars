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

  const NEAR_NOTHING = 0.05;
  const DRAINED_THRESHOLD = 0.35;
  const SPLIT_THRESHOLD = 0.40;

  const MODES = ['visit', 'author', 'reader', 'shared', 'push'];

  const DEFAULT_CONFIG = {
    seed: 1,
    ticks: 600,
    startA: 0.48,
    startB: 0.48,
    fallowA: 0.62,
    fallowB: 0.62,
    fallowRate: 0.012,
    biasA: -0.10,
    biasB: -0.10,
    offerEveryA: 6,
    offerEveryB: 6,
    checkEvery: 12,
    freshness: 24,
    updateGap: 16,
    updateDelta: 0.04,
    noCost: 0.002,
    postCost: 0.002,
    upkeepCost: 0.001,
    readCost: 0.002,
    reqCost: 0.006,
    ansCost: 0.004,
    lossRate: 0.50,
    wireLag: 5,
    cairnLag: 5
  };

  const PRESETS = {
    lossy: {
      label: 'Lossy wire (50%)',
      startA: 0.48,
      startB: 0.48,
      fallowA: 0.62,
      fallowB: 0.62,
      fallowRate: 0.012,
      biasA: -0.10,
      biasB: -0.10,
      offerEveryA: 6,
      offerEveryB: 6,
      checkEvery: 12,
      freshness: 24,
      updateGap: 16,
      updateDelta: 0.04,
      upkeepCost: 0.001,
      postCost: 0.002,
      readCost: 0.002,
      lossRate: 0.50,
      wireLag: 5,
      cairnLag: 5
    },
    longroad: {
      label: 'Long road (crossings)',
      startA: 0.38,
      startB: 0.38,
      fallowA: 0.62,
      fallowB: 0.62,
      fallowRate: 0.012,
      biasA: -0.14,
      biasB: -0.14,
      offerEveryA: 6,
      offerEveryB: 6,
      checkEvery: 12,
      freshness: 30,
      updateGap: 10,
      updateDelta: 0.02,
      upkeepCost: 0.0005,
      postCost: 0.002,
      readCost: 0.002,
      lossRate: 0.50,
      wireLag: 5,
      cairnLag: 10
    },
    upkeep: {
      label: 'Heavy upkeep on thin ground',
      startA: 0.60,
      startB: 0.04,
      fallowA: 0.62,
      fallowB: 0.20,
      fallowRate: 0.012,
      biasA: 0.0,
      biasB: 0.0,
      offerEveryA: 6,
      offerEveryB: 0,
      checkEvery: 12,
      freshness: 24,
      updateGap: 20,
      updateDelta: 0.04,
      upkeepCost: 0.006,
      postCost: 0.002,
      readCost: 0.002,
      lossRate: 0.50,
      wireLag: 5,
      cairnLag: 4
    },
    dark: {
      label: 'Dark wire (100% loss)',
      startA: 0.48,
      startB: 0.48,
      fallowA: 0.62,
      fallowB: 0.62,
      fallowRate: 0.012,
      biasA: -0.10,
      biasB: -0.10,
      offerEveryA: 6,
      offerEveryB: 6,
      checkEvery: 12,
      freshness: 24,
      updateGap: 16,
      updateDelta: 0.04,
      upkeepCost: 0.001,
      postCost: 0.002,
      readCost: 0.002,
      lossRate: 1.0,
      wireLag: 5,
      cairnLag: 4
    },
    instant: {
      label: 'Zero road lag',
      startA: 0.48,
      startB: 0.48,
      fallowA: 0.62,
      fallowB: 0.62,
      fallowRate: 0.012,
      biasA: -0.10,
      biasB: -0.10,
      offerEveryA: 6,
      offerEveryB: 6,
      checkEvery: 12,
      freshness: 24,
      updateGap: 16,
      updateDelta: 0.04,
      upkeepCost: 0.001,
      postCost: 0.002,
      readCost: 0.002,
      lossRate: 0.50,
      wireLag: 5,
      cairnLag: 0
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
      ticks: clamp(Math.floor(num(c.ticks, DEFAULT_CONFIG.ticks)), 10, 1200),
      startA: clamp(num(c.startA, DEFAULT_CONFIG.startA), 0, MAX_STORE),
      startB: clamp(num(c.startB, DEFAULT_CONFIG.startB), 0, MAX_STORE),
      fallowA: clamp(num(c.fallowA, DEFAULT_CONFIG.fallowA), 0, MAX_STORE),
      fallowB: clamp(num(c.fallowB, DEFAULT_CONFIG.fallowB), 0, MAX_STORE),
      fallowRate: clamp(num(c.fallowRate, DEFAULT_CONFIG.fallowRate), 0, 1),
      biasA: clamp(num(c.biasA, DEFAULT_CONFIG.biasA), -1, 1),
      biasB: clamp(num(c.biasB, DEFAULT_CONFIG.biasB), -1, 1),
      offerEveryA: Math.max(0, Math.floor(num(c.offerEveryA, DEFAULT_CONFIG.offerEveryA))),
      offerEveryB: Math.max(0, Math.floor(num(c.offerEveryB, DEFAULT_CONFIG.offerEveryB))),
      checkEvery: Math.max(0, Math.floor(num(c.checkEvery, DEFAULT_CONFIG.checkEvery))),
      freshness: Math.max(1, Math.floor(num(c.freshness, DEFAULT_CONFIG.freshness))),
      updateGap: Math.max(0, Math.floor(num(c.updateGap, DEFAULT_CONFIG.updateGap))),
      updateDelta: clamp(num(c.updateDelta, DEFAULT_CONFIG.updateDelta), 0, 1),
      noCost: clamp(num(c.noCost, DEFAULT_CONFIG.noCost), 0, 0.5),
      postCost: clamp(num(c.postCost, DEFAULT_CONFIG.postCost), 0, 0.5),
      upkeepCost: clamp(num(c.upkeepCost, DEFAULT_CONFIG.upkeepCost), 0, 0.2),
      readCost: clamp(num(c.readCost, DEFAULT_CONFIG.readCost), 0, 0.5),
      reqCost: clamp(num(c.reqCost, DEFAULT_CONFIG.reqCost), 0, 0.5),
      ansCost: clamp(num(c.ansCost, DEFAULT_CONFIG.ansCost), 0, 0.5),
      lossRate: clamp(num(c.lossRate, DEFAULT_CONFIG.lossRate), 0, 1),
      wireLag: clamp(Math.floor(num(c.wireLag, DEFAULT_CONFIG.wireLag)), 0, 60),
      cairnLag: clamp(Math.floor(num(c.cairnLag, DEFAULT_CONFIG.cairnLag)), 0, 60)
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

  function pay(s, amount, field) {
    if (amount <= 0) return true;
    if (s.store + 1e-12 < amount) return false;
    s.store = Math.max(0, s.store - amount);
    s[field] += amount;
    return true;
  }

  function ownReading(s) {
    return clamp(s.store + s.bias, 0, 1);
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

      // Authored refusal state (as receiver / author)
      ownV: 0,
      ownUntil: 0,
      ownAsOf: 0,
      ownActive: false,
      lastAuthorTick: 0,
      lastAuthorReading: 0,

      // Midpoint cairn holding this shore's placed record
      cairn: {
        record: null,
        lastReason: 'none',
        readHits: 0
      },

      // Knowledge of peer (as giver / reader)
      heardV: 0,
      heardUntil: 0,
      freshUntil: 0,
      nextCheck: 1,
      pendingCheck: false,
      pendingCheckId: 0,
      nextCheckId: 0,
      checkDeadline: 0,

      // Gift counters (as giver)
      cargoSown: 0,
      cargoRooted: 0,
      cargoRotted: 0,
      cargoDrawPaid: 0,
      giftsWhileRefused: 0,
      heldNo: 0,
      heldUnknown: 0,
      unfundedOffers: 0,

      // Refusal & cairn counters (as author)
      nosIssued: 0,
      nosSent: 0,
      nosUnfunded: 0,
      nosDropped: 0,
      updatesExtended: 0,
      updatesCleared: 0,
      postsSent: 0,
      postsUnfunded: 0,
      postsDroppedStale: 0,
      stonesPlaced: 0,
      stonesReplaced: 0,
      stonesWithdrawn: 0,
      stonesExpired: 0,
      stonesLapsed: 0,
      clearsApplied: 0,
      upkeepTicks: 0,
      liveStoneTicks: 0,

      // Visit-mode responder counters (as author)
      answersGiven: 0,
      answersUnfunded: 0,
      repliesDropped: 0,

      // Check / read counters (as reader / petitioner)
      checksSent: 0,
      checksUnfunded: 0,
      checksTimedOut: 0,
      queriesDropped: 0,
      readsReceived: 0,
      readsCurrent: 0,
      readsSuperseded: 0,
      readsExpired: 0,
      readsEmpty: 0,
      readsSawNone: 0,
      readsSawWithdrawn: 0,
      readsSawExpired: 0,
      readsSawLapsed: 0,
      readsMissedPost: 0,

      // Costs paid
      noPaid: 0,
      postPaid: 0,
      upkeepPaid: 0,
      readPaid: 0,
      ansPaid: 0,

      // Tail accumulator
      sum50: 0
    };
  }

  function runWorld(mode, rawCfg, recordSeries) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown mode: ' + mode);
    }
    const cfg = normalizeConfig(rawCfg);
    const keepSeries = recordSeries !== false;
    const isCairn = mode !== 'visit';

    const shores = [makeShore(0, cfg), makeShore(1, cfg)];
    const cargoQueue = [];
    const wireQueue = [];
    const cairnPostQueue = [];
    const cairnReadQueue = [];
    const cairnReturnQueue = [];

    const win50 = Math.min(50, cfg.ticks);
    const start50 = cfg.ticks - win50 + 1;
    const series = keepSeries ? [] : null;
    let tickEvt = null;

    function expireStoneIfDue(r, tick) {
      const rec = r.cairn.record;
      if (rec && rec.live && tick > rec.expiresAt) {
        rec.live = false;
        r.cairn.lastReason = 'expired';
        r.stonesExpired++;
      }
    }

    function wireDelivered(tick, tag) {
      if (cfg.lossRate <= 0) return true;
      if (cfg.lossRate >= 1) return false;
      return hash01(cfg.seed, tick, tag) >= cfg.lossRate;
    }

    function applyHeard(p, version, until) {
      if (version > p.heardV) {
        p.heardV = version;
        if (until > p.heardUntil) p.heardUntil = until;
      } else if (version === p.heardV && until > p.heardUntil) {
        p.heardUntil = until;
      }
    }

    function handleWire(m, tick) {
      const to = shores[m.to];
      const from = shores[m.from];
      if (m.kind === 'no') {
        applyHeard(to, m.version, m.until);
        return;
      }
      if (m.kind === 'query') {
        if (!pay(to, cfg.ansCost, 'ansPaid')) {
          to.answersUnfunded++;
          return;
        }
        to.answersGiven++;
        const snap = { version: to.ownV, until: to.ownUntil, asOf: tick };
        const rTag = to.id === 0 ? 41 : 42;
        if (!wireDelivered(tick, rTag)) {
          to.repliesDropped++;
          return;
        }
        const rep = { kind: 'reply', from: to.id, to: from.id, checkId: m.checkId, snap: snap, due: tick + cfg.wireLag };
        if (cfg.wireLag === 0) handleWire(rep, tick);
        else wireQueue.push(rep);
        return;
      }
      if (m.kind === 'reply') {
        if (to.pendingCheck && m.checkId === to.pendingCheckId) {
          to.pendingCheck = false;
        }
        to.readsReceived++;
        const s = m.snap;
        applyHeard(to, s.version, s.until);
        const exp = s.asOf + cfg.freshness;
        if (tick <= exp) {
          to.freshUntil = Math.max(to.freshUntil, exp);
        }
        if (s.version < from.ownV) {
          to.readsSuperseded++;
          if (tickEvt) tickEvt[from.id] = 'superseded';
        } else if (tick > exp) {
          to.readsExpired++;
        } else {
          to.readsCurrent++;
        }
      }
    }

    function sendDirectNo(from, to, tick) {
      if (!pay(from, cfg.noCost, 'noPaid')) {
        from.nosUnfunded++;
        return;
      }
      from.nosSent++;
      const tag = from.id === 0 ? 21 : 22;
      if (!wireDelivered(tick, tag)) {
        from.nosDropped++;
        return;
      }
      const msg = { kind: 'no', from: from.id, to: to.id, version: from.ownV, until: from.ownUntil, due: tick + cfg.wireLag };
      if (cfg.wireLag === 0) handleWire(msg, tick);
      else wireQueue.push(msg);
    }

    function handleCairnPost(cp, tick) {
      const r = shores[cp.authorId];
      const c = r.cairn;
      expireStoneIfDue(r, tick);
      if (c.record && cp.version <= c.record.version) {
        r.postsDroppedStale++;
        return;
      }
      if (c.record && c.record.live) {
        if (cp.cleared) r.stonesWithdrawn++;
        else r.stonesReplaced++;
      }
      const exp = cp.asOf + cfg.freshness;
      if (cp.cleared) {
        c.record = { version: cp.version, until: cp.until, asOf: cp.asOf, expiresAt: exp, live: false };
        c.lastReason = 'withdrawn';
        r.clearsApplied++;
      } else {
        c.record = { version: cp.version, until: cp.until, asOf: cp.asOf, expiresAt: exp, live: true };
        c.lastReason = 'none';
        r.stonesPlaced++;
        if (tick > exp) {
          c.record.live = false;
          c.lastReason = 'expired';
          r.stonesExpired++;
        }
      }
    }

    function sendCairnPost(author, cleared, tick) {
      if (!isCairn) return;
      if (!pay(author, cfg.postCost, 'postPaid')) {
        author.postsUnfunded++;
        return;
      }
      author.postsSent++;
      const cp = {
        authorId: author.id,
        version: author.ownV,
        until: author.ownUntil,
        asOf: author.ownAsOf,
        cleared: cleared,
        due: tick + cfg.cairnLag
      };
      if (cfg.cairnLag === 0) handleCairnPost(cp, tick);
      else cairnPostQueue.push(cp);
    }

    function handleCairnReturn(rr, tick) {
      const p = shores[rr.readerId];
      const r = shores[rr.authorId];
      if (p.pendingCheck && rr.checkId === p.pendingCheckId) {
        p.pendingCheck = false;
      }
      p.readsReceived++;
      const pl = rr.payload;
      if (pl.empty) {
        p.readsEmpty++;
        if (pl.reason === 'lapsed') p.readsSawLapsed++;
        else if (pl.reason === 'expired') p.readsSawExpired++;
        else if (pl.reason === 'withdrawn') p.readsSawWithdrawn++;
        else p.readsSawNone++;
        if (r.ownV > pl.version) p.readsMissedPost++;
        if (pl.reason !== 'lapsed') {
          p.freshUntil = Math.max(p.freshUntil, rr.copiedAt + cfg.freshness);
        }
        if (tickEvt && pl.reason === 'lapsed') tickEvt[r.id] = 'lapsed_read';
        return;
      }
      applyHeard(p, pl.version, pl.until);
      if (tick <= pl.expiresAt) {
        p.freshUntil = Math.max(p.freshUntil, pl.expiresAt);
      }
      if (pl.version < r.ownV) {
        p.readsSuperseded++;
        if (tickEvt) tickEvt[r.id] = 'superseded';
      } else if (tick > pl.expiresAt) {
        p.readsExpired++;
      } else {
        p.readsCurrent++;
      }
    }

    function handleCairnRead(cr, tick) {
      const r = shores[cr.authorId];
      expireStoneIfDue(r, tick);
      const rec = r.cairn.record;
      const payload = (rec && rec.live)
        ? { empty: false, version: rec.version, until: rec.until, asOf: rec.asOf, expiresAt: rec.expiresAt }
        : { empty: true, reason: r.cairn.lastReason || 'none', version: rec ? rec.version : 0 };
      r.cairn.readHits++;
      const rr = {
        readerId: cr.readerId,
        authorId: cr.authorId,
        checkId: cr.checkId,
        copiedAt: tick,
        payload: payload,
        due: tick + cfg.cairnLag
      };
      if (cfg.cairnLag === 0) handleCairnReturn(rr, tick);
      else cairnReturnQueue.push(rr);
    }

    function stoneLabel(r) {
      if (!isCairn) return 'none';
      if (r.cairn.record && r.cairn.record.live) return 'live';
      return r.cairn.lastReason || 'none';
    }

    function viewLabel(p, tick) {
      if (tick <= p.heardUntil) return 'known_no';
      if (tick < p.freshUntil) return 'fresh_clear';
      return 'unknown';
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

      // 2. Deliver due direct wire messages
      w = 0;
      for (let i = 0; i < wireQueue.length; i++) {
        const m = wireQueue[i];
        if (m.due === tick) handleWire(m, tick);
        else wireQueue[w++] = m;
      }
      wireQueue.length = w;

      // 3. Deliver due cairn posts
      w = 0;
      for (let i = 0; i < cairnPostQueue.length; i++) {
        const cp = cairnPostQueue[i];
        if (cp.due === tick) handleCairnPost(cp, tick);
        else cairnPostQueue[w++] = cp;
      }
      cairnPostQueue.length = w;

      // 4. Deliver due cairn read arrivals (does not wake author)
      w = 0;
      for (let i = 0; i < cairnReadQueue.length; i++) {
        const cr = cairnReadQueue[i];
        if (cr.due === tick) handleCairnRead(cr, tick);
        else cairnReadQueue[w++] = cr;
      }
      cairnReadQueue.length = w;

      // 5. Deliver due cairn read returns
      w = 0;
      for (let i = 0; i < cairnReturnQueue.length; i++) {
        const rr = cairnReturnQueue[i];
        if (rr.due === tick) handleCairnReturn(rr, tick);
        else cairnReturnQueue[w++] = rr;
      }
      cairnReturnQueue.length = w;

      // 6. Expire refusals, expire stale stones, charge upkeep, and author updates
      for (let i = 0; i < 2; i++) {
        const r = shores[i];
        const peer = shores[1 - i];

        if (r.ownActive && tick > r.ownUntil) {
          r.ownActive = false;
        }

        if (isCairn) {
          expireStoneIfDue(r, tick);
          if (r.cairn.record && r.cairn.record.live && cfg.upkeepCost > 0) {
            let funded = false;
            if (mode === 'author' || mode === 'push') {
              funded = pay(r, cfg.upkeepCost, 'upkeepPaid');
            } else if (mode === 'reader') {
              funded = pay(peer, cfg.upkeepCost, 'upkeepPaid');
            } else if (mode === 'shared') {
              const half = cfg.upkeepCost / 2;
              if (r.store + 1e-12 >= half && peer.store + 1e-12 >= half) {
                pay(r, half, 'upkeepPaid');
                pay(peer, half, 'upkeepPaid');
                funded = true;
              }
            }
            if (funded) {
              r.upkeepTicks++;
            } else {
              r.cairn.record.live = false;
              r.cairn.lastReason = 'lapsed';
              r.stonesLapsed++;
            }
          }
        }

        if (r.ownActive && cfg.updateGap > 0 && tick - r.lastAuthorTick >= cfg.updateGap) {
          const reading = ownReading(r);
          if (Math.abs(reading - r.lastAuthorReading) >= cfg.updateDelta) {
            r.ownV++;
            r.ownAsOf = tick;
            r.lastAuthorTick = tick;
            r.lastAuthorReading = reading;
            if (reading >= FLOOR) {
              r.ownActive = false;
              r.ownUntil = tick - 1;
              r.updatesCleared++;
              sendCairnPost(r, true, tick);
            } else {
              const dur = ticksToFloor(reading, r.fallowTarget, r.fallowRate);
              r.ownUntil = dur === Infinity ? Infinity : tick + dur;
              r.updatesExtended++;
              sendCairnPost(r, false, tick);
            }
          }
        }
      }

      // 7. Time out pending checks and issue new check (visit query or cairn read)
      for (let i = 0; i < 2; i++) {
        const p = shores[i];
        const peer = shores[1 - i];

        if (p.pendingCheck && tick >= p.checkDeadline) {
          p.pendingCheck = false;
          p.checksTimedOut++;
        }

        if (
          p.offerEvery > 0 &&
          cfg.checkEvery > 0 &&
          !p.pendingCheck &&
          tick >= p.nextCheck &&
          tick > p.heardUntil &&
          tick >= p.freshUntil
        ) {
          p.nextCheck = tick + cfg.checkEvery;
          if (!isCairn) {
            if (pay(p, cfg.reqCost, 'readPaid')) {
              p.checksSent++;
              p.pendingCheck = true;
              p.pendingCheckId = ++p.nextCheckId;
              p.checkDeadline = tick + 2 * cfg.wireLag + 2;
              const qTag = p.id === 0 ? 31 : 32;
              if (!wireDelivered(tick, qTag)) {
                p.queriesDropped++;
              } else {
                const q = { kind: 'query', from: p.id, to: peer.id, checkId: p.pendingCheckId, due: tick + cfg.wireLag };
                if (cfg.wireLag === 0) handleWire(q, tick);
                else wireQueue.push(q);
              }
            } else {
              p.checksUnfunded++;
            }
          } else {
            if (pay(p, cfg.readCost, 'readPaid')) {
              p.checksSent++;
              p.pendingCheck = true;
              p.pendingCheckId = ++p.nextCheckId;
              p.checkDeadline = tick + 2 * cfg.cairnLag + 2;
              const cr = { readerId: p.id, authorId: peer.id, checkId: p.pendingCheckId, due: tick + cfg.cairnLag };
              if (cfg.cairnLag === 0) handleCairnRead(cr, tick);
              else cairnReadQueue.push(cr);
            } else {
              p.checksUnfunded++;
            }
          }
        }
      }

      // 8. Offering decisions
      for (let i = 0; i < 2; i++) {
        const p = shores[i];
        const r = shores[1 - i];
        if (p.offerEvery <= 0) continue;
        if ((tick + p.offerPhase) % p.offerEvery !== 0) continue;
        if (tick <= p.heardUntil) {
          p.heldNo++;
          continue;
        }
        if (mode !== 'push' && tick >= p.freshUntil) {
          p.heldUnknown++;
          continue;
        }
        if (p.store + 1e-12 < CARGO_DRAW) {
          p.unfundedOffers++;
          continue;
        }

        if (!r.ownActive && ownReading(r) < FLOOR) {
          const reading = ownReading(r);
          r.ownV++;
          r.ownAsOf = tick;
          r.lastAuthorTick = tick;
          r.lastAuthorReading = reading;
          const dur = ticksToFloor(reading, r.fallowTarget, r.fallowRate);
          r.ownUntil = dur === Infinity ? Infinity : tick + dur;
          r.ownActive = true;
          r.nosIssued++;
          sendDirectNo(r, p, tick);
          sendCairnPost(r, false, tick);
        } else {
          pay(p, CARGO_DRAW, 'cargoDrawPaid');
          p.cargoSown++;
          if (r.ownActive) p.giftsWhileRefused++;
          const cTag = p.id === 0 ? 11 : 12;
          const rooted = hash01(cfg.seed, tick, cTag) < r.store;
          cargoQueue.push({ from: p.id, to: r.id, rooted: rooted, due: tick + CARGO_LAT });
        }
      }

      // 9. Fallow relaxation and diagnostics
      for (let i = 0; i < 2; i++) {
        const r = shores[i];
        r.store = clamp(r.store + r.fallowRate * (r.fallowTarget - r.store), 0, MAX_STORE);
        if (isCairn && r.cairn.record && r.cairn.record.live) r.liveStoneTicks++;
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
          authorA: shores[0].ownActive ? 'refusing' : 'open',
          authorB: shores[1].ownActive ? 'refusing' : 'open',
          stoneA: stoneLabel(shores[0]),
          stoneB: stoneLabel(shores[1]),
          viewA: viewLabel(shores[0], tick),
          viewB: viewLabel(shores[1], tick),
          evtA: tickEvt[0],
          evtB: tickEvt[1]
        });
      }
    }

    const cargoInFlightFrom = [0, 0];
    for (let i = 0; i < cargoQueue.length; i++) cargoInFlightFrom[cargoQueue[i].from]++;
    const postsInFlightFrom = [0, 0];
    for (let i = 0; i < cairnPostQueue.length; i++) postsInFlightFrom[cairnPostQueue[i].authorId]++;
    const readsInFlightFrom = [0, 0];
    for (let i = 0; i < cairnReadQueue.length; i++) readsInFlightFrom[cairnReadQueue[i].readerId]++;
    for (let i = 0; i < cairnReturnQueue.length; i++) readsInFlightFrom[cairnReturnQueue[i].readerId]++;
    const queriesInFlightFrom = [0, 0];
    const repliesInFlightTo = [0, 0];
    for (let i = 0; i < wireQueue.length; i++) {
      if (wireQueue[i].kind === 'query') queriesInFlightFrom[wireQueue[i].from]++;
      else if (wireQueue[i].kind === 'reply') repliesInFlightTo[wireQueue[i].to]++;
    }

    const final50A = shores[0].sum50 / win50;
    const final50B = shores[1].sum50 / win50;
    const diff50 = final50A - final50B;

    function packShore(s, idx) {
      const f50 = idx === 0 ? final50A : final50B;
      return {
        finalStore: s.store,
        final50: f50,
        ready: s.store >= FLOOR,
        nearNothingFinal: s.store < NEAR_NOTHING,
        nearNothing50: f50 < NEAR_NOTHING,
        liveNow: (isCairn && s.cairn.record && s.cairn.record.live) ? 1 : 0,
        readHits: s.cairn.readHits,
        ownV: s.ownV,
        cargoSown: s.cargoSown,
        cargoRooted: s.cargoRooted,
        cargoRotted: s.cargoRotted,
        cargoInFlight: cargoInFlightFrom[idx],
        cargoDrawPaid: s.cargoDrawPaid,
        giftsWhileRefused: s.giftsWhileRefused,
        heldNo: s.heldNo,
        heldUnknown: s.heldUnknown,
        unfundedOffers: s.unfundedOffers,
        nosIssued: s.nosIssued,
        nosSent: s.nosSent,
        nosUnfunded: s.nosUnfunded,
        nosDropped: s.nosDropped,
        updatesExtended: s.updatesExtended,
        updatesCleared: s.updatesCleared,
        postsSent: s.postsSent,
        postsUnfunded: s.postsUnfunded,
        postsDroppedStale: s.postsDroppedStale,
        postsInFlight: postsInFlightFrom[idx],
        stonesPlaced: s.stonesPlaced,
        stonesReplaced: s.stonesReplaced,
        stonesWithdrawn: s.stonesWithdrawn,
        stonesExpired: s.stonesExpired,
        stonesLapsed: s.stonesLapsed,
        clearsApplied: s.clearsApplied,
        upkeepTicks: s.upkeepTicks,
        liveStoneTicks: s.liveStoneTicks,
        answersGiven: s.answersGiven,
        answersUnfunded: s.answersUnfunded,
        repliesDropped: s.repliesDropped,
        checksSent: s.checksSent,
        checksUnfunded: s.checksUnfunded,
        checksTimedOut: s.checksTimedOut,
        queriesDropped: s.queriesDropped,
        readsInFlight: readsInFlightFrom[idx],
        queriesInFlight: queriesInFlightFrom[idx],
        repliesInFlight: repliesInFlightTo[idx],
        readsReceived: s.readsReceived,
        readsCurrent: s.readsCurrent,
        readsSuperseded: s.readsSuperseded,
        readsExpired: s.readsExpired,
        readsEmpty: s.readsEmpty,
        readsSawNone: s.readsSawNone,
        readsSawWithdrawn: s.readsSawWithdrawn,
        readsSawExpired: s.readsSawExpired,
        readsSawLapsed: s.readsSawLapsed,
        readsMissedPost: s.readsMissedPost,
        noPaid: s.noPaid,
        postPaid: s.postPaid,
        upkeepPaid: s.upkeepPaid,
        readPaid: s.readPaid,
        ansPaid: s.ansPaid,
        coordPaid: s.noPaid + s.postPaid + s.upkeepPaid + s.readPaid + s.ansPaid
      };
    }

    const A = packShore(shores[0], 0);
    const B = packShore(shores[1], 1);

    return {
      mode: mode,
      config: cfg,
      series: series,
      A: A,
      B: B,
      pair: {
        meanFinal50: (final50A + final50B) / 2,
        bothReady: A.ready && B.ready,
        nearNothingFinal: A.nearNothingFinal || B.nearNothingFinal,
        nearNothing50: A.nearNothing50 || B.nearNothing50,
        split: Math.abs(diff50) > SPLIT_THRESHOLD,
        drained: final50A < DRAINED_THRESHOLD || final50B < DRAINED_THRESHOLD,
        cargoRooted: A.cargoRooted + B.cargoRooted,
        giftsWhileRefused: A.giftsWhileRefused + B.giftsWhileRefused,
        checksSent: A.checksSent + B.checksSent,
        readsReceived: A.readsReceived + B.readsReceived,
        readsSuperseded: A.readsSuperseded + B.readsSuperseded,
        readsExpired: A.readsExpired + B.readsExpired,
        stonesPlaced: A.stonesPlaced + B.stonesPlaced,
        stonesReplaced: A.stonesReplaced + B.stonesReplaced,
        stonesLapsed: A.stonesLapsed + B.stonesLapsed,
        answersGiven: A.answersGiven + B.answersGiven,
        upkeepPaid: A.upkeepPaid + B.upkeepPaid,
        coordPaid: A.coordPaid + B.coordPaid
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
        nearNothingFinal: 0,
        nearNothing50: 0,
        split: 0,
        drained: 0,
        cargoRooted: 0,
        giftsWhileRefused: 0,
        checksSent: 0,
        readsSuperseded: 0,
        stonesPlaced: 0,
        stonesLapsed: 0,
        answersGiven: 0,
        upkeepPaid: 0,
        coordPaid: 0,
        sumA50: 0,
        sumB50: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, cfg, { seed: cfg.seed + i });
      MODES.forEach(function (m) {
        const res = runWorld(m, c, false);
        const p = res.pair;
        const a = agg[m];
        if (p.bothReady) a.bothReady++;
        if (p.nearNothingFinal) a.nearNothingFinal++;
        if (p.nearNothing50) a.nearNothing50++;
        if (p.split) a.split++;
        if (p.drained) a.drained++;
        a.cargoRooted += p.cargoRooted;
        a.giftsWhileRefused += p.giftsWhileRefused;
        a.checksSent += p.checksSent;
        a.readsSuperseded += p.readsSuperseded;
        a.stonesPlaced += p.stonesPlaced;
        a.stonesLapsed += p.stonesLapsed;
        a.answersGiven += p.answersGiven;
        a.upkeepPaid += p.upkeepPaid;
        a.coordPaid += p.coordPaid;
        a.sumA50 += res.A.final50;
        a.sumB50 += res.B.final50;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      a.avgA50 = a.sumA50 / n;
      a.avgB50 = a.sumB50 / n;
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
    NEAR_NOTHING: NEAR_NOTHING,
    DRAINED_THRESHOLD: DRAINED_THRESHOLD,
    SPLIT_THRESHOLD: SPLIT_THRESHOLD,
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
    globalScope.CairnModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
