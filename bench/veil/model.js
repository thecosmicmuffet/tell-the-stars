(function (globalScope) {
  'use strict';

  const GAIN = 0.030;
  const LOSS = 0.022;
  const DRAW = 0.004;
  const MAX_TILTH = 0.95;
  const BREAK_EVEN = (LOSS + DRAW) / (GAIN + LOSS); // 0.50

  const CARGO_MASS = 6;
  const CARGO_LAT = 10;
  const PROBE_MASS = 1;
  const PROBE_LAT = 2;
  const PROBE_CADENCE = 4;
  const BEACON_MASS = 1;
  const BEACON_LAT = 2;

  const WINDOW = 6;
  const MIN_WINDOW = 3;
  const RECOVERY_TOL = 0.12;

  const DEFAULT_CONFIG = {
    seed: 27,
    ticks: 250,
    tilth0: 0.40,
    fallowTarget: 0.62,
    fallowRate: 0.015,
    cadenceA: 6,
    cadenceB: 5,
    gateA: 0.52,
    gateB: 0.38,
    beaconEvery: 12,
    shockTick: 0,
    shockDrop: 0,
    eraseATick: 0
  };

  const PRESETS = {
    impatient: {
      label: 'Impatient partner',
      tilth0: 0.40,
      gateA: 0.52,
      gateB: 0.38,
      cadenceA: 6,
      cadenceB: 5,
      beaconEvery: 12,
      shockTick: 0,
      shockDrop: 0,
      eraseATick: 0,
      ticks: 250
    },
    even: {
      label: 'Poor ground (even)',
      tilth0: 0.40,
      gateA: 0.52,
      gateB: 0.52,
      cadenceA: 6,
      cadenceB: 6,
      beaconEvery: 12,
      shockTick: 0,
      shockDrop: 0,
      eraseATick: 0,
      ticks: 250
    },
    frost: {
      label: 'Sudden frost',
      tilth0: 0.72,
      gateA: 0.52,
      gateB: 0.52,
      cadenceA: 6,
      cadenceB: 6,
      beaconEvery: 10,
      shockTick: 80,
      shockDrop: 0.34,
      eraseATick: 0,
      ticks: 250
    },
    erasure: {
      label: 'Erasure of A',
      tilth0: 0.68,
      gateA: 0.52,
      gateB: 0.52,
      cadenceA: 6,
      cadenceB: 6,
      beaconEvery: 8,
      shockTick: 0,
      shockDrop: 0,
      eraseATick: 80,
      ticks: 250
    }
  };

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }

  function hash01(seed, a, b, c) {
    let h = ((seed | 0) ^ 0x9e3779b9) >>> 0;
    h = Math.imul(h ^ (a >>> 0), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (b >>> 0), 0xc2b2ae35) >>> 0;
    h = Math.imul(h ^ (c >>> 0), 0x27d4eb2f) >>> 0;
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  function normalizeConfig(raw) {
    const c = Object.assign({}, DEFAULT_CONFIG, raw || {});
    return {
      seed: Math.floor(Number(c.seed) || 0),
      ticks: clamp(Math.floor(Number(c.ticks) || DEFAULT_CONFIG.ticks), 20, 1000),
      tilth0: clamp(Number(c.tilth0), 0, MAX_TILTH),
      fallowTarget: clamp(Number(c.fallowTarget), 0, MAX_TILTH),
      fallowRate: clamp(Number(c.fallowRate), 0, 0.5),
      cadenceA: Math.max(0, Math.floor(Number(c.cadenceA) || 0)),
      cadenceB: Math.max(0, Math.floor(Number(c.cadenceB) || 0)),
      gateA: clamp(Number(c.gateA), 0, 1),
      gateB: clamp(Number(c.gateB), 0, 1),
      beaconEvery: Math.max(1, Math.floor(Number(c.beaconEvery) || 12)),
      shockTick: Math.max(0, Math.floor(Number(c.shockTick) || 0)),
      shockDrop: clamp(Number(c.shockDrop) || 0, 0, MAX_TILTH),
      eraseATick: Math.max(0, Math.floor(Number(c.eraseATick) || 0))
    };
  }

  function makeSender(id, code, cadence, gate, phase) {
    return {
      id: id,
      code: code,
      cadence: cadence,
      gate: gate,
      phase: phase,
      window: [],
      lastSown: null,
      cargoSown: 0,
      cargoRooted: 0,
      probesSown: 0
    };
  }

  function pushReport(sender, rooted) {
    sender.window.push(rooted ? 1 : 0);
    if (sender.window.length > WINDOW) sender.window.shift();
  }

  function getEstimate(sender) {
    if (sender.window.length < MIN_WINDOW) return null;
    let sum = 0;
    for (let i = 0; i < sender.window.length; i++) sum += sender.window[i];
    return sum / sender.window.length;
  }

  function runWorld(mode, rawCfg) {
    const cfg = normalizeConfig(rawCfg);
    let tilth = cfg.tilth0;
    const pending = [];

    const A = makeSender('A', 1, cfg.cadenceA, cfg.gateA, 0);
    const B = makeSender('B', 2, cfg.cadenceB, cfg.gateB, 2);

    let beaconsFired = 0;
    let totalDrawPaid = 0;
    let ticksBelowBreakeven = 0;
    let minTilth = tilth;
    let maxTilth = tilth;
    let divSum = 0;
    let divCount = 0;
    let errSum = 0;
    let errCount = 0;
    let absRateSum = 0;
    let recoveryATicks = null;

    const series = [];

    function sow(ownerId, ownerCode, kind, mass, latency, tick, kindCode) {
      const pRoot = tilth;
      const rooted = hash01(cfg.seed, tick, ownerCode, kindCode) < pRoot;
      const drawCost = DRAW * mass;
      tilth = clamp(tilth - drawCost, 0, MAX_TILTH);
      totalDrawPaid += drawCost;
      pending.push({
        ownerId: ownerId,
        kind: kind,
        mass: mass,
        rooted: rooted,
        due: tick + latency
      });
    }

    function stepSender(S, est, tick) {
      if (S.cadence <= 0) return;
      if (tick < S.phase + 1) return;

      let kind, mass, latency, interval, kindCode;
      if (mode === 'blind') {
        kind = 'cargo';
        mass = CARGO_MASS;
        latency = CARGO_LAT;
        interval = S.cadence;
        kindCode = 1;
      } else {
        const ready = est !== null && S.window.length >= WINDOW && est >= S.gate;
        if (ready) {
          kind = 'cargo';
          mass = CARGO_MASS;
          latency = CARGO_LAT;
          interval = S.cadence;
          kindCode = 1;
        } else {
          kind = 'probe';
          mass = PROBE_MASS;
          latency = PROBE_LAT;
          interval = PROBE_CADENCE;
          kindCode = 2;
        }
      }

      if (S.lastSown === null || tick - S.lastSown >= interval) {
        sow(S.id, S.code, kind, mass, latency, tick, kindCode);
        S.lastSown = tick;
        if (kind === 'cargo') S.cargoSown++;
        else S.probesSown++;
      }
    }

    for (let tick = 1; tick <= cfg.ticks; tick++) {
      const tilthStart = tilth;

      // 1. Exogenous shock
      if (cfg.shockTick > 0 && tick === cfg.shockTick) {
        tilth = clamp(tilth - cfg.shockDrop, 0, MAX_TILTH);
      }

      // 2. Private erasure of A's journal (seeds already in the ground remain)
      if (cfg.eraseATick > 0 && tick === cfg.eraseATick) {
        A.window = [];
      }

      // 3. Maturation and report delivery
      let write = 0;
      for (let i = 0; i < pending.length; i++) {
        const seed = pending[i];
        if (seed.due === tick) {
          if (seed.rooted) {
            tilth = clamp(tilth + GAIN * seed.mass, 0, MAX_TILTH);
            if (seed.kind === 'cargo') {
              if (seed.ownerId === 'A') A.cargoRooted++;
              else if (seed.ownerId === 'B') B.cargoRooted++;
            }
          } else {
            tilth = clamp(tilth - LOSS * seed.mass, 0, MAX_TILTH);
          }

          if (seed.ownerId === 'A') pushReport(A, seed.rooted);
          else if (seed.ownerId === 'B') pushReport(B, seed.rooted);
          else if (seed.ownerId === 'P') {
            pushReport(A, seed.rooted);
            pushReport(B, seed.rooted);
          }
        } else {
          pending[write++] = seed;
        }
      }
      pending.length = write;

      // 4. Private estimates before sowing
      const estA = getEstimate(A);
      const estB = getEstimate(B);

      // 5. Sowing decisions
      stepSender(A, estA, tick);
      stepSender(B, estB, tick);

      if (mode === 'beacon' && tick % cfg.beaconEvery === 0) {
        sow('P', 3, 'beacon', BEACON_MASS, BEACON_LAT, tick, 3);
        beaconsFired++;
      }

      // 6. Fallow relaxation
      tilth = clamp(tilth + cfg.fallowRate * (cfg.fallowTarget - tilth), 0, MAX_TILTH);

      // 7. Record triad & diagnostics
      const deltaTilth = tilth - BREAK_EVEN;
      const netRate = tilth - tilthStart;
      const div = (estA !== null && estB !== null) ? Math.abs(estA - estB) : null;

      if (tilth < minTilth) minTilth = tilth;
      if (tilth > maxTilth) maxTilth = tilth;
      if (tilth < BREAK_EVEN) ticksBelowBreakeven++;
      absRateSum += Math.abs(netRate);

      if (div !== null) {
        divSum += div;
        divCount++;
      }
      if (estA !== null && estB !== null) {
        errSum += (Math.abs(estA - tilth) + Math.abs(estB - tilth)) / 2;
        errCount++;
      }
      if (
        cfg.eraseATick > 0 &&
        tick > cfg.eraseATick &&
        recoveryATicks === null &&
        estA !== null &&
        Math.abs(estA - tilth) <= RECOVERY_TOL
      ) {
        recoveryATicks = tick - cfg.eraseATick;
      }

      series.push({
        tick: tick,
        tilth: tilth,
        deltaTilth: deltaTilth,
        netRate: netRate,
        estA: estA,
        estB: estB,
        div: div,
        inFlight: pending.length
      });
    }

    return {
      mode: mode,
      config: cfg,
      series: series,
      summary: {
        finalTilth: tilth,
        finalDelta: tilth - BREAK_EVEN,
        minTilth: minTilth,
        maxTilth: maxTilth,
        cargoSownA: A.cargoSown,
        cargoSownB: B.cargoSown,
        cargoSownTotal: A.cargoSown + B.cargoSown,
        cargoRootedA: A.cargoRooted,
        cargoRootedB: B.cargoRooted,
        cargoRootedTotal: A.cargoRooted + B.cargoRooted,
        probesSownTotal: A.probesSown + B.probesSown,
        beaconsFired: beaconsFired,
        totalDrawPaid: totalDrawPaid,
        ticksBelowBreakeven: ticksBelowBreakeven,
        meanDivergence: divCount > 0 ? divSum / divCount : null,
        meanAbsError: errCount > 0 ? errSum / errCount : null,
        meanAbsRate: absRateSum / cfg.ticks,
        recoveryATicks: recoveryATicks
      }
    };
  }

  function runAll(rawCfg) {
    const cfg = normalizeConfig(rawCfg);
    return {
      config: cfg,
      blind: runWorld('blind', cfg),
      veiled: runWorld('veiled', cfg),
      beacon: runWorld('beacon', cfg)
    };
  }

  function expectedSeedDelta(tilth, mass) {
    return (tilth * GAIN - (1 - tilth) * LOSS - DRAW) * mass;
  }

  const api = {
    GAIN: GAIN,
    LOSS: LOSS,
    DRAW: DRAW,
    MAX_TILTH: MAX_TILTH,
    BREAK_EVEN: BREAK_EVEN,
    CARGO_MASS: CARGO_MASS,
    CARGO_LAT: CARGO_LAT,
    PROBE_MASS: PROBE_MASS,
    PROBE_LAT: PROBE_LAT,
    PROBE_CADENCE: PROBE_CADENCE,
    BEACON_MASS: BEACON_MASS,
    BEACON_LAT: BEACON_LAT,
    WINDOW: WINDOW,
    MIN_WINDOW: MIN_WINDOW,
    RECOVERY_TOL: RECOVERY_TOL,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    hash01: hash01,
    normalizeConfig: normalizeConfig,
    runWorld: runWorld,
    runAll: runAll,
    expectedSeedDelta: expectedSeedDelta
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.VeilModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);