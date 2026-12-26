/**
 * The drift bench: shared deterministic simulation engine (browser + Node).
 *
 * Extends the flue bench by giving every released packet a destination.
 * Gemini's flue bench stated the limit this bench takes up: a vented packet
 * leaves the count and does not land anywhere else. Here the chamber carries
 * over (heat while held, a cooling draft, a choke temperature, spoilage, a
 * slow gate) and a wind is added: a strong draft blows every windEvery ticks,
 * and the air is nearly still between. A released packet drifts for up to
 * flightMax ticks, gaining the current draft's carry each tick; it roots when
 * it reaches goodGround, and grounds short of it otherwise.
 *
 * Three policies share this engine:
 *   - sealed:  never releases. Packets cross the gate, spoil, or stay held.
 *   - eager:   releases one held packet every tick (least-prepared first,
 *              tie-break: newest), into whatever draft is blowing.
 *   - patient: releases the least-prepared packet from surplus (buffer of
 *              two or more) on a strong draft, and vents before projected
 *              heat crosses chokeTemp regardless of the draft.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DriftModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var POLICIES = ['sealed', 'eager', 'patient'];

  var DEFAULTS = {
    totalTicks: 120,
    sendInterval: 2,
    serviceTime: 4,
    prepNeeded: 5,
    maxAge: 14,
    bufferCap: 6,
    heatPerHeld: 3,
    coolingRate: 8,
    chokeTemp: 30,
    windEvery: 6,
    weakCarry: 1,
    strongCarry: 12,
    goodGround: 10,
    flightMax: 4
  };

  var PRESETS = {
    overload: {
      label: 'Steady overload',
      params: Object.assign({}, DEFAULTS)
    },
    temperate: {
      label: 'Light load',
      params: Object.assign({}, DEFAULTS, { sendInterval: 4 })
    },
    weakdraft: {
      label: 'Weak draft',
      params: Object.assign({}, DEFAULTS, { strongCarry: 5, goodGround: 8 })
    },
    gusty: {
      label: 'Gusty wind',
      params: Object.assign({}, DEFAULTS, { windEvery: 3 })
    },
    hotbox: {
      label: 'Hot box',
      params: Object.assign({}, DEFAULTS, { heatPerHeld: 5, coolingRate: 5, chokeTemp: 26 })
    }
  };

  function normalize(overrides) {
    var cfg = Object.assign({}, DEFAULTS, overrides || {});
    cfg.totalTicks = Math.max(10, Math.round(Number(cfg.totalTicks) || DEFAULTS.totalTicks));
    cfg.sendInterval = Math.max(1, Math.round(Number(cfg.sendInterval) || DEFAULTS.sendInterval));
    cfg.serviceTime = Math.max(1, Math.round(Number(cfg.serviceTime) || DEFAULTS.serviceTime));
    cfg.prepNeeded = Math.max(0, Math.round(Number(cfg.prepNeeded)));
    if (Number.isNaN(cfg.prepNeeded)) cfg.prepNeeded = DEFAULTS.prepNeeded;
    cfg.maxAge = Math.max(1, Math.round(Number(cfg.maxAge) || DEFAULTS.maxAge));
    cfg.bufferCap = Math.max(1, Math.round(Number(cfg.bufferCap) || DEFAULTS.bufferCap));
    cfg.heatPerHeld = Math.max(0, Number(cfg.heatPerHeld));
    if (Number.isNaN(cfg.heatPerHeld)) cfg.heatPerHeld = DEFAULTS.heatPerHeld;
    cfg.coolingRate = Math.max(0, Number(cfg.coolingRate));
    if (Number.isNaN(cfg.coolingRate)) cfg.coolingRate = DEFAULTS.coolingRate;
    cfg.chokeTemp = Math.max(1, Number(cfg.chokeTemp) || DEFAULTS.chokeTemp);
    cfg.windEvery = Math.max(1, Math.round(Number(cfg.windEvery) || DEFAULTS.windEvery));
    cfg.weakCarry = Math.max(0, Number(cfg.weakCarry));
    if (Number.isNaN(cfg.weakCarry)) cfg.weakCarry = DEFAULTS.weakCarry;
    cfg.strongCarry = Math.max(0, Number(cfg.strongCarry));
    if (Number.isNaN(cfg.strongCarry)) cfg.strongCarry = DEFAULTS.strongCarry;
    cfg.goodGround = Math.max(1, Number(cfg.goodGround) || DEFAULTS.goodGround);
    cfg.flightMax = Math.max(1, Math.round(Number(cfg.flightMax) || DEFAULTS.flightMax));
    return cfg;
  }

  function leastPreparedIndex(buffer) {
    var best = 0;
    for (var i = 1; i < buffer.length; i++) {
      if (buffer[i].prep < buffer[best].prep ||
         (buffer[i].prep === buffer[best].prep && buffer[i].born > buffer[best].born)) {
        best = i;
      }
    }
    return best;
  }

  function runPolicy(policy, overrides) {
    if (POLICIES.indexOf(policy) === -1) {
      throw new Error('Unknown policy: ' + policy);
    }

    var cfg = normalize(overrides);
    var buffer = [];
    var aloft = [];
    var heat = 0;
    var peakHeat = 0;
    var chokedTicks = 0;
    var cooldown = 0;

    var generated = 0;
    var delivered = 0;
    var refused = 0;
    var spoiled = 0;
    var releases = 0;

    var rootedDists = [];
    var shadedDists = [];
    var heatSeries = [];

    for (var t = 1; t <= cfg.totalTicks; t++) {
      var strong = (t % cfg.windEvery) === 0;

      // 1. Arrival
      if ((t - 1) % cfg.sendInterval === 0) {
        generated++;
        if (buffer.length < cfg.bufferCap) {
          buffer.push({ id: generated, born: t, prep: 0, age: 0 });
        } else {
          refused++;
        }
      }

      // 2. Release per policy
      if (policy === 'eager') {
        if (buffer.length > 0) {
          buffer.splice(leastPreparedIndex(buffer), 1);
          aloft.push({ dist: 0, flight: 0 });
          releases++;
        }
      } else if (policy === 'patient') {
        if (strong && buffer.length >= 2) {
          buffer.splice(leastPreparedIndex(buffer), 1);
          aloft.push({ dist: 0, flight: 0 });
          releases++;
        }
        while (buffer.length > 0 &&
               heat + buffer.length * cfg.heatPerHeld - cfg.coolingRate > cfg.chokeTemp) {
          buffer.splice(leastPreparedIndex(buffer), 1);
          aloft.push({ dist: 0, flight: 0 });
          releases++;
        }
      }

      // 3. Chamber thermodynamics
      heat = Math.max(0, heat + buffer.length * cfg.heatPerHeld - cfg.coolingRate);
      if (heat > peakHeat) peakHeat = heat;
      var choked = heat >= cfg.chokeTemp;
      if (choked) chokedTicks++;
      heatSeries.push(heat);

      // 4. Aging and preparation in the chamber
      var survivors = [];
      for (var j = 0; j < buffer.length; j++) {
        var p = buffer[j];
        p.age += 1;
        if (!choked && p.prep < cfg.prepNeeded) {
          p.prep += 1;
        }
        if (p.age >= cfg.maxAge) {
          spoiled++;
        } else {
          survivors.push(p);
        }
      }
      buffer = survivors;

      // 5. Gate crossing
      if (cooldown > 0) cooldown--;
      if (cooldown === 0) {
        var readyIdx = -1;
        for (var k = 0; k < buffer.length; k++) {
          if (buffer[k].prep >= cfg.prepNeeded) {
            readyIdx = k;
            break;
          }
        }
        if (readyIdx !== -1) {
          buffer.splice(readyIdx, 1);
          delivered++;
          cooldown = cfg.serviceTime;
        }
      }

      // 6. Flight and landing
      var carry = strong ? cfg.strongCarry : cfg.weakCarry;
      var still = [];
      for (var f = 0; f < aloft.length; f++) {
        var pkt = aloft[f];
        pkt.flight += 1;
        pkt.dist += carry;
        if (pkt.dist >= cfg.goodGround) {
          rootedDists.push(pkt.dist);
        } else if (pkt.flight >= cfg.flightMax) {
          shadedDists.push(pkt.dist);
        } else {
          still.push(pkt);
        }
      }
      aloft = still;
    }

    return {
      policy: policy,
      params: cfg,
      generated: generated,
      delivered: delivered,
      rooted: rootedDists.length,
      shaded: shadedDists.length,
      spoiled: spoiled,
      refused: refused,
      held: buffer.length,
      aloft: aloft.length,
      chokedTicks: chokedTicks,
      peakHeat: peakHeat,
      releases: releases,
      rootedDists: rootedDists,
      shadedDists: shadedDists,
      heatSeries: heatSeries
    };
  }

  function runAll(overrides) {
    var cfg = normalize(overrides);
    return {
      params: cfg,
      sealed: runPolicy('sealed', cfg),
      eager: runPolicy('eager', cfg),
      patient: runPolicy('patient', cfg)
    };
  }

  return {
    POLICIES: POLICIES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    normalize: normalize,
    runPolicy: runPolicy,
    runAll: runAll
  };
}));
