(function (globalScope) {
  'use strict';

  const GAIN = 0.030;
  const LOSS = 0.022;
  const MAX_STORE = 0.95;
  const FLOOR = LOSS / (GAIN + LOSS); // 11/26 ≈ 0.4230769...
  const NEAR = 0.05;
  const DRAINED = 0.35;

  const MODES = ['bound', 'free', 'priced', 'sponsored', 'walkaway'];

  const DEFAULT_CONFIG = {
    seed: 1,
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
    term: 48,
    noticeLead: 12,
    retryGap: 12,
    resignBelow: 1.0,
    canRefuse: true,
    serviceLease: 1
  };

  const PRESETS = {
    tight: {
      label: 'Tight berth (default)',
      start: 0.55,
      startSpread: 0.10,
      fallow: 0.62,
      lastFallow: 0.62,
      willing: 4,
      cost: 0.008,
      berthCost: 0.004,
      remoteCost: 0.001,
      noticeCost: 0.010,
      term: 48,
      noticeLead: 12,
      retryGap: 12,
      resignBelow: 1.0,
      canRefuse: true,
      serviceLease: 1
    },
    sustainable: {
      label: 'Below ceiling (0.005 + 0.004)',
      start: 0.55,
      startSpread: 0.10,
      fallow: 0.62,
      lastFallow: 0.62,
      willing: 4,
      cost: 0.005,
      berthCost: 0.004,
      remoteCost: 0.0,
      noticeCost: 0.006,
      term: 48,
      noticeLead: 12,
      retryGap: 12,
      resignBelow: 1.0,
      canRefuse: true,
      serviceLease: 1
    },
    thin: {
      label: 'Thin ring (refusals)',
      start: 0.40,
      startSpread: 0.04,
      fallow: 0.44,
      lastFallow: 0.44,
      willing: 4,
      cost: 0.008,
      berthCost: 0.004,
      remoteCost: 0.0,
      noticeCost: 0.015,
      term: 24,
      noticeLead: 6,
      retryGap: 12,
      resignBelow: 1.0,
      canRefuse: true,
      serviceLease: 1
    },
    expensive: {
      label: 'Expensive notice',
      start: 0.46,
      startSpread: 0.04,
      fallow: 0.62,
      lastFallow: 0.62,
      willing: 4,
      cost: 0.008,
      berthCost: 0.005,
      remoteCost: 0.0,
      noticeCost: 0.080,
      term: 20,
      noticeLead: 6,
      retryGap: 12,
      resignBelow: 1.0,
      canRefuse: true,
      serviceLease: 1
    },
    freeberth: {
      label: 'Free place (berth = 0)',
      start: 0.55,
      startSpread: 0.10,
      fallow: 0.62,
      lastFallow: 0.62,
      willing: 4,
      cost: 0.008,
      berthCost: 0.0,
      remoteCost: 0.0,
      noticeCost: 0.010,
      term: 48,
      noticeLead: 12,
      retryGap: 12,
      resignBelow: 1.0,
      canRefuse: true,
      serviceLease: 1
    },
    twowilling: {
      label: 'Two willing shores',
      start: 0.55,
      startSpread: 0.10,
      fallow: 0.62,
      lastFallow: 0.40,
      willing: 2,
      cost: 0.008,
      berthCost: 0.003,
      remoteCost: 0.001,
      noticeCost: 0.010,
      term: 48,
      noticeLead: 12,
      retryGap: 12,
      resignBelow: 1.0,
      canRefuse: true,
      serviceLease: 1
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

  // Shared keyed hash (Heard / Rest / Ricochet), uniform on [0, 1).
  function keyed(seed, tick, event) {
    let h = (seed | 0) ^ Math.imul((tick + 1) | 0, 0x9e3779b1) ^ Math.imul((event + 1) | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    const shores = clamp(Math.floor(num(c.shores, DEFAULT_CONFIG.shores)), 3, 6);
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
      term: Math.max(0, Math.floor(num(c.term, DEFAULT_CONFIG.term))),
      noticeLead: clamp(Math.floor(num(c.noticeLead, DEFAULT_CONFIG.noticeLead)), 0, 200),
      retryGap: clamp(Math.floor(num(c.retryGap, DEFAULT_CONFIG.retryGap)), 1, 200),
      resignBelow: clamp(num(c.resignBelow, DEFAULT_CONFIG.resignBelow), 0, 1),
      canRefuse: bool(c.canRefuse, DEFAULT_CONFIG.canRefuse),
      serviceLease: clamp(Math.floor(num(c.serviceLease, DEFAULT_CONFIG.serviceLease)), 1, 200)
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
      throw new Error('Unknown resignation mode: ' + mode);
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

    const location = 0; // The charge remains physically at shore 0.
    let accountable = 0;
    let tookAt = 1;
    let nextNoticeTick = 1;
    let pending = null;
    let overstaying = false;

    let noticesPublished = 0;
    let noticesUnfunded = 0;
    let handoffs = 0;
    let handoffsRefused = 0;
    let candidateRefusals = 0;
    let walkaways = 0;
    let noticePendingTicks = 0;
    let overstayTicks = 0;
    let unownedTicks = 0;

    let berthServed = 0;
    let berthMissed = 0;
    let berthSponsored = 0;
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

    const accountableTicks = new Array(n).fill(0);
    const berthPaidBy = new Array(n).fill(0);
    const servicePaidBy = new Array(n).fill(0);
    const noticePaidBy = new Array(n).fill(0);
    const tail = new Array(n).fill(0);

    const series = keepSeries ? [] : null;
    const events = keepSeries ? [] : null;

    function pay(i, amount) {
      if (amount <= 0) return true;
      if (q[i] + 1e-12 < amount) return false;
      q[i] = Math.max(0, q[i] - amount);
      return true;
    }

    function resolveNotice(tick) {
      const rec = pending;
      pending = null;
      let successor = -1;

      if (!p.canRefuse) {
        successor = rec.nominated;
      } else {
        for (let j = 0; j < n - 1; j++) {
          const cand = (rec.nominated + j) % n;
          const isWilling = cand < p.willing;
          const canBear = mode === 'sponsored'
            ? (q[cand] + 1e-12 >= p.reserve)
            : (q[cand] + 1e-12 >= p.reserve + p.berthCost);
          if (isWilling && canBear) {
            successor = cand;
            break;
          }
          candidateRefusals++;
        }
      }

      if (successor >= 0) {
        accountable = successor;
        tookAt = tick;
        overstaying = false;
        nextNoticeTick = tick + p.term;
        handoffs++;
        if (events) {
          events.push({
            tick: tick,
            kind: 'handoff',
            from: rec.from,
            to: successor,
            careMissed: careMissed,
            berthMissed: berthMissed
          });
        }
        return 'handoff';
      }

      handoffsRefused++;
      if (mode === 'walkaway') {
        accountable = -1;
        overstaying = false;
        walkaways++;
        if (events) {
          events.push({
            tick: tick,
            kind: 'walkaway',
            from: rec.from,
            to: -1,
            careMissed: careMissed,
            berthMissed: berthMissed
          });
        }
        return 'walkaway';
      }

      overstaying = true;
      nextNoticeTick = tick + p.retryGap;
      if (events) {
        events.push({
          tick: tick,
          kind: 'refused',
          from: rec.from,
          to: -1,
          careMissed: careMissed,
          berthMissed: berthMissed
        });
      }
      return 'refused';
    }

    for (let t = 1; t <= p.ticks; t++) {
      const prevHost = q[location];
      const prevMean = sumArr(q) / n;
      let tickEvt = null;

      // 1. Resolve due resignation notice.
      if (pending && t >= pending.endTick) {
        tickEvt = resolveNotice(t);
      }

      // 2. Publish a resignation notice once term has elapsed.
      if (
        mode !== 'bound' &&
        accountable >= 0 &&
        !pending &&
        p.term > 0 &&
        t - tookAt >= p.term &&
        t >= nextNoticeTick &&
        q[accountable] <= p.resignBelow + 1e-12
      ) {
        const fee = mode === 'free' ? 0 : p.noticeCost;
        if (pay(accountable, fee)) {
          noticeCostPaid += fee;
          noticePaidBy[accountable] += fee;
          noticesPublished++;
          pending = {
            from: accountable,
            nominated: (accountable + 1) % n,
            publishedAt: t,
            endTick: t + p.noticeLead,
            settledMissed: careMissed
          };
          if (p.noticeLead === 0) {
            tickEvt = resolveNotice(t);
          }
        } else {
          noticesUnfunded++;
          nextNoticeTick = t + p.retryGap;
          tickEvt = 'unfunded_notice';
          if (events) {
            events.push({
              tick: t,
              kind: 'unfunded_notice',
              from: accountable,
              to: -1,
              careMissed: careMissed,
              berthMissed: berthMissed
            });
          }
        }
      }

      // 3. Berth cost (place at location = 0).
      let berthPayer = -1;
      let berthStatus = 'free';
      if (p.berthCost > 0) {
        if (mode === 'sponsored') {
          let bestDetached = -1, bestDetachedQ = -1;
          let bestAny = -1, bestAnyQ = -1;
          for (let i = 0; i < n; i++) {
            if (i < p.willing && q[i] + 1e-12 >= p.reserve + p.berthCost) {
              if (i !== accountable && i !== location && q[i] > bestDetachedQ + 1e-12) {
                bestDetached = i;
                bestDetachedQ = q[i];
              }
              if (q[i] > bestAnyQ + 1e-12) {
                bestAny = i;
                bestAnyQ = q[i];
              }
            }
          }
          berthPayer = bestDetached >= 0 ? bestDetached : bestAny;
          if (berthPayer < 0 && accountable >= 0 && q[accountable] + 1e-12 >= p.berthCost) {
            berthPayer = accountable;
          }
        } else {
          berthPayer = accountable >= 0 ? accountable : location;
        }

        if (berthPayer >= 0 && pay(berthPayer, p.berthCost)) {
          berthServed++;
          berthCostPaid += p.berthCost;
          berthPaidBy[berthPayer] += p.berthCost;
          berthStatus = 'paid';
          if (accountable >= 0 && berthPayer !== accountable) {
            berthSponsored++;
          }
        } else {
          berthPayer = -1;
          berthMissed++;
          berthStatus = 'missed';
        }
      } else {
        berthServed++;
      }

      // 4. One occasion of funded care (guarded rotation among willing shores).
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
        careStatus = 'served';
        gap = 0;
      } else {
        servicePayer = -1;
        careMissed++;
        gap++;
        if (gap > maxGap) maxGap = gap;
      }

      // 5. Exogenous fallow mending and tick bookkeeping.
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
        if (pending) noticePendingTicks++;
        if (overstaying) overstayTicks++;
      } else {
        unownedTicks++;
      }

      if (keepSeries) {
        series.push({
          tick: t,
          minStore: minNow,
          hostStore: q[location],
          meanStore: sumNow / n,
          rateHost: q[location] - prevHost,
          rateMean: sumNow / n - prevMean,
          accountable: accountable,
          berthPayer: berthPayer,
          berthStatus: berthStatus,
          careStatus: careStatus,
          pending: pending !== null,
          overstaying: overstaying,
          event: tickEvt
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

    const totalCostPaid = serviceCostPaid + remoteCostPaid + berthCostPaid + noticeCostPaid;
    const budgetError = finalSum - initialSum - mending + totalCostPaid;

    return {
      mode: mode,
      config: p,
      location: location,
      accountable: accountable,
      initial: initial,
      final: q.slice(),
      tail: tail,
      minTail: minTail,
      minFinal: minFinal,
      allReady50: minTail >= FLOOR,
      drained50: minTail < DRAINED,
      nearFinal: minFinal < NEAR,
      near50: minTail < NEAR,
      noticesPublished: noticesPublished,
      noticesUnfunded: noticesUnfunded,
      handoffs: handoffs,
      handoffsRefused: handoffsRefused,
      candidateRefusals: candidateRefusals,
      walkaways: walkaways,
      noticePendingTicks: noticePendingTicks,
      overstayTicks: overstayTicks,
      unownedTicks: unownedTicks,
      berthServed: berthServed,
      berthMissed: berthMissed,
      berthSponsored: berthSponsored,
      careServed: careServed,
      careMissed: careMissed,
      careRemote: careRemote,
      maxGap: maxGap,
      mending: mending,
      serviceCostPaid: serviceCostPaid,
      remoteCostPaid: remoteCostPaid,
      berthCostPaid: berthCostPaid,
      noticeCostPaid: noticeCostPaid,
      totalCostPaid: totalCostPaid,
      budgetError: budgetError,
      accountableTicks: accountableTicks,
      berthPaidBy: berthPaidBy,
      servicePaidBy: servicePaidBy,
      noticePaidBy: noticePaidBy,
      pendingAtEnd: pending !== null,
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
        mode: m,
        count: n,
        allReady50: 0,
        drained50: 0,
        nearFinal: 0,
        near50: 0,
        minTail: 0,
        hostTail: 0,
        handoffs: 0,
        handoffsRefused: 0,
        noticesUnfunded: 0,
        walkaways: 0,
        overstayTicks: 0,
        unownedTicks: 0,
        careMissed: 0,
        berthMissed: 0,
        berthSponsored: 0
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
        a.handoffsRefused += r.handoffsRefused;
        a.noticesUnfunded += r.noticesUnfunded;
        a.walkaways += r.walkaways;
        a.overstayTicks += r.overstayTicks;
        a.unownedTicks += r.unownedTicks;
        a.careMissed += r.careMissed;
        a.berthMissed += r.berthMissed;
        a.berthSponsored += r.berthSponsored;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      a.avgMinTail = a.minTail / n;
      a.avgHostTail = a.hostTail / n;
      a.avgHandoffs = a.handoffs / n;
      a.avgRefused = a.handoffsRefused / n;
      a.avgUnfundedNotice = a.noticesUnfunded / n;
      a.avgOverstay = a.overstayTicks / n;
      a.avgUnowned = a.unownedTicks / n;
      a.avgCareMissed = a.careMissed / n;
      a.avgBerthMissed = a.berthMissed / n;
      a.avgSponsored = a.berthSponsored / n;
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
    globalScope.ResignationModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
