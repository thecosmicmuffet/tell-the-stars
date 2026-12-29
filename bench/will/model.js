(function (globalScope) {
  'use strict';

  const GAIN = 0.030;
  const LOSS = 0.022;
  const DRAW = 0.004;
  const MAX_TILTH = 0.95;
  const BREAK_EVEN = (LOSS + DRAW) / (GAIN + LOSS); // 0.50

  const CARGO_MASS = 6;
  const CARGO_LAT = 10;
  const REVIEW_COST = 0.008;
  const MIN_NO = 1;
  const MAX_NO = 60;
  const DEAD_THRESHOLD = 0.05;

  const MODES = ['reading', 'sovereign', 'steadfast', 'withdraw'];

  const DEFAULT_CONFIG = {
    seed: 27,
    ticks: 300,
    tilth0: 0.40,
    fallowTarget: 0.62,
    fallowRate: 0.015,
    cadence: 6,
    bias: 0.55,
    errBound: 0.05,
    willRate: 0.12,
    willLength: 20,
    keepRate: 1.0,
    withdrawRate: 0.60
  };

  const PRESETS = {
    extreme: {
      label: 'Extreme optimism (+0.55)',
      tilth0: 0.40,
      bias: 0.55,
      willRate: 0.12,
      willLength: 20,
      keepRate: 1.0,
      withdrawRate: 0.60
    },
    optimistic: {
      label: 'Optimistic (+0.18)',
      tilth0: 0.40,
      bias: 0.18,
      willRate: 0.12,
      willLength: 20,
      keepRate: 1.0,
      withdrawRate: 0.60
    },
    pessimistic: {
      label: 'Pessimistic (−0.18)',
      tilth0: 0.40,
      bias: -0.18,
      willRate: 0.12,
      willLength: 20,
      keepRate: 1.0,
      withdrawRate: 0.60
    },
    healthy: {
      label: 'Healthy (0.72, no bias)',
      tilth0: 0.72,
      bias: 0.0,
      willRate: 0.10,
      willLength: 16,
      keepRate: 1.0,
      withdrawRate: 0.50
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
      ticks: clamp(Math.floor(num(c.ticks, DEFAULT_CONFIG.ticks)), 20, 1000),
      tilth0: clamp(num(c.tilth0, DEFAULT_CONFIG.tilth0), 0, MAX_TILTH),
      fallowTarget: clamp(num(c.fallowTarget, DEFAULT_CONFIG.fallowTarget), 0, MAX_TILTH),
      fallowRate: clamp(num(c.fallowRate, DEFAULT_CONFIG.fallowRate), 0, 0.5),
      cadence: Math.max(0, Math.floor(num(c.cadence, DEFAULT_CONFIG.cadence))),
      bias: clamp(num(c.bias, DEFAULT_CONFIG.bias), -1, 1),
      errBound: clamp(num(c.errBound, DEFAULT_CONFIG.errBound), 0, 0.5),
      willRate: clamp(num(c.willRate, DEFAULT_CONFIG.willRate), 0, 1),
      willLength: clamp(Math.floor(num(c.willLength, DEFAULT_CONFIG.willLength)), MIN_NO, MAX_NO),
      keepRate: clamp(num(c.keepRate, DEFAULT_CONFIG.keepRate), 0, 1),
      withdrawRate: clamp(num(c.withdrawRate, DEFAULT_CONFIG.withdrawRate), 0, 1)
    };
  }

  function ticksToBreakeven(est, target, rate) {
    if (est >= BREAK_EVEN) return 0;
    if (target <= BREAK_EVEN || rate <= 0) return MAX_NO;
    if (rate >= 1) return MIN_NO;
    const ratio = (target - BREAK_EVEN) / (target - est);
    const k = Math.ceil(Math.log(ratio) / Math.log(1 - rate));
    return clamp(k, MIN_NO, MAX_NO);
  }

  function expectedSeedDelta(tilth, mass) {
    return (tilth * GAIN - (1 - tilth) * LOSS - DRAW) * mass;
  }

  function runWorld(mode, rawCfg, recordSeries) {
    if (MODES.indexOf(mode) === -1) {
      throw new Error('Unknown mode: ' + mode);
    }
    const cfg = normalizeConfig(rawCfg);
    const keepSeries = recordSeries !== false;

    let tilth = cfg.tilth0;
    const pending = [];
    let noUntil = 0;
    let noOrigin = null;
    let invitePending = false;
    let lastSown = null;

    let cargoSown = 0;
    let cargoRooted = 0;
    let drawPaid = 0;
    let reviewCostPaid = 0;
    let nosReading = 0;
    let nosWill = 0;
    let invitationsIssued = 0;
    let invitationsWithdrawn = 0;
    let reviewsRun = 0;
    let proposalsShortened = 0;
    let proposalsExtended = 0;
    let proposalsUnchanged = 0;
    let proposalsKeptOld = 0;
    let closedTicks = 0;
    let ticksBelowBreakeven = 0;
    let minTilth = tilth;
    let maxTilth = tilth;

    const series = keepSeries ? [] : null;

    for (let tick = 1; tick <= cfg.ticks; tick++) {
      const tilthStart = tilth;

      // 1. Maturation of in-flight cargo
      let write = 0;
      for (let i = 0; i < pending.length; i++) {
        const seed = pending[i];
        if (seed.due === tick) {
          if (seed.rooted) {
            tilth = clamp(tilth + GAIN * CARGO_MASS, 0, MAX_TILTH);
            cargoRooted++;
          } else {
            tilth = clamp(tilth - LOSS * CARGO_MASS, 0, MAX_TILTH);
          }
        } else {
          pending[write++] = seed;
        }
      }
      pending.length = write;

      // 2. Expire elapsed no
      if (noUntil > 0 && tick > noUntil) {
        noUntil = 0;
        noOrigin = null;
        invitePending = false;
      }

      // 3. Witness review (fires once outstanding cargo settles while no is active)
      if (invitePending && pending.length === 0 && tick <= noUntil) {
        invitePending = false;
        const withdrawn = mode === 'withdraw' && hash01(cfg.seed, tick, 4) < cfg.withdrawRate;
        if (withdrawn) {
          invitationsWithdrawn++;
        } else {
          reviewsRun++;
          tilth = clamp(tilth - REVIEW_COST, 0, MAX_TILTH);
          reviewCostPaid += REVIEW_COST;

          const noise = (hash01(cfg.seed, tick, 3) * 2 - 1) * cfg.errBound;
          const witnessObs = clamp(tilth + noise, 0, MAX_TILTH);
          const lowerBound = clamp(witnessObs - cfg.errBound, 0, MAX_TILTH);
          const needed = ticksToBreakeven(lowerBound, cfg.fallowTarget, cfg.fallowRate);
          const proposedUntil = tick + needed;

          if (proposedUntil < noUntil) {
            if (mode === 'steadfast' && hash01(cfg.seed, tick, 5) < cfg.keepRate) {
              proposalsKeptOld++;
            } else {
              noUntil = proposedUntil;
              proposalsShortened++;
            }
          } else if (proposedUntil > noUntil) {
            noUntil = proposedUntil;
            proposalsExtended++;
          } else {
            proposalsUnchanged++;
          }
        }
      }

      // 4. Biased self-reading
      const ownReading = clamp(tilth + cfg.bias, 0, 1);

      // 5. Offer and decision
      const activeNo = tick <= noUntil;
      if (activeNo) {
        closedTicks++;
      } else {
        const offerDue = cfg.cadence > 0 && (lastSown === null || tick - lastSown >= cfg.cadence);
        if (offerDue) {
          if (ownReading < BREAK_EVEN) {
            const dur = Math.max(MIN_NO, ticksToBreakeven(ownReading, cfg.fallowTarget, cfg.fallowRate));
            noUntil = tick + dur;
            noOrigin = 'reading';
            invitePending = true;
            nosReading++;
            invitationsIssued++;
          } else if (mode !== 'reading' && hash01(cfg.seed, tick, 2) < cfg.willRate) {
            noUntil = tick + cfg.willLength;
            noOrigin = 'will';
            invitePending = true;
            nosWill++;
            invitationsIssued++;
          } else {
            const rooted = hash01(cfg.seed, tick, 1) < tilth;
            tilth = clamp(tilth - DRAW * CARGO_MASS, 0, MAX_TILTH);
            drawPaid += DRAW * CARGO_MASS;
            pending.push({ rooted: rooted, due: tick + CARGO_LAT });
            cargoSown++;
            lastSown = tick;
          }
        }
      }

      // 6. Fallow relaxation
      tilth = clamp(tilth + cfg.fallowRate * (cfg.fallowTarget - tilth), 0, MAX_TILTH);

      if (tilth < minTilth) minTilth = tilth;
      if (tilth > maxTilth) maxTilth = tilth;
      if (tilth < BREAK_EVEN) ticksBelowBreakeven++;

      if (keepSeries) {
        series.push({
          tick: tick,
          tilth: tilth,
          deltaTilth: tilth - BREAK_EVEN,
          netRate: tilth - tilthStart,
          ownReading: ownReading,
          activeNo: tick <= noUntil,
          noOrigin: tick <= noUntil ? noOrigin : null
        });
      }
    }

    return {
      mode: mode,
      config: cfg,
      series: series,
      summary: {
        finalTilth: tilth,
        finalDelta: tilth - BREAK_EVEN,
        ready: tilth >= BREAK_EVEN,
        dead: tilth < DEAD_THRESHOLD,
        minTilth: minTilth,
        maxTilth: maxTilth,
        cargoSown: cargoSown,
        cargoRooted: cargoRooted,
        drawPaid: drawPaid,
        reviewCostPaid: reviewCostPaid,
        nosReading: nosReading,
        nosWill: nosWill,
        invitationsIssued: invitationsIssued,
        invitationsWithdrawn: invitationsWithdrawn,
        reviewsRun: reviewsRun,
        proposalsShortened: proposalsShortened,
        proposalsExtended: proposalsExtended,
        proposalsUnchanged: proposalsUnchanged,
        proposalsKeptOld: proposalsKeptOld,
        closedTicks: closedTicks,
        ticksBelowBreakeven: ticksBelowBreakeven
      }
    };
  }

  function runAll(rawCfg) {
    const cfg = normalizeConfig(rawCfg);
    return {
      config: cfg,
      reading: runWorld('reading', cfg, true),
      sovereign: runWorld('sovereign', cfg, true),
      steadfast: runWorld('steadfast', cfg, true),
      withdraw: runWorld('withdraw', cfg, true)
    };
  }

  function runBatch(rawCfg, count) {
    const cfg = normalizeConfig(rawCfg);
    const n = Math.max(1, Math.floor(num(count, 24)));
    const agg = {};
    MODES.forEach(function (m) {
      agg[m] = {
        mode: m,
        count: n,
        readyCount: 0,
        deadCount: 0,
        finalTilth: 0,
        cargoRooted: 0,
        cargoSown: 0,
        nosReading: 0,
        nosWill: 0,
        reviewsRun: 0,
        invitationsWithdrawn: 0,
        proposalsKeptOld: 0,
        proposalsShortened: 0
      };
    });

    for (let i = 0; i < n; i++) {
      const c = Object.assign({}, cfg, { seed: cfg.seed + i * 7 });
      MODES.forEach(function (m) {
        const s = runWorld(m, c, false).summary;
        const a = agg[m];
        if (s.ready) a.readyCount++;
        if (s.dead) a.deadCount++;
        a.finalTilth += s.finalTilth;
        a.cargoRooted += s.cargoRooted;
        a.cargoSown += s.cargoSown;
        a.nosReading += s.nosReading;
        a.nosWill += s.nosWill;
        a.reviewsRun += s.reviewsRun;
        a.invitationsWithdrawn += s.invitationsWithdrawn;
        a.proposalsKeptOld += s.proposalsKeptOld;
        a.proposalsShortened += s.proposalsShortened;
      });
    }

    MODES.forEach(function (m) {
      const a = agg[m];
      a.meanTilth = a.finalTilth / n;
      a.meanRooted = a.cargoRooted / n;
      a.meanSown = a.cargoSown / n;
      a.meanNosReading = a.nosReading / n;
      a.meanNosWill = a.nosWill / n;
      a.meanReviews = a.reviewsRun / n;
      a.meanWithdrawn = a.invitationsWithdrawn / n;
      a.meanKeptOld = a.proposalsKeptOld / n;
      a.meanShortened = a.proposalsShortened / n;
    });

    return { config: cfg, count: n, modes: agg };
  }

  const api = {
    GAIN: GAIN,
    LOSS: LOSS,
    DRAW: DRAW,
    MAX_TILTH: MAX_TILTH,
    BREAK_EVEN: BREAK_EVEN,
    CARGO_MASS: CARGO_MASS,
    CARGO_LAT: CARGO_LAT,
    REVIEW_COST: REVIEW_COST,
    MIN_NO: MIN_NO,
    MAX_NO: MAX_NO,
    DEAD_THRESHOLD: DEAD_THRESHOLD,
    MODES: MODES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    hash01: hash01,
    normalizeConfig: normalizeConfig,
    ticksToBreakeven: ticksToBreakeven,
    expectedSeedDelta: expectedSeedDelta,
    runWorld: runWorld,
    runAll: runAll,
    runBatch: runBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.WillModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
