(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DisputeModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // The dispute bench: two biased grounds facing each other across one portage
  // crossing (same physics, canon masses, floor, and keyed landing draws as
  // bench/portage/), asking what happens when the giver can contest the
  // measurement behind the receiver's dated no.
  //
  // Worlds:
  //   voiced     - baseline; reproduces bench/portage's voiced world bit for bit.
  //                The receiver speaks an addressed dated no below the floor;
  //                the giver accepts the date without contesting it.
  //   override   - one-way refusal of the no: the giver pays disputeCost (and the
  //                receiver pays answerCost) for a bounded independent reading.
  //                If the reading is at or above the floor, the giver forces the
  //                gift through; if it forecasts a shorter wait, the giver
  //                shortens its wait. It never lengthens its own wait, and it
  //                ignores the receiver's will.
  //   petition   - two-way contest with jurisdiction, will, and a termination test:
  //                the giver may contest a dated no once. Both sides pay the
  //                dispute costs for the bounded independent reading, and only
  //                the receiver may amend its date — shorter or longer — or keep
  //                its original date by will (willHold). Once answered, the no
  //                is closed to further dispute until it expires.
  //   relentless - same jurisdiction and will as petition, but without the
  //                termination test: while held under a dated no, the giver
  //                re-contests at each of its own scheduled offering occasions
  //                (every `every` ticks), forcing the receiver to answer again
  //                and again. At most one dispute is charged per offering
  //                occasion: if an appeal brings the date forward to the current
  //                tick and the fresh offer meets a new no, that no stands
  //                uncontested until the giver's next occasion.

  var WORLDS = ['voiced', 'override', 'petition', 'relentless'];

  var DEFAULTS = Object.freeze({
    ticks: 600, startA: 0.55, startB: 0.55,
    fallow: 0.62, fallowRate: 0.012,
    gain: 0.030, loss: 0.022, draw: 0.004, max: 0.95,
    mass: 6, latency: 12, every: 6,
    biasA: -0.20, biasB: -0.20,
    noPrice: 0.002,
    disputeCost: 0.006,
    answerCost: 0.004,
    witnessSpread: 0.04,
    willHold: 0,
    seed: 27
  });

  var PRESETS = {
    pessimistic: { label: 'Pessimistic pair',  startA: 0.55, startB: 0.55, biasA: -0.20, biasB: -0.20, willHold: 0 },
    optimistic:  { label: 'Optimistic pair',   startA: 0.35, startB: 0.35, biasA:  0.18, biasB:  0.18, willHold: 0 },
    honest:      { label: 'Two honest shores', startA: 0.35, startB: 0.35, biasA:  0,    biasB:  0,    willHold: 0 },
    steadfast:   { label: 'Steadfast will',    startA: 0.55, startB: 0.55, biasA: -0.20, biasB: -0.20, willHold: 1 }
  };

  // The canonical 24 fields, shared with refusal, relay, will, and portage.
  var SEEDS = [27, 34, 41, 55, 62, 76, 83, 97, 104, 118, 125, 139,
               146, 160, 167, 181, 188, 202, 209, 223, 230, 244, 251, 265];

  var RANGES = {
    ticks: [50, 3000, 1], startA: [0, 0.95], startB: [0, 0.95],
    fallow: [0, 0.95], fallowRate: [0, 0.5],
    gain: [0, 0.1], loss: [0, 0.1], draw: [0, 0.02], max: [0.2, 1],
    mass: [0.25, 12], latency: [1, 60, 1], every: [1, 60, 1],
    biasA: [-0.6, 0.6], biasB: [-0.6, 0.6],
    noPrice: [0, 0.1], disputeCost: [0, 0.05], answerCost: [0, 0.05],
    witnessSpread: [0, 0.25], willHold: [0, 1],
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

  // Receiver's break-even floor on a single crossing: loss / (gain + loss) = 0.4231
  // at canon masses. Including the giver's prepaid draw, the pair's break-even is 0.5.
  function floorOf(p) { return p.loss / (p.gain + p.loss); }

  // Keyed draw shared across worlds and seeds.
  // Event 0: A->B landing, Event 1: B->A landing (identical to bench/portage/).
  // Event 2: witness on A, Event 3: witness on B.
  // Event 4: will on A,    Event 5: will on B.
  function keyed(seed, tick, event) {
    var h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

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

    function shore(name, start, bias, phase) {
      return { name: name, q: start, bias: bias, phase: phase,
        waitUntil: 0, offered: 0, accepted: 0, held: 0, noesSpoken: 0,
        disputesRaised: 0, disputesAnswered: 0 };
    }
    var A = shore('A', p.startA, p.biasA, 0);
    var B = shore('B', p.startB, p.biasB, 3);
    var shores = [A, B];
    var pending = [];

    var r = { world: world, p: p, floor: floor, events: [],
      offeredAB: 0, offeredBA: 0, acceptedAB: 0, acceptedBA: 0,
      refusedAB: 0, refusedBA: 0, rootedAB: 0, rootedBA: 0, rottedAB: 0, rottedBA: 0,
      inflight: 0, noesA: 0, noesB: 0,
      disputes: 0, disputesA: 0, disputesB: 0,
      overrides: 0, amendedShorter: 0, amendedLonger: 0, keptDate: 0,
      disputeDrainX: 0, disputeDrainY: 0,
      firstRoot: -1, series: [] };

    function log(t, kind, detail) {
      if (trace) { detail = detail || {}; detail.tick = t; detail.kind = kind; r.events.push(detail); }
    }

    function witnessReading(Y, t) {
      var u = keyed(p.seed, t, Y.name === 'A' ? 2 : 3);
      return clamp(Y.q + (2 * u - 1) * p.witnessSpread, p.max);
    }

    function willKeep(Y, t) {
      if (p.willHold <= 0) return false;
      if (p.willHold >= 1) return true;
      return keyed(p.seed, t, Y.name === 'A' ? 4 : 5) < p.willHold;
    }

    function payDispute(X, Y) {
      var payX = Math.min(X.q, p.disputeCost);
      var payY = Math.min(Y.q, p.answerCost);
      X.q = clamp(X.q - p.disputeCost, p.max);
      Y.q = clamp(Y.q - p.answerCost, p.max);
      r.disputeDrainX += payX;
      r.disputeDrainY += payY;
      X.disputesRaised++;
      Y.disputesAnswered++;
      r.disputes++;
      if (X.name === 'A') r.disputesA++; else r.disputesB++;
    }

    function sendGift(X, Y, isAB, t) {
      X.accepted++;
      if (isAB) r.acceptedAB++; else r.acceptedBA++;
      X.q = clamp(X.q - p.draw * p.mass, p.max);
      pending.push({ from: X, to: Y, due: t + p.latency });
      log(t, 'send', { from: X.name, to: Y.name });
    }

    function land(gift, t) {
      var X = gift.from, Y = gift.to;
      var rooted = keyed(p.seed, t, X.name === 'A' ? 0 : 1) < Y.q;
      if (rooted) {
        Y.q = clamp(Y.q + p.gain * p.mass, p.max);
        if (X.name === 'A') r.rootedAB++; else r.rootedBA++;
        if (r.firstRoot < 0) r.firstRoot = t;
      } else {
        Y.q = clamp(Y.q - p.loss * p.mass, p.max);
        if (X.name === 'A') r.rottedAB++; else r.rottedBA++;
      }
      log(t, 'land', { from: X.name, to: Y.name, rooted: rooted });
    }

    for (var t = 1; t <= p.ticks; t++) {
      // Fallow growth on both shores.
      for (var s = 0; s < 2; s++) {
        var S = shores[s];
        S.q = clamp(S.q + (p.fallow - S.q) * p.fallowRate, p.max);
      }
      // Landings first, then offers.
      for (var i = pending.length - 1; i >= 0; i--) {
        if (pending[i].due === t) land(pending.splice(i, 1)[0], t);
      }
      for (s = 0; s < 2; s++) {
        var X = shores[s], Y = shores[1 - s];
        var isAB = X.name === 'A';
        if ((t + X.phase) % p.every !== 0) continue;
        var disputedThisOccasion = false;

        if (t < X.waitUntil) {
          if (world === 'relentless') {
            payDispute(X, Y);
            disputedThisOccasion = true;
            var wHold = witnessReading(Y, t);
            if (willKeep(Y, t)) {
              r.keptDate++;
              log(t, 'keep', { from: X.name, to: Y.name, witness: Number(wHold.toFixed(4)) });
            } else {
              var holdSteps = forecast(wHold, floor, p);
              var holdUntil = holdSteps === 0 ? t : (isFinite(holdSteps) ? t + holdSteps : t + p.ticks);
              if (holdUntil < X.waitUntil) {
                r.amendedShorter++; X.waitUntil = holdUntil;
                log(t, 'amend-shorter', { from: X.name, to: Y.name, until: X.waitUntil });
              } else if (holdUntil > X.waitUntil) {
                r.amendedLonger++; X.waitUntil = holdUntil;
                log(t, 'amend-longer', { from: X.name, to: Y.name, until: X.waitUntil });
              } else {
                r.keptDate++;
                log(t, 'keep', { from: X.name, to: Y.name, witness: Number(wHold.toFixed(4)) });
              }
            }
            if (t < X.waitUntil) { X.held++; log(t, 'held', { who: X.name }); continue; }
          } else {
            X.held++;
            log(t, 'held', { who: X.name });
            continue;
          }
        }

        X.offered++;
        if (isAB) r.offeredAB++; else r.offeredBA++;
        var mY = clamp(Y.q + Y.bias, p.max);
        if (mY < floor) {
          var steps = forecast(mY, floor, p);
          if (!isFinite(steps)) steps = p.ticks;
          Y.noesSpoken++;
          if (isAB) { r.refusedAB++; r.noesB++; } else { r.refusedBA++; r.noesA++; }
          Y.q = clamp(Y.q - p.noPrice, p.max);
          X.waitUntil = t + Math.max(1, steps);
          log(t, 'no', { from: X.name, to: Y.name, measured: Number(mY.toFixed(4)), until: X.waitUntil });

          if (world !== 'voiced' && !disputedThisOccasion) {
            payDispute(X, Y);
            var wY = witnessReading(Y, t);
            if (world === 'override') {
              if (wY >= floor) {
                r.overrides++;
                X.waitUntil = 0;
                log(t, 'override', { from: X.name, to: Y.name, witness: Number(wY.toFixed(4)) });
                sendGift(X, Y, isAB, t);
              } else {
                var oSteps = forecast(wY, floor, p);
                var oUntil = t + Math.max(1, isFinite(oSteps) ? oSteps : p.ticks);
                if (oUntil < X.waitUntil) {
                  r.overrides++;
                  X.waitUntil = oUntil;
                  log(t, 'override-shorten', { from: X.name, to: Y.name, until: X.waitUntil });
                }
              }
            } else {
              // petition or relentless: receiver keeps jurisdiction and will.
              if (willKeep(Y, t)) {
                r.keptDate++;
                log(t, 'keep', { from: X.name, to: Y.name, witness: Number(wY.toFixed(4)) });
              } else {
                var wSteps = forecast(wY, floor, p);
                if (wSteps === 0) {
                  r.amendedShorter++;
                  X.waitUntil = 0;
                  log(t, 'amend-open', { from: X.name, to: Y.name, witness: Number(wY.toFixed(4)) });
                  sendGift(X, Y, isAB, t);
                } else {
                  var nUntil = t + Math.max(1, isFinite(wSteps) ? wSteps : p.ticks);
                  if (nUntil < X.waitUntil) {
                    r.amendedShorter++; X.waitUntil = nUntil;
                    log(t, 'amend-shorter', { from: X.name, to: Y.name, until: X.waitUntil });
                  } else if (nUntil > X.waitUntil) {
                    r.amendedLonger++; X.waitUntil = nUntil;
                    log(t, 'amend-longer', { from: X.name, to: Y.name, until: X.waitUntil });
                  } else {
                    r.keptDate++;
                    log(t, 'keep', { from: X.name, to: Y.name, witness: Number(wY.toFixed(4)) });
                  }
                }
              }
            }
          }
        } else {
          sendGift(X, Y, isAB, t);
        }
      }

      r.series.push({
        t: t, qA: A.q, qB: B.q,
        rooted: r.rootedAB + r.rootedBA,
        rotted: r.rottedAB + r.rottedBA,
        noes: r.noesA + r.noesB,
        disputes: r.disputes,
        drain: r.disputeDrainX + r.disputeDrainY
      });
    }

    r.inflight = pending.length;
    r.endA = A.q; r.endB = B.q;
    var tailA = 0, tailB = 0, n = r.series.length;
    for (var k = Math.max(0, n - 50); k < n; k++) {
      tailA += r.series[k].qA; tailB += r.series[k].qB;
    }
    r.tailA = tailA / Math.min(50, n);
    r.tailB = tailB / Math.min(50, n);
    r.gap = Math.abs(r.tailA - r.tailB);
    r.noes = r.noesA + r.noesB;
    r.rooted = r.rootedAB + r.rootedBA;
    r.rotted = r.rottedAB + r.rottedBA;
    r.disputeDrain = r.disputeDrainX + r.disputeDrainY;
    r.seriesA = r.series.map(function (x) { return x.qA; });
    r.seriesB = r.series.map(function (x) { return x.qB; });
    return r;
  }

  function median(values) {
    var v = values.slice().sort(function (a, b) { return a - b; });
    var n = v.length;
    return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
  }

  function mean(values) {
    var s = 0;
    for (var i = 0; i < values.length; i++) s += values[i];
    return values.length ? s / values.length : 0;
  }

  function ensemble(world, input, seeds) {
    input = input || {};
    var list = seeds || SEEDS;
    var runs = [];
    for (var i = 0; i < list.length; i++) {
      var o = Object.assign({}, input, { seed: list[i] });
      runs.push(run(world, o, false));
    }
    function med(f) { return median(runs.map(f)); }
    function avg(f) { return mean(runs.map(f)); }
    function count(pred) { return runs.filter(pred).length; }
    return {
      runs: runs,
      n: runs.length,
      tailA: med(function (r) { return r.tailA; }),
      tailB: med(function (r) { return r.tailB; }),
      meanA: avg(function (r) { return r.tailA; }),
      meanB: avg(function (r) { return r.tailB; }),
      gapMed: med(function (r) { return r.gap; }),
      gapMean: avg(function (r) { return r.gap; }),
      split: count(function (r) { return r.gap > 0.40; }),
      aRicher: count(function (r) { return r.tailA - r.tailB > 0.40; }),
      bRicher: count(function (r) { return r.tailB - r.tailA > 0.40; }),
      deadA: count(function (r) { return r.tailA < 0.05; }),
      deadB: count(function (r) { return r.tailB < 0.05; }),
      deadAny: count(function (r) { return r.tailA < 0.05 || r.tailB < 0.05; }),
      rooted: med(function (r) { return r.rooted; }),
      rootedMean: avg(function (r) { return r.rooted; }),
      rotted: med(function (r) { return r.rotted; }),
      noes: med(function (r) { return r.noes; }),
      disputes: med(function (r) { return r.disputes; }),
      disputesMean: avg(function (r) { return r.disputes; }),
      overridesMean: avg(function (r) { return r.overrides; }),
      shorterMean: avg(function (r) { return r.amendedShorter; }),
      longerMean: avg(function (r) { return r.amendedLonger; }),
      keptMean: avg(function (r) { return r.keptDate; }),
      drainMean: avg(function (r) { return r.disputeDrain; })
    };
  }

  return {
    WORLDS: WORLDS, DEFAULTS: DEFAULTS, PRESETS: PRESETS, SEEDS: SEEDS,
    normalize: normalize, floorOf: floorOf, forecast: forecast, keyed: keyed,
    median: median, mean: mean, run: run, ensemble: ensemble
  };
}));
