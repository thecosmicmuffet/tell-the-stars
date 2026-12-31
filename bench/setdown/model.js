/**
 * The set-down bench: one engine for the browser and Node.
 *
 * Ricochet's ring: four shores, each giving to the next one clockwise. A shore
 * below the floor can't take a gift. In ricochet the world decided what happened
 * then. Here each shore has a rule of its own:
 *   - on:    pay the draw and pass it to the next shore. There is no limit.
 *   - down:  set it down. The gift ends here, for `price` (free by default).
 *   - round: pass it on, unless this shore has refused it before; then set it down.
 *   - empty: pay the draw and send it home to whoever gave it, with no word.
 *   - word:  the same, with this shore's date on it. A giver that gets a gift
 *            back with a date gives nothing until that date.
 *
 * A gift that comes home ends there. A shore that can't fund the draw or the
 * price lets the gift fall, as in ricochet.
 *
 * All `on` is ricochet's chain with no hop limit, and all `down` is its stop,
 * tick for tick. The shores start apart, drawn within `spread` of `start`,
 * because on ricochet's thin ring every field was the same field.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SetdownModel = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RULES = ['on', 'down', 'round', 'empty', 'word'];
  var DEFAULTS = Object.freeze({
    ticks: 600, shores: 4, start: 0.34, spread: 0.08, fallow: 0.62, fallowRate: 0.012,
    gain: 0.030, loss: 0.022, draw: 0.004, max: 0.95, mass: 6,
    every: 12, stagger: 3, latency: 12,
    price: 0,       // what it costs to set a gift down
    stopAt: 0,      // no new gifts from this tick; 0 is never
    seed: 41
  });
  var RANGES = {
    ticks: [50, 20000, 1], shores: [3, 6, 1], start: [0, 0.95], spread: [0, 0.3], fallow: [0, 0.95],
    fallowRate: [0.0001, 0.5], gain: [0, 0.1], loss: [0, 0.1], draw: [0, 0.02], max: [0.2, 1], mass: [0.25, 12],
    every: [1, 60, 1], stagger: [0, 59, 1], latency: [1, 60, 1], price: [0, 0.1], stopAt: [0, 20000, 1],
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
    var rules = input && input.rules !== undefined ? input.rules : 'on';
    p.rules = [];
    for (var i = 0; i < p.shores; i++) p.rules.push(Array.isArray(rules) ? rules[i] : rules);
    p.rules.forEach(function (q) { if (RULES.indexOf(q) === -1) throw new Error('unknown rule: ' + q); });
    return p;
  }

  function floorOf(p) { return p.loss / (p.gain + p.loss); }

  // Shared with word through rest, heard, inquiry and ricochet.
  function keyed(seed, tick, event) {
    var h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(event + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // Ricochet's name for a landing: whose gift, when it left, how far it has come.
  function landing(g) { return ((1 << 20) ^ Math.imul(g.born + 1, 131) ^ (g.from << 10) ^ (g.hops & 1023)) >>> 0; }

  function starts(p) {
    var a = [];
    for (var i = 0; i < p.shores; i++) a.push(clamp(p.start + (keyed(p.seed, 0, 900 + i) - 0.5) * 2 * p.spread, p.max));
    return a;
  }

  function forecast(measured, floor, fallow, p) {
    if (measured >= floor) return 0;
    if (fallow <= floor) return p.ticks; // no honest date: the rest of the run
    return Math.max(1, Math.ceil(
      Math.log((fallow - floor) / (fallow - measured)) / Math.log(1 - p.fallowRate)));
  }

  function run(input, trace) {
    var p = normalize(input), floor = floorOf(p), n = p.shores, draw = p.draw * p.mass, cargo = [];
    var S = starts(p).map(function (q, i) {
      return { q: q, rule: p.rules[i], wait: 0, gave: 0, held: 0, unfunded: 0, rootedHere: 0, rottedHere: 0,
        refused: 0, passed: 0, setDown: 0, fell: 0, sentHome: 0, cameHome: 0, carried: 0, tail: 0 };
    });
    var r = { p: p, floor: floor, shores: S, series: [], moving: [], emptyAt: null, inMotion: 0 };

    for (var t = 1; t <= p.ticks; t++) {
      // Arrivals.
      var next = [];
      for (var c = 0; c < cargo.length; c++) {
        var g = cargo[c];
        if (g.due !== t) { next.push(g); continue; }
        var X = S[g.to];
        if (g.home) { X.cameHome++; X.wait = Math.max(X.wait, g.until); continue; }
        if (!(X.q < floor)) {
          if (keyed(p.seed, t, landing(g)) < X.q) { X.q = clamp(X.q + p.gain * p.mass, p.max); X.rootedHere++; }
          else { X.q = clamp(X.q - p.loss * p.mass, p.max); X.rottedHere++; }
          continue;
        }
        X.refused++;
        var bit = 1 << g.to;
        if (X.rule === 'down' || (X.rule === 'round' && g.seen & bit)) {
          if (X.q + 1e-12 < p.price) { X.fell++; continue; }
          X.q = Math.max(0, X.q - p.price); X.setDown++;
          continue;
        }
        if (X.q + 1e-12 < draw) { X.fell++; continue; }
        X.q = Math.max(0, X.q - draw); X.carried += draw;
        if (X.rule === 'empty' || X.rule === 'word') {
          X.sentHome++;
          // The date is worked out after paying, from what is left.
          next.push({ from: g.from, born: g.born, to: g.from, due: t + p.latency, hops: g.hops + 1, seen: g.seen | bit, home: true,
            until: X.rule === 'word' ? t + forecast(X.q, floor, p.fallow, p) : 0 });
        } else {
          X.passed++;
          next.push({ from: g.from, born: g.born, to: (g.to + 1) % n, due: t + p.latency, hops: g.hops + 1, seen: g.seen | bit, home: false, until: 0 });
        }
      }
      cargo = next;

      // Giving.
      if (!(p.stopAt > 0 && t >= p.stopAt)) for (var i = 0; i < n; i++) {
        if ((t + i * p.stagger) % p.every !== 0) continue;
        if (t < S[i].wait) { S[i].held++; continue; }
        if (S[i].q + 1e-12 < draw) { S[i].unfunded++; continue; }
        S[i].q = Math.max(0, S[i].q - draw); S[i].gave++;
        cargo.push({ from: i, born: t, to: (i + 1) % n, due: t + p.latency, hops: 0, seen: 0, home: false, until: 0 });
      }

      // Mending.
      for (i = 0; i < n; i++) {
        S[i].q = clamp(S[i].q + p.fallowRate * (p.fallow - S[i].q), p.max);
        if (t > p.ticks - 50) S[i].tail += S[i].q;
      }
      if (p.stopAt > 0 && t >= p.stopAt && !cargo.length && r.emptyAt === null) r.emptyAt = t;
      if (trace) { r.series.push(S.map(function (s) { return s.q; })); r.moving.push(cargo.length); }
    }
    S.forEach(function (s) { s.tail /= 50; });
    r.inMotion = cargo.length;
    return r;
  }

  /* Fields 1..n; everything the page quotes is over 1,000. Tails are means over
     the last 50 ticks. A ring is near nothing if any shore's tail is under 0.05,
     and drained if any is under 0.35. */
  var FIELDS = 1000, SUMS = ['gave', 'rooted', 'refused', 'passed', 'setDown', 'fell', 'cameHome'];
  function ensemble(input, count, first) {
    count = count || FIELDS; first = first || 1;
    var o = Object.assign({}, input), e = { fields: count, near: 0, drained: 0, moving: 0, tails: [], rootedAt: [], carriedAt: [] };
    SUMS.forEach(function (k) { e[k] = 0; });
    for (var i = first; i < first + count; i++) {
      o.seed = i;
      var r = run(o, false), low = 1;
      r.shores.forEach(function (s, j) {
        low = Math.min(low, s.tail);
        e.tails[j] = (e.tails[j] || 0) + s.tail / count;
        e.rootedAt[j] = (e.rootedAt[j] || 0) + s.rootedHere / count;
        e.carriedAt[j] = (e.carriedAt[j] || 0) + s.carried / count;
        e.rooted += s.rootedHere;
        ['gave', 'refused', 'passed', 'setDown', 'fell', 'cameHome'].forEach(function (k) { e[k] += s[k]; });
      });
      if (low < 0.05) e.near++;
      if (low < 0.35) e.drained++;
      if (r.inMotion) e.moving++;
    }
    SUMS.forEach(function (k) { e[k] /= count; });
    return e;
  }

  return { RULES: RULES, DEFAULTS: DEFAULTS, FIELDS: FIELDS, normalize: normalize, floorOf: floorOf,
    keyed: keyed, starts: starts, forecast: forecast, run: run, ensemble: ensemble };
}));
