(function (globalScope) {
  'use strict';

  // Canon cargo physics, shared with the other benches.
  const GAIN = 0.030;
  const LOSS = 0.022;
  const DRAW = 0.004;
  const CARGO_MASS = 6;
  const CARGO_DRAW = DRAW * CARGO_MASS; // 0.024
  const MAX_STORE = 0.95;
  const FLOOR = LOSS / (GAIN + LOSS); // 11/26
  const NEAR_NOTHING = 0.05;
  const DRAINED = 0.35;

  const MODES = ['open', 'stop', 'single', 'chain', 'toll', 'consent'];

  const DEFAULT_CONFIG = {
    seed: 41,
    ticks: 600,
    shores: 4,
    start: 0.34,
    fallow: 0.62,
    fallowRate: 0.012,
    offerEvery: 12,
    stagger: 3,
    cargoLag: 12,
    hopLimit: 8,        // -1 means no hop limit
    toll: 0.012,
    freeForward: false,
    wireLag: 5,
    wireLoss: 0.50,
    requestCost: 0.006,
    answerCost: 0.004,
    stopOffersAt: 0
  };

  const PRESETS = {
    thin: { label: 'Thin ring (start 0.34)' },
    stocked: { label: 'Stocked ring (start 0.55)', start: 0.55 },
    lowfallow: { label: 'Fallow below the floor (0.40)', fallow: 0.40 },
    slow: { label: 'Slow giving (every 24)', offerEvery: 24, stagger: 6 },
    cease: { label: 'Giving ceases at tick 300 (limit 8)', stopOffersAt: 300 },
    unbounded: { label: 'No hop limit, giving stops at 300', hopLimit: -1, stopOffersAt: 300 },
    freefwd: { label: 'Free forwarding (control)', freeForward: true },
    five: { label: 'Five shores', shores: 5 },
    clear: { label: 'Clear wire (0% loss)', wireLoss: 0 }
  };

  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function num(v, d) {
    if (v === undefined || v === null || v === '') return d;
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  }

  // The shared keyed hash from Heard and Rest, rather than hash01 (which the PR 109 council found biased).
  function keyed(seed, tick, event) {
    let h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // Stable offering-identity tag: depends on scheduled offering (born, origin), hop count, and event kind,
  // so simultaneous arrivals never share a draw and unfunded launches do not shift another gift's draw.
  function eventTag(kind, g) {
    return ((kind << 20) ^ Math.imul(g.born + 1, 131) ^ (g.origin << 10) ^ (g.hops & 1023)) >>> 0;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const shores = clamp(Math.floor(num(c.shores, 4)), 3, 6);
    const offerEvery = Math.max(1, Math.floor(num(c.offerEvery, 12)));
    let hopLimit;
    if (c.hopLimit === Infinity || c.hopLimit === 'none' || Number(c.hopLimit) < 0) {
      hopLimit = -1;
    } else {
      hopLimit = clamp(Math.floor(num(c.hopLimit, 8)), 0, 64);
    }
    const starts = Array.isArray(c.starts) && c.starts.length === shores
      ? c.starts.map(function (v) { return clamp(num(v, 0.34), 0, MAX_STORE); })
      : null;
    return {
      seed: Math.floor(num(c.seed, 41)),
      ticks: clamp(Math.floor(num(c.ticks, 600)), 20, 60000),
      shores: shores,
      start: clamp(num(c.start, 0.34), 0, MAX_STORE),
      starts: starts,
      fallow: clamp(num(c.fallow, 0.62), 0, MAX_STORE),
      fallowRate: clamp(num(c.fallowRate, 0.012), 0, 1),
      offerEvery: offerEvery,
      stagger: clamp(Math.floor(num(c.stagger, 3)), 0, offerEvery - 1),
      cargoLag: clamp(Math.floor(num(c.cargoLag, 12)), 1, 60),
      hopLimit: hopLimit,
      toll: clamp(num(c.toll, 0.012), 0, 0.5),
      freeForward: Boolean(c.freeForward),
      wireLag: clamp(Math.floor(num(c.wireLag, 5)), 1, 60),
      wireLoss: clamp(num(c.wireLoss, 0.5), 0, 1),
      requestCost: clamp(num(c.requestCost, 0.006), 0, 0.5),
      answerCost: clamp(num(c.answerCost, 0.004), 0, 0.5),
      stopOffersAt: Math.max(0, Math.floor(num(c.stopOffersAt, 0)))
    };
  }

  function hopLimitFor(mode, cfg) {
    if (mode === 'single') return 1;
    if (mode === 'open' || mode === 'stop') return 0;
    return cfg.hopLimit; // -1 means unbounded
  }

  function runWorld(mode, rawCfg, recordSeries) {
    if (MODES.indexOf(mode) === -1) throw new Error('Unknown mode: ' + mode);
    const cfg = normalizeConfig(rawCfg);
    const N = cfg.shores;
    const T = cfg.ticks;
    const keep = recordSeries !== false;
    const limit = hopLimitFor(mode, cfg);
    const store = [], paid = [];
    for (let i = 0; i < N; i++) {
      store.push(cfg.starts ? cfg.starts[i] : cfg.start);
      paid.push(0);
    }
    let queue = [];   // gifts traveling: { id, origin, to, due, hops, born }
    let held = [];    // consent: gifts held at a refusing shore awaiting the next shore's answer
    let nextId = 0;
    const c = {
      launched: 0, launchUnfunded: 0, landed: 0, rooted: 0, rotted: 0,
      refused: 0, forwarded: 0, forwardUnfunded: 0,
      dropped: 0, droppedRefused: 0, droppedLimit: 0, droppedUnfunded: 0,
      droppedNextRefused: 0, droppedTimeout: 0, droppedAskUnfunded: 0,
      asks: 0, requestsLost: 0, answersSent: 0, answersUnfunded: 0, answersLost: 0,
      grants: 0, nextRefusals: 0,
      drawPaid: 0, tollPaid: 0, askPaid: 0, answerPaid: 0
    };
    const hopLanded = {}, hopDropped = {};
    const series = keep ? [] : null;
    const win = Math.min(50, T);
    const sum50 = new Array(N).fill(0);
    let inSum50 = 0, travSum50 = 0, heldSum50 = 0, ticksNearNothing50 = 0;
    const inSeries = [];
    let emptyAfterStopTick = null;

    function pay(i, amount, field) {
      if (amount <= 0) return true;
      if (store[i] + 1e-12 < amount) return false;
      store[i] = Math.max(0, store[i] - amount);
      paid[i] += amount;
      c[field] += amount;
      return true;
    }
    function drop(g, why) {
      c.dropped++;
      c[why]++;
      hopDropped[g.hops] = (hopDropped[g.hops] || 0) + 1;
    }

    for (let t = 1; t <= T; t++) {
      const events = keep ? [] : null;
      // 1. Gifts arrive. A shore below the floor refuses; what happens next is the world's rule.
      const stay = [];
      for (const g of queue) {
        if (g.due !== t) { stay.push(g); continue; }
        const r = store[g.to];
        if (mode === 'open' || !(r < FLOOR)) {
          const rooted = keyed(cfg.seed, t, eventTag(1, g)) < r;
          if (rooted) { store[g.to] = clamp(r + GAIN * CARGO_MASS, 0, MAX_STORE); c.rooted++; }
          else { store[g.to] = clamp(r - LOSS * CARGO_MASS, 0, MAX_STORE); c.rotted++; }
          c.landed++;
          hopLanded[g.hops] = (hopLanded[g.hops] || 0) + 1;
          if (events) events.push((rooted ? 'root_' : 'rot_') + g.to + '_h' + g.hops);
          continue;
        }
        c.refused++;
        if (mode === 'stop') { drop(g, 'droppedRefused'); if (events) events.push('drop_' + g.to); continue; }
        if (limit >= 0 && g.hops >= limit) { drop(g, 'droppedLimit'); if (events) events.push('limit_' + g.to); continue; }
        const nx = (g.to + 1) % N;
        if (mode === 'consent') {
          if (!pay(g.to, cfg.requestCost, 'askPaid')) { drop(g, 'droppedAskUnfunded'); continue; }
          c.asks++;
          const reqLost = keyed(cfg.seed, t, eventTag(2, g)) < cfg.wireLoss;
          if (reqLost) c.requestsLost++;
          held.push({
            g: g, at: g.to, nx: nx, asked: t, reqLost: reqLost,
            answered: false, ansUnfunded: false, ansLost: false, grant: false,
            ansDue: t + 2 * cfg.wireLag, deadline: t + 2 * cfg.wireLag + 2
          });
          if (events) events.push('ask_' + g.to + '_' + nx);
          continue;
        }
        const fwdDraw = cfg.freeForward ? 0 : CARGO_DRAW;
        const extra = mode === 'toll' ? cfg.toll : 0;
        if (store[g.to] + 1e-12 < fwdDraw + extra) {
          c.forwardUnfunded++;
          drop(g, 'droppedUnfunded');
          continue;
        }
        if (fwdDraw) pay(g.to, fwdDraw, 'drawPaid');
        if (extra) pay(g.to, extra, 'tollPaid');
        c.forwarded++;
        stay.push({ id: g.id, origin: g.origin, to: nx, due: t + cfg.cargoLag, hops: g.hops + 1, born: g.born });
        if (events) events.push('fwd_' + g.to + '_' + nx + '_h' + (g.hops + 1));
      }
      queue = stay;

      // 2. Consent answers: authored at asked + wireLag, received back at asked + 2 * wireLag.
      if (held.length) {
        const hk = [];
        for (const h of held) {
          if (!h.answered && t >= h.asked + cfg.wireLag) {
            h.answered = true;
            if (!h.reqLost) {
              if (pay(h.nx, cfg.answerCost, 'answerPaid')) {
                c.answersSent++;
                h.grant = !(store[h.nx] < FLOOR);
                h.ansLost = keyed(cfg.seed, t, eventTag(3, h.g)) < cfg.wireLoss;
                if (h.ansLost) c.answersLost++;
                if (events) events.push((h.grant ? 'ans_grant_' : 'ans_refuse_') + h.nx);
              } else {
                h.ansUnfunded = true;
                c.answersUnfunded++;
              }
            }
          }
          if (h.answered && !h.reqLost && !h.ansUnfunded && !h.ansLost && t >= h.ansDue) {
            if (h.grant) {
              c.grants++;
              const fwdDraw = cfg.freeForward ? 0 : CARGO_DRAW;
              if (!pay(h.at, fwdDraw, 'drawPaid')) {
                c.forwardUnfunded++;
                drop(h.g, 'droppedUnfunded');
                if (events) events.push('grant_unfunded_' + h.at);
                continue;
              }
              c.forwarded++;
              queue.push({ id: h.g.id, origin: h.g.origin, to: h.nx, due: t + cfg.cargoLag, hops: h.g.hops + 1, born: h.g.born });
              if (events) events.push('grant_' + h.nx);
              continue;
            }
            c.nextRefusals++;
            drop(h.g, 'droppedNextRefused');
            if (events) events.push('refuse_' + h.nx);
            continue;
          }
          if (h.answered && t >= h.deadline) {
            drop(h.g, 'droppedTimeout');
            if (events) events.push('timeout_' + h.at);
            continue;
          }
          hk.push(h);
        }
        held = hk;
      }

      // 3. Each shore offers a gift to its clockwise neighbour on its own staggered schedule.
      const offering = !(cfg.stopOffersAt > 0 && t >= cfg.stopOffersAt);
      if (offering) {
        for (let i = 0; i < N; i++) {
          if ((t + i * cfg.stagger) % cfg.offerEvery !== 0) continue;
          if (!pay(i, CARGO_DRAW, 'drawPaid')) { c.launchUnfunded++; continue; }
          c.launched++;
          queue.push({ id: nextId++, origin: i, to: (i + 1) % N, due: t + cfg.cargoLag, hops: 0, born: t });
        }
      }

      // 4. Fallow relaxation.
      for (let i = 0; i < N; i++) store[i] = clamp(store[i] + cfg.fallowRate * (cfg.fallow - store[i]), 0, MAX_STORE);

      const traveling = queue.length;
      const heldNow = held.length;
      const inFlight = traveling + heldNow;
      inSeries.push(inFlight);
      if (cfg.stopOffersAt > 0 && t > cfg.stopOffersAt && inFlight === 0 && emptyAfterStopTick === null) {
        emptyAfterStopTick = t;
      }
      if (t > T - win) {
        for (let i = 0; i < N; i++) sum50[i] += store[i];
        inSum50 += inFlight;
        travSum50 += traveling;
        heldSum50 += heldNow;
        if (store.some(function (s) { return s < NEAR_NOTHING; })) ticksNearNothing50++;
      }
      if (keep) series.push({ tick: t, stores: store.slice(), inFlight: inFlight, traveling: traveling, held: heldNow, events: events.join(';') });
    }

    const tail = sum50.map(function (v) { return v / win; });
    const inFlightTail = inSum50 / win;
    const travelingTail = travSum50 / win;
    const heldTail = heldSum50 / win;
    const meanStoreTail = tail.reduce(function (a, b) { return a + b; }, 0) / N;
    const first = inSeries.slice(Math.floor(T / 3), Math.floor(2 * T / 3));
    const meanFirst = first.reduce(function (a, b) { return a + b; }, 0) / first.length;
    const inFlightEnd = queue.length + held.length;
    return {
      mode: mode, config: cfg, series: series,
      stores: store.slice(), tail: tail, paid: paid.slice(),
      counts: Object.assign({}, c),
      hopLanded: hopLanded, hopDropped: hopDropped,
      inFlightEnd: inFlightEnd,
      inFlightTail: inFlightTail,
      travelingTail: travelingTail,
      heldTail: heldTail,
      inFlightMid: meanFirst,
      meanStoreTail: meanStoreTail,
      meanStoreFinal: store.reduce(function (a, b) { return a + b; }, 0) / N,
      minStoreFinal: Math.min.apply(null, store),
      ticksNearNothing50: ticksNearNothing50,
      emptyAfterStopTick: emptyAfterStopTick,
      nearNothingFinal: store.some(function (s) { return s < NEAR_NOTHING; }),
      nearNothing50: tail.some(function (s) { return s < NEAR_NOTHING; }),
      drained50: tail.some(function (s) { return s < DRAINED; }),
      allReady50: tail.every(function (s) { return s >= FLOOR; }),
      conservation: c.launched === c.landed + c.dropped + inFlightEnd
    };
  }

  const SUM_FIELDS = ['launched', 'landed', 'rooted', 'rotted', 'refused', 'forwarded', 'forwardUnfunded',
    'dropped', 'droppedRefused', 'droppedLimit', 'droppedUnfunded', 'droppedNextRefused', 'droppedTimeout',
    'asks', 'requestsLost', 'answersSent', 'answersUnfunded', 'answersLost', 'grants', 'nextRefusals',
    'drawPaid', 'tollPaid', 'askPaid', 'answerPaid'];

  function runAll(rawCfg) {
    const out = { config: normalizeConfig(rawCfg) };
    MODES.forEach(function (m) { out[m] = runWorld(m, rawCfg, true); });
    return out;
  }

  function runBatch(rawCfg, count) {
    const cfg = normalizeConfig(rawCfg);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    MODES.forEach(function (m) {
      const a = { mode: m, count: n, nearNothingFinal: 0, nearNothing50: 0, drained50: 0, allReady50: 0,
        inFlightTail: 0, travelingTail: 0, heldTail: 0, inFlightMid: 0, meanStoreTail: 0, meanStoreFinal: 0,
        inFlightEnd: 0, ticksNearNothing50: 0, hopLanded: {}, hopDropped: {} };
      SUM_FIELDS.forEach(function (k) { a[k] = 0; });
      a._in = [];
      agg[m] = a;
    });
    for (let i = 0; i < n; i++) {
      const cc = Object.assign({}, cfg, { seed: cfg.seed + i });
      MODES.forEach(function (m) {
        const r = runWorld(m, cc, false);
        const a = agg[m];
        ['nearNothingFinal', 'nearNothing50', 'drained50', 'allReady50'].forEach(function (k) { a[k] += r[k] ? 1 : 0; });
        ['inFlightTail', 'travelingTail', 'heldTail', 'inFlightMid', 'meanStoreTail', 'meanStoreFinal', 'inFlightEnd', 'ticksNearNothing50'].forEach(function (k) { a[k] += r[k]; });
        SUM_FIELDS.forEach(function (k) { a[k] += r.counts[k]; });
        a._in.push(r.inFlightTail);
        Object.keys(r.hopLanded).forEach(function (h) { a.hopLanded[h] = (a.hopLanded[h] || 0) + r.hopLanded[h]; });
        Object.keys(r.hopDropped).forEach(function (h) { a.hopDropped[h] = (a.hopDropped[h] || 0) + r.hopDropped[h]; });
      });
    }
    MODES.forEach(function (m) {
      const a = agg[m];
      ['inFlightTail', 'travelingTail', 'heldTail', 'inFlightMid', 'meanStoreTail', 'meanStoreFinal', 'inFlightEnd', 'ticksNearNothing50'].forEach(function (k) { a[k] /= n; });
      SUM_FIELDS.forEach(function (k) { a[k] /= n; });
      const mean = a.inFlightTail;
      const varr = n > 1 ? a._in.reduce(function (s, x) { return s + (x - mean) * (x - mean); }, 0) / (n - 1) : 0;
      a.inFlightTailSE = Math.sqrt(varr / n);
      delete a._in;
    });
    return { config: cfg, count: n, modes: agg };
  }

  function paired(rawCfg, count, modeA, modeB, field) {
    const cfg = normalizeConfig(rawCfg);
    const n = Math.max(1, Math.floor(num(count, 1000)));
    const d = [];
    for (let i = 0; i < n; i++) {
      const cc = Object.assign({}, cfg, { seed: cfg.seed + i });
      const a = runWorld(modeA, cc, false), b = runWorld(modeB, cc, false);
      const va = field in a ? a[field] : a.counts[field];
      const vb = field in b ? b[field] : b.counts[field];
      d.push(va - vb);
    }
    const mean = d.reduce(function (s, x) { return s + x; }, 0) / n;
    const varr = n > 1 ? d.reduce(function (s, x) { return s + (x - mean) * (x - mean); }, 0) / (n - 1) : 0;
    return { mean: mean, se: Math.sqrt(varr / n), n: n };
  }

  const api = {
    GAIN: GAIN, LOSS: LOSS, DRAW: DRAW, CARGO_MASS: CARGO_MASS, CARGO_DRAW: CARGO_DRAW,
    MAX_STORE: MAX_STORE, FLOOR: FLOOR, NEAR_NOTHING: NEAR_NOTHING, DRAINED: DRAINED,
    MODES: MODES, DEFAULT_CONFIG: DEFAULT_CONFIG, PRESETS: PRESETS,
    keyed: keyed, eventTag: eventTag, normalizeConfig: normalizeConfig, hopLimitFor: hopLimitFor,
    runWorld: runWorld, runAll: runAll, runBatch: runBatch, paired: paired
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalScope.RicochetModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
