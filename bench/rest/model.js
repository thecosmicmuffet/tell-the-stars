/**
 * The rest bench: one engine for the browser and Node.
 *
 * Two shores face each other across portage's crossing. Each can refuse a gift
 * with a dated no, exactly as in portage and dispute. Those benches found that
 * two identical shores usually split: one fills, and the other gives itself
 * down to a level it can no longer climb out of. Its noes stop what comes in.
 * Nothing stops what goes out.
 *
 * So this bench gives the giver a reason to rest, and compares five:
 *   - open:    none. A shore gives at every occasion its partner allows. This
 *              is dispute's voiced world, bit for bit.
 *   - gauge:   "I am low." It rests while it reads itself below the floor.
 *   - word:    "I have told you to wait, so I wait too." It rests while a no of
 *              its own is standing. This is the no that binds its speaker.
 *   - ledger:  "We are uneven." It rests while it has given `credit` gifts more
 *              than it has been given.
 *   - release: the ledger, with every account cleared each `release` ticks.
 *
 * Shores may differ: in what they read, in how well their ground mends, and in
 * how often they can give, down to never.
 *
 * Event order, as in portage: fallow, landings, release, then A's occasion and
 * B's. B's clock runs three ticks from A's.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RestModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RULES = ['open', 'gauge', 'word', 'ledger', 'release'];

  var DEFAULTS = Object.freeze({
    ticks: 600, startA: 0.35, startB: 0.35,
    biasA: 0, biasB: 0,           // what each shore's reading adds to the truth
    fallowA: 0.62, fallowB: 0.62, // what each ground returns to when left alone
    everyA: 6, everyB: 6,         // ticks between a shore's occasions; 0 is never
    fallowRate: 0.012, gain: 0.030, loss: 0.022, draw: 0.004, max: 0.95,
    mass: 6, latency: 12, noPrice: 0.002,
    credit: 4, release: 60, seed: 41
  });

  // Each case changes only what it names.
  var CASES = {
    equals:  { label: 'Two equal shores',              set: {} },
    cannot:  { label: 'B can’t give back',        set: { everyB: 0 } },
    misread: { label: 'B can’t, and A reads high', set: { everyB: 0, biasA: 0.18 } },
    lean:    { label: 'B’s ground mends poorly',  set: { fallowB: 0.45 } }
  };

  var RANGES = {
    ticks: [50, 5000, 1], startA: [0, 0.95], startB: [0, 0.95],
    biasA: [-0.6, 0.6], biasB: [-0.6, 0.6], fallowA: [0, 0.95], fallowB: [0, 0.95],
    everyA: [0, 60, 1], everyB: [0, 60, 1], fallowRate: [0.0001, 0.5],
    gain: [0, 0.1], loss: [0, 0.1], draw: [0, 0.02], max: [0.2, 1], mass: [0.25, 12],
    latency: [1, 60, 1], noPrice: [0, 0.1], credit: [1, 200, 1], release: [1, 5000, 1],
    seed: [0, 4294967295, 1]
  };

  function clamp(x, hi) { return Math.min(hi, Math.max(0, x)); }

  function normalize(input) {
    var p = {};
    for (var k in DEFAULTS) {
      var x = input && input[k] != null ? Number(input[k]) : DEFAULTS[k];
      if (!isFinite(x)) x = DEFAULTS[k];
      var r = RANGES[k];
      p[k] = Math.min(r[1], Math.max(r[0], r[2] ? Math.round(x) : x));
    }
    if (!(p.gain + p.loss > 0)) throw new Error('gain + loss must be positive');
    ['startA', 'startB', 'fallowA', 'fallowB'].forEach(function (k) { p[k] = clamp(p[k], p.max); });
    return p;
  }

  // The receiver's break-even on one crossing. A giver has none: every gift
  // costs it draw * mass, whatever becomes of it.
  function floorOf(p) { return p.loss / (p.gain + p.loss); }

  // As in word, amendment, portage and dispute. Event 0: A's gift rooting in B.
  // Event 1: B's gift rooting in A. Both keyed on the landing tick.
  function keyed(seed, tick, event) {
    var h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  function forecast(measured, floor, fallow, p) {
    if (measured >= floor) return 0;
    if (fallow <= floor) return Infinity;
    return Math.max(1, Math.ceil(
      Math.log((fallow - floor) / (fallow - measured)) / Math.log(1 - p.fallowRate)));
  }

  /* Where a shore settles if it gives at every occasion and receives nothing,
     read just before each gift. */
  function drainedLevel(input) {
    var p = normalize(input), keep = Math.pow(1 - p.fallowRate, p.everyA);
    return p.fallowA - p.draw * p.mass * keep / (1 - keep);
  }

  /* The most a gauge can flatter its shore and still stop it. Past this, a
     drained shore reads itself as well and goes on giving. */
  function gaugeLimit(input) { return floorOf(normalize(input)) - drainedLevel(input); }

  function run(rule, input, trace) {
    if (RULES.indexOf(rule) === -1) throw new Error('unknown rule: ' + rule);
    var p = normalize(input), floor = floorOf(p), pending = [];
    function shore(id, start, bias, fallow, every, phase) {
      return { id: id, q: start, bias: bias, fallow: fallow, every: every, phase: phase,
        waitUntil: 0, account: 0, gave: 0, rested: 0, noes: 0, rootedHere: 0, rottedHere: 0, tail: 0 };
    }
    var A = shore('A', p.startA, p.biasA, p.fallowA, p.everyA, 0);
    var B = shore('B', p.startB, p.biasB, p.fallowB, p.everyB, 3);
    var pairs = [[A, B], [B, A]];
    var r = { rule: rule, p: p, floor: floor, A: A, B: B, inflight: 0, seriesA: [], seriesB: [], events: [] };
    function note(t, who, what, until) {
      if (trace) r.events.push(until === undefined ? { tick: t, who: who.id, what: what } : { tick: t, who: who.id, what: what, until: until });
    }

    for (var t = 1; t <= p.ticks; t++) {
      for (var s = 0; s < 2; s++) {
        var G = pairs[s][0];
        G.q = clamp(G.q + (G.fallow - G.q) * p.fallowRate, p.max);
      }
      for (var i = pending.length - 1; i >= 0; i--) {
        var g = pending[i];
        if (g.due !== t) continue;
        pending.splice(i, 1);
        if (keyed(p.seed, t, g.to === B ? 0 : 1) < g.to.q) {
          g.to.q = clamp(g.to.q + p.gain * p.mass, p.max); g.to.rootedHere++;
        } else {
          g.to.q = clamp(g.to.q - p.loss * p.mass, p.max); g.to.rottedHere++;
        }
      }
      if (rule === 'release' && t % p.release === 0) { A.account = 0; B.account = 0; }

      for (s = 0; s < 2; s++) {
        var X = pairs[s][0], Y = pairs[s][1];
        if (X.every === 0 || (t + X.phase) % X.every !== 0) continue;
        if (t < X.waitUntil) continue; // Y has told X to wait
        var rests =
          rule === 'gauge' ? clamp(X.q + X.bias, p.max) < floor :
          rule === 'word' ? t < Y.waitUntil : // X has told Y to wait
          rule === 'ledger' || rule === 'release' ? X.account >= p.credit : false;
        if (rests) { X.rested++; note(t, X, 'rest'); continue; }
        var reading = clamp(Y.q + Y.bias, p.max);
        if (reading < floor) {
          var n = forecast(reading, floor, Y.fallow, p);
          X.waitUntil = t + (isFinite(n) ? n : p.ticks);
          Y.noes++; note(t, Y, 'no', X.waitUntil);
          Y.q = clamp(Y.q - p.noPrice, p.max);
        } else {
          X.gave++; X.account++; Y.account--; note(t, X, 'gift');
          X.q = clamp(X.q - p.draw * p.mass, p.max);
          pending.push({ to: Y, due: t + p.latency });
        }
      }
      if (t > p.ticks - 50) { A.tail += A.q; B.tail += B.q; }
      if (trace) { r.seriesA.push(A.q); r.seriesB.push(B.q); }
    }
    A.tail /= 50; B.tail /= 50;
    r.inflight = pending.length;
    return r;
  }

  /* Fields 1..n; everything the page quotes is over 1,000. "Drained" is a shore
     whose mean readiness over the last 50 ticks is below 0.35, which is where
     both shores start. "Standing" is both shores at or above 0.50. */
  var FIELDS = 1000, DRAINED = 0.35;
  function median(v) {
    v = v.slice().sort(function (a, b) { return a - b; });
    var n = v.length;
    return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
  }
  function ensemble(rule, input, n) {
    n = n || FIELDS;
    var o = Object.assign({}, input), a = [], b = [];
    var s = { rule: rule, fields: n, drainedA: 0, drainedB: 0, drained: 0, standing: 0,
      rootedA: 0, rootedB: 0, rooted: 0, gaveA: 0, gaveB: 0 };
    for (var i = 1; i <= n; i++) {
      o.seed = i;
      var r = run(rule, o, false), lowA = r.A.tail < DRAINED, lowB = r.B.tail < DRAINED;
      a.push(r.A.tail); b.push(r.B.tail);
      if (lowA) s.drainedA++;
      if (lowB) s.drainedB++;
      if (lowA || lowB) s.drained++;
      if (Math.min(r.A.tail, r.B.tail) >= 0.5) s.standing++;
      s.rootedA += r.A.rootedHere; s.rootedB += r.B.rootedHere;
      s.gaveA += r.A.gave; s.gaveB += r.B.gave;
    }
    ['rootedA', 'rootedB', 'gaveA', 'gaveB'].forEach(function (k) { s[k] /= n; });
    s.rooted = s.rootedA + s.rootedB;
    s.medianA = median(a); s.medianB = median(b);
    return s;
  }

  return { RULES: RULES, DEFAULTS: DEFAULTS, CASES: CASES, FIELDS: FIELDS, DRAINED: DRAINED,
    normalize: normalize, floorOf: floorOf, keyed: keyed, forecast: forecast,
    drainedLevel: drainedLevel, gaugeLimit: gaugeLimit, run: run, ensemble: ensemble };
}));
