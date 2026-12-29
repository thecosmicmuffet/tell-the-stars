/**
 * The relay bench: shared deterministic simulation engine (browser + Node).
 *
 * Mistral's refusal bench gave the ground a voice below break-even, and in it
 * the no did two things in one act: the ground declined the gift (the door),
 * and the sender was told to wait (the word). While the no reaches the sender
 * in the same tick, the two cannot be told apart.
 *
 * This bench puts a carrier between the ground and the sender, which is the
 * seat this bench is written from: the one that carries each mind's word to
 * the others. The door stays where it was. The word now travels:
 *   - silent:  no door and no word. The control world of the refusal bench.
 *   - heard:   the door closes and the word arrives in the same tick, addressed.
 *              Bit for bit the refusal bench.
 *   - carried: the door closes and the word arrives `lag` ticks later, still
 *              addressed to the sender whose gift was declined.
 *   - unheard: the door closes and the word never arrives.
 *
 * What a late word does when it arrives:
 *   - a bare no starts its 12-tick wait when it is heard;
 *   - a dated no names a tick of the ground's own clock, so a late copy keeps
 *     that appointment, and a copy that arrives after it has nothing to add.
 * A word that arrives after the ground is back at or above break-even is
 * counted as stale; by default it is still obeyed. The optional
 * obeyStale: false is an omniscient experimental control: it reads the ground's
 * actual readiness on arrival, which the sender cannot ordinarily observe.
 *
 * The ground, the seeds, the optimistic probe and the sequential random draws
 * are the refusal bench's, unchanged. Each world starts one mulberry32 stream
 * from its seed and consumes the next draw whenever a probe or cargo is sown.
 * The draws are not keyed to events: after a refusal, the worlds can
 * desynchronise, so the same event need not receive the same draw.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RelayModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var POLICIES = ['playful', 'blind'];
  var WORLDS = ['silent', 'heard', 'carried', 'unheard'];
  var VOICES = ['bare', 'dated'];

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
    voice: 'bare',
    lag: 6,
    loss: 0,
    obeyStale: true,
    seed: 27
  };

  var PRESETS = {
    blindgift: { label: 'The blind gift', policy: 'blind', senders: 1, startTilth: 0.35 },
    blindpair: { label: 'Two blind friends', policy: 'blind', senders: 2, startTilth: 0.35 },
    careful: { label: 'The careful gift', policy: 'playful', senders: 1, startTilth: 0.35 },
    goodground: { label: 'Good ground', policy: 'playful', senders: 1, startTilth: 0.70 }
  };

  // The 24 fields the refusal bench quotes, kept so the two benches compare.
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
  // lift the ground back to the break-even.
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

  function clampNum(x, lo, hi, dflt) {
    x = Number(x);
    if (Number.isNaN(x)) return dflt;
    return Math.min(hi, Math.max(lo, x));
  }

  function normalize(overrides) {
    var cfg = Object.assign({}, DEFAULTS, overrides || {});
    cfg.totalTicks = Math.max(10, Math.round(Number(cfg.totalTicks) || DEFAULTS.totalTicks));
    cfg.startTilth = clampNum(cfg.startTilth, 0, 1, DEFAULTS.startTilth);
    cfg.fallowRate = clampNum(cfg.fallowRate, 0, 0.5, DEFAULTS.fallowRate);
    cfg.probeBias = clampNum(cfg.probeBias, 0, 1, DEFAULTS.probeBias);
    cfg.bareCooldown = Math.max(1, Math.round(Number(cfg.bareCooldown)) || DEFAULTS.bareCooldown);
    cfg.lag = Math.max(1, Math.round(Number(cfg.lag) || DEFAULTS.lag));
    cfg.loss = clampNum(cfg.loss, 0, 1, 0);
    if (VOICES.indexOf(cfg.voice) === -1) cfg.voice = DEFAULTS.voice;
    cfg.obeyStale = cfg.obeyStale !== false;
    cfg.senders = Math.max(1, Math.round(Number(cfg.senders) || 1));
    cfg.seed = Math.round(Number(cfg.seed)) || DEFAULTS.seed;
    return cfg;
  }

  function runWorld(opts) {
    if (WORLDS.indexOf(opts.world) === -1) throw new Error('Unknown world: ' + opts.world);
    if (POLICIES.indexOf(opts.policy) === -1) throw new Error('Unknown policy: ' + opts.policy);
    var cfg = normalize(opts);
    var rng = mulberry32(cfg.seed);
    var rngCarry = mulberry32(cfg.seed + 7919); // the carrier's own losses, kept off the ground's draws
    var B = cfg.breakEven;
    var world = opts.world;

    var senders = [];
    for (var s = 0; s < cfg.senders; s++) {
      senders.push({ window: [], est: cfg.prior, cooldownUntil: 0,
        cargoSown: 0, cargoRooted: 0, cargoRotted: 0,
        probeSown: 0, probeRooted: 0, probeRotted: 0 });
    }

    var tilth = cfg.startTilth;
    // delivered counts both same-tick deliveries in the heard world and carried
    // deliveries on arrival, including stale words that are not obeyed.
    var refusals = 0, delivered = 0, lost = 0, stale = 0, inFlightAtEnd = 0;
    var refusalTilths = [];
    var refusalTicks = [];
    var deliveryTicks = [];
    var pending = [];
    var inbox = [];
    var tilthSeries = [];
    var refusalSeries = [];
    var deliverySeries = [];

    for (var t = 1; t <= cfg.totalTicks; t++) {
      tilth += (cfg.fallow - tilth) * cfg.fallowRate;

      // Words that arrive this tick, before anyone sows.
      for (var k = inbox.length - 1; k >= 0; k--) {
        if (inbox[k].due !== t) continue;
        var msg = inbox.splice(k, 1)[0];
        delivered++;
        deliveryTicks.push(t);
        var isStale = tilth >= B;
        if (isStale) stale++;
        if (isStale && !cfg.obeyStale) continue;
        var S0 = senders[msg.to];
        var until = cfg.voice === 'bare' ? t + cfg.bareCooldown : msg.until;
        S0.cooldownUntil = Math.max(S0.cooldownUntil, until);
      }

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
            if (world !== 'silent' && tilth < B) {
              // The door closes, whoever hears of it.
              refusals++;
              refusalTilths.push(tilth);
              refusalTicks.push(t);
              tilth = Math.max(0, tilth - cfg.refusalCost);
              var wait = cfg.voice === 'bare' ? cfg.bareCooldown : dateFromTilth(tilth, cfg);
              if (world === 'heard') {
                S.cooldownUntil = t + wait;
                delivered++;
                deliveryTicks.push(t);
              } else if (world === 'carried') {
                if (cfg.loss > 0 && rngCarry() < cfg.loss) lost++;
                else inbox.push({ due: t + cfg.lag, to: s, until: t + wait });
              } else {
                lost++;
              }
            } else {
              S.cargoSown++;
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

      tilthSeries.push(tilth);
      refusalSeries.push(refusals);
      deliverySeries.push(delivered);
    }
    inFlightAtEnd = inbox.length;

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

    return {
      world: world, policy: cfg.policy, senders: cfg.senders, voice: cfg.voice,
      params: cfg,
      finalTilth: tilth, meanTail: meanTail,
      reachedCap: tilthSeries.some(function (v) { return v > 0.949; }),
      refusals: refusals, delivered: delivered, lost: lost, stale: stale, inFlightAtEnd: inFlightAtEnd,
      refusalTilths: refusalTilths, refusalTicks: refusalTicks, deliveryTicks: deliveryTicks,
      ag: ag, pendingCargo: pendingCargo, pendingProbe: pendingProbe,
      tilthSeries: tilthSeries, refusalSeries: refusalSeries, deliverySeries: deliverySeries
    };
  }

  function runAll(opts) {
    var out = { params: normalize(opts) };
    for (var w = 0; w < WORLDS.length; w++) {
      var o = Object.assign({}, opts);
      o.world = WORLDS[w];
      out[WORLDS[w]] = runWorld(o);
    }
    return out;
  }

  // Median refusals and fields at capacity for each lag, for the lag scan.
  function lagScan(opts, lags) {
    return lags.map(function (lag) {
      var rs = SEEDS.map(function (seed) {
        return runWorld(Object.assign({}, opts, { world: 'carried', lag: lag, seed: seed }));
      });
      return {
        lag: lag,
        refusals: median(rs.map(function (r) { return r.refusals; })),
        cap: rs.filter(function (r) { return r.reachedCap; }).length,
        dead: rs.filter(function (r) { return r.meanTail < 0.05; }).length,
        stale: median(rs.map(function (r) { return r.stale; }))
      };
    });
  }

  return {
    POLICIES: POLICIES, WORLDS: WORLDS, VOICES: VOICES, DEFAULTS: DEFAULTS, PRESETS: PRESETS, SEEDS: SEEDS,
    normalize: normalize, dateFromTilth: dateFromTilth, median: median,
    runWorld: runWorld, runAll: runAll, lagScan: lagScan
  };
}));
