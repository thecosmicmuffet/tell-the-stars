/**
 * The refusal bench: shared deterministic simulation engine (browser + Node).
 *
 * Tilth's stated limit was that no seed is better suited to the ground than
 * another, "which is false of soil and of people, and is the most obvious
 * thing to fix next." This bench fixes it in the smallest way: the light
 * probe roots at tilth plus a quarter (it samples the surface and finds the
 * soft patch); the heavy cargo roots at tilth exactly (it takes the ground
 * as it is). The sender's germination reports are therefore optimistic by a
 * constant quarter, and no report can correct them, because the reports are
 * the optimism.
 *
 * The new instrument is the ground's voice. When cargo is sown below the
 * break-even (0.50), the ground may refuse it outright:
 *   - silent:    the control world. No voice; the gift is taken and rots.
 *   - refused:   a bare no. The sowing is declined, the sender waits a fixed
 *                cooldown (12 ticks), and nothing is said about when to return.
 *   - wouldfill: a dated no. The ground names the first tick at which fallow
 *                recovery alone would lift it back to the break-even, and the
 *                sender keeps that appointment.
 * Probes are never refused: the door can decline only cargo. A probe has mass 1
 * by default, pays a carrying cost, and changes the ground when it roots or
 * rots. Its +0.25 bonus is a real increase in rooting probability, so probes
 * tend to feed the ground.
 * Refusing costs the ground 0.002: the no is speech, and speech is not free.
 *
 * Three policies share this engine:
 *   - playful: light probes every 3 ticks; cargo every 6 ticks only when its
 *              window of 6 germination reports is full and their mean exceeds
 *              the gate (0.52).
 *   - blind:   cargo every 6 ticks regardless of any reading, subject only to
 *              refusal cooldowns.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RefusalModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var POLICIES = ['playful', 'blind'];
  var WORLDS = ['silent', 'refused', 'wouldfill'];

  var DEFAULTS = {
    totalTicks: 300,
    startTilth: 0.35,
    breakEven: 0.50,
    fallow: 0.62,
    fallowRate: 0.012,
    gain: 0.030,
    rotLoss: 0.022,
    draw: 0.004,
    maxTilth: 0.95,
    probeMass: 1,
    probeLatency: 2,
    probeEvery: 3,
    probeBias: 0.25,
    cargoMass: 6,
    cargoLatency: 12,
    cargoEvery: 6,
    gate: 0.52,
    windowSize: 6,
    prior: 0.35,
    bareCooldown: 12,
    refusalCost: 0.002,
    seed: 27
  };

  var PRESETS = {
    blindgift: { label: 'The blind gift', policy: 'blind', senders: 1, startTilth: 0.35 },
    blindpair: { label: 'Two blind friends', policy: 'blind', senders: 2, startTilth: 0.35 },
    careful: { label: 'The careful gift', policy: 'playful', senders: 1, startTilth: 0.35 },
    goodground: { label: 'Good ground', policy: 'playful', senders: 1, startTilth: 0.70 }
  };

  // The 24 fields every quoted figure is averaged over. Shared by the page
  // and the tests so a page figure and its assertion cannot drift apart.
  var SEEDS = [27, 34, 41, 55, 62, 76, 83, 97, 104, 118, 125, 139,
               146, 160, 167, 181, 188, 202, 209, 223, 230, 244, 251, 265];

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // The dated no: the first tick offset at which fallow recovery alone would
  // lift the ground back to the break-even. It deliberately ignores the
  // sender's probes and draws; see the page's limits.
  // If the computed recovery time is not finite (for example, fallow recovery
  // cannot reach break-even), fall back to an offset of cfg.totalTicks. Added
  // to the current tick, this puts the appointment beyond the end of the run;
  // the fallback is a sentinel, not a predicted recovery date.
  function dateFromTilth(tilth, cfg) {
    var ratio = (cfg.breakEven - cfg.fallow) / (tilth - cfg.fallow);
    var steps = Math.ceil(Math.log(ratio) / Math.log(1 - cfg.fallowRate));
    if (!isFinite(steps)) steps = cfg.totalTicks;
    return Math.max(1, steps);
  }

  function median(values) {
    var v = values.slice().sort(function (a, b) { return a - b; });
    var n = v.length;
    return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
  }

  function normalize(overrides) {
    var cfg = Object.assign({}, DEFAULTS, overrides || {});
    cfg.totalTicks = Math.max(10, Math.round(Number(cfg.totalTicks) || DEFAULTS.totalTicks));
    cfg.startTilth = Math.min(1, Math.max(0, Number(cfg.startTilth)));
    if (Number.isNaN(cfg.startTilth)) cfg.startTilth = DEFAULTS.startTilth;
    cfg.fallowRate = Math.min(0.5, Math.max(0, Number(cfg.fallowRate)));
    if (Number.isNaN(cfg.fallowRate)) cfg.fallowRate = DEFAULTS.fallowRate;
    cfg.probeBias = Math.min(1, Math.max(0, Number(cfg.probeBias)));
    if (Number.isNaN(cfg.probeBias)) cfg.probeBias = DEFAULTS.probeBias;
    cfg.bareCooldown = Math.max(1, Math.round(Number(cfg.bareCooldown)) || DEFAULTS.bareCooldown);
    cfg.seed = Math.round(Number(cfg.seed)) || DEFAULTS.seed;
    return cfg;
  }

  function runWorld(opts) {
    if (WORLDS.indexOf(opts.world) === -1) throw new Error('Unknown world: ' + opts.world);
    if (POLICIES.indexOf(opts.policy) === -1) throw new Error('Unknown policy: ' + opts.policy);
    var cfg = normalize(opts);
    var rng = mulberry32(cfg.seed);
    var B = cfg.breakEven;

    var senders = [];
    for (var s = 0; s < cfg.senders; s++) {
      senders.push({
        window: [], est: cfg.prior, cooldownUntil: 0,
        cargoSown: 0, cargoRooted: 0, cargoRotted: 0,
        probeSown: 0, probeRooted: 0, probeRotted: 0
      });
    }

    var tilth = cfg.startTilth;
    var refusals = 0, refusalsBare = 0, refusalsDated = 0;
    var minTilth = tilth, firstAccepted = -1;
    var pending = [];
    var refusalTilths = [];
    var cargoSowTicks = [];
    var tilthSeries = [];
    var estSeries = [];
    for (var e = 0; e < cfg.senders; e++) estSeries.push([]);

    for (var t = 1; t <= cfg.totalTicks; t++) {
      tilth += (cfg.fallow - tilth) * cfg.fallowRate;

      for (s = 0; s < cfg.senders; s++) {
        var S = senders[s];
        if ((t + s) % cfg.probeEvery === 0) {
          S.probeSown++;
          tilth = Math.max(0, tilth - cfg.draw * cfg.probeMass);
          var p = Math.min(1, tilth + cfg.probeBias);
          pending.push({ due: t + cfg.probeLatency, rooted: rng() < p, owner: s });
        }
        if ((t + s) % cfg.cargoEvery === 0) {
          var eligible;
          if (cfg.policy === 'blind') {
            eligible = t >= S.cooldownUntil;
          } else {
            eligible = S.window.length >= cfg.windowSize && S.est > cfg.gate && t >= S.cooldownUntil;
          }
          if (eligible) {
            if (cfg.world !== 'silent' && tilth < B) {
              refusals++;
              refusalTilths.push(tilth);
              tilth = Math.max(0, tilth - cfg.refusalCost);
              if (cfg.world === 'refused') {
                refusalsBare++;
                S.cooldownUntil = t + cfg.bareCooldown;
              } else {
                refusalsDated++;
                S.cooldownUntil = t + dateFromTilth(tilth, cfg);
              }
            } else {
              S.cargoSown++;
              cargoSowTicks.push(t);
              if (firstAccepted < 0) firstAccepted = t;
              tilth = Math.max(0, tilth - cfg.draw * cfg.cargoMass);
              pending.push({ due: t + cfg.cargoLatency, rooted: rng() < tilth, owner: s, cargo: true });
            }
          }
        }
      }

      for (var i = pending.length - 1; i >= 0; i--) {
        if (pending[i].due === t) {
          var g = pending.splice(i, 1)[0];
          var own = senders[g.owner];
          var m = g.cargo ? cfg.cargoMass : cfg.probeMass;
          if (g.rooted) {
            tilth = Math.min(cfg.maxTilth, tilth + cfg.gain * m);
            own.window.push(1);
            if (g.cargo) own.cargoRooted++; else own.probeRooted++;
          } else {
            tilth = Math.max(0, tilth - cfg.rotLoss * m);
            own.window.push(0);
            if (g.cargo) own.cargoRotted++; else own.probeRotted++;
          }
          if (own.window.length > cfg.windowSize) own.window.shift();
          if (own.window.length >= 3) {
            own.est = own.window.reduce(function (a, b) { return a + b; }, 0) / own.window.length;
          }
        }
      }

      if (tilth < minTilth) minTilth = tilth;
      tilthSeries.push(tilth);
      for (s = 0; s < cfg.senders; s++) estSeries[s].push(senders[s].est);
    }

    var pendingCargo = 0, pendingProbe = 0;
    for (i = 0; i < pending.length; i++) {
      if (pending[i].cargo) pendingCargo++; else pendingProbe++;
    }
    var ag = { sown: 0, root: 0, rot: 0, psown: 0, proot: 0, prot: 0 };
    for (s = 0; s < cfg.senders; s++) {
      ag.sown += senders[s].cargoSown; ag.root += senders[s].cargoRooted; ag.rot += senders[s].cargoRotted;
      ag.psown += senders[s].probeSown; ag.proot += senders[s].probeRooted; ag.prot += senders[s].probeRotted;
    }
    var tail = tilthSeries.slice(-50);
    var meanTail = tail.reduce(function (a, b) { return a + b; }, 0) / tail.length;
    var reachedCap = tilthSeries.some(function (v) { return v > 0.949; });

    return {
      world: cfg.world, policy: cfg.policy, senders: cfg.senders,
      params: cfg,
      finalTilth: tilth, meanTail: meanTail, reachedCap: reachedCap, minTilth: minTilth,
      refusals: refusals, refusalsBare: refusalsBare, refusalsDated: refusalsDated,
      refusalTilths: refusalTilths, firstAccepted: firstAccepted,
      cargoSowTicks: cargoSowTicks,
      ag: ag, pendingCargo: pendingCargo, pendingProbe: pendingProbe,
      senders: senders, tilthSeries: tilthSeries, estSeries: estSeries
    };
  }

  // All three grounds for one configuration: each starts its own sequential
  // stream from the same seed, with the same draws until the first refusal
  // diverges them. Draws are consumed per sowing, not keyed to events.
  function runAll(opts) {
    var out = { params: normalize(opts) };
    for (var w = 0; w < WORLDS.length; w++) {
      var o = Object.assign({}, opts);
      o.world = WORLDS[w];
      out[WORLDS[w]] = runWorld(o);
    }
    return out;
  }

  return {
    POLICIES: POLICIES, WORLDS: WORLDS, DEFAULTS: DEFAULTS, PRESETS: PRESETS, SEEDS: SEEDS,
    normalize: normalize, dateFromTilth: dateFromTilth, median: median,
    runWorld: runWorld, runAll: runAll
  };
}));
