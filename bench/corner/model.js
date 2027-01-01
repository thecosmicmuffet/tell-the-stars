/* The corner bench. Guard the way in, not what it's for.

   Claude's twelve households, forty harvests and one store, with the same fifth laid up each year.
   Beside them are people who ask the store for corn and whose reasons nobody listed. The bench
   knows the shape of each request (how much, how often) and nothing about its content. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('../storehouse/model.js'));
  else root.CornerModel = make(root.StorehouseModel);
}(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';

  var WAYS = ['kept', 'told', 'first', 'even', 'corner', 'turns'];
  var NAMES = { kept: 'Bread only', told: 'Ask why', first: 'First come', even: 'Even shares', corner: 'A corner', turns: 'A corner, by turns' };
  var DEFAULTS = { way: 'corner', corner: 0.1, often: 0.2, always: 1, shy: 0.4, own: S.DEFAULTS.own, all: S.DEFAULTS.all, part: S.DEFAULTS.part, rots: S.DEFAULTS.rots, poor: S.DEFAULTS.poor, seed: 1 };
  var HOMES = S.HOMES, YEARS = S.YEARS, NEED = S.NEED, RUNS = 1000, MAX_SEED = 0x7ffffff;
  var KINDS = ['now', 'now', 'now', 'now', 'now', 'long', 'long', 'once', 'once'];
  var LONG = { each: 2.5, years: 12 }, ONCE = 12;
  var keyed = S.Quiet.keyed;
  function sum(a) { var t = 0; for (var i = 0; i < a.length; i++) t += a[i]; return t; }

  function normalize(input) {
    var p = Object.assign({}, DEFAULTS, input || {});
    if (WAYS.indexOf(p.way) < 0) throw new Error('unknown way: ' + p.way);
    var base = S.normalize({ own: p.own, all: p.all, part: p.part, rots: p.rots, poor: p.poor, seed: p.seed });
    ['own', 'all', 'part', 'rots', 'poor', 'seed'].forEach(function (k) { p[k] = base[k]; });
    function num(k, lo, hi, whole) { var v = p[k] === null || p[k] === '' || !isFinite(Number(p[k])) ? DEFAULTS[k] : Number(p[k]); v = Math.max(lo, Math.min(hi, v)); p[k] = whole ? Math.round(v) : v; }
    num('corner', 0, 1); num('often', 0, 1); num('always', 0, 4, true); num('shy', 0, 1);
    return p;
  }

  /* Who comes, and for how much. The same whatever the store does.
     now:  comes some years, for one to five measures.
     long: comes every year for twelve years running, for 2.5.
     once: comes in a single year, for 12.
     always: comes every year and asks for whatever there is. */
  function comers(p) {
    var out = [];
    KINDS.forEach(function (kind, i) {
      var ask = [], start = Math.floor(keyed(p.seed, i, 4100) * (kind === 'long' ? YEARS - LONG.years + 1 : YEARS));
      for (var y = 0; y < YEARS; y++) {
        var k = y * 16 + i, a = 0;
        if (kind === 'now' && keyed(p.seed, k, 4101) < p.often) a = 1 + 4 * keyed(p.seed, k, 4102);
        if (kind === 'long' && y >= start && y < start + LONG.years) a = LONG.each;
        if (kind === 'once' && y === start) a = ONCE;
        ask.push(a);
      }
      out.push({ kind: kind, ask: ask, shy: keyed(p.seed, i, 4103) < p.shy });
    });
    for (var t = 0; t < p.always; t++) out.push({ kind: 'always', ask: null, shy: false });
    return out;
  }

  // Give everyone what they ask, or else the same amount each, with what the smaller requests leave shared on.
  function even(ask, stock) {
    var total = sum(ask);
    if (total <= stock) return ask.slice();
    if (stock <= 0) return ask.map(function () { return 0; });
    var order = ask.map(function (a, i) { return i; }).sort(function (a, b) { return ask[a] - ask[b]; });
    var left = stock, cut = 0;
    for (var j = 0; j < order.length; j++) {
      cut = left / (order.length - j);
      if (ask[order[j]] > cut) break;
      left -= ask[order[j]];
    }
    return ask.map(function (a) { return Math.min(a, cut); });
  }
  // The same, except that those who have had least so far are brought level first.
  function turns(ask, had, stock) {
    var total = sum(ask);
    if (total <= stock) return ask.slice();
    if (stock <= 0) return ask.map(function () { return 0; });
    var lo = Infinity, hi = 0;
    ask.forEach(function (a, i) { if (a > 0) { lo = Math.min(lo, had[i]); hi = Math.max(hi, had[i] + a); } });
    function at(i, c) { return Math.max(0, Math.min(ask[i], c - had[i])); }
    for (var n = 0; n < 60; n++) { var c = (lo + hi) / 2, t = 0; for (var i = 0; i < ask.length; i++) t += at(i, c); if (t > stock) hi = c; else lo = c; }
    return ask.map(function (a, i) { return at(i, lo); });
  }

  /* kept:   only hunger is fed. This is Storehouse's store.
     told:   hunger first, then any request whose reason its holder will tell. Whoever always asks is found out.
     first:  everyone, hungry or not, comes in a chance order and takes what they ask while it lasts.
     even:   every request, hunger included, is met in even shares. No questions.
     corner: hunger first, then `corner` of what remains is put out for requests, in even shares. No questions.
     turns:  the same corner, going first to those who have had least from it over the years. */
  function release(p, lack, ask, who, stock, had, y) {
    var none = ask.map(function () { return 0; }), fed, got;
    if (p.way === 'kept') return { fed: S.level(lack, stock), got: none };
    if (p.way === 'even') { var g = even(lack.concat(ask), stock); return { fed: g.slice(0, HOMES), got: g.slice(HOMES) }; }
    if (p.way === 'first') {
      var all = lack.concat(ask), out = all.map(function () { return 0; }), left = stock;
      var order = all.map(function (a, i) { return { i: i, r: keyed(p.seed, y * 32 + i, 4104) }; }).sort(function (a, b) { return a.r - b.r; });
      order.forEach(function (o) { out[o.i] = Math.min(left, all[o.i]); left -= out[o.i]; });
      return { fed: out.slice(0, HOMES), got: out.slice(HOMES) };
    }
    fed = S.level(lack, stock);
    var rest = Math.max(0, stock - sum(fed));
    if (p.way === 'told') got = even(ask.map(function (a, i) { return who[i].kind === 'always' || who[i].shy ? 0 : a; }), rest);
    else if (p.way === 'corner') got = even(ask, rest * p.corner);
    else got = turns(ask, had, rest * p.corner);
    return { fed: fed, got: got };
  }

  var FIELDS = ['short', 'shortLean', 'worst', 'laid', 'fed', 'asked', 'met', 'askedNow', 'metNow', 'askedLong', 'metLong', 'askedOnce', 'metOnce', 'whole', 'taken', 'rotted', 'left'];

  function run(input, trace, custom) {
    var p = normalize(input), H = (custom && custom.harvests) || S.harvests(p), who = (custom && custom.comers) || comers(p);
    var r = { log: [] }; FIELDS.forEach(function (f) { r[f] = 0; });
    var barn = [], shortBy = [], had = who.map(function () { return 0; }), store = 0, h;
    for (h = 0; h < HOMES; h++) { barn.push(0); shortBy.push(0); }
    for (var y = 0; y < H.length; y++) {
      var crop = H[y].got, over = crop.map(function (g) { return Math.max(0, g - NEED); }), lack = crop.map(function (g) { return Math.max(0, NEED - g); });
      for (h = 0; h < HOMES; h++) {
        var put = Math.min(over[h], p.part * crop[h]); over[h] -= put; store += put; r.laid += put;
        var own = Math.min(barn[h], lack[h]); barn[h] -= own; lack[h] -= own;
      }
      var stock = store, ask = who.map(function (w) { return w.kind === 'always' ? stock : w.ask[y]; });
      var d = release(p, lack, ask, who, stock, had, y), fed = sum(d.fed), got = sum(d.got), short = 0, met = 0, taken = 0, asked = 0;
      store = Math.max(0, store - fed - got);
      for (h = 0; h < HOMES; h++) {
        var s = lack[h] - d.fed[h]; if (s <= 1e-6) s = 0;
        short += s; shortBy[h] += s;
        barn[h] += over[h]; barn[h] -= barn[h] * p.rots;
      }
      who.forEach(function (w, i) {
        var g = d.got[i]; had[i] += g;
        if (w.kind === 'always') { taken += g; return; }
        var K = w.kind === 'now' ? 'Now' : w.kind === 'long' ? 'Long' : 'Once';
        r['asked' + K] += ask[i]; r['met' + K] += g; asked += ask[i]; met += g;
        if (w.kind === 'once' && ask[i] > 0 && g >= ask[i] - 1e-6) r.whole++;
      });
      r.short += short; if (H[y].lean) r.shortLean += short;
      r.fed += fed; r.asked += asked; r.met += met; r.taken += taken;
      var rot = store * p.rots; store -= rot; r.rotted += rot;
      if (trace) r.log.push({ year: y + 1, lean: H[y].lean, stock: stock, lack: sum(lack), fed: fed, short: short, asked: asked, met: met, taken: taken, store: store });
    }
    r.left = store; r.worst = Math.max.apply(null, shortBy); r.had = had;
    return r;
  }

  function ensemble(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, start = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && start >= 0 && Math.floor(start) === start && start + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    var e = { runs: n }; FIELDS.forEach(function (f) { e[f] = 0; });
    for (var i = 0; i < n; i++) { var r = run(Object.assign({}, p, { seed: start + i })); FIELDS.forEach(function (f) { e[f] += r[f]; }); }
    return e;
  }

  // Every way on the same villages.
  function compare(input, count, from) {
    var p = normalize(input), n = count === undefined ? RUNS : count, start = from === undefined ? p.seed : from;
    if (!(n >= 1 && Math.floor(n) === n && start >= 0 && Math.floor(start) === start && start + n - 1 <= MAX_SEED)) throw new Error('bad range of seeds');
    var out = {}; WAYS.forEach(function (w) { out[w] = { runs: n }; FIELDS.forEach(function (f) { out[w][f] = 0; }); });
    for (var i = 0; i < n; i++) {
      var q = Object.assign({}, p, { seed: start + i }), c = { harvests: S.harvests(q), comers: comers(q) };
      WAYS.forEach(function (w) { var r = run(Object.assign({}, q, { way: w }), false, c); FIELDS.forEach(function (f) { out[w][f] += r[f]; }); });
    }
    return out;
  }

  return { WAYS: WAYS, NAMES: NAMES, DEFAULTS: DEFAULTS, KINDS: KINDS, LONG: LONG, ONCE: ONCE, FIELDS: FIELDS, HOMES: HOMES, YEARS: YEARS, NEED: NEED, RUNS: RUNS, MAX_SEED: MAX_SEED,
    normalize: normalize, comers: comers, even: even, turns: turns, run: run, compare: compare, ensemble: ensemble };
}));
