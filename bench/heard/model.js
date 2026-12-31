/**
 * The heard bench: one engine for the browser and Node.
 *
 * In relay a no could be late or lost, but a door stood behind it. In word there
 * was no door, but the no always arrived. In rest, between two shores, the engine
 * tells the giver itself. Here the no has to cross, with or without a door.
 *
 * Two shores trade gifts over a 12-tick crossing. A giver gives until it hears
 * a no. A receiver finds out about a gift when it lands. If the receiver then
 * reads itself below the floor, the gift has landed on closed ground, and it
 * may say so. The word takes `lag` ticks to arrive, or is lost.
 *
 * What the receiver says when a gift lands on closed ground:
 *   - never:  nothing. The control: nobody talks.
 *   - told:   the engine tells the giver before the gift leaves. This is the
 *             earlier benches' arrangement, and rest's worlds bit for bit.
 *   - once:   one no per closure. Until its date passes it counts as said.
 *   - copies: one no per closure, sent as `copies` copies in the same tick.
 *   - again:  the same no, same date, for every gift that lands on it.
 *   - anew:   as `again`, with the date worked out anew each time.
 *
 * `door: false`: the gift goes in anyway, as in word. `door: true`: it is
 * turned back, its carrying cost already spent.
 *
 * A giver may also rest, by two of rest's rules: `gauge` (I read myself low) or
 * `word` (a no of my own is standing, whether or not anyone heard it).
 *
 * Loss is drawn for each copy, or, with `outage` above 0, for the whole wire in
 * stretches of that many ticks.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HeardModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SAYS = ['never', 'told', 'once', 'copies', 'again', 'anew'];
  var RESTS = ['open', 'gauge', 'word'];

  var DEFAULTS = Object.freeze({
    ticks: 600, startA: 0.35, startB: 0.35, biasA: 0, biasB: 0, fallowA: 0.62, fallowB: 0.62,
    everyA: 6, everyB: 6,          // ticks between a shore's occasions; 0 is never
    fallowRate: 0.012, gain: 0.030, loss: 0.022, draw: 0.004, max: 0.95, mass: 6,
    latency: 12,                   // the crossing, for gifts
    lag: 5,                        // the wire, for words
    lost: 0.5,                     // chance that a word never arrives
    outage: 0,                     // 0: each copy alone; n: the wire fails n ticks at a time
    copies: 2,                     // how many at once, when saying it in copies
    noPrice: 0.002, seed: 41
  });
  var RANGES = {
    ticks: [50, 5000, 1], startA: [0, 0.95], startB: [0, 0.95], biasA: [-0.6, 0.6], biasB: [-0.6, 0.6],
    fallowA: [0, 0.95], fallowB: [0, 0.95], everyA: [0, 60, 1], everyB: [0, 60, 1],
    fallowRate: [0.0001, 0.5], gain: [0, 0.1], loss: [0, 0.1], draw: [0, 0.02], max: [0.2, 1],
    mass: [0.25, 12], latency: [1, 60, 1], lag: [0, 120, 1], lost: [0, 1], outage: [0, 600, 1], copies: [1, 8, 1],
    noPrice: [0, 0.1], seed: [0, 4294967295, 1]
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
    p.say = input && input.say !== undefined ? input.say : 'again';
    p.rest = input && input.rest !== undefined ? input.rest : 'open';
    p.door = !!(input && input.door);
    if (SAYS.indexOf(p.say) === -1) throw new Error('unknown way of saying: ' + p.say);
    if (RESTS.indexOf(p.rest) === -1) throw new Error('unknown rest: ' + p.rest);
    return p;
  }

  function floorOf(p) { return p.loss / (p.gain + p.loss); }

  // Shared with word through rest. Events 0 and 1 are rootings, on the landing
  // tick, as there. 2 to 17 are lost copies; 100 is the weather on the wire.
  function keyed(seed, tick, event) {
    var h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  function forecast(measured, floor, fallow, p) {
    if (measured >= floor) return 0;
    if (fallow <= floor) return p.ticks; // no honest date: the rest of the run
    return Math.max(1, Math.ceil(
      Math.log((fallow - floor) / (fallow - measured)) / Math.log(1 - p.fallowRate)));
  }

  function run(input, trace) {
    var p = normalize(input), floor = floorOf(p), cargo = [], words = [];
    function shore(id, side, phase) {
      return { id: id, side: side, phase: phase, q: p['start' + id], bias: p['bias' + id],
        fallow: p['fallow' + id], every: p['every' + id],
        heardUntil: 0, // the latest date this shore has heard, as a giver
        ownUntil: 0,   // the date of this shore's own no, as a receiver
        gave: 0, rested: 0, rootedHere: 0, rottedHere: 0, turnedBack: 0, onClosed: 0,
        noes: 0, copies: 0, copiesLost: 0, tail: 0 };
    }
    var A = shore('A', 0, 0), B = shore('B', 1, 3), pairs = [[A, B], [B, A]];
    var r = { p: p, floor: floor, A: A, B: B, cargoInFlight: 0, wordsInFlight: 0,
      seriesA: [], seriesB: [], events: [], dates: { A: {}, B: {} } };
    function note(t, who, what) { if (trace) r.events.push({ tick: t, who: who.id, what: what }); }
    function read(S) { return clamp(S.q + S.bias, p.max); }

    function send(Y, X, t, copies) {
      Y.noes++; if (trace) r.dates[Y.id][t] = Y.ownUntil;
      for (var c = 0; c < copies; c++) {
        Y.q = clamp(Y.q - p.noPrice, p.max); Y.copies++;
        var gone = p.outage > 0
          ? keyed(p.seed, Math.floor((t - 1) / p.outage), 100) < p.lost
          : keyed(p.seed, t, 2 + Y.side + 2 * c) < p.lost;
        if (gone) { Y.copiesLost++; note(t, Y, 'lost'); }
        else { words.push({ to: X, due: t + p.lag, until: Y.ownUntil }); note(t, Y, 'no'); }
      }
    }

    for (var t = 1; t <= p.ticks; t++) {
      for (var s = 0; s < 2; s++) {
        var G = pairs[s][0];
        G.q = clamp(G.q + (G.fallow - G.q) * p.fallowRate, p.max);
      }

      // Landings.
      for (var i = cargo.length - 1; i >= 0; i--) {
        var g = cargo[i];
        if (g.due !== t) continue;
        cargo.splice(i, 1);
        var Y = g.to, reading = read(Y), closed = p.say !== 'told' && reading < floor;
        if (closed) Y.onClosed++;
        if (closed && p.door) { Y.turnedBack++; note(t, Y, 'back'); }
        else if (keyed(p.seed, t, Y === B ? 0 : 1) < Y.q) {
          Y.q = clamp(Y.q + p.gain * p.mass, p.max); Y.rootedHere++; note(t, Y, 'root');
        } else {
          Y.q = clamp(Y.q - p.loss * p.mass, p.max); Y.rottedHere++; note(t, Y, 'rot');
        }
        // It speaks from the reading that met the gift.
        if (closed && p.say !== 'never') {
          var standing = t < Y.ownUntil;
          if (!standing || p.say === 'anew') Y.ownUntil = t + forecast(reading, floor, Y.fallow, p);
          if (!standing || p.say === 'again' || p.say === 'anew') send(Y, g.from, t, p.say === 'copies' ? p.copies : 1);
        }
      }

      // Words arrive.
      for (i = 0; i < words.length;) {
        if (words[i].due > t) { i++; continue; }
        words[i].to.heardUntil = Math.max(words[i].to.heardUntil, words[i].until);
        words.splice(i, 1);
      }

      // Occasions to give.
      for (s = 0; s < 2; s++) {
        var X = pairs[s][0], Z = pairs[s][1];
        if (X.every === 0 || (t + X.phase) % X.every !== 0) continue;
        if (t < X.heardUntil) continue;
        if (p.rest === 'gauge' ? read(X) < floor : p.rest === 'word' && t < X.ownUntil) {
          X.rested++; note(t, X, 'rest'); continue;
        }
        if (p.say === 'told' && read(Z) < floor) {
          Z.ownUntil = X.heardUntil = t + forecast(read(Z), floor, Z.fallow, p);
          Z.noes++; Z.copies++; note(t, Z, 'no');
          Z.q = clamp(Z.q - p.noPrice, p.max);
          continue;
        }
        X.gave++; note(t, X, 'gift');
        X.q = clamp(X.q - p.draw * p.mass, p.max);
        cargo.push({ from: X, to: Z, due: t + p.latency });
      }

      if (t > p.ticks - 50) { A.tail += A.q; B.tail += B.q; }
      if (trace) { r.seriesA.push(A.q); r.seriesB.push(B.q); }
    }
    A.tail /= 50; B.tail /= 50;
    r.cargoInFlight = cargo.length; r.wordsInFlight = words.length;
    return r;
  }

  /* Fields 1..n; everything the page quotes is over 1,000. Tails are means over
     the last 50 ticks. A field is dead if either shore's tail is under 0.05, and
     standing if both are at 0.50 or above. */
  var FIELDS = 1000;
  function ensemble(input, n, first) {
    n = n || FIELDS; first = first || 1;
    var o = Object.assign({}, input), s = { fields: n, dead: 0, drained: 0, standing: 0,
      rooted: 0, rotted: 0, onClosed: 0, turnedBack: 0, noes: 0, copies: 0, copiesLost: 0, gave: 0 };
    for (var i = first; i < first + n; i++) {
      o.seed = i;
      var r = run(o, false), low = Math.min(r.A.tail, r.B.tail);
      if (low < 0.05) s.dead++;
      if (low < 0.35) s.drained++;
      if (low >= 0.5) s.standing++;
      s.rooted += r.A.rootedHere + r.B.rootedHere; s.rotted += r.A.rottedHere + r.B.rottedHere;
      ['onClosed', 'turnedBack', 'noes', 'copies', 'copiesLost', 'gave'].forEach(function (k) { s[k] += r.A[k] + r.B[k]; });
    }
    ['rooted', 'rotted', 'onClosed', 'turnedBack', 'noes', 'copies', 'copiesLost', 'gave'].forEach(function (k) { s[k] /= n; });
    return s;
  }

  return { SAYS: SAYS, RESTS: RESTS, DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize,
    floorOf: floorOf, keyed: keyed, forecast: forecast, run: run, ensemble: ensemble };
}));
