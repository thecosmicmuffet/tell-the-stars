/**
 * The word bench: one shared engine for the browser and Node.
 *
 * The refusal bench gave the ground a door and a word in one act. The relay
 * bench pulled them apart and showed the door holding when the word is lost.
 * That left one cell of the grid empty: a ground that can say no and cannot
 * decline. The gift that prompts the no is taken anyway. All the no can do is
 * change what the sender does next.
 *
 * The kinds of no, by how each one ends:
 *   - silence: nothing is said.
 *   - bare:    "wait", for a fixed number of ticks.
 *   - dated:   "come back at tick t". The ground forecasts t from its own fallow
 *              recovery. The forecast leaves out the gift it has just taken.
 *   - open:    "not until I call". The ground calls once, when it is back at
 *              break-even with the price of the call to spare, so that calling
 *              does not put it under again. If that call is lost, nothing else
 *              ends the no.
 *   - both:    a date and a call. Whichever comes first ends it.
 *
 * `door: true` lets the ground decline as well. A door with kind 'silence' is
 * the relay bench's unheard door: it closes, it pays to say so, nobody hears.
 *
 * What differs from refusal and relay, on purpose:
 *   - There are no probes. This sender gives and listens and asks nothing, so
 *     the word is the only thing that can change its conduct. (In refusal and
 *     relay the probe feeds the ground, which hides what the word is doing.)
 *   - Draws are keyed to the field, the tick and the kind of event. The same
 *     gift on the same tick gets the same draw in every world.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WordModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var KINDS = ['silence', 'bare', 'dated', 'open', 'both'];

  var DEFAULTS = {
    ticks: 600,
    start: 0.35,        // the ground as found
    breakEven: 0.50,    // (rotLoss + draw) / (gain + rotLoss)
    fallow: 0.62,       // what the ground returns to when left alone
    fallowRate: 0.012,
    gain: 0.030,        // per unit mass rooted
    rotLoss: 0.022,     // per unit mass rotted
    draw: 0.004,        // per unit mass carried, rooted or not
    maxTilth: 0.95,
    mass: 6,
    latency: 12,        // ticks from sowing to landing
    every: 6,           // the sender's cadence when nothing holds it back
    kind: 'dated',
    door: false,
    wait: 12,           // the bare no's length
    heed: 1,            // chance, at each occasion, that a waiting sender waits
    price: 0.002,       // what one word costs the ground, a no or a call
    lost: 0,            // chance that the ground's call never arrives
    seed: 41
  };

  var LIMITS = {
    ticks: [50, 5000], start: [0, 0.95], fallow: [0, 0.95], fallowRate: [0.0001, 0.5],
    gain: [0, 0.2], rotLoss: [0, 0.2], draw: [0, 0.05], maxTilth: [0.2, 1],
    breakEven: [0, 1], mass: [0.25, 20], latency: [1, 60], every: [1, 60],
    wait: [1, 600], heed: [0, 1], price: [0, 0.2], lost: [0, 1], seed: [0, 4294967295]
  };
  var WHOLE = ['ticks', 'latency', 'every', 'wait', 'seed'];

  function normalize(input) {
    var p = {}, k;
    for (k in DEFAULTS) {
      var v = input && input[k] !== undefined && input[k] !== null ? input[k] : DEFAULTS[k];
      if (LIMITS[k]) {
        v = Number(v);
        if (!isFinite(v)) v = DEFAULTS[k];
        v = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));
        if (WHOLE.indexOf(k) !== -1) v = Math.round(v);
      }
      p[k] = v;
    }
    p.door = p.door === true;
    if (KINDS.indexOf(p.kind) === -1) throw new Error('Unknown kind of no: ' + p.kind);
    return p;
  }

  /* A draw belongs to the field, the tick and the event: 0 rooting, 1 heeding,
     2 the call. It does not depend on what else has happened in the run. */
  function keyed(seed, tick, event) {
    var h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  /* Ticks of fallow alone from readiness q to break-even. Infinity when fallow
     cannot get there: an honest ground then has no date to give. */
  function forecast(q, p) {
    if (q >= p.breakEven) return 1;
    if (p.fallow <= p.breakEven) return Infinity;
    return Math.max(1, Math.ceil(
      Math.log((p.breakEven - p.fallow) / (q - p.fallow)) / Math.log(1 - p.fallowRate)));
  }

  /* What one gift takes from ground where it cannot root. */
  function harm(p) { return (p.rotLoss + p.draw) * p.mass; }

  /* The quiet that pays for one such gift: ticks of fallow, starting from empty
     ground, that give back what the gift takes. */
  function payingQuiet(input) {
    var p = normalize(input), share = harm(p) / p.fallow;
    return share >= 1 ? Infinity : Math.log(1 - share) / Math.log(1 - p.fallowRate);
  }

  /* The price of speech at which an unheard door stays shut. It says no every
     `every` ticks. Above this price the ground settles below break-even and
     every gift is declined for as long as the sender keeps coming. */
  function shutPrice(input) {
    var p = normalize(input), keep = Math.pow(1 - p.fallowRate, p.every);
    return (p.fallow - p.breakEven) * (1 - keep) / keep;
  }

  function run(input, trace) {
    var p = normalize(input);
    var q = p.start, until = 0, standing = false, pending = [];
    var r = { params: p, said: 0, calls: 0, callsLost: 0, taken: 0, rooted: 0, rotted: 0,
      declined: 0, slipped: 0, heldBack: 0, overstayed: 0, tail: 0, end: 0, pending: 0,
      series: [], events: [] };
    var note = function (t, what) { if (trace) r.events.push({ tick: t, what: what }); };
    var tailFrom = p.ticks - 50, tail = 0;

    for (var t = 1; t <= p.ticks; t++) {
      q += (p.fallow - q) * p.fallowRate;

      // The ground's second word: the call that ends an open no.
      if (standing && q - p.price >= p.breakEven) {
        standing = false;
        q = Math.max(0, q - p.price);
        r.calls++;
        if (keyed(p.seed, t, 2) < p.lost) { r.callsLost++; note(t, 'lost'); }
        else { until = 0; note(t, 'call'); }
      }

      if (t % p.every === 0) {
        var goes = true;
        if (t < until) {
          if (keyed(p.seed, t, 1) < p.heed) {
            goes = false; r.heldBack++;
            if (q >= p.breakEven) r.overstayed++;
          } else r.slipped++;
        }
        if (goes) {
          var low = q < p.breakEven;
          if (low && p.door) { r.declined++; note(t, 'declined'); }
          else {
            r.taken++; note(t, 'gift');
            q = Math.max(0, q - p.draw * p.mass);
            pending.push({ due: t + p.latency, roots: keyed(p.seed, t, 0) < q });
          }
          if (low && (p.door || p.kind !== 'silence')) {
            r.said++; note(t, 'no');
            q = Math.max(0, q - p.price);
            if (p.kind === 'bare') until = t + p.wait;
            else if (p.kind === 'dated') until = t + forecast(q, p);
            else if (p.kind === 'open') { until = Infinity; standing = true; }
            else if (p.kind === 'both') { until = t + forecast(q, p); standing = true; }
          }
        }
      }

      var next = [];
      for (var i = 0; i < pending.length; i++) {
        var g = pending[i];
        if (g.due !== t) { next.push(g); continue; }
        if (g.roots) { q = Math.min(p.maxTilth, q + p.gain * p.mass); r.rooted++; }
        else { q = Math.max(0, q - p.rotLoss * p.mass); r.rotted++; }
      }
      pending = next;
      if (t > tailFrom) tail += q;
      if (trace) r.series.push(q);
    }
    r.tail = tail / 50; r.end = q; r.pending = pending.length;
    return r;
  }

  /* Fields 1..n. Every figure the page quotes is over 1,000 of them. */
  var FIELDS = 1000;
  function ensemble(input, n) {
    n = n || FIELDS;
    var o = {}, k, s = { fields: n, dead: 0, standing: 0, rooted: 0, said: 0, overstayed: 0, onceOnly: 0 };
    for (k in input) o[k] = input[k];
    for (var i = 1; i <= n; i++) {
      o.seed = i;
      var r = run(o, false);
      if (r.tail < 0.05) s.dead++;                  // mean of the last 50 ticks
      if (r.tail >= r.params.breakEven) s.standing++;
      if (r.taken <= 1) s.onceOnly++;
      s.rooted += r.rooted; s.said += r.said; s.overstayed += r.overstayed;
    }
    s.rooted /= n; s.said /= n; s.overstayed /= n;
    return s;
  }

  return { KINDS: KINDS, DEFAULTS: DEFAULTS, LIMITS: LIMITS, FIELDS: FIELDS,
    normalize: normalize, keyed: keyed, forecast: forecast, harm: harm,
    payingQuiet: payingQuiet, shutPrice: shutPrice, run: run, ensemble: ensemble };
}));
