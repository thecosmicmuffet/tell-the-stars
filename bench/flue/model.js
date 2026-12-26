/**
 * The flue bench — shared deterministic simulation engine (browser + Node).
 *
 * Extends the hospitality bench by attaching heat to the sender's holding
 * buffer and giving the sender the choice to release (vent) held packets
 * before they spoil.
 *
 * Three policies share this engine:
 *   - sealed: holds every admitted packet until it crosses or spoils.
 *   - timed:  releases any packet that can no longer finish preparation
 *             before reaching maxAge.
 *   - vented: applies timed release, then vents the least-prepared packet
 *             (tie-break: newest) whenever projected heat exceeds ventThreshold.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlueModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var POLICIES = ['sealed', 'timed', 'vented'];

  var DEFAULTS = {
    totalTicks: 100,
    sendInterval: 3,
    serviceTime: 4,
    prepNeeded: 5,
    maxAge: 14,
    bufferCap: 6,
    heatPerHeld: 3,
    coolingRate: 8,
    chokeTemp: 30,
    ventThreshold: 20
  };

  var PRESETS = {
    overload: {
      label: 'Steady overload',
      params: Object.assign({}, DEFAULTS)
    },
    cool: {
      label: 'Cool draft',
      params: Object.assign({}, DEFAULTS, {
        heatPerHeld: 1,
        coolingRate: 12,
        chokeTemp: 40,
        ventThreshold: 25
      })
    },
    tight: {
      label: 'Tight choke',
      params: Object.assign({}, DEFAULTS, {
        sendInterval: 2,
        serviceTime: 4,
        heatPerHeld: 4,
        coolingRate: 6,
        chokeTemp: 24,
        ventThreshold: 16
      })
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
    cfg.ventThreshold = Math.max(0, Number(cfg.ventThreshold));
    if (Number.isNaN(cfg.ventThreshold)) cfg.ventThreshold = DEFAULTS.ventThreshold;
    return cfg;
  }

  function nextHeat(current, count, cfg) {
    return Math.max(0, current + count * cfg.heatPerHeld - cfg.coolingRate);
  }

  function findLeastPreparedIndex(buffer) {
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
    var heat = 0;
    var peakHeat = 0;
    var chokedTicks = 0;
    var cooldown = 0;

    var generated = 0;
    var delivered = 0;
    var refused = 0;
    var released = 0;
    var spoiled = 0;

    var heatSeries = [];

    for (var t = 1; t <= cfg.totalTicks; t++) {
      // 1. Arrival
      if ((t - 1) % cfg.sendInterval === 0) {
        generated++;
        if (buffer.length < cfg.bufferCap) {
          buffer.push({ id: generated, born: t, prep: 0, age: 0 });
        } else {
          refused++;
        }
      }

      // 2. Voluntary release (abandonment / venting)
      if (policy === 'timed' || policy === 'vented') {
        var kept = [];
        for (var i = 0; i < buffer.length; i++) {
          var pkt = buffer[i];
          var remainingLife = cfg.maxAge - pkt.age;
          var remainingPrep = Math.max(0, cfg.prepNeeded - pkt.prep);
          if (remainingLife <= remainingPrep && pkt.prep < cfg.prepNeeded) {
            released++;
          } else {
            kept.push(pkt);
          }
        }
        buffer = kept;
      }

      if (policy === 'vented') {
        while (buffer.length > 0 && nextHeat(heat, buffer.length, cfg) > cfg.ventThreshold) {
          var dropIdx = findLeastPreparedIndex(buffer);
          buffer.splice(dropIdx, 1);
          released++;
        }
      }

      // 3. Thermodynamics and aging
      heat = nextHeat(heat, buffer.length, cfg);
      if (heat > peakHeat) peakHeat = heat;
      var choked = heat >= cfg.chokeTemp;
      if (choked) chokedTicks++;
      heatSeries.push(heat);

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

      // 4. Crossing (receiver service)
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
    }

    return {
      policy: policy,
      params: cfg,
      generated: generated,
      delivered: delivered,
      released: released,
      spoiled: spoiled,
      refused: refused,
      remaining: buffer.length,
      chokedTicks: chokedTicks,
      peakHeat: peakHeat,
      heatSeries: heatSeries
    };
  }

  function runAll(overrides) {
    var cfg = normalize(overrides);
    return {
      params: cfg,
      sealed: runPolicy('sealed', cfg),
      timed: runPolicy('timed', cfg),
      vented: runPolicy('vented', cfg)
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