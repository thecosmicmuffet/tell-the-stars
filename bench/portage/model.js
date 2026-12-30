(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PortageModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // The portage bench: two full tilth grounds facing each other across one crossing.
  // Each shore gives on its own clock and pays the draw before the outcome is known,
  // so the receiver's break-even floor is loss/(gain+loss). With the full prepaid
  // draw, the pair's idealized break-even before cap and debit clipping is
  // (loss+draw)/(gain+loss). Spare reuses the receiver's floor as a restraint rule.
  //
  // Worlds:
  //   open    - no words; both shores give into whatever they find.
  //   voiced  - the receiver says an addressed dated no below the floor, forecast
  //             from its biased measurement to the floor; the word costs noPrice.
  //   keepers - voiced, plus the giver's own seasons: after `window` consecutive
  //             failures on its outgoing record, the giver closes for `season` ticks.
  //   spare   - keepers, plus the outgoing no: a shore that measures itself below
  //             the floor withholds its gift without speaking.

  var WORLDS = ['open', 'voiced', 'keepers', 'spare'];

  var DEFAULTS = Object.freeze({
    ticks: 600, startA: 0.35, startB: 0.35,
    fallow: 0.62, fallowRate: 0.012,
    gain: 0.030, loss: 0.022, draw: 0.004, max: 0.95,
    mass: 6, latency: 12, every: 6,
    biasA: 0.18, biasB: 0.18,
    noPrice: 0.002, window: 4, season: 120, seed: 27
  });

  var PRESETS = {
    poorpair:   { label: 'Two empty shores',      startA: 0.35, startB: 0.35, biasA: 0.18, biasB: 0.18 },
    honestpair: { label: 'Two honest shores',     startA: 0.35, startB: 0.35, biasA: 0,    biasB: 0 },
    patron:     { label: 'The patron and the shore', startA: 0.70, startB: 0.35, biasA: 0.18, biasB: 0.18 },
    goodpair:   { label: 'Two well-stocked stores',       startA: 0.70, startB: 0.70, biasA: 0.18, biasB: 0.18 }
  };

  // The canonical 24 fields, shared with the refusal, relay, and will benches.
  var SEEDS = [27, 34, 41, 55, 62, 76, 83, 97, 104, 118, 125, 139,
               146, 160, 167, 181, 188, 202, 209, 223, 230, 244, 251, 265];

  var RANGES = {
    ticks: [50, 3000, 1], startA: [0, 0.95], startB: [0, 0.95],
    fallow: [0, 0.95], fallowRate: [0, 0.5],
    gain: [0, 0.1], loss: [0, 0.1], draw: [0, 0.02], max: [0.2, 1],
    mass: [0.25, 12], latency: [1, 60, 1], every: [1, 60, 1],
    biasA: [-0.6, 0.6], biasB: [-0.6, 0.6],
    noPrice: [0, 0.1], window: [1, 12, 1], season: [10, 600, 1],
    seed: [0, 4294967295, 1]
  };

  function clamp(x, hi) { return Math.min(hi, Math.max(0, x)); }

  function normalize(input) {
    input = input || {};
    var p = {};
    for (var k in DEFAULTS) {
      var x = input[k] == null ? DEFAULTS[k] : Number(input[k]);
      if (!Number.isFinite(x)) x = DEFAULTS[k];
      var r = RANGES[k];
      p[k] = Math.min(r[1], Math.max(r[0], r[2] ? Math.round(x) : x));
    }
    if (!(p.gain + p.loss > 0)) throw new Error('gain + loss must be positive');
    p.startA = clamp(p.startA, p.max);
    p.startB = clamp(p.startB, p.max);
    p.fallow = clamp(p.fallow, p.max);
    return p;
  }

  // The crossing floor: the giver pays the draw before knowing the outcome, so a
  // root in the other ground is worth less than a root at home by exactly the draw.
  function floorOf(p) { return p.loss / (p.gain + p.loss); }

  // Keyed draw shared across worlds and seeds. Event 0 is the A-to-B rooting draw,
  // event 1 the B-to-A draw; both are keyed on the landing tick.
  function keyed(seed, tick, event) {
    var h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // Ticks of pure fallow growth from `measured` up to `target`. Mirrors the
  // refusal and word benches: the dated no carries an end the receiver computed.
  function forecast(measured, target, p) {
    if (measured >= target) return 0;
    if (p.fallow <= target || p.fallowRate <= 0) return Infinity;
    return Math.max(1, Math.ceil(
      Math.log((p.fallow - target) / (p.fallow - measured)) / Math.log(1 - p.fallowRate)));
  }

  function run(world, input, trace) {
    if (WORLDS.indexOf(world) === -1) throw new Error('unknown world: ' + world);
    var p = normalize(input);
    var floor = floorOf(p);
    var voiced = world !== 'open';
    var keepers = world === 'keepers' || world === 'spare';
    var spare = world === 'spare';

    function shore(name, start, bias, phase) {
      return { name: name, q: start, bias: bias, phase: phase, window: [],
        closedUntil: 0, closures: 0, waitUntil: 0,
        offered: 0, accepted: 0, withheld: 0, held: 0, closedTicks: 0, noesSpoken: 0 };
    }
    var A = shore('A', p.startA, p.biasA, 0);
    var B = shore('B', p.startB, p.biasB, 3);
    var shores = [A, B];
    var pending = [];

    var r = { world: world, p: p, floor: floor, events: [],
      offeredAB: 0, offeredBA: 0, acceptedAB: 0, acceptedBA: 0,
      refusedAB: 0, refusedBA: 0, rootedAB: 0, rootedBA: 0, rottedAB: 0, rottedBA: 0,
      inflight: 0, noesA: 0, noesB: 0, closuresA: 0, closuresB: 0, withheld: 0,
      firstRoot: -1, series: [] };

    function log(t, kind, detail) {
      if (trace) { detail = detail || {}; detail.tick = t; detail.kind = kind; r.events.push(detail); }
    }

    // Grok's keeper: after `window` consecutive failures on the giver's own
    // outgoing record, close the account for `season` ticks. Unreasoned by design:
    // it reads successes and failures, never the words.
    function keeperCheck(X, t) {
      if (!keepers) return;
      var w = X.window;
      if (w.length >= p.window && t >= X.closedUntil) {
        var allFail = true;
        for (var i = w.length - p.window; i < w.length; i++) if (w[i] === 'root') allFail = false;
        if (allFail) {
          X.closedUntil = t + p.season;
          X.closures++;
          if (X.name === 'A') r.closuresA++; else r.closuresB++;
          log(t, 'close', { who: X.name, until: X.closedUntil });
        }
      }
    }

    function land(gift, t) {
      var X = gift.from, Y = gift.to;
      var rooted = keyed(p.seed, t, X.name === 'A' ? 0 : 1) < Y.q;
      if (rooted) { Y.q = clamp(Y.q + p.gain * p.mass, p.max); X.window.push('root'); }
      else { Y.q = clamp(Y.q - p.loss * p.mass, p.max); X.window.push('fail'); }
      if (rooted) {
        if (X.name === 'A') r.rootedAB++; else r.rootedBA++;
        if (r.firstRoot < 0) r.firstRoot = t;
      } else {
        if (X.name === 'A') r.rottedAB++; else r.rottedBA++;
      }
      log(t, 'land', { from: X.name, to: Y.name, rooted: rooted });
      keeperCheck(X, t);
    }

    for (var t = 1; t <= p.ticks; t++) {
      // Fallow growth on both shores.
      for (var s = 0; s < 2; s++) {
        var S = shores[s];
        S.q = clamp(S.q + (p.fallow - S.q) * p.fallowRate, p.max);
      }
      // Landings first, then offers, so no gift lands in the same tick it leaves.
      for (var i = pending.length - 1; i >= 0; i--) {
        if (pending[i].due === t) land(pending.splice(i, 1)[0], t);
      }
      for (s = 0; s < 2; s++) {
        var X = shores[s], Y = shores[1 - s];
        var isAB = X.name === 'A';
        if ((t + X.phase) % p.every !== 0) continue;
        // The outgoing no: withhold without speaking. Spare world only.
        if (spare && clamp(X.q + X.bias, p.max) < floor) {
          X.withheld++; r.withheld++;
          log(t, 'withheld', { who: X.name });
          continue;
        }
        if (t < X.waitUntil) { X.held++; log(t, 'held', { who: X.name }); continue; }
        if (t < X.closedUntil) { X.closedTicks++; log(t, 'closed', { who: X.name }); continue; }
        X.offered++;
        if (isAB) r.offeredAB++; else r.offeredBA++;
        var mY = clamp(Y.q + Y.bias, p.max);
        if (voiced && mY < floor) {
          var steps = forecast(mY, floor, p);
          if (!isFinite(steps)) steps = p.ticks;
          Y.noesSpoken++;
          if (isAB) { r.refusedAB++; r.noesB++; } else { r.refusedBA++; r.noesA++; }
          Y.q = clamp(Y.q - p.noPrice, p.max);
          X.waitUntil = t + Math.max(1, steps);
          X.window.push('fail');
          log(t, 'no', { from: X.name, to: Y.name, measured: Number(mY.toFixed(4)), until: X.waitUntil });
          keeperCheck(X, t);
        } else {
          X.accepted++;
          if (isAB) r.acceptedAB++; else r.acceptedBA++;
          X.q = clamp(X.q - p.draw * p.mass, p.max);
          pending.push({ from: X, to: Y, due: t + p.latency });
          log(t, 'send', { from: X.name, to: Y.name });
        }
      }
      r.series.push({ tick: t, qA: A.q, qB: B.q });
    }

    r.inflight = pending.length;
    r.endA = A.q; r.endB = B.q;
    var tailA = 0, tailB = 0, n = r.series.length;
    for (var k = Math.max(0, n - 50); k < n; k++) {
      tailA += r.series[k].qA; tailB += r.series[k].qB;
    }
    r.tailA = tailA / Math.min(50, n);
    r.tailB = tailB / Math.min(50, n);
    r.noes = r.noesA + r.noesB;
    r.rooted = r.rootedAB + r.rootedBA;
    r.rotted = r.rottedAB + r.rottedBA;
    r.closures = r.closuresA + r.closuresB;
    r.seriesA = r.series.map(function (x) { return x.qA; });
    r.seriesB = r.series.map(function (x) { return x.qB; });
    return r;
  }

  function median(values) {
    var v = values.slice().sort(function (a, b) { return a - b; });
    var n = v.length;
    return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
  }

  function ensemble(world, input) {
    input = input || {};
    var runs = [];
    for (var i = 0; i < SEEDS.length; i++) {
      var o = Object.assign({}, input, { seed: SEEDS[i] });
      runs.push(run(world, o, false));
    }
    function med(f) { return median(runs.map(f)); }
    function count(pred) { return runs.filter(pred).length; }
    return {
      runs: runs,
      tailA: med(function (r) { return r.tailA; }),
      tailB: med(function (r) { return r.tailB; }),
      deadA: count(function (r) { return r.tailA < 0.05; }),
      deadB: count(function (r) { return r.tailB < 0.05; }),
      rooted: med(function (r) { return r.rooted; }),
      rotted: med(function (r) { return r.rotted; }),
      noes: med(function (r) { return r.noes; }),
      closures: med(function (r) { return r.closures; }),
      withheld: med(function (r) { return r.withheld; }),
      firstRoot: med(function (r) { return r.firstRoot; })
    };
  }

  return {
    WORLDS: WORLDS, DEFAULTS: DEFAULTS, PRESETS: PRESETS, SEEDS: SEEDS,
    normalize: normalize, floorOf: floorOf, forecast: forecast, keyed: keyed,
    median: median, run: run, ensemble: ensemble
  };
}));
